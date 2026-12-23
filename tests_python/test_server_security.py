import contextlib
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


HELP_ROOT_PATHS = (
    "/markdown_viewer.html",
    "/README.md",
    "/docs/USER_GUIDE.md",
    "/docs/spacecraft/DOCKING_REPLAY.md",
    "/docs/RELEASE_NOTES.md",
    "/LICENSE.md",
    "/LICENSE",
    "/docs/THIRD_PARTY_NOTICES.md",
    "/licenses/LEGACY_MIT.txt",
    "/vendor/three/0.187.0/LICENSE",
    "/vendor/satellite.js/7.1.0/LICENSE.md",
    "/swagger.html",
    "/docs/SWAGGER.md",
)
SUPPORTED_STANDALONE_PATHS = (
    "/display_satellite.html",
    "/Earth_Stars_MilkyWay.html",
    "/SolarSystemOverview.html",
)
VENDORED_RUNTIME_PATHS = (
    "/vendor/satellite.js/7.1.0/satellite.es.js",
    "/vendor/three/0.187.0/build/three.module.js",
    "/vendor/three/0.187.0/build/three.core.js",
    "/vendor/three/0.187.0/examples/jsm/controls/OrbitControls.js",
    "/vendor/three/0.187.0/examples/jsm/renderers/CSS2DRenderer.js",
    "/vendor/three/0.187.0/examples/jsm/loaders/GLTFLoader.js",
    "/vendor/three/0.187.0/examples/jsm/loaders/MTLLoader.js",
    "/vendor/three/0.187.0/examples/jsm/loaders/OBJLoader.js",
    "/vendor/three/0.187.0/examples/jsm/utils/BufferGeometryUtils.js",
    "/vendor/three/0.187.0/examples/jsm/utils/SkeletonUtils.js",
)
DENIED_VENDOR_PATHS = (
    "/vendor/satellite.js/7.1.0/manifest.json",
    "/vendor/satellite.js/7.1.0/unlisted.js",
    "/vendor/satellite.js/6.0.1/satellite.es.js",
    "/vendor/other/7.1.0/satellite.es.js",
    "/vendor/three/0.187.0/manifest.json",
    "/vendor/three/0.187.0/build/three.min.js",
    "/vendor/three/0.187.0/examples/jsm/loaders/FBXLoader.js",
    "/vendor/three/0.183.0/build/three.module.js",
)


@contextlib.contextmanager
def running_server(*, cors_origins=()):
    httpd = server.ThreadingHTTPServer(
        ("127.0.0.1", 0),
        server.make_handler(serve_static=True, cors_origins=tuple(cors_origins)),
    )
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    try:
        yield httpd.server_address[1]
    finally:
        httpd.shutdown()
        httpd.server_close()
        thread.join(timeout=2)


def request(port, method, path, headers=None):
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    try:
        connection.request(method, path, headers=headers or {})
        response = connection.getresponse()
        body = response.read()
        return response.status, {key.lower(): value for key, value in response.getheaders()}, body
    finally:
        connection.close()


class StaticPathPolicyTests(unittest.TestCase):
    def test_runtime_paths_are_exposed(self):
        for path in (
            "/",
            "/index.html",
            *SUPPORTED_STANDALONE_PATHS,
            *HELP_ROOT_PATHS,
            *("/" + "/".join(parts) for parts in server.STATIC_GALLERY_IMAGES),
            "/images/openbexi_earth_orbit_ex1.png",
            "/images/openbexi_earth_orbit_STARLINK.PNG",
            "/images/openbexi_earth_orbit_ONEWEB.PNG",
            "/css/style.css",
            "/data/stars/bright-stars-demo.js",
            "/icons/server_connected.svg",
            "/js/serverConnection.js",
            "/json/tle/TLE.json",
            "/json/tle/TLE.meta.json",
            "/json/gp/GP.json",
            "/json/gp/GP.meta.json",
            "/json/launches/launches.json",
            "/json/launches/launches.meta.json",
            "/json/launches/upcoming.json",
            "/json/decayed/decayed.json",
            "/json/satellites/oneweb.json",
            "/obj/ISS.glb",
            "/textures/earthmap1k.jpg",
            *VENDORED_RUNTIME_PATHS,
        ):
            with self.subTest(path=path):
                self.assertTrue(server.static_request_is_exposed(path))

    def test_sensitive_and_escaping_paths_are_blocked(self):
        for path in (
            "/.git/config",
            "/.idea/misc.xml",
            "/server.py",
            "/tools/satellite_data_tools.py",
            "/tests/runAll.js",
            "/target/classes/Example.class",
            "/ROADMAP.md",
            "/docs/engineering/THREAT_MODEL.md",
            "/docs/governance/LICENSING_TRANSITION_V2_5.md",
            "/PROMPT_History.md",
            "/SatOps.html",
            "/openbexi_Earth_Orbit_logo.png",
            "/release/version.json",
            "/json/ops/example.json",
            "/json/display_satellite_models.json",
            "/json/stars/catalog.json",
            "/images/unlisted.png",
            f"/images/v{server.APP_VERSION}/thumbs/unlisted.jpg",
            f"/images/v{server.APP_VERSION}/private.txt",
            "/js/serverConnection.js.map",
            "/data/stars/catalog.json",
            "/json/tle/TLE.json.bak-20260701",
            "/json/gp/GP.json.bak-20260820",
            "/json/launches/launches.json.bak-20260820",
            "/../outside.txt",
            "/%2e%2e/outside.txt",
            "/%252e%252e/outside.txt",
            "/node_modules/three/package.json",
            "/node_modules/three/build/three.module.js",
            "/node_modules/satellite.js/dist/satellite.min.js",
            *DENIED_VENDOR_PATHS,
        ):
            with self.subTest(path=path):
                self.assertFalse(server.static_request_is_exposed(path))

    def test_help_links_match_the_explicit_root_surface(self):
        menu_source = (server.ROOT / "js" / "SatelliteMenuLoader.js").read_text(encoding="utf-8")
        viewer_source = (server.ROOT / "markdown_viewer.html").read_text(encoding="utf-8")

        for href in (
            "markdown_viewer.html?source=README.md&amp;title=README",
            "markdown_viewer.html?source=docs/RELEASE_NOTES.md&amp;title=Releases%20History",
            'href="LICENSE.md"',
            'href="swagger.html"',
            "markdown_viewer.html?source=docs/SWAGGER.md&amp;title=Swagger%20API",
        ):
            with self.subTest(href=href):
                self.assertIn(href, menu_source)

        for source in ("README.md", "docs/USER_GUIDE.md", "docs/spacecraft/DOCKING_REPLAY.md", "docs/RELEASE_NOTES.md", "LICENSE.md", "docs/SWAGGER.md"):
            with self.subTest(source=source):
                self.assertIn(f"['{source}'", viewer_source)
        for denied_source in ("ROADMAP.md", "PROMPT_History.md", "ROADMAP.md"):
            with self.subTest(denied_source=denied_source):
                self.assertNotIn(f"['{denied_source}'", viewer_source)

    def test_user_guide_keeps_loopback_and_token_security_guidance(self):
        guide = (server.ROOT / "docs" / "USER_GUIDE.md").read_text(encoding="utf-8")
        for guidance in (
            "py server.py --host 127.0.0.1 --port 8000",
            "`--allow-public`",
            "`Authorization: Bearer ...`",
            "never place them in URLs",
            "loopback-only by default",
        ):
            with self.subTest(guidance=guidance):
                self.assertIn(guidance, guide)

    def test_only_supported_root_html_pages_are_exposed(self):
        supported = {
            "index.html",
            "gaia-standalone.html",
            "m31-standalone.html",
            "markdown_viewer.html",
            "swagger.html",
            "display_satellite.html",
            "earth_stars_milkyway.html",
            "solarsystemoverview.html",
        }
        root_html_files = tuple(
            path for path in server.ROOT.iterdir()
            if path.is_file() and path.suffix.lower() == ".html"
        )
        self.assertTrue(root_html_files)
        for path in root_html_files:
            with self.subTest(path=path.name):
                self.assertEqual(
                    server.static_request_is_exposed(f"/{path.name}"),
                    path.name.lower() in supported,
                )

    def test_gp_catalog_preference_and_data_health_metadata(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary).resolve()
            (root / "json" / "gp").mkdir(parents=True)
            (root / "json" / "launches").mkdir(parents=True)
            (root / "json" / "decayed").mkdir(parents=True)
            (root / "json" / "tle").mkdir(parents=True)
            gp_path = root / "json" / "gp" / "GP.json"
            gp_bytes = b'[{"norad_id":"100001"}]'
            gp_revision = f"sha256:{hashlib.sha256(gp_bytes).hexdigest()}"
            gp_path.write_bytes(gp_bytes)
            (root / "json" / "gp" / "GP.meta.json").write_text(json.dumps({
                "catalog_revision": gp_revision,
                "dataset_hash": gp_revision,
                "retrieval_timestamp": "2026-08-20T01:00:00Z",
                "newest_orbital_epoch": "2026-08-20T00:00:00.000Z",
                "last_reconciled_at": "2026-08-20T02:00:00Z",
                "last_status": "ok",
                "counts": {"omm": 1, "six_digit_ids": 1, "quarantined": 0},
            }), encoding="utf-8")
            (root / "json" / "launches" / "launches.meta.json").write_text(json.dumps({
                "catalog_revision": "sha256:test-launch",
                "last_status": "ok", "newest_launch_date": "2026-08-20",
            }), encoding="utf-8")
            (root / "json" / "decayed" / "decayed.meta.json").write_text(json.dumps({
                "catalog_revision": "sha256:test-decay",
                "last_status": "ok", "newest_confirmed_decay_date": "2026-08-19",
            }), encoding="utf-8")
            (root / "json" / "tle" / "TLE.meta.json").write_text(json.dumps({
                "catalog_revision": "sha256:test-tle",
                "last_reconciled_at": "2026-08-20T04:00:00Z",
                "counts": {"total": 10},
            }), encoding="utf-8")
            satcat_bytes = b"OBJECT_NAME,NORAD_CAT_ID,DECAY_DATE\r\nTEST,100001,\r\n"
            satcat_revision = f"sha256:{hashlib.sha256(satcat_bytes).hexdigest()}"
            (root / "json" / "satcat.csv").write_bytes(satcat_bytes)
            (root / "json" / "satcat.meta.json").write_text(json.dumps({
                "catalog_revision": satcat_revision,
                "dataset_hash": satcat_revision,
                "last_reconciled_at": "2026-08-20T03:00:00Z",
            }), encoding="utf-8")

            health = server._catalog_data_health(root)

            self.assertEqual(server._preferred_catalog_path(root), gp_path)
            self.assertEqual(health["catalog_revision"], gp_revision)
            self.assertEqual(health["gp_revision"], gp_revision)
            self.assertEqual(health["gp_payload_revision"], gp_revision)
            self.assertTrue(health["gp_revision_match"])
            self.assertEqual(health["launch_revision"], "sha256:test-launch")
            self.assertEqual(health["decay_revision"], "sha256:test-decay")
            self.assertEqual(health["tle_revision"], "sha256:test-tle")
            self.assertEqual(health["satcat_revision"], satcat_revision)
            self.assertEqual(health["satcat_payload_revision"], satcat_revision)
            self.assertTrue(health["satcat_revision_match"])
            components = {
                "decay_revision": "sha256:test-decay",
                "gp_revision": gp_revision,
                "launch_revision": "sha256:test-launch",
                "satcat_revision": satcat_revision,
                "tle_revision": "sha256:test-tle",
            }
            canonical = json.dumps(
                components,
                ensure_ascii=True,
                sort_keys=True,
                separators=(",", ":"),
            ).encode("utf-8")
            self.assertEqual(
                health["data_revision"],
                f"sha256:{hashlib.sha256(canonical).hexdigest()}",
            )
            self.assertEqual(health["datasets"]["gp"]["revision"], gp_revision)
            self.assertEqual(health["datasets"]["launch"]["revision"], "sha256:test-launch")
            self.assertEqual(health["datasets"]["decay"]["revision"], "sha256:test-decay")
            self.assertEqual(health["datasets"]["tle"]["revision"], "sha256:test-tle")
            self.assertEqual(health["datasets"]["satcat"]["revision"], satcat_revision)
            self.assertEqual(health["last_reconciled_at"], "2026-08-20T04:00:00Z")
            self.assertEqual(health["newest_launch_date"], "2026-08-20")
            self.assertEqual(health["newest_confirmed_decay_date"], "2026-08-19")
            self.assertEqual(health["tle_count"], 10)
            self.assertEqual(health["omm_count"], 1)
            self.assertEqual(health["six_digit_id_count"], 1)
            self.assertEqual(health["catalog_state"], "current")

    def test_data_health_fails_closed_when_gp_and_tle_are_unavailable(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary).resolve()

            unavailable = server._catalog_data_health(root)
            self.assertEqual(unavailable["catalog_state"], "unavailable")
            self.assertIsNone(unavailable["catalog_revision"])

            tle_root = root / "json" / "tle"
            tle_root.mkdir(parents=True)
            (tle_root / "TLE.json").write_text("[]", encoding="utf-8")
            self.assertEqual(server._catalog_data_health(root)["catalog_state"], "unavailable")

            (tle_root / "TLE.json").write_text('[{"norad_id":"25544"}]', encoding="utf-8")
            (tle_root / "TLE.meta.json").write_text(
                json.dumps({"counts": {"total": 1}}),
                encoding="utf-8",
            )
            fallback = server._catalog_data_health(root)
            self.assertEqual(fallback["catalog_state"], "fallback-tle")
            self.assertEqual(fallback["tle_count"], 1)

    def test_resolved_symlink_or_traversal_cannot_escape_root(self):
        self.assertIsNone(server.resolve_static_request_path("/../server.py"))
        self.assertIsNone(server.resolve_static_request_path("/%2e%2e/server.py"))


class HttpServerCapacityTests(unittest.TestCase):
    def test_second_server_cannot_share_a_live_listener(self):
        with server.ThreadingHTTPServer(("127.0.0.1", 0), server.OpenBexiHandler) as first:
            with self.assertRaises(OSError):
                with server.ThreadingHTTPServer(first.server_address, server.OpenBexiHandler):
                    self.fail("Second server bound to a live port")

    def test_loading_page_assets_skips_catalog_resolution(self):
        with running_server() as port, mock.patch.object(server.OpenBexiHandler, "_data_root") as resolve:
            for method, path in (("GET", "/index.html"), ("HEAD", "/js/animationTimer.js")):
                self.assertEqual(request(port, method, path)[0], 200)
            resolve.assert_not_called()

    def test_idle_preconnections_release_capacity_for_a_real_request(self):
        capacity = server.MAX_CONCURRENT_REQUESTS
        occupied = threading.Event()
        lock = threading.Lock()
        counts = {"active": 0, "peak": 0}
        active_timeouts = []

        class ObservedHandler(server.OpenBexiHandler):
            def handle(self):
                with lock:
                    counts["active"] += 1
                    counts["peak"] = max(counts["peak"], counts["active"])
                    if counts["active"] == capacity:
                        occupied.set()
                try:
                    super().handle()
                finally:
                    with lock:
                        counts["active"] -= 1

            def do_GET(self):
                active_timeouts.append(self.connection.gettimeout())
                self.send_response(204)
                self.end_headers()

            def log_message(self, *_):
                pass

        httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), ObservedHandler)
        worker = threading.Thread(target=httpd.serve_forever, daemon=True)
        idle = []
        connection = http.client.HTTPConnection(*httpd.server_address, timeout=5)
        worker.start()
        try:
            # Real unused TCP connections fill every slot, as browser
            # preconnections can do. A subsequent valid request must survive.
            for _ in range(capacity):
                idle.append(socket.create_connection(httpd.server_address, timeout=5))
            self.assertTrue(occupied.wait(5), "idle connections did not occupy all slots")
            connection.request("GET", "/api/health")
            response = connection.getresponse()
            self.assertEqual(response.status, 204)
            response.read()
            self.assertEqual(active_timeouts, [server.REQUEST_SOCKET_TIMEOUT_SECONDS])
            self.assertEqual(counts["peak"], capacity)
        finally:
            connection.close()
            for connection in idle:
                connection.close()
            httpd.shutdown()
            httpd.server_close()
            worker.join(5)
        self.assertFalse(worker.is_alive())

    def test_disconnected_status_client_does_not_receive_a_second_error_response(self):
        for error in (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            with self.subTest(error=error.__name__):
                handler = object.__new__(server.OpenBexiHandler)
                handler.path = "/api/data-update-status"
                handler.headers = {}
                handler.command = "GET"
                handler.server = mock.Mock(server_port=8000)
                handler.v21_router = None
                handler.data_root_resolver = None
                handler._send_json = mock.Mock(side_effect=error("client disconnected"))
                handler.send_error = mock.Mock()
                handler.log_error = mock.Mock()
                with (
                    mock.patch.object(server, "_data_update_status_snapshot", return_value={"state": "checking"}),
                    mock.patch.object(server.SimpleHTTPRequestHandler, "handle", side_effect=lambda: handler._handle_api(head_only=False)),
                ):
                    handler.handle()
                self.assertTrue(handler.close_connection)
                handler._send_json.assert_called_once()
                handler.send_error.assert_not_called()
                handler.log_error.assert_not_called()

    def test_real_resource_errors_still_return_500(self):
        handler = object.__new__(server.OpenBexiHandler)
        handler.path = "/api/data-update-status"
        handler.headers = {}
        handler.command = "GET"
        handler.server = mock.Mock(server_port=8000)
        handler.v21_router = None
        handler.data_root_resolver = None
        handler.send_error = mock.Mock()
        handler.log_error = mock.Mock()
        with mock.patch.object(server, "DATA_STATUS_HTTP_CACHE", {}), \
             mock.patch.object(server, "_data_update_status_snapshot", side_effect=PermissionError("unreadable metadata")):
            self.assertTrue(handler._handle_api(head_only=False))
        handler.send_error.assert_called_once_with(500, "Unable to read the requested API resource")

    def test_v1_disconnect_is_not_reclassified_as_an_internal_error(self):
        router = server.V21HttpRouter(mock.Mock())
        handler = mock.Mock(path="/api/v1/capabilities")
        with mock.patch.object(router, "_route", side_effect=ConnectionAbortedError("client disconnected")):
            with self.assertRaises(ConnectionAbortedError):
                router.handle(handler, method="GET")
        handler.log_error.assert_not_called()
        handler.send_response.assert_not_called()

    class FakeRequest:
        def __init__(self):
            self.closed = False

        def close(self):
            self.closed = True

    def test_request_slots_reject_excess_and_release_on_failures(self):
        httpd = object.__new__(server.ThreadingHTTPServer)
        httpd._request_slots = threading.BoundedSemaphore(2)
        requests = [self.FakeRequest() for _ in range(3)]
        accepted = []
        with mock.patch.object(
            server._ThreadingHTTPServer,
            "process_request",
            side_effect=lambda request, address: accepted.append((request, address)),
        ), mock.patch.object(server, "REQUEST_ADMISSION_TIMEOUT_SECONDS", 0.01):
            for index, request in enumerate(requests):
                httpd.process_request(request, ("127.0.0.1", index))
        self.assertEqual(len(accepted), 2)
        self.assertFalse(requests[0].closed)
        self.assertFalse(requests[1].closed)
        self.assertTrue(requests[2].closed)

        httpd._request_slots.release()
        httpd._request_slots.release()
        with mock.patch.object(
            server._ThreadingHTTPServer,
            "process_request",
            side_effect=RuntimeError("thread start failed"),
        ):
            with self.assertRaisesRegex(RuntimeError, "thread start failed"):
                httpd.process_request(self.FakeRequest(), ("127.0.0.1", 4))
        self.assertTrue(httpd._request_slots.acquire(blocking=False))
        httpd._request_slots.release()

    def test_request_burst_waits_for_a_slot_without_starting_extra_handlers(self):
        httpd = object.__new__(server.ThreadingHTTPServer)
        httpd._request_slots = threading.BoundedSemaphore(1)
        httpd._request_slots.acquire()
        waiting, accepted = threading.Event(), threading.Event()
        request = self.FakeRequest()
        original_acquire = httpd._request_slots.acquire

        def observe_acquire(*args, **kwargs):
            waiting.set()
            return original_acquire(*args, **kwargs)

        with mock.patch.object(httpd._request_slots, "acquire", side_effect=observe_acquire), \
             mock.patch.object(server._ThreadingHTTPServer, "process_request", side_effect=lambda *_: accepted.set()):
            worker = threading.Thread(target=httpd.process_request, args=(request, ("127.0.0.1", 1)))
            worker.start()
            try:
                self.assertTrue(waiting.wait(1))
                self.assertFalse(accepted.is_set())
            finally:
                httpd._request_slots.release()
                worker.join(3)
            self.assertFalse(worker.is_alive())
            self.assertTrue(accepted.is_set())
            self.assertFalse(request.closed)
            httpd._request_slots.release()

        self.assertTrue(httpd._request_slots.acquire(blocking=False))
        with mock.patch.object(
            server._ThreadingHTTPServer,
            "process_request_thread",
            side_effect=RuntimeError("handler failed"),
        ):
            with self.assertRaisesRegex(RuntimeError, "handler failed"):
                httpd.process_request_thread(self.FakeRequest(), ("127.0.0.1", 5))
        self.assertTrue(httpd._request_slots.acquire(blocking=False))
        httpd._request_slots.release()


class CorsPolicyTests(unittest.TestCase):
    def test_loopback_origins_are_allowed_by_default(self):
        self.assertTrue(server.cors_origin_is_allowed("http://127.0.0.1:9000"))
        self.assertTrue(server.cors_origin_is_allowed("http://localhost:63342"))
        self.assertTrue(server.cors_origin_is_allowed("https://[::1]:8443"))
        self.assertFalse(server.cors_origin_is_allowed("https://127.example.test"))
        self.assertFalse(server.cors_origin_is_allowed("http://user@127.0.0.1"))
        self.assertFalse(server.cors_origin_is_allowed("http://["))

    def test_remote_origins_require_explicit_configuration(self):
        self.assertFalse(server.cors_origin_is_allowed("https://example.test"))
        self.assertTrue(
            server.cors_origin_is_allowed(
                "https://example.test",
                ("https://example.test",),
            )
        )
        self.assertTrue(server.cors_origin_is_allowed("https://example.test", ("*",)))

    def test_untrusted_host_header_uses_safe_fallback(self):
        self.assertEqual(server.safe_request_host("bad host/header", 8123), "127.0.0.1:8123")
        self.assertEqual(server.safe_request_host("localhost:8123", 8123), "localhost:8123")


class HttpSecurityIntegrationTests(unittest.TestCase):
    def test_gp_metadata_status_revisions_and_openapi_route(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary).resolve()
            (root / "json" / "gp").mkdir(parents=True)
            (root / "json" / "launches").mkdir(parents=True)
            (root / "json" / "decayed").mkdir(parents=True)
            gp_metadata = {
                "schema_version": "2.2.0",
                "catalog_revision": "sha256:http-gp",
                "source_format": "CCSDS_OMM_JSON",
            }
            gp_bytes = json.dumps(gp_metadata, separators=(",", ":")).encode("utf-8")
            (root / "json" / "gp" / "GP.meta.json").write_bytes(gp_bytes)
            (root / "json" / "launches" / "launches.meta.json").write_text(
                json.dumps({"catalog_revision": "sha256:http-launch", "last_status": "ok"}),
                encoding="utf-8",
            )
            (root / "json" / "decayed" / "decayed.meta.json").write_text(
                json.dumps({"catalog_revision": "sha256:http-decay", "last_status": "ok"}),
                encoding="utf-8",
            )

            with mock.patch.object(server, "ROOT", root):
                with running_server() as port:
                    status, headers, body = request(port, "GET", "/api/gp-metadata")
                    self.assertEqual(status, 200)
                    self.assertEqual(body, gp_bytes)
                    self.assertEqual(headers["content-type"], "application/json; charset=utf-8")
                    self.assertEqual(headers["cache-control"], "no-store")
                    self.assertIn("etag", headers)

                    head_status, head_headers, head_body = request(port, "HEAD", "/api/gp-metadata")
                    self.assertEqual(head_status, 200)
                    self.assertEqual(head_headers["etag"], headers["etag"])
                    self.assertEqual(head_body, b"")

                    status, _, body = request(port, "GET", "/api/data-update-status")
                    self.assertEqual(status, 200)
                    update_status = json.loads(body)
                    self.assertEqual(update_status["catalog_revision"], "sha256:http-gp")
                    self.assertEqual(update_status["gp_revision"], "sha256:http-gp")
                    self.assertEqual(update_status["launch_revision"], "sha256:http-launch")
                    self.assertEqual(update_status["decay_revision"], "sha256:http-decay")
                    self.assertRegex(update_status["data_revision"], r"^sha256:[a-f0-9]{64}$")

                    status, _, body = request(port, "GET", "/openapi.json")
                    self.assertEqual(status, 200)
                    openapi = json.loads(body)
                    self.assertIn("/api/gp-metadata", openapi["paths"])

    def test_health_response_has_security_headers_and_etag(self):
        with running_server() as port:
            status, headers, body = request(port, "GET", "/api/health")
            self.assertEqual(status, 200)
            self.assertIn(b'"status":"ok"', body)
            self.assertEqual(headers["content-type"], "application/json; charset=utf-8")
            self.assertEqual(headers["cache-control"], "no-store")
            self.assertEqual(headers["x-content-type-options"], "nosniff")
            self.assertEqual(headers["x-frame-options"], "SAMEORIGIN")
            self.assertEqual(headers["referrer-policy"], "no-referrer")
            self.assertIn("etag", headers)
            self.assertNotIn("access-control-allow-origin", headers)

            second_status, second_headers, second_body = request(
                port,
                "GET",
                "/api/health",
                {"If-None-Match": headers["etag"]},
            )
            self.assertEqual(second_status, 304)
            self.assertEqual(second_headers["etag"], headers["etag"])
            self.assertEqual(second_body, b"")

    def test_static_files_work_but_repository_internals_do_not(self):
        with running_server() as port:
            status, headers, _ = request(port, "HEAD", "/index.html")
            self.assertEqual(status, 200)
            self.assertTrue(headers["content-type"].startswith("text/html"))
            self.assertEqual(headers["cache-control"], "no-cache")

            for path in (
                "/.git/config",
                "/server.py",
                "/tools/",
                "/js/",
                "/ROADMAP.md",
                "/ROADMAP.md",
                "/PROMPT_History.md",
                "/SatOps.html",
                "/ISS.html",
                "/starlink_v2_glb_exporter.html",
                "/release/version.json",
                "/json/ops/",
                "/json/ops/example.json",
                "/json/tle/TLE.json.bak-20260701",
                *DENIED_VENDOR_PATHS,
            ):
                with self.subTest(path=path):
                    blocked_status, _, _ = request(port, "GET", path)
                    self.assertEqual(blocked_status, 404)

            for path in (
                "/css/style.css",
                "/js/serverConnection.js",
                "/json/tle/TLE.json",
                *SUPPORTED_STANDALONE_PATHS,
                *HELP_ROOT_PATHS,
                *VENDORED_RUNTIME_PATHS,
            ):
                with self.subTest(path=path):
                    exposed_status, _, _ = request(port, "HEAD", path)
                    self.assertEqual(exposed_status, 200)

    def test_markdown_viewer_does_not_expose_unapproved_sources(self):
        with running_server() as port:
            viewer_status, _, viewer_body = request(
                port,
                "GET",
                "/markdown_viewer.html?source=ROADMAP.md&title=Denied",
            )
            self.assertEqual(viewer_status, 200)
            self.assertIn(b"ALLOWED_MARKDOWN_SOURCES", viewer_body)
            self.assertNotIn(b"['ROADMAP.md'", viewer_body)

            for path in ("/ROADMAP.md", "/PROMPT_History.md", "/ROADMAP.md"):
                with self.subTest(path=path):
                    denied_status, _, _ = request(port, "GET", path)
                    self.assertEqual(denied_status, 404)

    def test_loopback_preflight_is_reflected_and_remote_preflight_is_denied(self):
        with running_server() as port:
            local_origin = "http://localhost:63342"
            status, headers, _ = request(
                port,
                "OPTIONS",
                "/api/health",
                {"Origin": local_origin},
            )
            self.assertEqual(status, 204)
            self.assertEqual(headers["access-control-allow-origin"], local_origin)
            self.assertIn("Origin", headers["vary"])

            status, headers, _ = request(
                port,
                "OPTIONS",
                "/api/health",
                {"Origin": "https://example.test"},
            )
            self.assertEqual(status, 403)
            self.assertNotIn("access-control-allow-origin", headers)

    def test_explicit_remote_origin_is_supported(self):
        origin = "https://example.test"
        with running_server(cors_origins=(origin,)) as port:
            status, headers, body = request(
                port,
                "GET",
                "/api/version",
                {"Origin": origin},
            )
            self.assertEqual(status, 200)
            self.assertEqual(headers["access-control-allow-origin"], origin)
            payload = json.loads(body)
            self.assertEqual(payload["app_version"], server.RELEASE_METADATA["version"])
            self.assertEqual(payload["api_version"], server.API_V1_VERSION)
            self.assertEqual(payload["release_date"], server.RELEASE_METADATA["releasedAt"])
            self.assertEqual(payload["candidate_date"], server.RELEASE_METADATA["candidateAt"])
            self.assertEqual(payload["publication_state"], server.RELEASE_METADATA["publicationState"])
            self.assertEqual(payload["release_channel"], server.RELEASE_METADATA["channel"])
            self.assertEqual(payload["maturity"], "experimental")
            self.assertEqual(payload["safety_class"], "non-operational")


if __name__ == "__main__":
    unittest.main()
