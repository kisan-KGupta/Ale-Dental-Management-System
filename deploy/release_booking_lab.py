"""One-time operator command for the reviewed booking and direct lab migration."""
import os
from pathlib import Path
import re
import runpy
import subprocess
import sys
import tempfile

MIGRATION = "202612190001_direct_lab_booking"
CHECKSUM = "662bc0bcf915afda5a1f8a6a77aad6f05d36201359ba7cfb529fdf5335149c70"
UNIT = "ale-dental-deploy.service"


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def needs_migration(result):
    if result.returncode == 0:
        return False
    marker = "Following migration have not yet been applied:"
    _, found, tail = result.stdout.partition(marker)
    names, footer, _ = tail.partition("To apply migrations")
    require(result.returncode == 1 and found and footer and names.strip() == MIGRATION,
            "Unexpected migration status. Review candidate prisma migrate status.")
    return True


def release(d, sha):
    require(re.fullmatch("[0-9a-f]{40}", sha), "Supply the full reviewed commit ID")
    state = d["STATE"]
    blocked, live = state / "blocked", state / "live"
    read, run = d["read"], d["run"]
    if live.exists() and live.read_text().strip() == sha:
        print("Already live", sha)
        return

    def check():
        require(read("systemctl", "show", "-p", "ActiveState", "--value", UNIT)
                in ("failed", "inactive"), "Wait for the current deployment to finish")
        require(blocked.is_file() and blocked.read_text().strip() == sha,
                "Expected the timer to have stopped on this exact release")
        require(d["remote_tip"]() == sha and d["approved"](sha), "Check branch tip and CI")
        d["check_checkout"]()

    check()
    image = read("docker", "image", "inspect", "--format", "{{.Id}}", d["CANDIDATE"])
    revision = read("docker", "image", "inspect", "--format",
                    '{{index .Config.Labels "org.opencontainers.image.revision"}}', image)
    require(revision == sha, "Wrong candidate revision")
    # Pin the image by ID across status, backup and deploy without changing image.yaml.
    with tempfile.TemporaryDirectory(dir=state) as temp:
        override = Path(temp) / "review.yaml"
        override.write_text(f"services:\n  app:\n    image: {image}\n")
        app = [*d["COMPOSE"], "-f", str(override), "run", "--rm", "--no-deps", "-T", "app"]
        prisma = [*app, "npx", "--no-install", "prisma", "migrate"]
        status = subprocess.run([*prisma, "status"], stdout=subprocess.PIPE, text=True)
        print(status.stdout, flush=True)
        if needs_migration(status):
            path = f"prisma/migrations/{MIGRATION}/migration.sql"
            require(read(*app, "sha256sum", path).split()[0] == CHECKSUM,
                    "Migration differs from the reviewed SQL")
            snapshot = Path(temp) / "snapshot"
            snapshot.mkdir()
            d["backup"](snapshot)
            check()
            run(*prisma, "deploy")
        run(*prisma, "status")
    check()
    blocked.write_text("")
    run("systemctl", "start", UNIT)
    require(live.read_text().strip() == sha, "Check the VPS service journal")
    print("Deployed", sha)


if __name__ == "__main__":
    os.umask(0o077)
    os.chdir("/var/www/ale-dental")
    os.environ["GIT_TERMINAL_PROMPT"] = "0"
    release(runpy.run_path("/usr/local/libexec/ale-dental-deploy.py"), sys.argv[1])
