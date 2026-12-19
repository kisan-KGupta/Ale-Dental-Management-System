import hashlib
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import Mock, patch

import release_booking_lab as helper


SHA = "a" * 40
PENDING = ("Following migration have not yet been applied:\n"
           + helper.MIGRATION + "\n\nTo apply migrations in production run prisma migrate deploy.")


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.state = Path(temp.name)
        self.blocked = self.state / "blocked"
        self.blocked.write_text(SHA)
        self.events = []
        self.d = dict(STATE=self.state, COMPOSE=["docker", "compose"], CANDIDATE="candidate",
                      remote_tip=Mock(return_value=SHA), approved=Mock(return_value=True),
                      check_checkout=Mock(), run=self.run_command,
                      read=Mock(side_effect=["failed", "sha256:id", SHA, helper.CHECKSUM,
                                             "inactive", "inactive"]),
                      backup=Mock(side_effect=lambda _: self.events.append("backup")))
        self.status = subprocess.CompletedProcess([], 1, PENDING)
        fake = patch.object(helper.subprocess, "run", return_value=self.status)
        self.addCleanup(fake.stop)
        fake.start()

    def run_command(self, *args):
        if args[0] == "systemctl":
            self.events.append("start")
            (self.state / "live").write_text(SHA)
        else:
            self.events.append(args[-1])

    def test_reviewed_sql(self):
        path = Path(__file__).resolve().parents[1] / "prisma/migrations" / helper.MIGRATION
        self.assertEqual(hashlib.sha256((path / "migration.sql").read_bytes()).hexdigest(),
                         helper.CHECKSUM)

    def test_backup_precedes_migration_and_restart(self):
        helper.release(self.d, SHA)
        self.assertEqual(self.events, ["backup", "deploy", "status", "start"])
        helper.release(self.d, SHA)
        self.assertEqual(self.events.count("deploy"), 1)

    def test_other_migrations_and_errors_stop_release(self):
        for output in ["connection failed", PENDING.replace("migration have", "migrations have"),
                       PENDING.replace(helper.MIGRATION, "another\n" + helper.MIGRATION)]:
            with self.assertRaises(RuntimeError):
                helper.needs_migration(subprocess.CompletedProcess([], 1, output))

    def test_failed_backup_preserves_block(self):
        self.d["backup"].side_effect = RuntimeError("backup failed")
        with self.assertRaisesRegex(RuntimeError, "backup failed"):
            helper.release(self.d, SHA)
        self.assertEqual(self.blocked.read_text(), SHA)
        self.assertEqual(self.events, [])

    def test_moved_branch_stops_before_database_write(self):
        self.d["remote_tip"].side_effect = [SHA, "b" * 40]
        with self.assertRaisesRegex(RuntimeError, "branch tip"):
            helper.release(self.d, SHA)
        self.assertEqual(self.events, ["backup"])
        self.assertEqual(self.blocked.read_text(), SHA)
