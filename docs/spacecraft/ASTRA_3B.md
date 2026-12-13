# SES ASTRA 3B

[Download OBJ and materials](../../obj/exports/astra-3b.zip) · [Runtime GLB](../../obj/geo/astra-3b.glb) · [Matched views](MODEL_VALIDATION.md#astra-3b)

![Deployed ASTRA 3B with staggered apertures and blue solar wings](views/after/astra-3b-deployed.jpg)

**NORAD 36581** · SES ASTRA · Astrium Eurostar 3000M · Deployed exterior

The most dependable measurements are the 4.5 × 3.2 × 2.8 m body and 39.8 m deployed span, published in the [Arianespace launch kit, May 2010, page 6](https://sky-brokers.com/wp-content/uploads/2020/12/Arianespace-Launchkit-SES-Astra-3B.pdf#page=6). [ESA’s launch account](https://www.esa.int/Enabling_Support/Space_Transportation/First_Ariane_5_launch_of_2010) and the [SES launch announcement](https://echanges.dila.gouv.fr/OPENDATA/AMF/MAN/2010/06/FCMAN155522_20100622.pdf#page=1) establish the mission identity. The transponder count does not determine the number of physical reflectors.

## Reflector layout

The launch image shows two exposed white dishes, a partly obscured pair on the far side and a smaller aperture at the end of the body. The [second Astrium illustration, reproduced by Gunter Krebs](https://space.skyrocket.de/doc_sdat/astra-3b.htm) resolves the far pair more clearly. Both are illustrations. They support the configuration with **high** confidence, with less certainty about the exact pose of the two partly obscured dishes. No dimensioned hinge or antenna drawing was available.

The earlier model placed two near-side rims almost on top of each other in the second view. The reconstructed arrangement separates the rim centres and uses different lateral offsets, axial heights and two rotation angles for each dish. The deck aperture moves toward the negative Y edge. The images below show the two viewing directions. Open the linked source and the corresponding view to compare the silhouettes.

| [Launch kit, page 6](https://sky-brokers.com/wp-content/uploads/2020/12/Arianespace-Launchkit-SES-Astra-3B.pdf#page=6) | [Astrium artwork](https://space.skyrocket.de/doc_sdat/astra-3b.htm) |
| --- | --- |
| ![Launch illustration direction](views/after/astra-3b-launch.jpg) | ![Opposite oblique direction](views/after/astra-3b-reference.jpg) |

### Geometry used in the mesh

All triples below are X, Y, Z in metres from the bus centre. X runs along the solar axle, Y separates the reflector walls and +Z points toward Earth. The short side is assigned to X by visual interpretation. A position marks the deepest point of the reflective surface. The tilt is a right-handed rotation around X followed by Y, in degrees. Depth is the vertex-to-rim sag, calculated from the paraboloid, excluding shell thickness. These values are **model inputs**. Their decimal places allow regeneration and do not imply survey precision.

| ID | Vertex | Width × height × sag, m | X then Y | Hinge or mount centre | Reference and confidence |
| --- | --- | --- | --- | --- | --- |
| R1 | 1.24, −2.83, −0.85 | 1.96 × 1.86 × 0.196 | +5°, −4° | 0.91, −1.60, −1.61 | Both illustrations, estimated |
| R2 | −1.02, −2.97, −0.58 | 2.24 × 2.12 × 0.224 | +12°, +3° | −0.82, −1.60, −1.37 | Both illustrations, estimated |
| R3 | 1.16, 3.04, −0.19 | 1.88 × 1.81 × 0.188 | +7°, −8° | 0.86, 1.60, −1.10 | Astrium far side, estimated |
| R4 | −1.04, 3.21, −0.08 | 2.03 × 1.94 × 0.203 | −11°, +5° | −0.81, 1.60, −0.92 | Astrium far side, estimated |
| D1 | −0.48, −1.05, 2.51 | 0.92 × 0.78 × 0.058 | +16°, 0° | −0.48, −1.009, 2.366 | End aperture in both, estimated |

R1–R4 use off-white dielectric-looking faces, rolled alloy rims and structural backing ribs. The D1 finish is a cooler white. The corresponding gold-coloured feed centres are illustrative. Their axes face their own dish vertices.

| Feed | Centre in metres |
| --- | --- |
| R1 | 1.186, −2.141, −0.083 |
| R2 | −0.969, −2.298, 0.386 |
| R3 | 1.079, 2.230, 0.387 |
| R4 | −0.964, 2.578, 0.784 |

The three-dimensional supports, feed sizes, six ribs per reflector and small deck termination are illustrative. No RF patterns or band assignments are inferred from the shapes. In the simulated reference view the bus still conceals more of the far aperture than the artwork does. The two illustrations do not uniquely determine its depth.

## Body and array evidence

| Feature | Implementation and confidence |
| --- | --- |
| Bus and span | Confirmed envelope, estimated assignment of axes. The launch ring, feed hardware and deployed wings extend outside the bus box. |
| Blanket coverage | High confidence in contrasting metallic panels. The second artwork guides the amber finish. The launch image has a blue cast. Exact colour, fasteners, folds and harness routes are illustrative. |
| Solar wings | Confirmed span. Five stations per wing and individual cell grids are estimates. The launch image shows one projecting flap. The opposite end is cropped, so mirroring is illustrative. |
| Aft equipment | Launch adapter, engine exterior, clips, instrument housings and optical window are representative. Small unidentifiable surface features are not labelled as specific flight sensors. |

[Geometry generator](../../tools/astra_3b.py) · [Methods and limits](MODELING_METHODOLOGY.md)
