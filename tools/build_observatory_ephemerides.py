"""Bundle small, independently checked viewing intervals. Run with a UTC reference date."""
import argparse
import json
import math
import re
import sys
from pathlib import Path
from urllib.request import urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from services import observatory_orbits as orbit


def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")


def checked_window(key, date):
    result = orbit.trajectory(key, orbit.utc(date), revision=0)
    grid, dt = result["object"], result["step"]
    i = len(grid)//2-1
    at = result["start"] + i*dt + dt//2
    source = orbit.MISSIONS.get(key)
    target = source["target"] if source else orbit.command(key)
    center = "399" if result["frame"] == "earth" else "10"
    check = orbit.vectors(target, center, at, at+60, 60, 0)[0]
    a,b = grid[i:i+2]
    midpoint = [(a[j]+b[j])/2 + dt*(a[j+3]-b[j+3])/8 for j in range(3)]
    error = math.dist(midpoint, check[:3])
    if error > max(5, math.hypot(*check[:3])*0.0002):
        raise ValueError(f"{key}: check differs by {error:.3f} km")
    result["check"] = {"utc":orbit.iso(at), "positionKm":check[:3], "interpolationDifferenceKm":round(error,6)}
    return result


def element_window(key, lines, source):
    year, day = int(lines[0][18:20]), float(lines[0][20:32])
    epoch = orbit.utc(str(1900+year if year >= 57 else 2000+year)+"-01-01")+(day-1)*86400
    for line in lines:
        if len(line) != 69 or sum(int(ch) if ch.isdigit() else int(ch == "-") for ch in line[:68]) % 10 != int(line[68]):
            raise ValueError("Invalid archival element checksum")
    return {"id":key, "frame":"earth", "plane":"TEME", "epoch":round(epoch), "start":round(epoch)-259200,
            "end":round(epoch)+259200, "tle":lines, "source":source}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("date")
    args = parser.parse_args()
    directory = orbit.DIRECTORY / "windows"
    directory.mkdir(exist_ok=True)
    index = {}
    def save(key, data, suggested):
        start = data["start"]
        end = data["end"] if "tle" in data else start+(len(data["object"])-1)*data["step"]
        assert start <= suggested <= end
        slug = re.sub(r"[^a-z0-9]+", "-", key.lower())
        name = slug+"-"+orbit.iso(suggested)[:10]+".json"
        write(directory/name, data)
        index.setdefault(key, []).append({"file":name, "start":start, "end":end, "at":suggested, "frame":data["frame"]})
        print(key, orbit.iso(start), orbit.iso(end), flush=True)
    for item in [*orbit.MISSIONS.values(), *orbit.CATALOG["comets"]]:
        key = item["id"]
        if key == "hipparcos":
            url = "https://planet4589.org/space/elements/20100/S20169"
            with urlopen(url, timeout=20) as response:
                lines = response.read(2500000).decode().splitlines()
            i = next(i for i,line in enumerate(lines) if line.startswith("1 20169") and line[18:32]=="91068.00207960" and line[9:17].strip())
            data = element_window(key, lines[i:i+2], url)
            save(key, data, data["epoch"])
            continue
        if key == "fermi":
            published = json.loads((orbit.ROOT/"json/tle/TLE.json").read_bytes())
            row = next(row for row in published if str(row["norad_id"])=="33053")
            data = element_window(key,[row["tle_line1"],row["tle_line2"]],"CelesTrak published GP/TLE")
            save(key,data,data["epoch"])
            continue
        dates = [item["missionDate"]] if item.get("missionDate") else []
        if not item.get("ended") or orbit.utc(args.date) < orbit.utc(item["ended"]):
            dates.append(args.date)
        # Two short published windows straddle Gaia's documented disposal manoeuvre.
        if key == "gaia":
            dates.extend(["2025-03-15","2025-04-15"])
        for date in dict.fromkeys(dates):
            try:
                data = checked_window(key, date)
            except orbit.NoCoverage:
                if date == item.get("missionDate") or len(dates)==1:
                    raise
                continue
            save(key, data, orbit.utc(date))
    write(orbit.DIRECTORY/"windows.json",index)


if __name__ == "__main__":
    main()
