# Intelsat 10-02 and MEV-2

[Docked OBJ with materials](../../obj/exports/intelsat-10-02-mev-2.zip) · [Docked GLB](../../obj/exports/intelsat-10-02-mev-2.glb) · [Intelsat 10-02 OBJ](../../obj/exports/intelsat-10-02.zip) · [MEV-2 OBJ](../../obj/exports/mev-2.zip)

![The imported Wavefront model shows Intelsat 10-02 above MEV-2 with both pairs of solar wings deployed](views/intelsat-mev/obj.jpg)

The assembly depicts [the April 12, 2021 docking](https://investor.northropgrumman.com/node/37941/pdf). The lead image shows the OBJ reimported with its MTL. The detail views below show the corresponding GLB models under studio lighting.

## Importing the assembly

Extract the ZIP, keep the MTL and `textures` folder beside `intelsat-10-02-mev-2.obj`, then import the OBJ at **one metre per unit**. Use the object prefixes to select each spacecraft. The origin lies in the Intelsat bus, with Earth along +Z. The combined GLB also includes inspection cameras for the antennas, docking interface and servicer.

| Spacecraft | NORAD | Object prefix | Deployed span in the model |
| --- | --- | --- | --- |
| [Intelsat 10-02](../../obj/geo/intelsat-10-02.glb) | 28358 | `IS1002_` | 35 m along X |
| [MEV-2](../../obj/geo/mev-2.glb) | 46113 | `MEV2_` | 25 m along Y |

Each wing has five panels. The MTL assigns 2K solar textures. For close views, replace the cell textures with the matching 4K images in `masters`. The GLB embeds the materials for viewers that ignore Wavefront normal or roughness maps.

## The two spacecraft

| Intelsat 10-02 seen from the approaching vehicle | Earth-facing deck and reflector feeds |
| --- | --- |
| ![Rear of the client with foil-covered reflectors, braced mounts, nozzle and adapter ring](views/intelsat-mev/client.jpg) | ![Offset feeds, waveguides and two curved reflector faces](views/intelsat-mev/dishes.jpg) |

The unequal reflector outlines, crossed supports and central engine opening follow [MEV-2’s approach photograph](https://media.northropgrumman.com/8d693698-865e-45f2-8d44-b385002ff011/MEV2-dock2_Original%20file.jpg) and [the mission team’s camera sequence, figures 5–8](https://amostech.com/TechnicalPapers/2021/Poster/Pyrak.pdf#page=6). [Astrium artwork](https://space.skyrocket.de/doc_sdat/intelsat-10-02.htm) informed the deployed appearance. Reflector curvature, pointing, feed locations, wiring and blanket folds are approximations.

| MEV-2 docking face | MEV-2 aft deck |
| --- | --- |
| ![Capture probe, three pads and optical benches](views/intelsat-mev/front.jpg) | ![Aft ring, exposed backplane and two jointed propulsion booms](views/intelsat-mev/boom.jpg) |

The instrument layout draws on [Pyrak and Anderson’s description of the imaging system](https://amostech.com/TechnicalPapers/2021/Poster/Pyrak.pdf). [First-flight integration photography](https://www.collectspace.com/review/northropgrumman_mev1_intelsat901c-lg.jpg) and [the ILS mission overview](https://www.ilslaunch.com/wp-content/uploads/2019/04/E5WB-MEV1_MO.pdf) provide additional references for the common MEV platform. The individual lens assignments, boom fittings and surface finishes are illustrative.

## Docking geometry

| Docked spacecraft | Contact between the two vehicles |
| --- | --- |
| ![Side view of the client and the servicing spacecraft](views/intelsat-mev/hardware.jpg) | ![Three pads seat on the adapter ring while the probe extends into the nozzle](views/intelsat-mev/joint.jpg) |

The three pads sit on the aft face of the launch adapter ring. The probe extends into a hollow nozzle. The quarter turn between the two spacecraft matches the viewer’s docking pose. The exact flight roll and internal clearances are estimates. The model uses approximate dimensions adapted from [Jonathan McDowell’s GCAT](https://planet4589.org/space/gcat/tsv/cat/satcat.tsv) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Use it for visualisation only.

## Rebuilding and testing

Run these commands from the repository root. The first rebuilds the GEO catalogue and its Wavefront packages. The tests reimport both spacecraft, compare their transformed vertices with the joined OBJ, check the three contact points, and validate the material and texture references.

```sh
node scripts/python.mjs -m tools.build_orbit_models geo
node tests/geoExteriors.test.js
node scripts/python.mjs -m unittest discover -s tests_python -p test_spacecraft_wavefront.py
```
