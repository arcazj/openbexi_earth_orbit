"""Generate a joined, metre-scale exterior using the same frames as mountAttachment()."""
import math

if __package__:
    from .build_orbit_models import Glb, group_geo_hardware
    from .geo_fleet_geometry import fleet_spacecraft
else:
    from build_orbit_models import Glb, group_geo_hardware
    from geo_fleet_geometry import fleet_spacecraft

SLUG = "intelsat-10-02-mev-2"


def docked_glb(registry):
    client = registry["geo/intelsat-10-02.glb"]
    vehicle = registry["geo/mev-2.glb"]
    profiles = (client, vehicle)
    references = dict.fromkeys(url for p in profiles for url in p["meta"]["references"])
    pair = Glb({
        "name": "Intelsat 10-02 + MEV-2",
        "design": "geo-fleet",
        "description": "April 12, 2021 docking configuration. The client frame is the model origin.",
        "appearance": {"previewDirection":[.55,-.61,.75]},
        "meta": {
            "references":list(references), "reference_status":"Illustrated design",
            "dimension_note": " ".join(p["meta"]["dimension_note"] for p in profiles) +
                " The assumed quarter turn about the contact axis places the wing spans at right angles."
        }
    })

    def add(profile):
        dims = profile["meta"]["geometry"]
        group_geo_hardware(pair, profile)
        fleet_spacecraft(pair, profile["appearance"], dims["body_length_m"], dims["body_width_m"], dims["span_m"])
        pair.flush_hardware()

    nodes = pair.g["nodes"]
    add(client)
    # Do not inherit either standalone inspection camera in the joined scene.
    nodes[:] = [n for n in nodes if "camera" not in n]
    ring = next(n for n in nodes if n["name"] == "Launch adapter ring")
    z = ring["translation"][2] - ring["scale"][2]/2
    split = len(nodes)
    add(vehicle)
    nodes[:] = [n for n in nodes if "camera" not in n]
    plane = next(n for n in nodes[split:] if n["name"] == "MEV docking plane")
    shift = z - plane["translation"][2]
    # Rz(-90 degrees). Left multiply the node quaternion, preserving scale.
    c = math.sqrt(.5)
    for index, node in enumerate(nodes):
        if index < split:
            node["name"] = "IS1002 " + node["name"]
            continue
        x,y,h = node["translation"]
        node["translation"] = [y,-x,h+shift]
        x,y,h,w = node.get("rotation", (0,0,0,1))
        node["rotation"] = [c*(x+y), c*(y-x), c*(h-w), c*(w+h)]
        node["name"] = "MEV2 " + node["name"]
    pair.inspection_camera("interface", "Docking interface", (0,0,z), (1,.27,-.16), 1.9)
    pair.inspection_camera("reflectors", "Client antennas", (0,0,1.2), (.42,.29,1), 5.6)
    pair.inspection_camera("servicer", "Servicer aft", (0,0,shift-1.6), (.35,-.18,-1), 3.52)
    return pair.bytes()[1]
