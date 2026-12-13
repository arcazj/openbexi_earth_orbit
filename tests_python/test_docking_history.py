import copy
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import Mock

from services.docking_history import DockingHistory, BUNDLE, bundled, sample, snapshot, oem_samples
from services.selected_elements import SelectedElements

ROOT = Path(__file__).resolve().parents[1]


class DockingArchiveTest(TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.data = Path(self.tmp.name)
        self.base = bundled(ROOT / BUNDLE)
        self.current = {r["id"]: r for r in self.base}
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
