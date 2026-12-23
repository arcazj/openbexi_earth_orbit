"""Local startup, provider admission and catalog provenance regression tests."""
import datetime as dt
import hashlib
import http.client
import json
import socket
import tempfile
import threading
import unittest
from pathlib import Path
from unittest import mock

import server
from services.data_health import build_health
from tests_python.test_satellite_data_scheduler import _omm
from tests_python.test_v232_satellite_data_plane import (
    NOW, SATCAT, changed_launch_updater, seed_repository, write_json,
)
from tools import satellite_data_tools as data
from tools.provider_queries import ProviderHTTPError, ProviderPaused, ProviderQueries
from tools.satellite_data_plane import DataPlaneError, SatelliteDataPlane, validate_data_root


class RecoveryTests(unittest.TestCase):
    def setUp(self):
        logger = mock.patch.object(server, "configure_data_update_logging")
        logger.start()
        self.addCleanup(logger.stop)
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name).resolve()
        self.plane = SatelliteDataPlane(repository_root=self.root, state_root=self.root / "runtime")

    def timelines(self, text):
        path = self.root / data.SATCAT_RELATIVE_PATH
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_bytes(text.encode())
        revision = "sha256:" + hashlib.sha256(path.read_bytes()).hexdigest()
        write_json(self.root / data.SATCAT_META_RELATIVE_PATH, dict(catalog_revision=revision, dataset_hash=revision))
        self.assertFalse(data.build_launch_catalog(root=self.root, now=NOW).errors)
        self.assertFalse(data.build_decayed_db(root=self.root, now=NOW, force=True).errors)
        return revision

    def test_exact_bytes_control_both_timeline_revisions_and_freshness(self):
        for text in (SATCAT, SATCAT.replace("\n", "\r\n"), SATCAT.replace("\n", "\r\n", 1), SATCAT.rstrip()):
            with self.subTest(text=text[-5:]):
                revision = self.timelines(text)
                for name in (data.LAUNCHES_META_RELATIVE_PATH, data.DECAYED_META_RELATIVE_PATH):
                    self.assertEqual(json.loads((self.root / name).read_bytes())["source_satcat_revision"], revision)
                plan = data.scheduled_data_update_plan(root=self.root, now=NOW + dt.timedelta(days=3))
                self.assertFalse(plan["due"]["launches"] or plan["due"]["decayed"])

    def test_migrate_proven_legacy_hash_without_changing_history_or_source(self):
        seed_repository(self.root)
        revision = self.timelines(SATCAT.replace("\n", "\r\n"))
        legacy = data.catalog_revision_for_text(SATCAT)
        for name in (data.LAUNCHES_META_RELATIVE_PATH, data.DECAYED_META_RELATIVE_PATH):
            meta = json.loads((self.root / name).read_bytes())
            write_json(self.root / name, dict(meta, source_satcat_revision=legacy))
        result = self.plane.repair_tracked_lineage(now=NOW + dt.timedelta(days=1))
        self.assertTrue(result["promoted"])
        active = self.plane.current_root()
        validate_data_root(active)
        for name in (data.LAUNCHES_META_RELATIVE_PATH, data.DECAYED_META_RELATIVE_PATH):
            original = json.loads((self.root / name).read_bytes())
            self.assertEqual(original["source_satcat_revision"], legacy)
            self.assertEqual(json.loads((active / name).read_bytes()), dict(original, source_satcat_revision=revision))
        for name in (data.LAUNCHES_RELATIVE_PATH, data.DECAYED_RELATIVE_PATH):
            self.assertEqual((active / name).read_bytes(), (self.root / name).read_bytes())
        self.assertFalse(self.plane.repair_tracked_lineage()["promoted"])

    def test_damaged_timeline_cannot_be_relabelled(self):
        seed_repository(self.root)
        self.timelines(SATCAT)
        path = self.root / data.LAUNCHES_META_RELATIVE_PATH
        write_json(path, dict(json.loads(path.read_bytes()), source_satcat_revision="sha256:" + "0"*64))
        (self.root / data.LAUNCHES_RELATIVE_PATH).write_bytes(b"[]")
        with self.assertRaises(DataPlaneError):
            self.plane.repair_tracked_lineage()
        self.assertIsNone(self.plane.pointer())

    def test_catalog_reads_reject_corruption_with_and_without_metadata(self):
        seed_repository(self.root)
        path = self.root / data.GP_RELATIVE_PATH
        sidecar = self.root / data.GP_META_RELATIVE_PATH
        with mock.patch.object(server, "ROOT", self.root):
            self.assertEqual(server._safe_json_file(path), b"[]")
            path.write_bytes(b"[1]")
            with self.assertRaises(FileNotFoundError):
                server._safe_json_file(path)
            sidecar.write_bytes(b"{")
            with self.assertRaises(FileNotFoundError):
                server._safe_json_file(path)
            sidecar.unlink()
            path.write_bytes(b"[invalid]")
            with self.assertRaises(FileNotFoundError):
                server._safe_json_file(path)
            path.write_bytes(b'[{"norad_id":"25544"}]')
            self.assertEqual(server._safe_json_file(path), path.read_bytes())

    def test_only_verified_backups_and_local_inputs_can_seed_recovery(self):
        seed_repository(self.root)
        gp = self.root / data.GP_RELATIVE_PATH
        gp.with_suffix(".json.bak-1").write_bytes(b"[1]")
        gp.unlink()
        self.assertFalse(self.plane.repair_tracked_lineage()["promoted"])
        gp.with_suffix(".json.bak-2").write_bytes(b"[]")
        for name in (data.TRACKED_MANIFEST_RELATIVE_PATH, data.TRACKED_META_RELATIVE_PATH,
                     data.TLE_RELATIVE_PATH, data.TLE_META_RELATIVE_PATH):
            (self.root / name).unlink()
        with mock.patch.object(data, "fetch_url", side_effect=AssertionError("network used")):
            self.assertTrue(self.plane.repair_tracked_lineage(now=NOW)["promoted"])
        validate_data_root(self.plane.current_root())
        self.assertFalse(gp.exists())

    def test_damaged_pointer_uses_only_a_verified_previous_publication(self):
        seed_repository(self.root)
        for value in ("one", "two"):
            self.plane.stage_update(promote=True, updater=changed_launch_updater(value))
        self.plane.pointer_path.write_bytes(b"invalid")
        selected, _ = server._selected_data_plane_root(self.plane)
        self.assertEqual(json.loads((selected / data.LAUNCHES_RELATIVE_PATH).read_bytes()), [{"candidate": "one"}])
        (selected / data.LAUNCHES_RELATIVE_PATH).chmod(0o600)
        self.assertEqual(server._selected_data_plane_root(self.plane)[0], self.root)

    def test_failed_gp_batch_retries_missing_groups_without_repeating_successes(self):
        seed_repository(self.root)
        calls = []
        urls = data.gp_source_urls_for_mode("incremental")

        def upstream(url, headers=None):
            calls.append(url)
            if len(calls) == 2:
                raise TimeoutError("connection lost")
            return data.FetchResponse(url=url, text=json.dumps([_omm(25544)]))

        def cycle(hours):
            return data.maybe_update_satellite_data(root=self.root, only="gp", force=True,
                now=NOW + dt.timedelta(hours=hours), fetcher=upstream)

        self.assertTrue(cycle(1)["degraded"])
        self.assertEqual(calls, urls[:2])
        cycle(2)
        self.assertEqual(calls, urls[:2])
        result = cycle(4)
        self.assertFalse(result["degraded"], result)
        self.assertEqual(calls, [urls[0], urls[1], *urls[1:]])
        self.assertEqual(result["gp_groups"]["cached"], ["active"])
        metadata = json.loads((self.root / data.GP_META_RELATIVE_PATH).read_bytes())
        self.assertEqual(metadata["urls"][urls[0]]["last_attempt_at"], data.isoformat_utc(NOW + dt.timedelta(hours=1)))

    def test_http_failures_pause_all_groups_until_operator_review(self):
        for status in (403, 404, 429, 500, 503):
            with self.subTest(status=status):
                ledger = self.root / str(status)
                url = data.gp_source_urls_for_mode("incremental")[0]
                fetch = mock.Mock(return_value=data.FetchResponse(url, "error", status))
                with self.assertRaises(ProviderHTTPError):
                    ProviderQueries(ledger, fetch, now=NOW)(url)
                with self.assertRaises(ProviderPaused):
                    ProviderQueries(ledger, fetch, now=NOW + dt.timedelta(days=3))(url)
                self.assertEqual(fetch.call_count, 1)

    def test_public_health_uses_only_known_group_names_and_bounded_counts(self):
        status = {"last_result": {"gp_groups": {"successful": ["active", "private"], "failed": ["unknown"]}}}
        health = build_health({"gp": {"counts": {"retained": 7, "unrepresentable": -1}}}, status)
        row = health["datasets"]["gp"]
        self.assertEqual(row["groups"]["successful"], ["active"])
        self.assertEqual(row["retained"], 7)
        self.assertNotIn("unrepresentable", row)
        self.assertNotIn("private", json.dumps(health))

    def test_validation_coalesces_requests_without_claiming_a_revision(self):
        reader = server.StatusReader()
        self.addCleanup(reader.close)
        gate = threading.Event()
        self.addCleanup(gate.set)
        with mock.patch.object(server, "_cached_data_update_status", side_effect=lambda root: gate.wait(5)) as load:
            for path in (self.root, self.root, self.root / "next"):
                pending = reader.read(path)
                self.assertIsNone(pending["data_revision"])
                self.assertEqual(pending["catalog_state"], "validating")
            self.assertEqual(load.call_count, 1)
            gate.set()

    def test_next_poll_collects_a_slow_validation_instead_of_restarting_it(self):
        reader = server.StatusReader()
        self.addCleanup(reader.close)
        gate = threading.Event()
        self.addCleanup(gate.set)
        expected = {"data_revision": "verified"}
        with mock.patch.object(server, "_cached_data_update_status", side_effect=lambda root: gate.wait(5) and expected) as load:
            self.assertEqual(reader.read(self.root)["catalog_state"], "validating")
            gate.set()
            reader.pending.result(timeout=3)
            self.assertEqual(reader.read(self.root), expected)
            self.assertEqual(load.call_count, 1)

    def test_occupied_port_does_not_start_services(self):
        with server.ThreadingHTTPServer(("127.0.0.1", 0), server.OpenBexiHandler) as first:
            args = server.parse_args(["--port", str(first.server_port)])
            with (mock.patch.object(server, "parse_args", return_value=args),
                  mock.patch.object(server, "JobStore") as store,
                  self.assertRaisesRegex(SystemExit, "already in use")):
                server.main()
            store.assert_not_called()

    def test_health_served_before_screening_catalog_registration_finishes(self):
        entered, release, finished = threading.Event(), threading.Event(), threading.Event()
        original = server.ThreadingHTTPServer.serve_forever
        args = server.parse_args(["--port", "0", "--no-data-update", "--no-selection-refresh"])

        def initialize():
            entered.set()
            release.wait(10)
            finished.set()

        def serve(listener):
            thread = threading.Thread(target=original, args=(listener, 0.02))
            thread.start()
            client = http.client.HTTPConnection("127.0.0.1", listener.server_port, timeout=3)
            try:
                self.assertTrue(entered.wait(2))
                client.request("GET", "/api/health")
                with client.getresponse() as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(json.loads(response.read())["status"], "ok")
                self.assertFalse(finished.is_set())
            finally:
                release.set()
                client.close()
                listener.shutdown()
                thread.join(3)

        with (mock.patch.object(server, "ROOT", self.root),
              mock.patch.object(server, "parse_args", return_value=args),
              mock.patch.object(server, "load_server_feature_flag"),
              mock.patch.object(server, "V21ApiService") as api,
              mock.patch.object(server.ThreadingHTTPServer, "serve_forever", serve)):
            api.return_value.start.side_effect = initialize
            server.main()
            self.assertTrue(finished.is_set())
            api.return_value.stop.assert_called_once()

    def test_failure_after_scheduler_start_releases_listener_and_workers(self):
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            address = probe.getsockname()
        args = server.parse_args(["--port", str(address[1]), "--no-v21-service"])
        with (mock.patch.object(server, "ROOT", self.root),
              mock.patch.object(server, "parse_args", return_value=args),
              mock.patch.object(server, "DockingHistory") as docking,
              mock.patch.object(server, "DataUpdateScheduler") as scheduler):
            docking.return_value.thread.start.side_effect = RuntimeError("failed start")
            with self.assertRaisesRegex(RuntimeError, "failed start"):
                server.main()
            scheduler.return_value.stop.assert_called_once()
        with server.ThreadingHTTPServer(address, server.OpenBexiHandler):
            pass
