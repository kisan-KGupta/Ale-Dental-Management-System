"""Run under ale-dental-deploy.service in the existing Compose checkout."""
import json
import shutil
import zipfile
import hashlib
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import tarfile
import tempfile
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen


REPO = "kisan-KGupta/Ale-Dental-Management-System"
BRANCH = "feat/antigravity-erp-ui-completion"
REF = "refs/heads/" + BRANCH
STATE = Path("/var/lib/ale-dental-deploy")
COMPOSE = ["docker", "compose", "-f", "compose.prod.yaml"]
IMAGE = "ale-dental-release"
PREVIOUS = IMAGE + ":previous"
CANDIDATE = IMAGE + ":candidate"
RUNTIME = ["private", ".env", "src/data/*.json"]
REVIEWED_MIGRATIONS = {
    "202612190001_direct_lab_booking":
        "662bc0bcf915afda5a1f8a6a77aad6f05d36201359ba7cfb529fdf5335149c70",
}


def run(*args, **kwargs):
    subprocess.run(args, check=True, **kwargs)


def read(*args):
    return subprocess.check_output(args, text=True).strip()


def head():
    return read("git", "rev-parse", "HEAD")


def remote_tip():
    result = read("git", "ls-remote", "--exit-code", "origin", REF).split()
    if len(result) != 2 or result[1] != REF or not re.fullmatch("[a-f0-9]{40}", result[0]):
        raise RuntimeError("Unexpected Git remote response")
    return result[0]


def github(path, binary=False):
    request = Request(f"https://api.github.com/repos/{REPO}/{path}",
                      headers={"Accept": "application/octet-stream" if binary and not path.endswith("/zip")
                               else "application/vnd.github+json"})
    token_file = STATE / "github-token"
    if token_file.exists():
        if os.name == "posix" and token_file.stat().st_mode & 0o077:
            raise RuntimeError("Restrict github-token permissions to 0600")
        # Do not pass the GitHub token to the release CDN on redirects.
        request.add_unredirected_header("Authorization", "Bearer " + token_file.read_text().strip())
    return urlopen(request, timeout=90 if binary else 20)


def successful_run(sha):
    query = urlencode(dict(branch=BRANCH, event="push", head_sha=sha, per_page=1))
    with github(f"actions/workflows/ale-vps.yml/runs?{query}") as response:
        runs = json.load(response)["workflow_runs"]
    if not runs:
        print("Waiting for the GitHub workflow.")
        return None
    latest = runs[0]
    print("GitHub checks", latest.get("conclusion") or latest.get("status"), latest.get("html_url"))
    valid = (latest.get("head_sha") == sha and latest.get("head_branch") == BRANCH
            and latest.get("event") == "push" and latest.get("status") == "completed"
            and latest.get("conclusion") == "success")
    return latest if valid else None


def approved(sha):
    return successful_run(sha) is not None


def check_checkout():
    if read("git", "branch", "--show-current") != BRANCH:
        raise RuntimeError(f"Expected VPS checkout on {BRANCH}. Review before switching branches.")
    run("git", "diff", "--cached", "--quiet")
    run("git", "diff", "--quiet", "--", ".", *[":(exclude)" + p for p in RUNTIME])
    for path in ["private", "src/data"]:
        if not Path(path).is_dir() or Path(path).is_symlink():
            raise RuntimeError(f"Expected existing clinic directory {path}")


def backup(directory):
    # Publish only a complete snapshot. Keep these files away from Git and the web root.
    dump = directory / "postgres.dump"
    pg = [*COMPOSE, "exec", "-T", "postgres"]
    with dump.open("wb") as out:
        run(*pg, "sh", "-ec", 'pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB"', stdout=out)
    with dump.open("rb") as source:
        run(*pg, "pg_restore", "--list", stdin=source, stdout=subprocess.DEVNULL)
    run("tar", "-czf", str(directory / "clinic.tar.gz"), "--", "private", "src/data")
    run("tar", "-tzf", str(directory / "clinic.tar.gz"), stdout=subprocess.DEVNULL)
    snapshots = STATE / "backups"
    snapshots.mkdir(exist_ok=True)
    destination = snapshots / str(time.time_ns())
    directory.rename(destination)
    print("Backup saved at", destination, flush=True)
    # Only prune files created by this service in its own numeric snapshot directories.
    dated = sorted(p for p in snapshots.iterdir() if p.name.isdigit() and p.is_dir() and not p.is_symlink())
    for old in dated[:-7]:
        for filename in ("postgres.dump", "clinic.tar.gz"):
            (old / filename).unlink(missing_ok=True)
        old.rmdir()


def include_apk(archive):
    # Use the manifest in the tested commit, never the current checkout's version.
    with tarfile.open(archive, "r") as bundle:
        manifest = json.load(bundle.extractfile("src/lib/android-release.json"))
    with tarfile.open(archive, "a") as bundle:
        version, digest = manifest["version"], manifest["sha256"]
        if not re.fullmatch(r"\d+\.\d+\.\d+", version) or not re.fullmatch(r"[a-f0-9]{64}", digest):
            raise RuntimeError("Invalid Android release manifest")
        cached = STATE / (digest + ".apk")
        if not cached.exists() or apk_hash(cached) != digest:
            with github(f"releases/tags/android-v{version}") as response:
                asset = next(a for a in json.load(response)["assets"] if a["name"] == "ale-dental.apk")
            with tempfile.TemporaryDirectory(dir=STATE) as tmp:
                staging = Path(tmp) / "release.apk"
                with github(f"releases/assets/{int(asset['id'])}", binary=True) as source, staging.open("wb") as out:
                    while chunk := source.read(1024 * 1024):
                        out.write(chunk)
                if apk_hash(staging) != digest:
                    raise RuntimeError("Android download failed SHA-256 verification")
                staging.replace(cached)
        info = tarfile.TarInfo(f"public/ale-dental-{version}.apk")
        info.size, info.mode = cached.stat().st_size, 0o644
        with cached.open("rb") as source:
            bundle.addfile(info, source)


def apk_hash(path):
    digest = hashlib.sha256()
    with path.open("rb") as source:
        while chunk := source.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def build_source(sha, work):
    # A Git archive contains the requested commit, never the VPS .env or local records.
    archive = work / "source.tar"
    run("git", "archive", "--format=tar", "--output=" + str(archive), sha)
    include_apk(archive)
    with archive.open("rb") as source:
        run("docker", "build", "--label", "org.opencontainers.image.revision=" + sha,
            "-t", CANDIDATE, "-", stdin=source)
    archive.unlink()



def export_ci():
    # The ephemeral Actions token is only available to the APK download step.
    global STATE
    work = Path(os.environ["RUNNER_TEMP"]) / "ale-image"
    work.mkdir(mode=0o700)
    STATE = work / "private"
    STATE.mkdir(mode=0o700)
    token = STATE / "github-token"
    token.write_text(os.environ["GH_TOKEN"])
    token.chmod(0o600)
    sha = os.environ["GITHUB_SHA"]
    try:
        build_source(sha, work)
    finally:
        token.unlink(missing_ok=True)
    archive = work / "image.tar"
    run("docker", "image", "save", "-o", str(archive), CANDIDATE)
    manifest = dict(sha=sha, image_id=read("docker", "image", "inspect",
                                        "--format", "{{.Id}}", CANDIDATE),
                    checksum=apk_hash(archive))
    (work / "manifest.json").write_text(json.dumps(manifest))


def build(sha, work):
    # Download only the image attached to the exact successful push workflow.
    workflow = successful_run(sha)
    if workflow is None:
        raise RuntimeError("Image workflow is not approved")
    with github(f"actions/runs/{int(workflow['id'])}/artifacts?per_page=100") as response:
        artifacts = json.load(response)["artifacts"]
    matches = [a for a in artifacts if a.get("name") == "ale-dental-image-" + sha
               and not a.get("expired")]
    if len(matches) != 1:
        raise RuntimeError("Expected one unexpired CI image artifact")
    artifact = matches[0]
    digest = artifact.get("digest", "")
    if not re.fullmatch("sha256:[0-9a-f]{64}", digest):
        raise RuntimeError("CI artifact has no SHA-256 digest")
    download = work / "image.zip"
    with github(f"actions/artifacts/{int(artifact['id'])}/zip", binary=True) as source:
        with download.open("wb") as destination:
            shutil.copyfileobj(source, destination)
    if "sha256:" + apk_hash(download) != digest:
        raise RuntimeError("CI artifact digest mismatch")
    archive = work / "image.tar"
    with zipfile.ZipFile(download) as bundle:
        if sorted(bundle.namelist()) != ["image.tar", "manifest.json"]:
            raise RuntimeError("Unexpected CI image artifact files")
        manifest = json.loads(bundle.read("manifest.json"))
        if (manifest.get("sha") != sha or
                not re.fullmatch("sha256:[0-9a-f]{64}", manifest.get("image_id", ""))):
            raise RuntimeError("Wrong CI image revision")
        with bundle.open("image.tar") as source, archive.open("wb") as destination:
            shutil.copyfileobj(source, destination)
    if apk_hash(archive) != manifest.get("checksum"):
        raise RuntimeError("Image archive checksum mismatch")
    run("docker", "image", "load", "-i", str(archive))
    image = manifest["image_id"]
    if read("docker", "image", "inspect", "--format",
            '{{index .Config.Labels "org.opencontainers.image.revision"}}', image) != sha:
        raise RuntimeError("Loaded image revision mismatch")
    run("docker", "image", "tag", image, CANDIDATE)
    download.unlink()
    archive.unlink()


def migration_plan():
    app = [*compose_for(CANDIDATE), "run", "--rm", "--no-deps", "-T", "app"]
    status = subprocess.run([*app, "npx", "--no-install", "prisma", "migrate", "status"],
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    print(status.stdout, flush=True)
    if status.returncode == 0:
        return []
    marker = re.search(r"Following migrations? have not yet been applied:\s*([\s\S]+?)To apply migrations",
                       status.stdout)
    names = marker.group(1).strip().splitlines() if marker else []
    if status.returncode != 1 or not names or len(set(names)) != len(names):
        raise RuntimeError("Unexpected migration status. Review the service journal.")
    for name in names:
        expected = REVIEWED_MIGRATIONS.get(name)
        if not expected:
            raise RuntimeError("Migration needs review: " + name)
        path = f"prisma/migrations/{name}/migration.sql"
        if read(*app, "sha256sum", path).split()[0] != expected:
            raise RuntimeError("Reviewed migration checksum mismatch")
    return names


def apply_migrations(names):
    if names:
        app = [*compose_for(CANDIDATE), "run", "--rm", "--no-deps", "-T", "app"]
        run(*app, "npx", "--no-install", "prisma", "migrate", "deploy")


def compose_for(image):
    override = STATE / "image.yaml"
    override.write_text(f"services:\n  app:\n    image: {image}\n")
    return [*COMPOSE, "-f", str(override)]


def preflight():
    app = [*compose_for(CANDIDATE), "run", "--rm", "--no-deps", "-T", "app"]
    # Only reviewed migrations can reach this post-backup verification.
    run(*app, "npx", "--no-install", "prisma", "migrate", "status")
    run(*app, "node", "-e", """
      const { Client } = require('pg');
      const client = new Client({connectionString: process.env.DATABASE_URL});
      (async () => {
        if ((process.env.BETTER_AUTH_SECRET || '').length < 32)
          throw Error("Check the VPS BETTER_AUTH_SECRET before deployment");
        await client.connect();
        const result = await client.query(
          `SELECT 1 FROM "User" u JOIN "Role" r ON r.id=u."roleId"
           WHERE u.id=$1 AND u.active AND r.active AND r.code='SUPER_ADMIN'
             AND r.scope='CENTRAL' AND EXISTS
             (SELECT 1 FROM "Account" a WHERE a."userId"=u.id
              AND a."providerId"='credential' AND a.password IS NOT NULL)`,
          [process.env.ALE_OWNER_USER_ID?.trim()]);
        if (result.rowCount !== 1) throw Error("Check ALE_OWNER_USER_ID and owner login");
      })().catch(e => {console.error(e.message); process.exitCode=1}).finally(() => client.end());
    """)


def launch(image):
    run(*compose_for(image), "up", "-d", "--no-deps", "--no-build", "--pull", "never",
        "--force-recreate", "app")
    deadline = time.monotonic() + 90
    while time.monotonic() < deadline:
        try:
            # Older releases may predate the public booking catalogue.
            path = "/login" if image == PREVIOUS else "/api/public/appointment-requests"
            with urlopen("http://127.0.0.1:3000" + path, timeout=6) as response:
                if image == PREVIOUS and response.status == 200:
                    return
                data = json.load(response)
                if all(isinstance(data.get(key), list) for key in ("branches", "services", "doctors")):
                    return
        except (OSError, ValueError, AttributeError):
            pass
        time.sleep(3)
    raise RuntimeError("The booking API did not become ready")


def preserve_previous(container, image):
    try:
        run("docker", "image", "tag", image, PREVIOUS)
    except subprocess.CalledProcessError:
        # Some containerd stores lose the old candidate tag after a rebuild.
        # Preserve the actual running filesystem, including when its ID is gone.
        print("Saving the running app as the rollback image.", flush=True)
        try:
            run("docker", "commit", "--pause=false", container, PREVIOUS)
        except subprocess.CalledProcessError:
            # Export reads the mounted root filesystem without the missing image metadata.
            # Runtime volumes and server secrets continue to come from Compose.
            config = json.loads(read("docker", "inspect", "--format", "{{json .Config}}", container))
            changes = ["--change", "ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000"]
            for instruction, key in [("WORKDIR", "WorkingDir"), ("USER", "User")]:
                if config.get(key):
                    changes += ["--change", instruction + " " + config[key]]
            for instruction, key in [("ENTRYPOINT", "Entrypoint"), ("CMD", "Cmd")]:
                if config.get(key):
                    changes += ["--change", instruction + " " + json.dumps(config[key])]
            with tempfile.TemporaryDirectory(dir=STATE) as temporary:
                archive = str(Path(temporary) / "running-app.tar")
                print("Recovering the running app filesystem for rollback.", flush=True)
                run("docker", "container", "export", "--output", archive, container)
                run("docker", "image", "import", *changes, archive, PREVIOUS)
    run("docker", "image", "inspect", PREVIOUS, stdout=subprocess.DEVNULL)


def deploy(sha):
    check_checkout()
    run("git", "fetch", "--no-tags", "origin", REF)
    if read("git", "rev-parse", "FETCH_HEAD") != sha:
        return
    run("git", "merge-base", "--is-ancestor", "HEAD", sha)
    if read("git", "diff", "--name-only", "HEAD", sha, "--", *RUNTIME, "compose.prod.yaml"):
        raise RuntimeError("Changes to persistent data or Compose need manual review")
    container = read(*COMPOSE, "ps", "-q", "app")
    previous = read("docker", "inspect", "--format", "{{.Image}}", container)
    # Keep the old app addressable before the build replaces the candidate tag.
    preserve_previous(container, previous)
    with tempfile.TemporaryDirectory(dir=STATE) as tmp:
        work = Path(tmp)
        build(sha, work)
        pending = migration_plan()
        if remote_tip() != sha or not approved(sha):
            return
        snapshot = work / "backup"
        snapshot.mkdir()
        backup(snapshot)
        check_checkout()
        if remote_tip() != sha:
            return
        apply_migrations(pending)
        preflight()
        if remote_tip() != sha or not approved(sha):
            return
        try:
            launch(CANDIDATE)
            # Keep the operator's manual checkout aligned with a successful release.
            mask = os.umask(0o022)
            try:
                run("git", "merge", "--ff-only", "--no-overwrite-ignore", sha)
            finally:
                os.umask(mask)
        except BaseException:
            print("Release failed. Restarting the previous app image.", flush=True)
            launch(PREVIOUS)
            raise
    (STATE / "live").write_text(sha)
    print("Deployed", sha, flush=True)


def main():
    os.umask(0o077)
    if sys.argv[1:] == ["--export-ci"]:
        export_ci()
        return
    if sys.argv[1:] == ["--check"]:
        check_checkout()
        print("VPS checkout checked.")
        return
    sha = remote_tip()
    live = STATE / "live"
    blocked = STATE / "blocked"
    if live.exists() and live.read_text() == sha and head() == sha:
        return
    if blocked.exists() and blocked.read_text() == sha:
        print("Release blocked after a failed attempt.", sha)
        return
    if not approved(sha):
        return
    # Suppress repeated failed builds on a small VPS until the next push or manual retry.
    blocked.write_text(sha)
    try:
        deploy(sha)
    except BaseException:
        print("Deployment stopped. Check the journal before retrying.", flush=True)
        raise
    blocked.unlink()


if __name__ == "__main__":
    def terminate(_signum, _frame):
        raise SystemExit(1)

    signal.signal(signal.SIGTERM, terminate)
    main()
