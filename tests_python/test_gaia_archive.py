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
                      "op=planets&host_column=hostname&identifier=HIP+123"):
            with self.subTest(query=query), self.assertRaises(ValueError):
                gaia_archive.provider_request(query)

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
