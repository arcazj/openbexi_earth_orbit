import unittest
from http import HTTPStatus
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlparse

from services import gaia_archive


class GaiaArchiveTests(unittest.TestCase):
    def test_large_identifiers_and_only_requested_columns_reach_the_provider(self):
        query = "op=source&source_id=2835207319109249920&columns=source_id,ra,dec"
        url = urlparse(gaia_archive.provider_request(query))
        self.assertEqual(url.hostname, "gea.esac.esa.int")
        fields = parse_qs(url.query)
        self.assertEqual(fields["MAXREC"], ["1"])
        self.assertEqual(fields["query"], ["SELECT TOP 1 source_id,ra,dec FROM gaiadr4.gaia_source WHERE source_id=2835207319109249920"])

    def test_field_and_identifier_inputs_are_bounded(self):
        for query in ("op=field&columns=ra&ra=0&dec=0&radius=180&magnitude=14",
                      "op=field&columns=ra&ra=nan&dec=0&radius=1&magnitude=14",
                      "op=source&columns=*&source_id=1", "op=schema&other=1",
                      "op=schema&op=field", "op=source&columns=ra&source_id=9223372036854775808",
                      "op=planets&host_column=hostname&identifier=HIP+123",
                      "op=schema&release=dr2", "op=schema&source_table=gaia.dr3lite",
                      "op=schema&release=dr3&provider=https://example.org",
                      "op=schema&release=dr4&provider=gavo", "op=identity&identifier=HIP+123&provider=gavo",
                      "op=schema&order=brightness", "op=field&columns=ra&ra=0&dec=0&radius=1&magnitude=14&order=random",
                      "op=galaxy&release=dr3&provider=gavo&source_id=1",
                      "op=identity&identifier=HIP+123&release=dr3",
                      "op=fieldWithGalaxies&source_columns=unknown&ra=0&dec=0&radius=1&magnitude=14"):
            with self.subTest(query=query), self.assertRaises(ValueError):
                gaia_archive.provider_request(query)

    def test_dr3_discovery_and_candidate_join_use_the_same_release(self):
        url = gaia_archive.provider_request("op=schema&release=dr3")
        self.assertIn("table_name='gaiadr3.gaia_source'", parse_qs(urlparse(url).query)["query"][0])
        url = gaia_archive.provider_request(
            "op=fieldWithGalaxies&release=dr3&source_columns=source_id,ra&ra=0&dec=0&radius=1&magnitude=14&order=brightness")
        fields = parse_qs(urlparse(url).query)
        self.assertEqual(fields["MAXREC"], ["400"])
        self.assertIn("s.source_id,s.ra,g.source_id AS galaxy_candidate_id", fields["query"][0])
        self.assertIn("LEFT OUTER JOIN gaiadr3.galaxy_candidates", fields["query"][0])
        self.assertTrue(fields["query"][0].endswith("ORDER BY s.phot_g_mean_mag"))

    def test_dr3_mirror_uses_the_configured_table_and_the_same_limits(self):
        for op, arguments, limit, fragment in (
                ("schema", "", "40", "table_name='gaia.dr3lite'"),
                ("field", "&columns=ra,dec&ra=10&dec=20&radius=.45&magnitude=19&order=brightness", "400",
                 "FROM gaia.dr3lite WHERE 1=CONTAINS"),
                ("source", "&columns=source_id,ra&source_id=2835207319109249920", "1",
                 "FROM gaia.dr3lite WHERE source_id=2835207319109249920")):
            with self.subTest(op=op):
                url = urlparse(gaia_archive.provider_request(f"op={op}&release=dr3&provider=gavo{arguments}"))
                self.assertEqual((url.scheme, url.netloc, url.path), ("https", "dc.g-vo.org", "/tap/sync"))
                fields = parse_qs(url.query)
                self.assertEqual(fields["MAXREC"], [limit])
                self.assertIn(fragment, fields["query"][0])
                if op == "field":
                    self.assertTrue(fields["query"][0].endswith("ORDER BY phot_g_mean_mag"))

    @patch("services.gaia_archive.urlopen")
    def test_slow_mirror_fields_get_more_time_than_discovery(self, fetch):
        handler = MagicMock(command="GET")
        fetch.return_value.__enter__.return_value.read.return_value = b"source_id,ra,dec\n"
        gaia_archive.serve(handler, "op=schema&release=dr3&provider=gavo")
        self.assertEqual(fetch.call_args.kwargs["timeout"], 12)
        gaia_archive.serve(handler, "op=field&release=dr3&provider=gavo&ra=10&dec=20&radius=.45&magnitude=19&columns=ra,dec")
        self.assertEqual(fetch.call_args.kwargs["timeout"], gaia_archive.SPEC["dr3Mirror"]["fieldTimeoutSeconds"])

    @patch("services.gaia_archive.urlopen")
    def test_upstream_status_and_backoff_survive_the_proxy(self, fetch):
        handler = MagicMock(command="GET")
        for code in (400, 404, 502, 503, 504):
            with self.subTest(code=code):
                fetch.side_effect = HTTPError("https://example.org/", code, "failed", {}, None)
                gaia_archive.serve(handler, "op=schema")
                self.assertEqual(handler.send_error.call_args.args[0], code)
        fetch.side_effect = HTTPError("https://example.org/", 503, "busy", {"Retry-After": "30"}, None)
        gaia_archive.serve(handler, "op=schema")
        response = handler._send_bytes.call_args.kwargs
        self.assertEqual(response["status"], 503)
        self.assertEqual(response["headers"], {"Retry-After": "30"})
        fetch.side_effect = TimeoutError()
        gaia_archive.serve(handler, "op=schema")
        self.assertEqual(handler.send_error.call_args.args[0], 504)

    @patch("services.gaia_archive.urlopen")
    def test_retry_after_reaches_the_browser_for_seconds_and_http_dates(self, fetch):
        for value in ("60", "Wed, 02 Dec 2026 12:01:00 GMT"):
            with self.subTest(value=value):
                handler = MagicMock(command="GET")
                fetch.side_effect = HTTPError("https://example.org/", 429, "busy", {"Retry-After": value}, None)
                gaia_archive.serve(handler, "op=schema")
                response = handler._send_bytes.call_args.kwargs
                self.assertEqual(response["status"], HTTPStatus.TOO_MANY_REQUESTS)
                self.assertEqual(response["headers"], {"Retry-After": value})

    @patch("services.gaia_archive.urlopen")
    def test_busy_and_truncated_service_responses(self, fetch):
        handler = MagicMock(command="GET")
        fetch.side_effect = HTTPError("https://example.org/", 429, "busy", {}, None)
        gaia_archive.serve(handler, "op=schema")
        self.assertEqual(handler.send_error.call_args.args[0], HTTPStatus.TOO_MANY_REQUESTS)
        fetch.side_effect = None
        response = fetch.return_value.__enter__.return_value
        response.read.return_value = b"x" * (gaia_archive.MAX_BYTES + 1)
        gaia_archive.serve(handler, "op=schema")
        response.read.assert_called_with(gaia_archive.MAX_BYTES + 1)
        self.assertEqual(handler.send_error.call_args.args[0], HTTPStatus.SERVICE_UNAVAILABLE)
        handler._send_bytes.assert_not_called()
