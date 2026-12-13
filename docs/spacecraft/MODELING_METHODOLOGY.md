# Rebuilding and reviewing the GEO exteriors

[ASTRA 3B](ASTRA_3B.md) · [MEV-1](MEV_1.md) · [Before and after](MODEL_VALIDATION.md) · [Catalog refresh](ORBITAL_DATA_UPDATE.md)

## What the geometry can establish

Reconstruction starts with the published envelope, projected along the solar axle and the bus centreline. Compare the near- and far-side silhouettes, check occlusion against the body and look for a second view before placing a partly hidden part. The review uses orthographic views to avoid perspective foreshortening when comparing spans. Perspective images check appearance under rotation. The angles are visually matched, without calibrated camera matrices.

The primary references are launch documents, a manufacturer integration photo and the MEV team's imager paper. Cleanroom covers and stowed wings are excluded from the deployed configuration. The artwork and photos remain with their publishers. The repository contains original geometry, synthetic textures and renders, with links to the reference views.

| Term | Meaning |
| --- | --- |
| Confirmed | Documented by a primary source or directly measurable in the released data. |
| High | Consistent across the available views or clearly resolved in a flight photograph. |
| Estimated | Inferred from projected proportions, the catalog envelope or an illustration. |
| Illustrative | A visible detail or finish represented without enough evidence for its precise location or appearance. |

There are no as-built engineering drawings for the articulated assemblies in this evidence set. The measurements describe the mesh in metres. They must not be used to predict RF coverage, mechanical tolerances, internal clearance or flight attitude.

## Source files

- [ASTRA exterior](../../tools/astra_3b.py) and [MEV exterior](../../tools/mev.py) define the attachment locations and component shapes.
- [Profile source](../../tools/geo_fleet.json) and [checked-in registry](../../json/satellites/geo.json) carry the evidence, envelope and preview pose. Keep the corresponding entries together when changing the source.
- [Shared wing builder](../../tools/geo_geometry.py) places each cell layer on the frame, adds drive couplings and routes the backplane conductors.
- [Material generator](../../tools/spacecraft_textures.py) creates the maps without external images or runtime requests.
- [GLB builder](../../tools/build_orbit_models.py) reuses geometry, bakes repeated static fittings into named groups and keeps functional items and docking references separate. [Wavefront export](../../tools/spacecraft_wavefront.py) flattens the same transforms, applies inverse-transpose normals and flips the V coordinate and normal-map bitangent for OBJ.

## Materials

| Surface | Implementation |
| --- | --- |
| Solar strings | Deterministic 4096² and 2048² plates, chamfered cell corners, thin collector lines, copper bus bars and cell-to-cell variation. The 4K source is inside each ZIP. The 2K version is embedded in the GLB and assigned in the MTL. |
| Thermal blankets | 512² stitched base colour, tangent-space folds and varying roughness. The two MEV finishes share normal and roughness maps. Gold, silver and graphite use separate material factors. |
| Reflectors and hardware | Curved surfaces, physical lip thickness, white coating, dark throat, alloy ribs and metallic edge fittings. Constant metallic and roughness values represent uniform finishes. |
| Optical faces | Recessed blue-black apertures with a low-roughness finish. Shadows are rendered at review time. |

Flat colour is used for uniform components. There is no baked lighting, extraneous transparent overlay or artificial wear. The solar cell patterns are aesthetic approximations. No cell counts are asserted for the flight hardware.

## Reproduce the assets

From the repository root, with Python 3, the project Node version and locked dependencies installed, run the following commands.

```sh
node scripts/python.mjs tools/build_orbit_models.py geo
node tests/geoExteriors.test.js
node tests/orbitModels.test.js
node scripts/python.mjs -m unittest discover -s tests_python -p test_spacecraft_wavefront.py
```

The GEO command rebuilds the full family. Inspect unrelated binary differences before committing. The generator produces both named GLBs, both ZIPs and the searchable catalog and download indexes. The [static deployment list](../../release/static-artifact.json) includes the two archives. Unzip with paths preserved, then import the OBJ. A basic MTL reader can omit normal and roughness extensions. The GLB carries the PBR material definitions used by the application.

## Reproduce the review

```sh
node scripts/review-geo-models.mjs runtime/geo-review/before d28b95d
node scripts/review-geo-models.mjs runtime/geo-review/after
```

The script uses the locally installed Playwright Chromium and project Three.js. The optional Git revision supplies baseline GLBs without checking out older code. The camera, exposure, lights, output size and rendering code are shared across both runs. Each run writes JPEG views and JSON measurements. Scripts run locally without deploying the site.

The full pass uses `npm run check`, `npm run test:unit`, `npm run test:python`, `npm run test:browser`, `npm run check:budgets` and `npm run build`. The browser suite uses its own data root. Release catalogs are validated separately from browser fixtures.
