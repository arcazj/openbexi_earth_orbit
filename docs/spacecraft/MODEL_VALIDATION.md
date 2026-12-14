# ASTRA 3B and MEV-1 review

[ASTRA geometry](ASTRA_3B.md) · [MEV instruments](MEV_1.md) · [Reproduction](MODELING_METHODOLOGY.md) · [Orbit data](ORBITAL_DATA_UPDATE.md) · [Docking replay](DOCKING_REPLAY.md)

The 42 pairs below compare Git revision `d28b95d` with the reconstructed models. Select any image for the 960 × 600 render. The same Three.js cameras and lights are used on both sides. Full views check the span. Close-ups intentionally crop the wings.

For a movable divider, open [compare.html](compare.html) from a local checkout. It reads the images beside this file and requires no server.

## Measurements

| Metric | ASTRA before | ASTRA after | MEV before | MEV after |
| --- | ---: | ---: | ---: | ---: |
| GLB bytes | 352,672 | 1,013,224 | 402,888 | 860,836 |
| Triangles | 11,508 | 17,364 | 10,268 | 14,156 |
| Vertex entries | 22,496 | 33,664 | 17,832 | 26,536 |
| Materials | 10 | 16 | 11 | 14 |
| Embedded textures | 3 | 4 | 5 | 5 |
| Estimated texture MiB | 2.00 | 25.33 | 2.67 | 26.67 |
| Mesh draws, full front view | 188 | 130 | 226 | 155 |
| Draws including review shadows | 328 | 248 | 412 | 306 |
| GLB parse and image decode, ms | 38.7 | 102.7 | 53.3 | 73.6 |
| Review frames/s | 61.3 | 60.5 | 61.0 | 60.9 |

Measurements are from a local Chromium session using ANGLE SwiftShader. Vertex and triangle counts include every placed instance. Texture figures assume RGBA8 with mipmaps, excluding renderer overhead. Time starts after reading the bytes and ends when the GLTF loader resolves. The 40-frame animation loop is refresh-limited and excludes network and first-frame compilation time. Timings vary with machine load. The higher memory cost comes primarily from the 2K solar texture. The 4K master is excluded from runtime. Repeated fittings are grouped by function and material, reducing submissions.

## Checks and limitations

- The [geometry tests](../../tests/geoExteriors.test.js) independently read the OBJ and MTL, compare triangle counts to the GLB, check all texture paths, measure the deployed spans and check the camera inventory. The [Python archive tests](../../tests_python/test_spacecraft_wavefront.py) verify indices, unit normals, object counts and material use.
- For each ASTRA main reflector, the axis of the offset feed intersects its associated vertex. Each pair has positive lateral clearance. The deployment hinges remain on the body wall. This describes a geometric construction, not measured feed illumination.
- Every MEV pad meets the bearing plane. Its centre lies within the radial band of all three modeled client rings. The [review script](../../scripts/review-geo-models.mjs) mounts the vehicles with the application's own transform and compares contact planes to 0.01 mm arithmetic tolerance. That tolerance applies to the coordinate calculation only.
- A separate mesh check found no degenerate triangles, reversed vertex normals or isolated component bounds. Bounds are a coarse check. Visual inspection covers exterior clearances. Internal interfaces, stowed-to-deployed motion and the path of the probe through the schematic host are outside the validation.
- The original photos and commercial illustrations are linked from the two spacecraft pages. The comparisons here use only the project's own rendered assets.

## ASTRA 3B

[Wavefront archive](../../obj/exports/astra-3b.zip) · [GLB](../../obj/geo/astra-3b.glb)

| Camera | Before | After |
| --- | --- | --- |
| Deployed view | ![Deployed view before](views/before/astra-3b-deployed.jpg) | ![Deployed view after](views/after/astra-3b-deployed.jpg) |
| Reference direction | ![Reference direction before](views/before/astra-3b-reference.jpg) | ![Reference direction after](views/after/astra-3b-reference.jpg) |
| Front three-quarter detail | ![Front three-quarter detail before](views/before/astra-3b-oblique.jpg) | ![Front three-quarter detail after](views/after/astra-3b-oblique.jpg) |
| Rear three-quarter detail | ![Rear three-quarter detail before](views/before/astra-3b-reverse.jpg) | ![Rear three-quarter detail after](views/after/astra-3b-reverse.jpg) |
| Front (+Z) | ![Front (+Z) before](views/before/astra-3b-front.jpg) | ![Front (+Z) after](views/after/astra-3b-front.jpg) |
| Rear (−Z) | ![Rear (−Z) before](views/before/astra-3b-rear.jpg) | ![Rear (−Z) after](views/after/astra-3b-rear.jpg) |
| Left (−X) | ![Left (−X) before](views/before/astra-3b-left.jpg) | ![Left (−X) after](views/after/astra-3b-left.jpg) |
| Right (+X) | ![Right (+X) before](views/before/astra-3b-right.jpg) | ![Right (+X) after](views/after/astra-3b-right.jpg) |
| Top (+Y) | ![Top (+Y) before](views/before/astra-3b-top.jpg) | ![Top (+Y) after](views/after/astra-3b-top.jpg) |
| Bottom (−Y) | ![Bottom (−Y) before](views/before/astra-3b-bottom.jpg) | ![Bottom (−Y) after](views/after/astra-3b-bottom.jpg) |
| Earth or client deck | ![Earth or client deck before](views/before/astra-3b-deck.jpg) | ![Earth or client deck after](views/after/astra-3b-deck.jpg) |
| Aft deck | ![Aft deck before](views/before/astra-3b-aft.jpg) | ![Aft deck after](views/after/astra-3b-aft.jpg) |
| Antenna detail | ![Antenna detail before](views/before/astra-3b-antenna.jpg) | ![Antenna detail after](views/after/astra-3b-antenna.jpg) |
| Array strings | ![Array strings before](views/before/astra-3b-array.jpg) | ![Array strings after](views/after/astra-3b-array.jpg) |
| Bus and yoke | ![Bus and yoke before](views/before/astra-3b-body.jpg) | ![Bus and yoke after](views/after/astra-3b-body.jpg) |
| Thermal insulation | ![Thermal insulation before](views/before/astra-3b-blankets.jpg) | ![Thermal insulation after](views/after/astra-3b-blankets.jpg) |
| Propulsion detail | ![Propulsion detail before](views/before/astra-3b-propulsion.jpg) | ![Propulsion detail after](views/after/astra-3b-propulsion.jpg) |
| Launch illustration direction | ![Launch illustration direction before](views/before/astra-3b-launch.jpg) | ![Launch illustration direction after](views/after/astra-3b-launch.jpg) |

## MEV-1

[Wavefront archive](../../obj/exports/mev-1.zip) · [GLB](../../obj/geo/mev.glb)

The client scenes are historical geometric checks. The current [Intelsat 10-02 and MEV-2 models](INTELSAT_10_02_MEV_2.md) include a separate MEV-2 exterior and a docked assembly.

| Camera | Before | After |
| --- | --- | --- |
| Deployed view | ![Deployed view before](views/before/mev-deployed.jpg) | ![Deployed view after](views/after/mev-deployed.jpg) |
| Reference direction | ![Reference direction before](views/before/mev-reference.jpg) | ![Reference direction after](views/after/mev-reference.jpg) |
| Front three-quarter detail | ![Front three-quarter detail before](views/before/mev-oblique.jpg) | ![Front three-quarter detail after](views/after/mev-oblique.jpg) |
| Rear three-quarter detail | ![Rear three-quarter detail before](views/before/mev-reverse.jpg) | ![Rear three-quarter detail after](views/after/mev-reverse.jpg) |
| Front (+Z) | ![Front (+Z) before](views/before/mev-front.jpg) | ![Front (+Z) after](views/after/mev-front.jpg) |
| Rear (−Z) | ![Rear (−Z) before](views/before/mev-rear.jpg) | ![Rear (−Z) after](views/after/mev-rear.jpg) |
| Left (−X) | ![Left (−X) before](views/before/mev-left.jpg) | ![Left (−X) after](views/after/mev-left.jpg) |
| Right (+X) | ![Right (+X) before](views/before/mev-right.jpg) | ![Right (+X) after](views/after/mev-right.jpg) |
| Top (+Y) | ![Top (+Y) before](views/before/mev-top.jpg) | ![Top (+Y) after](views/after/mev-top.jpg) |
| Bottom (−Y) | ![Bottom (−Y) before](views/before/mev-bottom.jpg) | ![Bottom (−Y) after](views/after/mev-bottom.jpg) |
| Earth or client deck | ![Earth or client deck before](views/before/mev-deck.jpg) | ![Earth or client deck after](views/after/mev-deck.jpg) |
| Aft deck | ![Aft deck before](views/before/mev-aft.jpg) | ![Aft deck after](views/after/mev-aft.jpg) |
| Antenna detail | ![Antenna detail before](views/before/mev-antenna.jpg) | ![Antenna detail after](views/after/mev-antenna.jpg) |
| Array strings | ![Array strings before](views/before/mev-array.jpg) | ![Array strings after](views/after/mev-array.jpg) |
| Bus and yoke | ![Bus and yoke before](views/before/mev-body.jpg) | ![Bus and yoke after](views/after/mev-body.jpg) |
| Thermal insulation | ![Thermal insulation before](views/before/mev-blankets.jpg) | ![Thermal insulation after](views/after/mev-blankets.jpg) |
| Propulsion detail | ![Propulsion detail before](views/before/mev-propulsion.jpg) | ![Propulsion detail after](views/after/mev-propulsion.jpg) |
| Probe and optical benches | ![Probe and optical benches before](views/before/mev-probe.jpg) | ![Probe and optical benches after](views/after/mev-probe.jpg) |
| Intelsat 901 pair | ![Intelsat 901 pair before](views/before/mev-pair-26824.jpg) | ![Intelsat 901 pair after](views/after/mev-pair-26824.jpg) |
| Intelsat 901 interface | ![Intelsat 901 interface before](views/before/mev-joint-26824.jpg) | ![Intelsat 901 interface after](views/after/mev-joint-26824.jpg) |
| Optus D3 pair | ![Optus D3 pair before](views/before/mev-pair-35756.jpg) | ![Optus D3 pair after](views/after/mev-pair-35756.jpg) |
| Optus D3 interface | ![Optus D3 interface before](views/before/mev-joint-35756.jpg) | ![Optus D3 interface after](views/after/mev-joint-35756.jpg) |
| Intelsat 10-02 pair | ![Intelsat 10-02 pair before](views/before/mev-pair-28358.jpg) | ![Intelsat 10-02 pair after](views/after/mev-pair-28358.jpg) |
| Intelsat 10-02 interface | ![Intelsat 10-02 interface before](views/before/mev-joint-28358.jpg) | ![Intelsat 10-02 interface after](views/after/mev-joint-28358.jpg) |
