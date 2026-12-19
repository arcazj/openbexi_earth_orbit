import copy
import json
import sqlite3
from contextlib import closing
from datetime import datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import Mock

from services.docking_history import DockingHistory, BUNDLE, bundled, sample, snapshot, oem_samples, matching_lines, digest
from services.selected_elements import SelectedElements

ROOT = Path(__file__).resolve().parents[1]


class DockingStartupTest(TestCase):
    def test_missing_bundle_allows_empty_start_and_preserves_local_samples(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            selection = SelectedElements(root, online=False)
            worker = DockingHistory(root, root, lambda: root, selection)
            self.assertEqual(worker.read(), snapshot([]))
            stamp = "2026-12-01T00:00:00.000Z"
            row = sample("36581", stamp, "Public operator OEM", "OEM", [stamp, 42000, 0, 0, 0, 3, 0])
            worker.save([row])
            reopened = DockingHistory(root, root, lambda: root, selection)
            self.assertEqual(reopened.read(), snapshot([row]))

    def test_present_bundle_still_requires_valid_revision(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            path = root / BUNDLE
            path.parent.mkdir(parents=True)
            path.write_text(json.dumps(dict(snapshot([]), revision="invalid")))
            with self.assertRaisesRegex(ValueError, "Archive integrity"):
                DockingHistory(root, root, lambda: root, None)


class DockingArchiveTest(TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.data = Path(self.tmp.name)
        self.base = bundled(ROOT / BUNDLE)
        self.current = {r["id"]: r for r in self.base if r["kind"] == "OMM"}
        directory = self.data / "json/gp"
        directory.mkdir(parents=True)
        self.source = directory / "GP.json"
        self.source.write_text(json.dumps([{
            "norad_id": r["id"], "element_set": {"epoch": r["epoch"], "omm": r["data"]}
        } for r in self.current.values()]))
        (directory / "GP.meta.json").write_text(json.dumps({"retrieval_timestamp": self.base[-1]["retrieved"]}))

    def test_public_revision_and_no_background_requests_offline(self):
        revision = json.loads((ROOT / BUNDLE).read_bytes())["revision"]
        self.assertEqual(snapshot(self.base + self.base)["revision"], revision)
        request = Mock(side_effect=AssertionError("No download expected"))
        selection = SelectedElements(self.data, online=False, fetcher=request)
        worker = DockingHistory(self.data, ROOT, lambda: self.data, selection)
        worker.check()
        worker.check()
        self.assertEqual(worker.read()["revision"], revision)
        request.assert_not_called()

    def test_derived_lines_have_the_correct_retrieval_date_and_duplicate_reads_preserve_it(self):
        from tools.satellite_data_tools import omm_to_tle
        for row in self.base:
            if row["kind"] != "OMM":
                continue
            lines = list(omm_to_tle(row["data"]))
            matches = [other for other in self.base if other["kind"] == "TLE" and matching_lines(other["data"], lines)]
            self.assertEqual(len(matches), 1)
            self.assertLessEqual(matches[0]["retrieved"], row["retrieved"])
        older = self.current["44625"]
        later = datetime.fromisoformat(older["retrieved"].rstrip("Z")) + timedelta(seconds=1)
        newer = dict(older, retrieved=later.isoformat(timespec="milliseconds") + "Z")
        self.assertEqual(snapshot([newer, older])["records"], [older])
        self.assertEqual(snapshot([older, newer])["records"], [older])

    def test_backfilled_capture_dates_survive_reopening_a_preexisting_archive(self):
        selection = SelectedElements(self.data, online=False)
        worker = DockingHistory(self.data, ROOT, lambda: self.data, selection)
        with closing(sqlite3.connect(worker.database)) as db, db:
            for row in self.base:
                if row.get("captures"):
                    old = {k: v for k, v in row.items() if k != "captures"}
                    db.execute("UPDATE samples SET payload=? WHERE sha=?", (json.dumps(old), row["sha256"]))
        result = DockingHistory(self.data, ROOT, lambda: self.data, selection).read()
        self.assertEqual(result, snapshot(self.base))
        for day in ["2026-12-11", "2026-12-12"]:
            captures = [(row, c) for row in result["records"] for c in row.get("captures", [])
                        if c["at"].startswith(day)]
            for kind in ("OMM", "TLE"):
                self.assertEqual({row["id"] for row, _ in captures if row["kind"] == kind}, {"36581", "44625"})
            self.assertEqual({row["epoch"] for row, _ in captures if row["id"] == "44625"},
                             {"2026-12-08T22:39:28.321Z"})
        bad = next(r for r in result["records"] if r.get("captures"))
        bad["captures"][0]["url"] = "file:///invalid"
        result["revision"] = digest(result["records"])
        path = self.data / "invalid-captures.json"
        path.write_text(json.dumps(result))
        with self.assertRaises(ValueError):
            bundled(path)

    def test_missing_gp_still_preserves_tle_and_retains_archive_across_restart(self):
        from tools.satellite_data_tools import omm_to_tle
        tle = self.data / "json/tle"
        tle.mkdir()
        old = self.current["44625"]
        omm = dict(old["data"], EPOCH="2026-12-12T11:01:52.000Z")
        a, b = omm_to_tle(omm)
        (tle / "TLE.json").write_text(json.dumps([dict(norad_id="44625", tle_line1=a, tle_line2=b)]))
        (tle / "TLE.meta.json").write_text(json.dumps({"fetched_at": old["retrieved"]}))
        self.source.unlink()
        selection = SelectedElements(self.data, online=False)
        worker = DockingHistory(self.data, ROOT, lambda: self.data, selection)
        worker.check()
        worker = DockingHistory(self.data, ROOT, lambda: self.data, selection)
        self.assertIn(sample("44625", old["retrieved"], "Compatibility TLE", "TLE", [a, b]), worker.read()["records"])
        self.assertTrue(set(r["sha256"] for r in self.base).issubset(
            {r["sha256"] for r in worker.read()["records"]}))

    def test_bad_provider_update_preserves_every_prior_element(self):
        selection = Mock()
        selection.lookup.side_effect = OSError("test outage")
        worker = DockingHistory(self.data, ROOT, lambda: self.data, selection)
        before = worker.read()
        worker.check()
        self.assertEqual(before, worker.read())
        self.assertEqual(selection.lookup.call_count, 2)
        corrupted = copy.deepcopy(before)
        corrupted["records"][0]["data"]["NORAD_CAT_ID"] = "12345"
        path = self.data / "invalid.json"
        path.write_text(json.dumps(corrupted))
        with self.assertRaises(ValueError):
            bundled(path)

    def test_oem_time_system_identity_and_segment_boundaries(self):
        path = self.data / "test.oem"
        headers = """CCSDS_OEM_VERS = 2.0
META_START
OBJECT_ID = 2010-021A
CENTER_NAME = EARTH
REF_FRAME = TEME
TIME_SYSTEM = UTC
META_STOP
"""
        path.write_text(headers + "2026-12-01T00:00:00 42000 0 0 0 3 0\n" +
                        headers + "2026-12-01T00:01:00 42000 180 0 0 3 0\n")
        rows = oem_samples(path)
        self.assertEqual(rows[1]["id"], "36581")
        self.assertNotEqual(rows[0]["segment"], rows[1]["segment"])
        path.write_text(path.read_text().replace("TEME", "GCRF"))
        with self.assertRaises(ValueError):
            oem_samples(path)
        with self.assertRaises(ValueError):
            sample("44625", self.base[-1]["retrieved"], "source", "OMM", self.current["36581"]["data"])

    def test_tle_fallback_validates_identity_checksums_and_time(self):
        from tools.satellite_data_tools import omm_to_tle
        a, b = omm_to_tle(self.current["36581"]["data"])
        retrieved = self.base[-1]["retrieved"]
        self.assertEqual(sample("36581", retrieved, "source", "TLE", [a, b])["frame"], "TEME")
        for key, line in [("36581", a[:68] + str((int(a[68]) + 1) % 10)), ("44625", a)]:
            with self.assertRaises(ValueError):
                sample(key, retrieved, "source", "TLE", [line, b])
