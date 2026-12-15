"""Build optional mission details from a local copy of GCAT's public TSV tables."""

import argparse
import json
import re
from datetime import datetime
from pathlib import Path

if __package__:
    from .import_spacecraft_facts import ROOT, catalog_text, tsv_rows
else:
    from import_spacecraft_facts import ROOT, catalog_text, tsv_rows


# GCAT payload categories, https://planet4589.org/space/gcat/web/cat/pcols.html
CATEGORIES = {
    "AST": "Astronomy", "BIO": "Life sciences", "CAL": "Calibration",
    "COM": "Communications", "EDU": "Education", "EOSCI": "Earth science",
    "GEOD": "Geodesy", "IMG": "Optical imaging", "IMG-R": "Radar imaging",
    "INF": "Space infrastructure", "MET": "Weather imaging",
    "MET-RO": "Weather observation by radio occultation", "MGRAV": "Microgravity research",
    "NAV": "Navigation, positioning and timing", "PLAN": "Deep space exploration",
    "SCI": "Scientific research", "SS": "Human spaceflight", "TECH": "Technology and training",
}


def family_reference(page, **values):
    return {"source_name": "Gunter’s Space Page", "source_url": f"https://space.skyrocket.de/doc_sdat/{page}.htm",
            "power_system": "Solar arrays and batteries", **values}


# Only specifications shared by members of these documented programs belong here.
FAMILIES = {
    "Starlink 1.0": family_reference("starlink-v1-0", operator="SpaceX"),
    "Starlink 1.5": family_reference("starlink-v1-5", operator="SpaceX"),
    "Starlink 2M": family_reference("starlink-v2-mini", operator="SpaceX"),
    "OneWeb": family_reference("oneweb", operator="OneWeb", planned_lifetime="At least 7 years"),
    "Iridium Next": family_reference("iridium-next", operator="Iridium Communications Inc.",
                                     planned_lifetime="15 years (10-year design life)"),
    "Galileo FOC": family_reference("galileo-foc", planned_lifetime="At least 12 years"),
    "Sentinel-2": {"source_name": "Copernicus Sentinel-2 mission",
                   "source_url": "https://sentiwiki.copernicus.eu/web/s2-mission", "planned_lifetime": "7.25 years"},
    "Landsat 8": family_reference("landsat-8", planned_lifetime="7 years (5-year design life)"),
}


def program(row, bus):
    name = row["Program"]
    if name in ("OneWeb", "Iridium Next"):
        return name
    if name == "Galileo" and bus == "Galileo FOC":
        return bus
    if name == "Sentinel" and bus == "Sentinel-2":
        return bus
    if name == "LDCM" and row["Piece"] == "2013-008A":
        return "Landsat 8"
    for version in ("Starlink 1.0", "Starlink 1.5", "Starlink 2M"):
        if name.startswith(version):
            return version
    return None


def mission_type(category):
    labels = []
    for code in category.rstrip("*").split("/"):
        label = CATEGORIES.get(code.rstrip("?"))
        if not label:
            return None
        labels.append(label + (" (uncertain)" if code.endswith("?") else ""))
    return " / ".join(labels)


def identity(row):
    match = re.fullmatch(r"S(\d+)", row["JCAT"])
    if match and re.fullmatch(r"\d{4}-\d{3}[A-Z]+", row["Piece"]):
        return str(int(match[1])), row["Piece"]
    return None, None


def build_missions(directory):
    missions, types, geostationary = {}, {}, {}
    facts = json.loads((ROOT / "data/spacecraft-facts.json").read_bytes())
    bus_index = facts["fields"].index("bus")
    piece_index = facts["fields"].index("international_designator")
    for file in ("psatcat.tsv", "psatcat100k.tsv"):
        for row in tsv_rows(directory / file):
            number, piece = identity(row)
            code = row["Category"].rstrip("*")
            label = mission_type(code)
            if number and label:
                types[code] = label
                missions[number] = [piece, code]
                vehicle = facts["spacecraft"].get(number, [])
                bus = vehicle[bus_index] if len(vehicle) > bus_index and vehicle[piece_index] == piece else None
                family = program(row, bus)
                if family:
                    missions[number].append(family)

    tags = {mission[0][:8] for mission in missions.values()}
    vehicles = {row["Launch_Tag"]: row["LV_Type"] for row in tsv_rows(directory / "launch.tsv")
                if row["Launch_Tag"] in tags and catalog_text(row.get("LV_Type"))}
    for row in tsv_rows(directory / "geotab.tsv"):
        number, piece = identity(row)
        if (number not in missions or missions[number][0] != piece or row["OType"] != "GEO/S"
                or row["TDate"] != "*" or row["TF"] != "P"):
            continue
        longitude = re.fullmatch(r"(\d+(?:\.\d+)?)([EW])", row["Longitude"])
        if not longitude or float(longitude[1]) > 180:
            continue
        try:
            epoch = datetime.strptime(row["ODate"], "%Y %b %d %H%M")
        except ValueError:
            continue
        geostationary[number] = [row["Longitude"], epoch.strftime("%Y-%m-%d %H:%M UTC")]

    return {
        "source": {"credit": "Adapted from Jonathan C. McDowell's GCAT",
                   "url": "https://planet4589.org/space/gcat/root.html",
                   "license": "https://creativecommons.org/licenses/by/4.0/"},
        "types": types, "vehicles": vehicles, "missions": missions, "geostationary": geostationary,
        "families": FAMILIES,
        "flights": {
            "20580": {
                "international_designator": "1990-037B", "power_system": "Two solar arrays, approximately 5 kW",
                "average_power_kw": 2.1, "source_name": "NASA Hubble electrical power",
                "source_url": "https://science.nasa.gov/mission/hubble/observatory/design/electrical-power/",
            },
            "38356": {
                "international_designator": "2012-030A", "operator": "Intelsat",
                "manufacturer": "Space Systems/Loral (SSL)", "launch_mass_kg": 5600,
                "launch_provider": "Sea Launch", "nominal_orbit": "Geostationary at 166° East",
                "planned_lifetime": "At least 18 years", "power_system": "Two deployable solar arrays and batteries",
                "source_name": "Gunter’s Space Page (Intelsat 19)",
                "source_url": "https://space.skyrocket.de/doc_sdat/intelsat-19.htm",
            },
        },
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="Directory with psatcat, psatcat100k, launch and geotab TSVs")
    data = build_missions(parser.parse_args().directory)
    output = ROOT / "data/mission-facts.json"
    output.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    print(f"{len(data['missions']):,} missions, {len(data['vehicles']):,} launches, "
          f"{len(data['geostationary']):,} geostationary observations")
