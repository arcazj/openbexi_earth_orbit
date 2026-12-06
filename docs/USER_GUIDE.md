# User guide

## Globe and catalog

The left menu opens with **Views & Time** and **Tracked Objects - Matches** expanded. Views & Time stays open as you switch between the other sections.

- Globe and Mercator views show positioned spacecraft, orbital paths, launches and confirmed decays. Choose **View full orbit** on the globe to see the spacecraft’s icon on its path. Use the top toolbar to fit Earth or inspect the spacecraft from its Earth-facing side, from the side, or from the front of a reflector when the model includes that view. Drag, pan, scroll or pinch to adjust the camera. **Behind Earth · Locate** brings an obscured spacecraft into view.
- The globe starts in **MEO**. Choose **Browse catalog results** in the right-hand Catalog panel to open **On map** for the selected orbits, object types and tags. Selecting a tag opens its matches immediately. Choose **All** under orbit to browse every orbit. **All matches** includes current records without a position, and **Include history** adds decayed objects. Current spacecraft include those still in orbit after their mission ends.
- On selection, the Python server checks the object's saved orbital elements. It requests only that NORAD ID from CelesTrak when due and saves newer validated elements in the runtime database. A newer epoch from an incremental catalog update is saved on selection, including during the two-hour provider interval. Use `--selection-refresh-hours` to increase it or `--no-selection-refresh` for offline browsing.
- **Satellite Model Viewer** starts collapsed above **Catalog data** in the right panel. Expand it to rotate the selected spacecraft or open the full viewer. **OMM details** starts closed on each selection. **Tracked record summary** contains coverage, counts and the map legend.
- Expand **REST API** below **Timelines** for the offline endpoint reference and OpenAPI schema. With the local Python server running, scripts can search tracked objects, read their current orbital elements and download a shared spacecraft model. [Catalog API walkthrough](SWAGGER.md#catalog-and-models)
- In Satellite Model Viewer, the left menu shows the tags available for the selected orbits and object types. Selecting a tag opens its matches. The right panel’s **Browse catalog results** opens the full catalog. Select a row to see the spacecraft’s model and facts. The right panel also includes camera views and comparison. Expand **GLB Information** for the reference axes, grid, wireframe, background, camera reset, auto-fit and model library. [Open the Satellite Model Viewer](../display_satellite.html)
- Choose **Space station** on the globe or in the model viewer to open the ISS or Tiangong. Tiangong’s model shows Tianhe, Wentian and Mengtian in their deployed T configuration. [View Tiangong](../display_satellite.html?norad=48274) · [Download its OBJ](../obj/exports/tiangong.zip)
- Choose **Telescope** or **Comets** under **Tracked Objects** to see the selected object's orbit. In the right panel, **View spacecraft** follows the telescope's 3D model and **View comet** follows the comet's position. The camera toolbar offers the full orbit, a side view and the Earth-facing or Sun-facing side at the same UTC. All 15 telescopes have an OBJ download, and retired missions offer a dated historical view. The four comet shortcuts use bundled trajectories. The data server can look up another comet by exact designation, such as **12P**. [Explore Webb at Sun–Earth L2](../index.html?observatory=webb&at=2026-12-02T00:00:00Z) · [Models and orbit data](THIRD_PARTY_NOTICES.md#telescopes-and-comets)

## Spacecraft models

- Search **Telesat LEO-1** or **43113** to inspect the Phase 1 spacecraft’s body-mounted solar panels and end fittings. [Open Telesat LEO-1](../display_satellite.html?norad=43113) · [Preview](../images/telesat-leo-1.png) · [Download the textured OBJ](../obj/exports/telesat-leo-1.zip)
- Search **Gravitas** or **68495** for K2 Space’s Mega-class demonstrator. Select **Payload deck** for a close look at the raised cover and surrounding tiles. [Open Gravitas](../display_satellite.html?norad=68495) · [Preview](../images/gravitas-68495.png) · [Download the textured OBJ](../obj/exports/gravitas.zip)
- Select a BeiDou MEO spacecraft by NORAD ID to inspect its antenna deck or body side. **Satellite facts** includes the IGS spacecraft and broadcast IDs, dated mass and downloads. [CAST · 43001](../display_satellite.html?norad=43001) · [SECM-A · 43245](../display_satellite.html?norad=43245) · [SECM-B · 44794](../display_satellite.html?norad=44794) · [Compare the three models at the same scale](../images/beidou-meo-models.png)
- The Spacebus examples reproduce three different solar-wing layouts. Open a spacecraft to inspect it and download its textured OBJ under **Satellite facts**. [C2 · APSTAR-6](../display_satellite.html?norad=28638) · [C3 · AMC-12](../display_satellite.html?norad=28526) · [C4 · Ciel-2](../display_satellite.html?norad=33453) · [Eurostar 3000 · Eutelsat W3A](../display_satellite.html?norad=28187) · [Compare the three Spacebus renders](../images/spacebus-c-class-models.png)
- The linked GEO model has aft and Earth-facing inspection views. Its Wavefront package includes geometry in metres, materials, textures and source notes. [Inspect the aft deck](../display_satellite.html?norad=43633&detail=aft) · [Download the OBJ package](../obj/exports/horizons-3e.zip)
- **Show Earth** places the spacecraft in front of a metre-scale WGS84 globe. Enter a NORAD ID and press Enter to use its published TLE. The viewer shows the UTC, latitude, longitude and altitude. A link with an `at` UTC parameter opens a fixed instant. Unidentified models show a labeled reference altitude. [Open a GEO spacecraft with Earth behind it](../display_satellite.html?norad=28358&earth=1)
- **Compare with** opens a close-up of the primary spacecraft against true-scale Earth. **TLE positions** gives each independent orbit’s latitude, longitude and WGS84 altitude at the displayed UTC. **Orbit details** lists the element epochs. If the published positions of a documented servicing pair differ by more than 1 km, the comparison shows both independent orbits. Click a distant secondary’s locator to visit it or choose **Back to primary**. The locator and the panel report when Earth blocks the view.
- **View full orbit** frames both positions and their straight-line separation. **Show Orbit** adds one revolution for each spacecraft, with a solid or dashed path and a named legend. A documented docked pair stays together as one model assembly and shares one orbit. **Copy snapshot link** saves the camera, zoom, UTC, Earth and orbit settings, and the TLEs used for the comparison. [Compare two GEO spacecraft](../display_satellite.html?norad=28358&compare=36581&view=overview&orbits=1&at=2026-11-24T12%3A00%3A00Z)
- After choosing a comparison view, drag to orbit, right-drag to pan, or scroll to zoom. Touch supports one-finger orbit and two-finger pan and zoom. Choose the same preset again to reset the framing. **Inspect both models** applies the same camera to both panes so the spacecraft stay at equal scale.
- Search for **Amazon Leo** or **Kuiper** to find production spacecraft. Enable **History** to compare KuiperSat-2 (`58013`) with a production vehicle (`63724`). Each reviewed configuration includes hardware close-ups and GLB and Wavefront downloads. [Kuiper flight inventory](KUIPER_MODEL_REVIEW.md) · [Galileo flight inventory](GALILEO_MODEL_REVIEW.md) · [Argos host inventory](ARGOS_MODEL_REVIEW.md)
- For an example with published hardware dimensions, `33275` shows two 2.3 m reflectors and four panels per solar wing. [Spacecraft model references](THIRD_PARTY_NOTICES.md)

## Sky and simulation time

To explore from disk, double-click [gaia-standalone.html](../gaia-standalone.html). You can copy this one file to another computer. Opening the project's `index.html` from disk also takes you to Gaia Explorer. As you zoom or drag, the viewer loads the saved images under the camera and updates the star labels. The full sky has DSS2 imagery sampled at 77 arcseconds per pixel. Around fixed destinations, the saved images reach 4.2 and then 0.805 arcseconds per pixel. The Hubble fields in M31 reach 0.05 arcseconds per pixel. **Finest saved image at this position** means that further zoom magnifies the current photograph.

For an offline example, choose **Star clusters → M7**, zoom in and drag across the cluster. **Explore this region** lists stars in view. Select a Gaia DR3 identifier to inspect the saved measurement. The bundled catalogue samples a 0.45° radius around each prepared field through G magnitude 14 and its central 0.045° through G magnitude 19. The two samples are capped at 600 and 300 records per field. Hipparcos provides the all-sky reference stars.

Choose **Galaxies → M31** and drag past Andromeda’s disk. Nine overlapping DSS2 photographs cover the surrounding sky at 12.883 arcseconds per pixel out to at least 9° from the galaxy’s centre, with saved Gaia DR3 measurements through G magnitude 11. Beyond the saved detail, choose **Load online data** once while connected. The viewer then requests imagery and catalogue data for each new field after you stop moving.

To prepare another area before disconnecting, add its name and ICRS coordinates in degrees to `data/standalone/regions.json`, for example `[{"name":"My field","ra":120.5,"dec":-12.3}]`. In a project checkout with the npm dependencies installed, run `npm run prepare:gaia-fields` while online. Copy the rebuilt HTML file to the offline computer. The additional areas appear in **Quick destinations** and load automatically when you pan through them.

- **Views & Time → Gaia explorer** opens the bundled Hipparcos sky. Use the mouse wheel, pinch, or zoom buttons to explore, or choose the Pleiades to jump to a star field. The sky and previously loaded fields respond as you move. After you pause, the explorer loads Gaia sources for the visible area. Browsing is anonymous. If Gaia DR4 is unavailable, the explorer tries DR3 and identifies the provider in the status. If all providers are offline, the reference sky and cached fields remain available. Click a star or a labeled galaxy candidate to inspect it. A host star’s details include its confirmed planets. Clearing the checkbox restores the previous view. [Data sources and distance estimates](THIRD_PARTY_NOTICES.md#gaia-explorer)
- Leave **Catalogue markers** on to see names and HIP or Gaia identifiers. Zooming reveals progressively fainter sources. Select a label, a star marker or an entry in **Explore this region** to see its full identifier. For an offline example, choose **Star clusters → M7** and zoom in twice. The bundled Hipparcos catalogue covers the sky, and the live Gaia service reaches fainter sources. A narrow photographic field can contain stars beyond the bundled catalogue. The field heading reports an unavailable service or an empty Gaia result. The satellite results panel returns to its previous state when you leave Gaia.
- Pan in any direction to explore the DSS2 Color photographic sky. The five destination menus list 30 galaxies, 25 stars, 25 nebulae, 15 star clusters and five black holes or quasars. Choosing an object frames its surroundings and displays its approximate distance. **Galaxies → Milky Way** looks toward the Galactic Center from inside the disk. **Stars → Sol** marks the Sun’s approximate position and apparent disk as seen from Earth at the selected simulation date. Black hole destinations show their surrounding optical fields.
- Choose **Galaxies → M31 · Andromeda Galaxy** to frame its optical disk. **Resolved stars** takes you to a Hubble PHAT field in the northern disk. Zoom further to inspect individual stellar images, or turn off **Catalogue markers** for a clear view of the photograph. **Fit M31** returns to the whole galaxy. The all-sky map, destination previews, M31 nucleus and example star field are bundled. After you stop moving, further close-ups load on demand. The survey status shows the image source and pixel scale. [DSS2 coverage](https://skies.esac.esa.int/DSSColor/) · [Hubble PHAT](https://archive.stsci.edu/hlsp/phat)
- Solar System starts in educational mode with the existing illustrative sizes. Uncheck Educational mode for a bounded JPL-derived Solar System ephemeris, complete orbit guides and physical Sun/planet sizes. Precise playback stays inside its validated dataset; guide coverage does not extend playback.
- Satellite and Solar System views start **Live at 1 sec/s**, following current UTC. Satellite playback offers **sec/s**, **min/s** and **hour/s** beside Play/Pause. Solar System playback also offers day/s and, under Advanced, year/s. Both support pause and reverse. **Live** returns to the current time at 1 sec/s. The data status banner reports catalog freshness.
- A bottom data-health disclosure shows source checks, content ages, partial coverage and update failures. The Python server checks for updates in the background; static hosting uses packaged snapshots.
- Experimental browser and authenticated server close-approach screening. No operational collision-risk or collision-probability claim.

## Images

These screenshots show the globe and constellation views in earlier releases.

[![Earth orbit view](../images/openbexi_earth_orbit_ex1.png)](../images/openbexi_earth_orbit_ex1.png)
[![Low Earth orbit communications constellation](../images/openbexi_earth_orbit_STARLINK.PNG)](../images/openbexi_earth_orbit_STARLINK.PNG)
[![Near-polar communications constellation](../images/openbexi_earth_orbit_ONEWEB.PNG)](../images/openbexi_earth_orbit_ONEWEB.PNG)

## Requirements

Use Node 20.19+, 22.13+ or 24.x with npm 10+, Python 3 (CI uses 3.12), and a modern WebGL 2 browser. CI uses Node 22. See [dependencies](engineering/DEPENDENCIES.md) and [licensing](../LICENSE.md) before reuse.

## Quick Start

```powershell
npm ci
npm run serve
# Open http://127.0.0.1:8000/index.html
```

The server starts background maintenance by default and evaluates each source on its own daily clock. Validated candidates are promoted atomically in private runtime storage; repository snapshots stay unchanged. Provider cooldowns, errors and incomplete responses can delay fresh data. Use `node scripts/python.mjs server.py --no-data-update` for offline work.

`npm run build` creates the curated `dist/` app. Serve that directory over HTTP; file URLs are unsupported. Static hosting cannot update providers. See [server setup](engineering/SERVER_DEPLOYMENT.md), [static hosting](engineering/STATIC_DEPLOYMENT.md), and [Solar System Ephemeris](science/SOLAR_SYSTEM.md).

## API

Start the API with `npm run serve` or `py server.py --host 127.0.0.1 --port 8000`.

The server is loopback-only by default. `--allow-public` requires an explicit deployment/security review. Send scoped tokens through `Authorization: Bearer ...`; never place them in URLs, browser storage, source files or logs. See [server configuration](engineering/SERVER_DEPLOYMENT.md).

- [Static Swagger UI](../swagger.html)
- [API reference](SWAGGER.md)
- [Rendered API reference](../markdown_viewer.html?source=docs/SWAGGER.md&title=Swagger%20API)
- [Live Swagger UI](http://127.0.0.1:8000/docs) - requires the Python server
- [OpenAPI JSON](http://127.0.0.1:8000/openapi.json) - requires the Python server

| Endpoint | Purpose | Authentication |
| --- | --- | --- |
| [`GET /api/health`](http://127.0.0.1:8000/api/health), [`GET /api/version`](http://127.0.0.1:8000/api/version) | Server health and authoritative release metadata | None |
| [`GET /api/gp`](http://127.0.0.1:8000/api/gp), [`GET /api/gp-metadata`](http://127.0.0.1:8000/api/gp-metadata) | Primary GP/OMM catalog and metadata | None |
| [`GET /api/satellites`](http://127.0.0.1:8000/api/satellites) | Preferred GP catalog with legacy TLE fallback | None |
| [`GET /api/tle`](http://127.0.0.1:8000/api/tle) | Deprecated numeric/Alpha-5 TLE compatibility subset; not complete six-digit coverage | None |
| [`GET /api/launches`](http://127.0.0.1:8000/api/launches), [`GET /api/decayed`](http://127.0.0.1:8000/api/decayed) | SATCAT-backed launch events and confirmed decays | None |
| [`GET /api/tracked-objects/manifest`](http://127.0.0.1:8000/api/tracked-objects/manifest), `GET /api/tracked-objects/chunks/{file_name}` | Tracked-object manifest and allowlisted chunks; incoherent pointer, closure, or current GP/SATCAT lineage fails closed with bounded `503 TRACKED_CATALOG_UNAVAILABLE` | None |
| [`GET /api/satellite-metadata`](http://127.0.0.1:8000/api/satellite-metadata), [`GET /api/display-satellite-models`](http://127.0.0.1:8000/api/display-satellite-models) | Satellite metadata and supported model manifest | None |
| [`GET /api/data-update-status`](http://127.0.0.1:8000/api/data-update-status) | Scheduler lifecycle, per-dataset due/status/error fields, six-component data revision, freshness, and reconciliation diagnostics | None |
| `GET /api/v1/health/live`, `/health/ready`, `/capabilities` | Durable-service discovery, readiness, and supported limits | None |
| `GET /api/v1/catalog-revisions`, `/screening-jobs`, `/conjunction-events` | Revision, job, and event queries | Viewer bearer token or higher |
| `POST`, `DELETE`, retry, and replay job routes | Submit, cancel, retry, or replay durable screening jobs | Analyst bearer token or higher; mutating creates/replays require `Idempotency-Key` |
| `GET /api/v1/screening-jobs/{job_id}/stream` | Resumable server-sent job progress | Viewer bearer token or higher; resume with `Last-Event-ID` |

## Tools

Use `tools/satellite_data_tools.py` for maintained data commands and `server.py` for the local service. `npm run serve:update` remains compatible with the default daily scheduler.

Subcommands: `export-gp`, `export-tle`, `refresh-satcat`, `build-launches`, `build-decayed-db`, `build-tracked`, `maybe-update`, `stage-update`, `plan`, `resume-provider`, `import-candidate`, `validate-candidate`, `promote-candidate`. The normal GP/TLE path is incremental; `--all` reconciles the configured scope and does not promise global coverage. See [data maintenance](engineering/DATA_MAINTENANCE.md) for options and failure handling.

`tools/build_orbit_models.py` regenerates shared fleet meshes, the display manifest and the NORAD-to-model index. The model references and regeneration commands are in the [model notices](THIRD_PARTY_NOTICES.md).

`tools/generate_jpl_ephemeris.py` builds bounded JPL tables; `tools/preprocess_star_catalog.py` prepares star data. Performance tools: `npm run benchmark:full-catalog`, `npm run benchmark:v21-service`, `npm run benchmark:v25-browser`. Keep benchmark data and private runtime snapshots out of publications.

## Testing

`npm run check` validates syntax, metadata, documentation, notices, vendors, artifact closure, frozen science and size budgets. `npm test` runs JavaScript, Python and browser suites. See [testing and evidence](TESTING.md) for results and limitations. Software-rendered startup/frame targets remain unmet; independent scientific, security and physical-device qualification remain pending.
