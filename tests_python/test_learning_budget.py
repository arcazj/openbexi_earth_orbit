"""Exercise the Worker reservation statement with SQLite, including concurrent callers."""
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sqlite3
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class LearningBudgetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        capture = """
            import {reserve} from './services/learning/budget.mjs';
            const prepare = sql => ({bind: (...params) => ({run() {
                console.log(JSON.stringify([sql, params]));
                return {success: true, meta: {changes: 1}};
            }})});
            await reserve({BUDGET: {prepare}}, {cost: 3, daily: 4, monthly: 9, day: 11, month: 26});
        """
        cls.sql, cls.params = json.loads(subprocess.check_output(
            ['node', '--input-type=module', '-e', capture], cwd=ROOT, text=True))
        cls.schema = (ROOT / 'services/learning/budget.sql').read_text(encoding='utf-8')

    def test_independent_caps_and_utc_rollover(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.executescript(self.schema)
        for params, allowed in [
            (self.params, 3),             # daily cents
            ([3, 9, 23, 2, 11], 2),     # daily calls
            ([3, 2, 23, 4, 11], 2),     # monthly calls
            ([3, 9, 3, 4, 11], 2),      # monthly cents, exact boundary
        ]:
            with self.subTest(params=params):
                db.execute("DELETE FROM requests")
                db.execute("INSERT INTO requests VALUES (date('now','start of month','-1 day'), 100, 300)")
                self.assertEqual([db.execute(self.sql, params).rowcount for _ in range(allowed+1)],
                                 [1]*allowed + [0])
                self.assertEqual(db.execute("SELECT used, reserved_cents FROM requests WHERE day=date('now')").fetchone(),
                                 (allowed, 3*allowed))

        # A prior day in the same month must count toward both monthly limits.
        for prior in [(8, 5), (2, 23)]:
            db.execute("DELETE FROM requests")
            db.execute("INSERT INTO requests VALUES ('2026-12-01', ?, ?)", prior)
            sql = self.sql.replace("'now'", "'2026-12-22'")
            self.assertEqual(db.execute(sql, self.params).rowcount, 1)
            self.assertEqual(db.execute(sql, self.params).rowcount, 0)

    def test_parallel_attempts(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'budget.db'
            db = sqlite3.connect(path)
            db.executescript(self.schema)
            db.close()

            def reserve(_):
                db = sqlite3.connect(path, isolation_level=None)
                try:
                    return db.execute(self.sql, self.params).rowcount
                finally:
                    db.close()

            with ThreadPoolExecutor(max_workers=8) as pool:
                self.assertEqual(sum(pool.map(reserve, range(24))), 3)
