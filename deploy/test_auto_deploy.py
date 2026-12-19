"""Exercise the release decisions without a Docker daemon or a real checkout."""
import io
import zipfile
import json
from pathlib import Path
import tempfile
import subprocess
import unittest
from unittest.mock import call, patch

import auto_deploy as release


SHA = "1" * 40
NEWER = "2" * 40


class DeploymentTests(unittest.TestCase):
    def mock(self, name, **kwargs):
        replacement = patch.object(release, name, **kwargs)
        self.addCleanup(replacement.stop)
        return replacement.start()

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.state = Path(tmp.name)
        self.mock("STATE", new=self.state)
        self.mock("check_checkout")
        self.tip = self.mock("remote_tip", return_value=SHA)
        self.run_cmd = self.mock("run")
        self.read = self.mock("read", side_effect=[SHA, "", "app-container", "sha256:old"])
        self.plan = self.mock("migration_plan", return_value=[])
        self.apply = self.mock("apply_migrations")
        self.build = self.mock("build")
        self.check = self.mock("preflight")
        self.backup = self.mock("backup")
        self.launch = self.mock("launch")

    def execute(self):
        with patch.object(release, "approved", return_value=True):
            release.main()

    def test_approval_requires_success_on_exact_push(self):
        expected = dict(head_sha=SHA, head_branch=release.BRANCH, event="push",
                        status="completed", conclusion="success")
        for diff in [{}, {"head_sha": NEWER}, {"head_branch": "main"}, {"status": "in_progress"},
                     {"conclusion": "failure"}, {"event": "pull_request"}]:
            payload = json.dumps({"workflow_runs": [{**expected, **diff}]}).encode()
            with patch.object(release, "urlopen", return_value=io.BytesIO(payload)):
                self.assertEqual(release.approved(SHA), not diff)

    def test_unapproved_and_already_live_do_nothing(self):
        with patch.object(release, "approved", return_value=False):
            release.main()
        (self.state / "live").write_text(SHA)
        with patch.object(release, "head", return_value=SHA):
            self.execute()
        self.build.assert_not_called()
        self.run_cmd.assert_not_called()

    def test_success_advances_checkout_after_checks(self):
        def ensure_previous_is_saved(*_args):
            self.assertIn(call("docker", "image", "tag", "sha256:old", release.PREVIOUS),
                          self.run_cmd.call_args_list)
        self.build.side_effect = ensure_previous_is_saved
        self.execute()
        self.backup.assert_called_once()
        self.launch.assert_called_once_with(release.CANDIDATE)
        self.assertEqual(self.run_cmd.call_args, call("git", "merge", "--ff-only", "--no-overwrite-ignore", SHA))
        self.assertEqual((self.state / "live").read_text(), SHA)
        self.assertFalse((self.state / "blocked").exists())

    def test_failed_preparation_leaves_current_app_and_stops_retries(self):
        for step in [self.build, self.plan, self.check, self.backup, self.apply]:
            with self.subTest(step=step):
                self.read.side_effect = [SHA, "", "app-container", "sha256:old"]
                step.side_effect = RuntimeError("preparation failed")
                with self.assertRaises(RuntimeError):
                    self.execute()
                self.execute()
                self.launch.assert_not_called()
                self.assertEqual((self.state / "blocked").read_text(), SHA)
                (self.state / "blocked").unlink()
                step.side_effect = None

    def test_newer_push_stops_old_release(self):
        self.tip.side_effect = [SHA, SHA, NEWER]
        self.execute()
        self.launch.assert_not_called()
        self.assertFalse((self.state / "live").exists())

    def test_reviewed_migration_runs_after_backup_before_preflight(self):
        order = []
        self.plan.return_value = ["reviewed"]
        self.backup.side_effect = lambda _: order.append("backup")
        self.apply.side_effect = lambda names: order.append(("migrate", names))
        self.check.side_effect = lambda: order.append("check")
        self.launch.side_effect = lambda _: order.append("launch")
        self.execute()
        self.assertEqual(order, ["backup", ("migrate", ["reviewed"]), "check", "launch"])

    def test_changed_runtime_files_stop_before_build(self):
        self.read.side_effect = [SHA, "src/data/notices.json"]
        with self.assertRaisesRegex(RuntimeError, "manual review"):
            self.execute()
        self.build.assert_not_called()

    def test_failed_health_check_rolls_app_back(self):
        self.launch.side_effect = [RuntimeError("unhealthy"), None]
        with self.assertRaisesRegex(RuntimeError, "unhealthy"):
            self.execute()
        self.assertEqual(self.launch.call_args_list, [call(release.CANDIDATE), call(release.PREVIOUS)])
        self.assertFalse((self.state / "live").exists())
        self.assertNotIn("merge", [arg for item in self.run_cmd.call_args_list for arg in item.args])


class ReleaseCommands(unittest.TestCase):
    def test_artifact_download_uses_github_json_accept_header(self):
        with patch.object(release, "urlopen", return_value=io.BytesIO(b"zip")) as fetch:
            with release.github("actions/artifacts/12/zip", binary=True):
                pass
            self.assertEqual(fetch.call_args.args[0].get_header("Accept"),
                             "application/vnd.github+json")

    def test_private_release_headers_and_verified_public_asset(self):
        apk = b"synthetic Android file"
        digest = release.hashlib.sha256(apk).hexdigest()
        with tempfile.TemporaryDirectory() as tmp, patch.object(release, "STATE", Path(tmp)):
            token = Path(tmp) / "github-token"
            token.write_text("fake-token")
            token.chmod(0o600)
            archive = Path(tmp) / "app.tar"
            with release.tarfile.open(archive, "w") as bundle:
                manifest = json.dumps({"version": "1.0.1", "sha256": digest}).encode()
                info = release.tarfile.TarInfo("src/lib/android-release.json")
                info.size = len(manifest)
                bundle.addfile(info, io.BytesIO(manifest))
            def mock_api(content):
                return [io.BytesIO(b'{"assets":[{"id":12,"name":"ale-dental.apk"}]}'), io.BytesIO(content)]
            with patch.object(release, "urlopen", side_effect=mock_api(b"wrong")):
                with self.assertRaisesRegex(RuntimeError, "SHA-256"):
                    release.include_apk(archive)
            with patch.object(release, "urlopen", side_effect=mock_api(apk)) as get:
                release.include_apk(archive)
                request = get.call_args.args[0]
                self.assertEqual(request.get_header("Authorization"), "Bearer fake-token")
                self.assertNotIn("Authorization", request.headers)
                self.assertEqual(request.get_header("Accept"), "application/octet-stream")
            with release.tarfile.open(archive) as bundle:
                self.assertEqual(bundle.extractfile("public/ale-dental-1.0.1.apk").read(), apk)
                self.assertNotIn("github-token", bundle.getnames())

    def test_ci_image_is_downloaded_verified_and_loaded_without_building(self):
        image = "sha256:" + "a" * 64
        tar = b"synthetic docker image"
        for wrong_digest, wrong_revision in [(False, False), (True, False), (False, True)]:
            with self.subTest(wrong_digest=wrong_digest, wrong_revision=wrong_revision):
                payload = io.BytesIO()
                manifest = dict(sha=SHA, image_id=image, checksum=release.hashlib.sha256(tar).hexdigest())
                with zipfile.ZipFile(payload, "w") as bundle:
                    bundle.writestr("manifest.json", json.dumps(manifest))
                    bundle.writestr("image.tar", tar)
                data = payload.getvalue()
                artifact = dict(id=12, name="ale-dental-image-" + SHA, expired=False,
                                digest="sha256:" + release.hashlib.sha256(data).hexdigest())
                if wrong_digest:
                    artifact["digest"] = "sha256:" + "0" * 64
                with tempfile.TemporaryDirectory() as tmp,                     patch.object(release, "successful_run", return_value=dict(id=42)),                     patch.object(release, "github", side_effect=[
                        io.BytesIO(json.dumps(dict(artifacts=[artifact])).encode()), io.BytesIO(data)]),                     patch.object(release, "read", return_value=NEWER if wrong_revision else SHA),                     patch.object(release, "run") as command:
                    if wrong_digest or wrong_revision:
                        with self.assertRaises(RuntimeError):
                            release.build(SHA, Path(tmp))
                        if wrong_digest:
                            command.assert_not_called()
                        else:
                            self.assertEqual(command.call_count, 1)
                    else:
                        release.build(SHA, Path(tmp))
                        self.assertEqual(command.call_args_list[0].args[:3],
                                         ("docker", "image", "load"))
                        self.assertEqual(command.call_args_list[1].args,
                                         ("docker", "image", "tag", image, release.CANDIDATE))

    def test_unknown_migration_or_changed_sql_blocks_automatic_deploy(self):
        name = next(iter(release.REVIEWED_MIGRATIONS))
        checksum = release.REVIEWED_MIGRATIONS[name]
        for names, digest, valid in [(name, checksum, True),
                                     ("unreviewed", checksum, False),
                                     (name, "changed", False)]:
            output = ("Following migration have not yet been applied:\n" + names +
                      "\n\nTo apply migrations in production run prisma migrate deploy")
            with tempfile.TemporaryDirectory() as tmp, patch.object(release, "STATE", Path(tmp)),                 patch.object(release.subprocess, "run",
                             return_value=subprocess.CompletedProcess([], 1, output)),                 patch.object(release, "read", return_value=digest + "  migration.sql"):
                if valid:
                    self.assertEqual(release.migration_plan(), [name])
                else:
                    with self.assertRaises(RuntimeError):
                        release.migration_plan()

    def test_missing_parent_image_can_be_recovered_without_commit(self):
        config = {"WorkingDir": "/app", "User": "nextjs",
                  "Entrypoint": ["docker-entrypoint.sh"],
                  "Cmd": ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3000"]}
        failure = subprocess.CalledProcessError(1, ["docker"])
        with tempfile.TemporaryDirectory() as directory, patch.object(release, "STATE", Path(directory)), \
            patch.object(release, "read", return_value=json.dumps(config)), \
            patch.object(release, "run", side_effect=[failure, failure, None, None, None]) as command:
            release.preserve_previous("running-app", "missing-parent")
            exported = command.call_args_list[2].args
            imported = command.call_args_list[3].args
            self.assertEqual(exported[:4], ("docker", "container", "export", "--output"))
            self.assertEqual(exported[-1], "running-app")
            self.assertEqual(imported[:3], ("docker", "image", "import"))
            self.assertIn("WORKDIR /app", imported)
            self.assertIn("USER nextjs", imported)
            self.assertIn("CMD " + json.dumps(config["Cmd"]), imported)
            self.assertIn("ENTRYPOINT " + json.dumps(config["Entrypoint"]), imported)
            self.assertEqual(imported[-1], release.PREVIOUS)

    def test_missing_image_is_recovered_from_the_running_container(self):
        with patch.object(release, "run", side_effect=[
            subprocess.CalledProcessError(1, ["docker", "image", "tag"]), None, None,
        ]) as command:
            release.preserve_previous("running-app", "missing-image-id")
            self.assertEqual(command.call_args_list[1],
                             call("docker", "commit", "--pause=false", "running-app", release.PREVIOUS))
            self.assertEqual(command.call_args_list[2].args,
                             ("docker", "image", "inspect", release.PREVIOUS))

    def test_switch_only_recreates_app_and_waits_for_booking_api(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(release, "STATE", Path(directory)), \
            patch.object(release, "run") as command, patch.object(release.time, "sleep"), \
            patch.object(release, "urlopen", side_effect=[
                OSError("starting"),
                io.BytesIO(b"<html>maintenance</html>"),
                io.BytesIO(b'{"branches":[],"services":[],"doctors":[]}'),
            ]) as fetch:
            release.launch(release.CANDIDATE)
            self.assertEqual(fetch.call_count, 3)
            self.assertEqual(command.call_args.args[-7:], (
                "-d", "--no-deps", "--no-build", "--pull", "never", "--force-recreate", "app"))
            self.assertIn(release.CANDIDATE, (Path(directory) / "image.yaml").read_text())

    def test_migration_check_is_read_only(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(release, "STATE", Path(directory)), \
            patch.object(release, "run") as command:
            release.preflight()
            self.assertEqual(command.call_args_list[0].args[-3:], ("prisma", "migrate", "status"))
            self.assertEqual(command.call_count, 2)
            self.assertIn("ALE_OWNER_USER_ID", command.call_args_list[1].args[-1])

    def test_unusable_database_dump_never_publishes_a_snapshot(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(release, "STATE", Path(directory)), \
            patch.object(release, "run", side_effect=[None, RuntimeError("unreadable dump")]):
            snapshot = Path(directory) / "staging"
            snapshot.mkdir()
            with self.assertRaisesRegex(RuntimeError, "unreadable dump"):
                release.backup(snapshot)
            self.assertFalse((Path(directory) / "backups").exists())


if __name__ == "__main__":
    unittest.main()
