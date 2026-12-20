"""Generate the standalone spacecraft OBJ/MTL packages with their textures."""
import hashlib
import io
import json
import math
import struct
import zipfile

if __package__:
    from .telescope_finishes import BLANKETS, foil_maps
    from . import mep
    from .spacecraft_textures import blanket_maps, geo_laminate
    from .build_orbit_models import DATA, ROOT, WAVEFRONT_EXPORTS, Glb, rotate, model, write_if_changed
else:
    from telescope_finishes import BLANKETS, foil_maps
    import mep
    from spacecraft_textures import blanket_maps, geo_laminate
    from build_orbit_models import DATA, ROOT, WAVEFRONT_EXPORTS, Glb, rotate, model, write_if_changed


def numbers(row):
    return " ".join(format(x, ".8g") for x in row)


def wavefront(name, glb):
    """Flatten the generated scene's metre-scale TRS nodes, including inverse-transpose normals."""
    length = struct.unpack_from("<I", glb, 12)[0]
    doc = json.loads(glb[20:20+length])
    binary = memoryview(glb)[28+length:]
    telescope = name.startswith("telescope-")
    if telescope:
        name = name.removeprefix("telescope-")

    def view(index):
        item = doc["bufferViews"][index]
        start = item.get("byteOffset", 0)
        return binary[start:start+item["byteLength"]]

    def rows(index):
        acc = doc["accessors"][index]
        fmt = {"SCALAR": "H", "VEC3": "3f", "VEC2": "2f"}[acc["type"]]
        return struct.iter_unpack("<"+fmt, view(acc["bufferView"]))

    out = io.StringIO()
    out.write("# OpenBEXI original spacecraft exterior. Coordinates in metres.\nmtllib "+name+".mtl\n")
    materials, files, texture_paths = [], {}, {}
    for mat in doc["materials"]:
        pbr = mat["pbrMetallicRoughness"]
        rough, metal = pbr["roughnessFactor"], pbr["metallicFactor"]
        specular = [.04+.36*metal]*3
        if telescope or doc["extras"].get("leoExterior"):
            specular = [.04*(1-metal)+metal*c for c in pbr["baseColorFactor"][:3]]
        materials.extend(["newmtl "+mat["name"].replace(" ", "_"), "Kd "+numbers(pbr["baseColorFactor"][:3]),
                          "Ks "+numbers(specular), "Ns "+format(2/rough**2-2, ".4g"),
                          "Pr "+str(rough), "Pm "+str(metal), "illum 2"])
        for field, reference in (("map_Kd", pbr.get("baseColorTexture")), ("norm", mat.get("normalTexture")),
                                 ("map_Pr", pbr.get("metallicRoughnessTexture"))):
            if reference is None:
                continue
            image = doc["textures"][reference["index"]]["source"]
            data = bytes(view(doc["images"][image]["bufferView"]))
            # The author's blanket normals change bitangent sign with the OBJ V flip.
            # Wavefront roughness is a scalar image, glTF packs it in the green channel.
            if field in ("norm", "map_Pr") and mat["name"] in BLANKETS:
                data = foil_maps(name == "webb")[2 if field == "norm" else 3]
            elif field in ("norm", "map_Pr"):
                size = struct.unpack_from(">I", data, 16)[0]
                data = blanket_maps(wavefront=True, size=size)[0 if field == "norm" else 1]
            digest = hashlib.sha256(data).digest()
            if digest not in texture_paths:
                suffix = {"norm": "-normal", "map_Pr": "-roughness"}.get(field, "")
                path = "textures/"+mat["name"].lower().replace(" ", "-")+suffix+".png"
                texture_paths[digest] = path
                files[path] = data
            materials.append(field+" "+texture_paths[digest])
            if field == "map_Kd" and mat["name"] in BLANKETS:
                # The neutral seam tape darkens both diffuse and specular reflectance.
                materials.append("map_Ks "+texture_paths[digest])
        materials.append("")
    vertex_base = uv_base = 1
    for node_id in doc["scenes"][doc["scene"]]["nodes"]:
        node = doc["nodes"][node_id]
        if "mesh" not in node:
            continue
        scale, position, quat = node["scale"], node["translation"], node.get("rotation", (0,0,0,1))
        out.write(f"o {node['name'].replace(' ', '_')}_{node_id}\n")
        for part in doc["meshes"][node["mesh"]]["primitives"]:
            attr = part["attributes"]
            count = doc["accessors"][attr["POSITION"]]["count"]
            for v in rows(attr["POSITION"]):
                r = rotate([a*b for a,b in zip(v,scale)], quat)
                out.write("v "+numbers([a+b for a,b in zip(r,position)])+"\n")
            for v in rows(attr["NORMAL"]):
                r = rotate([a/b for a,b in zip(v,scale)], quat)
                magnitude = math.hypot(*r)
                out.write("vn "+numbers([a/magnitude for a in r])+"\n")
            uv = "TEXCOORD_0" in attr
            if uv:
                for u,v in rows(attr["TEXCOORD_0"]):
                    out.write("vt "+numbers((u,1-v))+"\n")
            out.write("usemtl "+doc["materials"][part["material"]]["name"].replace(" ", "_")+"\n")
            indices = rows(part["indices"])
            for tri in zip(indices,indices,indices):
                out.write("f "+" ".join(f"{vertex_base+i}/{uv_base+i if uv else ''}/{vertex_base+i}" for i, in tri)+"\n")
            vertex_base += count
            if uv:
                uv_base += count
    files[name+".obj"] = out.getvalue().encode()
    files[name+".mtl"] = "\n".join(materials).encode()
    extras = doc["extras"]
    files["model-notes.txt"] = ("OpenBEXI original model and textures. Coordinates in metres.\n"
        +extras["dimensionNote"]+"\n"+(extras["catalogCredit"]+"\n" if (telescope or extras.get("leoExterior")) and extras.get("catalogCredit") else "")
        +"Visual references\n"+"\n".join(extras["visualReferences"])+"\n").encode()
    if name in ("astra-3b", "mev-1", "mev-2", "intelsat-10-02", "intelsat-10-02-mev-2"):
        joined = name == "intelsat-10-02-mev-2"
        axes = ("The IS1002 parts use the client frame with its wings on X and Earth along +Z. "
                "The MEV2 wings extend along Y. The three pads bear on the aft ring. "
                "Use the object prefixes to separate the vehicles." if joined else
                "The wings extend along X. Positive Z faces " +
                ("the client." if name.startswith("mev-") else "Earth."))
        solar = ("The default solar cell textures are 2K. The masters folder supplies 4K replacements. "
                 if joined else "The 2K cell map is assigned by default. The masters folder supplies a 4K replacement. ")
        files["README.md"] = (f"# {doc['scenes'][0]['name']}\n\n"
            f"Import `{name}.obj` with its adjacent MTL and textures. Lengths are metres. "
            + axes + "\n\n" + solar +
            "The MTL provides diffuse, normal, scalar roughness and constant metallic values. "
            "Use the GLB for readers with limited MTL support.\n\n" + extras["dimensionNote"] + "\n").encode()
        files["REFERENCES.md"] = ("# Sources\n\n"+extras["catalogCredit"]+"\n\n"+
            "\n".join("- "+url for url in extras["visualReferences"])+"\n").encode()
        for vehicle in (("intelsat-10-02","mev-2") if joined else (name,)):
            files["masters/"+vehicle+"-solar-4k.png"] = geo_laminate(
                vehicle.startswith("mev-"), 4096, intelsat=vehicle=="intelsat-10-02")
    result = io.BytesIO()
    with zipfile.ZipFile(result, "w") as archive:
        for path, content in sorted(files.items()):
            item = zipfile.ZipInfo(path, (1980,1,1,0,0,0))
            item.create_system, item.external_attr = 3, 0o100644 << 16
            archive.writestr(item, content, compress_type=zipfile.ZIP_DEFLATED)
    return result.getvalue()


def build_docked_pair(directory, geo):
    if __package__:
        from .intelsat_mev_pair import SLUG, docked_glb
    else:
        from intelsat_mev_pair import SLUG, docked_glb
    joined = docked_glb(geo)
    write_if_changed(directory/(SLUG+".glb"), joined)
    write_if_changed(directory/(SLUG+".zip"), wavefront(SLUG, joined))


def build(orbits=("geo","leo","meo")):
    directory = ROOT/"obj"/"exports"
    directory.mkdir(exist_ok=True)
    if "geo" in orbits:
        pod = Glb(mep.PROFILE)
        mep.spacecraft(pod)
        geo = json.loads((DATA/"geo.json").read_bytes())
        build_docked_pair(directory, geo)
        assets = {"mep": pod.bytes()[1]}
        for name in ("intelsat-10-02","horizons-3e"):
            assets[name] = model(geo["geo/"+name+".glb"])[1]
        for name, glb in assets.items():
            write_if_changed(ROOT/"obj"/"geo"/(name+".glb"), glb)
            write_if_changed(directory/(name+".zip"), wavefront(name, glb))
    # Several LEO profiles can intentionally share one deployed exterior.
    meshes = json.loads((DATA/"orbit-model-index.json").read_bytes())["meshFiles"]
    exported = set()
    for asset, name in WAVEFRONT_EXPORTS.items():
        if asset.split("/")[0] in orbits and name not in exported:
            path = ROOT/"obj"/meshes.get(asset,asset)
            write_if_changed(directory/(name+".zip"), wavefront(name, path.read_bytes()))
            exported.add(name)


if __name__ == "__main__":
    build()
