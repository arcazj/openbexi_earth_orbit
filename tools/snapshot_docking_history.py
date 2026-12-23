"""Merge validated public samples from bundled GP releases into the static replay."""
import argparse
import json
import os
import subprocess
from pathlib import Path

from services.docking_history import BUNDLE, TARGETS, DockingHistory, bundled, compatibility_samples, sample, snapshot
from services.selected_elements import SelectedElements


def collect(root, history=False):
    releases = []
    if history:
        releases = subprocess.check_output(
            ["git", "log", "--reverse", "--format=%H", "--", "json/gp/GP.json"],
            cwd=root, text=True).splitlines()
    for release in [*releases, None]:
        def load(name):
            file = "json/gp/" + name
            if release:
                return json.loads(subprocess.check_output(["git", "show", release + ":" + file], cwd=root))
            return json.loads((root / file).read_bytes())

        meta = load("GP.meta.json")
        stamp = meta.get("retrieval_timestamp") or meta["fetched_at"]
        for row in load("GP.json"):
            number = str(row["norad_id"])
            if number in TARGETS:
                yield sample(number, stamp, "CelesTrak GP", "OMM", row["element_set"]["omm"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--git-history", action="store_true", help="Backfill earlier public releases")
    parser.add_argument("--rebuild", action="store_true", help="Regenerate the bundle for the selected mission from source catalogs")
    parser.add_argument("--refresh-pair", action="store_true", help="Check the two public CATNR records using the server cache")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    path = root / BUNDLE
    rows = bundled(path) if path.exists() and not args.rebuild else []
    if args.refresh_pair:
        runtime = root / "runtime"
        runtime.mkdir(exist_ok=True)
        archive = DockingHistory(runtime, root, lambda: root, SelectedElements(runtime))
        archive.check()
        # Only the identified public CelesTrak series may leave the cache.
        rows.extend(row for row in archive.read()["records"]
                    if row["kind"] in ("OMM", "TLE") and row["source"] in {
                        "CelesTrak CATNR", "CelesTrak GP", "Compatibility TLE",
                        "TLE derived from CelesTrak CATNR", "TLE derived from CelesTrak GP"
                    })
    rows.extend(collect(root, args.git_history))
    # Keep the native GP precision and explicitly identify its TLE representation.
    package = snapshot([*rows, *compatibility_samples(rows)])
    path.parent.mkdir(parents=True, exist_ok=True)
    pending = path.with_suffix(".tmp")
    pending.write_bytes((json.dumps(package, indent=2) + "\n").encode("utf-8"))
    bundled(pending)
    os.replace(pending, path)
    print(len(package["records"]), "samples", package["revision"])


if __name__ == "__main__":
    main()
