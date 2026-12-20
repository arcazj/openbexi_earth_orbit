"""Curated LEO assignments. Never infer a payload identity from its launch order."""
from copy import deepcopy

GCAT = "https://planet4589.org/space/gcat/index.html"
LAUNCHES = "https://space.skyrocket.de/doc_chr/lau2026.htm"
QIANFAN = "https://arxiv.org/pdf/2409.20432#page=4"
SATCAT = "https://celestrak.org/pub/satcat.csv"

# Keep stable catalogue keys. Identical illustrated outlines share one mesh and
# archive, even when multiple bus names or several launch groups use them.
FAMILIES = {
    "guowang": ("Hulianwang / Guowang", ("hwd-01", "hwd-04", "hwd-07"),
                "Representative two-wing broadband platform. Array layout and fittings are illustrative."),
    "gaofen-7": ("Gaofen-7", ("gf-7",),
                 "Twin imaging ports, a separate instrument module and two short solar wings."),
    "shenzhou": ("Shenzhou docking configuration", ("sz-8",),
                 "Orbital module, docking collar, return capsule and service module with two folding wings."),
    "qianfan-17": ("Qianfan 17 / SpaceSail", ("qianfan", QIANFAN),
                   "Flat antenna deck with edge terminals and a single folding solar wing."),
    "haidian-1": ("Haidian-1 / DEAR 6", ("dear-3",),
                  "Recoverable spacecraft with a tapered return section, based on the illustrated DEAR family."),
    "tanluozhe-1a": ("Tanluozhe-1 A", ("tanluzhe-1a",),
                     "Main formation spacecraft with gold insulation, a projecting deck and segmented wings."),
    "tanluozhe-1b": ("Tanluozhe-1 B/C/D", ("tanluzhe-1b",),
                     "Deployed companion microsatellite with a shallow equipment tray and folding wings."),
    "tiangang-01": ("Tiangang-01", ("tiangang-xitong-01",),
                    "Navigation demonstration spacecraft with a tall equipment bay and three dish antennas."),
    "xiguang-4": ("Xiguang-4 01", ("xiguang-4",),
                  "Illustrative Earth observation platform with a recessed optical instrument and two solar wings."),
    "yaogan-small": ("Yaogan compact platform", ("yaogan-51", "yaogan-53", "yaogan-56", LAUNCHES),
                     "Shared illustrative twin-wing bus for small Yaogan spacecraft. Payload equipment is unspecified."),
    "yaogan-50": ("Yaogan-50", ("yaogan-50",),
                  "Representative large Yaogan bus with twin wings. Payload equipment is unspecified."),
    "shijian-24": ("Shijian-24", ("sj-24",),
                   "Illustrative experimental satellite bus. Payload equipment is unspecified."),
}
# Published family outlines from the source registry. Retain all assignments.
BUSES = {
    "ref-xingwang-c-62971": "guowang", "ref-xingwang-cl-62323": "guowang",
    "ref-xingwang-s-64283": "guowang", "ref-xingwang-y-65106": "guowang",
    "ref-yg50-67433": "yaogan-50", "ref-yg51-101283": "yaogan-small",
    "ref-yg53-101151": "yaogan-small", "ref-mn100-101142": "xiguang-4",
    "ref-tanluzhe-101330": "tanluozhe-1a",
}
# Explicit SATCAT identities and approximate display envelopes (length, width,
# span in metres). Older Qianfan members retain their original public OBJ path.
GROUPS = {
    "gaofen-7": ([44703, 101644], (3.24, 2.05, 8)),
    "shenzhou": ([37859,38461,39179,41812,48852,49326,52797,54379,56761,58146,
                  59591,61683,63632,66263,66645,69180,101512], (9.3,3.2,17)),
    "qianfan-17": (range(101264,101282), (3.05,2.1,10)),
    "tanluozhe-1b": ([101331,101332,101333], (.16,.72,2.55)),
    "tiangang-01": ([101551,101552,101553], (1.85,.96,6.8)),
    "haidian-1": ([101557], (2.4,1.62,6.1)),
    "shijian-24": ([101415], (2,1.4,6.8)),
    "yaogan-small": ([101514,101515,101516,*range(101637,101643)], (1.5,1,5)),
    "guowang": (range(101416,101425), (3,1,10)),
}
OUTLINES = {"guowang","xiguang-4","yaogan-small","yaogan-50","shijian-24"}
BUS_ASSETS = {"leo/"+key+".glb":family for key,family in BUSES.items()}
ASSETS = BUS_ASSETS.copy()
ASSETS.update({"leo/"+family+".glb":family for family in GROUPS})
EXPORTS = {asset:"china-"+family for asset,family in ASSETS.items()}


def assign(registry):
    """Overlay the same profiles on a fresh import or the checked-in registry."""
    numbers = {n for row in registry.values() for n in row["norad"]}
    regroup = {n for ids,_ in GROUPS.values() for n in ids}
    for asset, row in list(registry.items()):
        if regroup.intersection(row["norad"]):
            row["norad"] = [n for n in row["norad"] if n not in regroup]
            if not row["norad"] and asset not in ASSETS:
                del registry[asset]
    for asset, family in ASSETS.items():
        title, sources, description = FAMILIES[family]
        if asset in BUS_ASSETS:
            if asset not in registry:
                continue
            row = registry[asset]
            meta = row["meta"]
            if family == "guowang":
                title += " · " + meta["bus"]
            if family == "yaogan-small":
                title = meta["bus"] + " · Yaogan compact platform"
        else:
            ids,(length,width,span) = GROUPS[family]
            members = sorted(numbers.intersection(ids))
            if not members:
                continue
            meta = {"bus": title, "geometry": {"body_length_m":length,"body_width_m":width,
                                              "span_m":span,"glb_units":"m","to_scale":False}}
            row = registry[asset] = {"meta":meta, "norad":members}
        note = ("Illustrative platform. The exterior, dimensions and fittings are estimates. "
                "No verified imagery for this specific vehicle is implied." if family in OUTLINES else
                "Based on public family imagery. Proportions, finishes, fittings and deployed angles are approximate.")
        refs = [s if s.startswith("https:") else "https://space.skyrocket.de/doc_sdat/"+s+".htm" for s in sources]
        refs.extend([GCAT, SATCAT])
        meta.update(references=refs, dimension_note=note,
                    reference_status="Representative platform" if family in OUTLINES else "Illustrated design")
        row.update(name=title, description=description, family="Chinese LEO", design="china-leo",
                   appearance={"exterior":family, "deployedExterior":True, "previewUp":[0,0,1]})
    assert sorted(n for row in registry.values() for n in row["norad"]) == sorted(numbers)


def render_profile(profile):
    """Shared mesh credits describe the design, independent of catalogue aliases."""
    row = deepcopy(profile)
    key = row["appearance"]["exterior"]
    row["name"] = FAMILIES[key][0]
    row["modelCredit"] = {"author":"OpenBEXI", "toScale":False, "leoExterior":key,
                          "catalogCredit":"Jonathan McDowell, GCAT, CC BY 4.0. Adapted platform outlines.",
                          "catalogLicense":"https://creativecommons.org/licenses/by/4.0/"}
    return row
