"""Serve the explorer's bounded, read-only TAP operations to same-origin browsers."""

import json
import math
import re
from socket import timeout as SocketTimeout
from email.utils import parsedate_to_datetime
from http import HTTPStatus
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode
from urllib.request import Request, urlopen


SPEC = json.loads((Path(__file__).resolve().parents[1] / "data/stars/gaia-queries.json").read_text("utf-8"))
RANGES = {"ra": (0, 360), "dec": (-90, 90), "radius": (0.00001, 6), "magnitude": (0, 21)}
MAX_BYTES = 512 * 1024


def _value(key, value):
    if key in RANGES:
        number = float(value)
        low, high = RANGES[key]
        if math.isfinite(number) and low <= number <= high:
            return str(number)
    elif key == "release" and value in SPEC["releases"]:
        return SPEC["releases"][value]
    elif key in ("columns", "source_columns"):
        columns = value.split(",")
        if len(columns) <= len(SPEC["columns"]) and all(col in SPEC["columns"] for col in columns):
            return ",".join("s." + col for col in columns) if key == "source_columns" else value
    elif key == "source_id" and re.fullmatch(r"[1-9][0-9]{0,18}", value) and int(value) < 2**63:
        return value
    elif key == "host_column" and value in ("hip_name", "hd_name", "gaia_dr3_id"):
        return value
    elif key == "identifier" and re.fullmatch(r"[A-Za-z0-9*+ ._-]{1,96}", value):
        return value
    raise ValueError(f"Invalid {key}.")


def provider_request(query):
    params = parse_qs(query, keep_blank_values=True, strict_parsing=True, max_num_fields=9)
    if any(len(values) != 1 for values in params.values()):
        raise ValueError("Duplicate parameter.")
    op = params.pop("op", [""])[0]
    operation = SPEC["operations"].get(op)
    if not operation:
        raise ValueError("Unknown catalogue operation.")
    template = operation["query"]
    endpoint = SPEC["services"][operation["service"]]
    if operation["service"] == "gaia":
        release = params.pop("release", ["dr4"])[0]
        schema = _value("release", release)
        table = schema + ".gaia_source"
        if "provider" in params:
            if params.pop("provider") != ["gavo"] or release != "dr3" or op not in ("schema", "field", "source"):
                raise ValueError("Unsupported catalogue provider for this operation.")
            endpoint = SPEC["dr3Mirror"]["url"]
            table = SPEC["dr3Mirror"]["table"]
        template = template.replace("{source_table}", table).replace("{release}", schema)
    if "order" in params:
        if params.pop("order") != ["brightness"] or "orderBy" not in operation:
            raise ValueError("Unsupported catalogue sort order.")
        template += " ORDER BY " + operation["orderBy"]
    if set(re.findall(r"\{(\w+)\}", template)) != set(params):
        raise ValueError("Unexpected catalogue parameters.")
    adql = template.format(**{key: _value(key, values[0]) for key, values in params.items()})
    fields = {"query": adql, "format": "csv"}
    if operation["service"] != "nasa":
        fields.update(REQUEST="doQuery", LANG="ADQL", MAXREC=operation["limit"])
    return endpoint + "?" + urlencode(fields)


def serve(handler, query):
    if handler.command != "GET":
        handler.send_error(HTTPStatus.METHOD_NOT_ALLOWED, "Use GET for catalogue queries.")
        return
    try:
        url = provider_request(query)
    except ValueError as error:
        handler.send_error(HTTPStatus.BAD_REQUEST, str(error))
        return
    try:
        request = Request(url, headers={"Accept": "text/csv", "User-Agent": "OpenBEXI-Earth-Orbit/Gaia-explorer"})
        mirror_field = url.partition("?")[0] == SPEC["dr3Mirror"]["url"] and parse_qs(query)["op"] == ["field"]
        timeout = SPEC["dr3Mirror"]["fieldTimeoutSeconds"] if mirror_field else 12
        with urlopen(request, timeout=timeout) as upstream:
            data = upstream.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES or data.lstrip().startswith(b"<") or not data.strip():
            raise ValueError("Unexpected TAP response.")
    except HTTPError as error:
        status = error.code if 400 <= error.code < 600 else HTTPStatus.BAD_GATEWAY
        delay = (error.headers.get("Retry-After") or "").strip() if error.headers else ""
        if delay and delay.isascii() and delay.isprintable():
            try:
                if not delay.isdecimal():
                    parsedate_to_datetime(delay)
            except (ValueError, TypeError, OverflowError):
                pass
            else:
                handler._send_bytes(b"The catalogue provider could not serve this request.", content_type="text/plain; charset=utf-8",
                                    status=status, headers={"Retry-After": delay})
                return
        handler.send_error(status, "The catalogue provider could not serve this request.")
        return
    except (OSError, URLError, ValueError) as error:
        timed_out = isinstance(getattr(error, "reason", error), (TimeoutError, SocketTimeout))
        handler.send_error(HTTPStatus.GATEWAY_TIMEOUT if timed_out else HTTPStatus.SERVICE_UNAVAILABLE,
                           "The catalogue provider is unavailable.")
        return
    handler._send_bytes(data, content_type="text/csv; charset=utf-8")
