"""Bounded JPL Horizons requests shared by the orbit viewer and its snapshot builder."""
import csv
import json
import math
import re
import time
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from threading import Lock
from urllib.parse import parse_qs, urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DIRECTORY = ROOT / "data/ephemeris/observatories"
CATALOG = json.loads((DIRECTORY / "catalog.json").read_text("utf8"))
MISSIONS = {row["id"]: row for row in CATALOG["telescopes"]}
HORIZONS = "https://ssd.jpl.nasa.gov/api/horizons.api"
DESIGNATION = re.compile(r"(?:[1-9]\d{0,4}[PDI](?:-[A-Z]{1,2})?|[CPDXI]/(?:1[0-9]{3}|20[0-9]{2}) [A-HJ-Y][1-9]\d{0,2}(?:-[A-Z]{1,2})?)")
JPL_LOCK = Lock()


class NoCoverage(ValueError):
    """The requested identity or date is outside the published solution."""


def utc(value):
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return int((parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)).timestamp())


def iso(seconds):
    return datetime.fromtimestamp(seconds, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def command(des):
    if not DESIGNATION.fullmatch(des):
        raise ValueError("Enter an exact comet designation such as 12P or C/2023 A3.")
    return "DES=" + des + ";CAP;" + ("" if "-" in des else "NOFRAG;")


def horizons(params):
    url = HORIZONS + "?" + urlencode({"format": "json", **params})
    request = Request(url, headers={"User-Agent": "OpenBEXI-Earth-Orbit/observatories"})
    with JPL_LOCK, urlopen(request, timeout=14) as response:
        raw = response.read(524289)
    if len(raw) > 524288:
        raise ValueError("Catalogue response exceeded the size limit.")
    doc = json.loads(raw)
    return doc.get("result", doc.get("error", ""))


@lru_cache(maxsize=128)
def identify(des):
    raw = horizons({"COMMAND": "'" + command(des) + "'", "MAKE_EPHEM": "NO"})
    title = re.search(r"^JPL/HORIZONS\s+([^\n]+?)\s{2,}\d{4}-", raw, re.M)
    if not title or not re.search(r"(?<![A-Z0-9])" + re.escape(des) + r"(?=[/\s)]|$)", title[1], re.I):
        raise NoCoverage("No unique comet matched this designation.")
    return {"id": des, "name": title[1].strip()}


@lru_cache(maxsize=128)
def vectors(target, center, start, stop, step, revision):
    args = {"COMMAND": "'" + target + "'", "CENTER": "'500@" + center + "'",
            "START_TIME": "'" + iso(start)[:19].replace("T", " ") + "'",
            "STOP_TIME": "'" + iso(stop)[:19].replace("T", " ") + "'",
            "STEP_SIZE": "'" + str(step // 60) + "m'", "EPHEM_TYPE": "VECTORS",
            "VEC_TABLE": "2", "CSV_FORMAT": "YES", "OUT_UNITS": "KM-S", "TIME_TYPE": "UT",
            "REF_PLANE": "FRAME" if center == "399" else "ECLIPTIC",
            "REF_SYSTEM": "ICRF", "VEC_CORR": "NONE", "OBJ_DATA": "NO"}
    result = horizons(args)
    before, separator, tail = result.partition("$$SOE")
    if not separator or "$$EOE" not in tail:
        raise NoCoverage("JPL has no trajectory covering this interval.")
    identity = re.search(r"^Target body name:[ \t]*(.+?)(?:\s+\{source:|$)", before, re.M)
    if target.startswith("DES="):
        designation = target[4:].split(";")[0]
        matches = identity and re.search(r"(?<![A-Z0-9])" + re.escape(designation) + r"(?=[/\s)]|$)", identity[1], re.I)
    else:
        matches = identity and "(" + target + ")" in identity[1]
    if not matches:
        raise NoCoverage("JPL returned a different target.")
    rows = []
    for row in csv.reader(tail.split("$$EOE")[0].strip().splitlines(), skipinitialspace=True):
        stamp = round((float(row[0]) - 2440587.5) * 86400)
        values = [round(float(value), 8) for value in row[2:8]]
        if len(values) != 6 or not all(map(math.isfinite, values)) or abs(stamp - (start + len(rows)*step)) > 1:
            raise ValueError("Unexpected Horizons vector grid.")
        rows.append(values)
    if not 2 <= len(rows) <= 241 or start + (len(rows)-1)*step > stop+1:
        raise ValueError("Unexpected Horizons coverage.")
    return rows


def interval(mission, stamp):
    first = utc(mission.get("launch", "1900-01-01"))
    last = utc(mission.get("ended", "2101-01-01"))
    frame = mission.get("frame", "sun")
    for date in mission.get("l2", []):
        boundary = utc(date)
        if stamp < boundary:
            last = min(last, boundary)
            break
        first = boundary
        frame = "l2" if frame == "sun" else "sun"
    if not first <= stamp < last:
        raise NoCoverage("Outside the spacecraft flight dates.")
    if frame == "earth":
        span = max(3*3600, math.ceil(mission.get("periodDays", 0)*86400*1.10))
        step = max(60, math.ceil(span/216/60)*60)
    else:
        span, step = 240*86400, 2*86400
    # Anchor the grid to a phase boundary if a regular interval crosses it.
    # The boundary sample closes the previous arc and opens the next one.
    step = max(60, min(step, (last-first)//60*60))
    steps = min(span//step, (last-first)//step, 240)
    start = max(first, (stamp//step - steps//2)*step)
    stop = min(last, start + steps*step)
    if stop == last:
        start = last - steps*step
    return frame, start, stop, step


def trajectory(key, stamp, revision=None):
    mission = MISSIONS.get(key)
    if mission is None:
        mission = {"target": command(key), "frame": "sun"}
    if not mission.get("target"):
        raise NoCoverage("This spacecraft uses published Earth-orbit elements.")
    frame, start, stop, step = interval(mission, stamp)
    center = "399" if frame == "earth" else "10"
    revision = revision if revision is not None else int(time.time()//21600)
    def sample(target):
        return vectors(target, center, start, stop, step, revision)
    obj = sample(mission["target"])
    data = {"id": key, "frame": frame, "start": start, "step": step, "object": obj,
            "source": "NASA/JPL Horizons", "plane": "ICRF equatorial" if frame == "earth" else "J2000 ecliptic"}
    if frame != "earth":
        data["earth"] = sample("399")
    if frame == "l2":
        data["l2"] = sample("32")
    return data


def serve(handler, query):
    if handler.command != "GET":
        handler.send_error(405)
        return
    try:
        fields = parse_qs(query, strict_parsing=True, max_num_fields=2)
        if any(len(v) != 1 for v in fields.values()):
            raise ValueError("Duplicate parameter.")
        if set(fields) == {"designation"}:
            data = identify(fields["designation"][0].strip().upper())
        elif set(fields) == {"id", "at"} and re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", fields["at"][0]):
            stamp = utc(fields["at"][0])
            if not utc("1900-01-01") <= stamp < utc("2101-01-01"):
                raise ValueError("Date outside supported limits.")
            data = trajectory(fields["id"][0], stamp)
        else:
            raise ValueError("Expected designation, or id and UTC date.")
        status = 200
    except NoCoverage as exc:
        status, data = 404, {"error": str(exc)}
    except ValueError as exc:
        status, data = 400, {"error": str(exc)}
    except (OSError, TimeoutError):
        status, data = 503, {"error": "JPL is temporarily unavailable."}
    handler._send_bytes(json.dumps(data, separators=(",", ":")).encode(), status=status,
                        content_type="application/json; charset=utf-8")
