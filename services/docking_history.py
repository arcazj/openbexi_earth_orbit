"""Append-only ephemeris samples for educational rendezvous playback."""
import hashlib
import json
import logging
import math
import re
import sqlite3
import threading
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path

from tools.satellite_data_tools import (
    canonicalize_omm_record, normalize_omm_epoch, omm_to_tle, tle_checksum_is_valid,
    tle_epoch_datetime, validate_tle_pair,
)

TARGETS = {"28358": "2004-022A", "46113": "2020-056B"}
BUNDLE = Path("json/servicing/history.json")


def digest(payload):
    raw = json.dumps(payload, sort_keys=True, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(raw.encode()).hexdigest()


def sample(number, retrieved, source, kind, data):
    """Only include whitelisted, publishable fields. Never forward a provider response."""
    if number not in TARGETS:
        raise ValueError("Unexpected spacecraft")
    received = normalize_omm_epoch(retrieved)
    if kind == "OMM":
        data = canonicalize_omm_record(data)
        if str(data["NORAD_CAT_ID"]) != number or data["OBJECT_ID"] != TARGETS[number]:
            raise ValueError("OMM identity mismatch")
        epoch = data["EPOCH"]
    elif kind == "TLE":
        a, b = data
        if not (validate_tle_pair(a, b) and len(a) == len(b) == 69 and a[2:7] == number
                and tle_checksum_is_valid(a) and tle_checksum_is_valid(b) and tle_epoch_datetime(a)):
            raise ValueError("Invalid TLE")
        epoch = normalize_omm_epoch(tle_epoch_datetime(a).isoformat())
    elif kind == "OEM":
        epoch, *vector = data
        epoch = normalize_omm_epoch(epoch)
        if (len(vector) != 6 or not all(math.isfinite(v) for v in vector)
                or not 38000 < math.hypot(*vector[:3]) < 46000 or not 2 < math.hypot(*vector[3:]) < 4):
            raise ValueError("Unexpected GEO state vector")
        data = [epoch, *vector]
    else:
        raise ValueError("Unexpected record format")
    identity = {"id": number, "kind": kind, "data": data, "epoch": epoch, "frame": "TEME", "scale": "UTC"}
    return dict(identity, retrieved=received, source=source, sha256=digest(identity))


def matching_lines(lines, other):
    # Canonical GP epochs are truncated to milliseconds. A published TLE
    # can retain one extra fractional-day digit and a different checksum.
    a, b = lines
    c, d = other
    return (b == d and a[:18] == c[:18] and a[32:68] == c[32:68]
            and abs(tle_epoch_datetime(a) - tle_epoch_datetime(c)) <= timedelta(milliseconds=1))


def compatibility_samples(records):
    """Use a published TLE in preference to re-encoding the same orbit."""
    records = list(records)
    native = [r["data"] for r in records if r["kind"] == "TLE" and r.get("captures")]
    for row in records:
        if row["kind"] != "OMM":
            continue
        a, b = omm_to_tle(row["data"])
        if any(matching_lines((a, b), other) for other in native):
            continue
        yield sample(row["id"], row["retrieved"], "TLE derived from " + row["source"], "TLE", [a, b])


def oem_samples(path):
    """Read opt-in, public CCSDS OEM KVN segments in TEME, UTC, km and km/s."""
    stamp = datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).isoformat()
    ids = {v: k for k, v in TARGETS.items()}
    meta, rows, segment = {}, [], False
    file_hash = hashlib.sha256(path.read_bytes()).hexdigest()
    index = 0
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("COMMENT"):
            continue
        if line == "META_START":
            meta, segment = {}, False
            index += 1
        elif line == "META_STOP":
            if (meta.get("CENTER_NAME"), meta.get("REF_FRAME"), meta.get("TIME_SYSTEM")) != ("EARTH", "TEME", "UTC"):
                raise ValueError("Unsupported frame or time system")
            number = ids[meta["OBJECT_ID"]]
            segment = True
        elif "=" in line:
            key, value = line.split("=", 1)
            meta[key.strip()] = value.strip()
        elif segment:
            epoch, *values = line.split()
            row = sample(number, stamp, "Public operator OEM", "OEM", [epoch, *map(float, values)])
            if rows and rows[-1]["segment"] == f"{file_hash}:{index}" and row["epoch"] <= rows[-1]["epoch"]:
                raise ValueError("Operator states must be chronological within each segment")
            row["segment"] = f"{file_hash}:{index}"
            rows.append(row)
        else:
            raise ValueError("Missing OEM metadata")
    return rows


def snapshot(records):
    unique = {}
    for row in records:
        key = row["sha256"]
        if key not in unique or row["retrieved"] < unique[key]["retrieved"]:
            unique[key] = row
    rows = sorted(unique.values(), key=lambda r: (r["retrieved"], r["epoch"], r["id"], r["sha256"]))
    return {"schema": 1, "revision": digest(rows), "records": rows}


def bundled(path):
    package = json.loads(path.read_text(encoding="utf-8"))
    if package["schema"] != 1 or package["revision"] != digest(package["records"]):
        raise ValueError("Archive integrity check failed")
    for row in package["records"]:
        if row["kind"] not in ("OMM", "TLE"):
            raise ValueError("Invalid archive format")
        expected = sample(row["id"], row["retrieved"], row["source"], row["kind"], row["data"])
        # Dated, immutable public snapshots can contain an unchanged orbit.
        # Keep the capture times separate from the element hash and epoch.
        if "captures" in row:
            previous = ""
            for capture in row["captures"]:
                stamp = normalize_omm_epoch(capture["at"])
                if (set(capture) != {"at", "url"} or stamp != capture["at"] or stamp <= previous
                        or not re.fullmatch(r"https://github\.com/[\w.-]+/[\w.-]+/blob/[0-9a-f]{40}/[\w./-]+",
                                            capture["url"])):
                    raise ValueError("Invalid archive capture")
                previous = stamp
            expected["captures"] = row["captures"]
        if row != expected:
            raise ValueError("Invalid archive entry")
    return package["records"]


class DockingHistory:
    """Share lookup throttles and cache with the selected-spacecraft API."""

    def __init__(self, runtime, root, reader, selection, *, tolerate_invalid_bundle=False):
        self.root, self.reader, self.selection = root, reader, selection
        self.database = runtime / "docking-history.sqlite3"
        self.oem = runtime / "public-docking.oem"
        self.stop = threading.Event()
        self.thread = threading.Thread(target=self._run, name="docking-history", daemon=True)
        try:
            self.public = bundled(root / BUNDLE)
        except FileNotFoundError:
            logging.warning("Docking history bundle missing at %s. Using the local SQLite archive.", root / BUNDLE)
            self.public = []
        except (ValueError, KeyError, TypeError, IndexError, AttributeError, OverflowError, OSError):
            if not tolerate_invalid_bundle:
                raise
            logging.warning("Rejected invalid docking history bundle. Using the local SQLite archive.")
            self.public = []
        self.save(self.public)

    def save(self, rows):
        with closing(sqlite3.connect(self.database, timeout=10)) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS samples (sha TEXT PRIMARY KEY, payload TEXT NOT NULL)")
            db.executemany("INSERT OR IGNORE INTO samples VALUES (?, ?)",
                           ((r["sha256"], json.dumps(r, allow_nan=False)) for r in rows))

    def read(self):
        with closing(sqlite3.connect(self.database, timeout=10)) as db:
            rows = [json.loads(row[0]) for row in db.execute("SELECT payload FROM samples")]
        # An older installation may already have the same hash without its
        # historical receipts. Prefer the public evidence on equal dates.
        # Existing installations can also contain samples of retired replay targets.
        return snapshot([*self.public, *(r for r in rows if r.get("id") in TARGETS)])

    def check(self):
        root = self.reader()
        folder = root / "json/gp"
        try:
            stamp = json.loads((folder / "GP.meta.json").read_text(encoding="utf-8"))["retrieval_timestamp"]
            records = {str(r["norad_id"]): r["element_set"] for r in
                       json.loads((folder / "GP.json").read_text(encoding="utf-8")) if str(r["norad_id"]) in TARGETS}
        except (ValueError, KeyError, TypeError, OSError):
            logging.warning("GP snapshot unavailable. Checking individual and TLE sources.")
            records = {}
        for number in TARGETS:
            if self.stop.is_set():
                break
            try:
                local = records.get(number)
                if local:
                    catalog_row = sample(number, stamp, "CelesTrak GP", "OMM", local["omm"])
                    self.save([catalog_row])
                    self.save(compatibility_samples([catalog_row]))
                detail = self.selection.lookup({"norad_id": number, "scope": "current", "element_set": local})
                best = detail["element_set"]
                if best and (not local or best["epoch"] != local["epoch"]):
                    stamp_s = datetime.fromtimestamp(detail.get("checked_at") or datetime.now().timestamp(),
                                                     timezone.utc).isoformat()
                    remote = sample(number, stamp_s, "CelesTrak CATNR", "OMM", best["omm"])
                    self.save([remote])
                    self.save(compatibility_samples([remote]))
            except (ValueError, KeyError, TypeError, RuntimeError, OSError) as exc:
                logging.warning("Retaining prior docking elements for %s (%s)", number, type(exc).__name__)
        # The compatibility catalog can contain a different epoch from the GP
        # feed. Save both, independently of network availability or success.
        tle = root / "json/tle"
        if (tle / "TLE.json").is_file():
            try:
                fetched = json.loads((tle / "TLE.meta.json").read_text(encoding="utf-8"))["fetched_at"]
                for line in json.loads((tle / "TLE.json").read_text(encoding="utf-8")):
                    number = str(line.get("norad_id"))
                    if number not in TARGETS:
                        continue
                    try:
                        data = [line["tle_line1"], line["tle_line2"]]
                        row = sample(number, fetched, "Compatibility TLE", "TLE", data)
                        local = records.get(number)
                        # Comparing timestamps alone fails at TLE's fractional-day rounding.
                        if local and list(omm_to_tle(local["omm"])) == data:
                            row = sample(number, stamp, "TLE derived from CelesTrak GP", "TLE", data)
                        self.save([row])
                    except (KeyError, TypeError, ValueError):
                        logging.warning("Skipping invalid compatibility TLE for %s", number)
            except (ValueError, KeyError, TypeError, OSError):
                logging.warning("Could not read compatibility catalog. Prior archive retained.")
        if self.oem.is_file() and not self.oem.is_symlink():
            self.save(oem_samples(self.oem))

    def _run(self):
        if self.stop.wait(5):
            return
        while not self.stop.is_set():
            try:
                self.check()
            except Exception:
                logging.exception("Docking archive retained. Retrying next hour.")
            if self.stop.wait(3600):
                break

    def close(self):
        self.stop.set()
        self.thread.join(timeout=12)
