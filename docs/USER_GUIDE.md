# User guide

## Globe and catalog

The left menu opens with **Views & Time** and **Tracked Objects - Matches** expanded. Views & Time stays open as you switch between the other sections.

The right panel starts with **Catalog and object information** open. Select any orbit, object type or tag on the left to return to it. **Interactive Demos** contains the first 24 [gallery views](../README.md#explore-openbexi-earth-orbit). **Interactive lessons**, **More ways to explore**, and **Playback and hands-on learning** each offer four more views. Open a section and choose a thumbnail. Only one section opens at a time.

- Globe and Mercator views show positioned spacecraft, orbital paths, launches and confirmed decays. Choose **View full orbit** on the globe to see the spacecraft’s icon on its path. Use the top toolbar to fit Earth or inspect the spacecraft from its Earth-facing side, from the side, or from the front of a reflector when the model includes that view. Drag, pan, scroll or pinch to adjust the camera. **Behind Earth · Locate** brings an obscured spacecraft into view. **Back to model** centers the selection with Earth behind it. Use **More views** to reveal additional camera angles on narrow screens.
- The globe opens with **MEO** and all object types selected. The right-hand results list fills the space above the timeline or status bar. Search here by name or NORAD ID. After closing it, choose **Browse catalog results** to reopen it. Choose **All** under orbit and search for **Starlink** or **25544** (ISS). Selecting a tag opens its matches immediately. **All matches** includes current records without a position, and **Include history** adds decayed objects. Current spacecraft include those still in orbit after their mission ends.
- On selection, the Python server checks the object's saved orbital elements. It requests only that NORAD ID from CelesTrak when due and saves newer validated elements in the runtime database. A newer epoch from an incremental catalog update is saved on selection, including during the two-hour provider interval. Use `--selection-refresh-hours` to increase it or `--no-selection-refresh` for offline browsing.
- **Satellite Model Viewer** starts collapsed above **Catalog data** in the right panel. Expand it to rotate the selected spacecraft or open the full viewer. **OMM details** starts closed on each selection. **Tracked record summary** contains coverage, counts and the map legend.
- Expand **REST API** below **Timelines** for the offline endpoint reference and OpenAPI schema. With the local Python server running, scripts can search tracked objects, read their current orbital elements and download a shared spacecraft model. [Catalog API walkthrough](SWAGGER.md#catalog-and-models)
- In Satellite Model Viewer, the left menu shows the tags available for the selected orbits and object types. Selecting a tag opens its matches. The right panel’s **Browse catalog results** opens the full catalog. Select a row to see the spacecraft’s model and facts. Choose a comparison in the right panel. The camera presets and the **Show Earth**, **Show Orbit** and **Show footprint** switches are above the scene. Expand **GLB Information** for the reference axes, grid, wireframe, background, camera reset, auto-fit and model library. [Open the Satellite Model Viewer](../display_satellite.html)
- Choose **Space station** on the globe or in the model viewer to open the ISS or Tiangong. Tiangong’s model shows Tianhe, Wentian and Mengtian in their deployed T configuration. [View Tiangong](../display_satellite.html?norad=48274) · [Download its OBJ](../obj/exports/tiangong.zip)
- Choose **Telescope** or **Comets** under **Tracked Objects** to see the selected object's orbit. Choose **Back to model** above the scene to follow the telescope or comet with Earth behind it. The camera toolbar offers the full orbit, a side view and the Earth-facing or Sun-facing side at the same UTC. All 15 telescopes have an OBJ download, and retired missions offer a dated historical view. The four comet shortcuts use bundled trajectories. The data server can look up another comet by exact designation, such as **12P**. [Explore Webb at Sun–Earth L2](../index.html?observatory=webb&at=2026-12-02T00:00:00Z) · [Models and orbit data](THIRD_PARTY_NOTICES.md#telescopes-and-comets)

### Recent Chinese LEO spacecraft

The catalogue includes 12 illustrated exteriors covering 86 named Chinese low Earth orbit payloads launched between 1 October and 11 December 2026. Related launches can share a model. The 18 payloads identified only by generic object letters in this group retain the reference marker.

| Spacecraft | Example NORAD ID | What the model shows |
| --- | --- | --- |
| [Gaofen-7 02](../display_satellite.html?norad=101644&earth=1&at=2026-12-15T00:30:00Z) | 101644 | Stereo camera openings and thermal blankets |
| [Qianfan 17 / SpaceSail](../display_satellite.html?norad=101281&earth=1&at=2026-12-15T00:55:00Z) | 101281 | Flat antenna deck and one folding solar wing |
| [Shenzhou-24](../display_satellite.html?norad=101512&earth=1&at=2026-12-15T00:30:00Z) | 101512 | Docking collar, return capsule and service module |
| [Haidian-1](../display_satellite.html?norad=101557) | 101557 | DEAR family return section |
| [Tiangang-01](../display_satellite.html?norad=101553) | 101553 | Navigation platform and dish antennas |
| [Tanluozhe-1 A](../display_satellite.html?norad=101330) and [B/C/D](../display_satellite.html?norad=101333) | 101330, 101333 | Main spacecraft and smaller companions |
| [Hulianwang / Guowang](../display_satellite.html?norad=101424) and [Xiguang-4 01](../display_satellite.html?norad=101142) | 101424, 101142 | Representative communications and imaging platforms |
| [Yaogan-50](../display_satellite.html?norad=101520), [compact Yaogan](../display_satellite.html?norad=101642) and [Shijian-24](../display_satellite.html?norad=101415) | 101520, 101642, 101415 | Representative closed spacecraft bodies with illustrative wings |

Choose **Show Earth** or **Show Orbit** with a valid orbital position to display **Lighting**. Use **Roll** to turn the model about its Earth-facing axis. Articulated wings rotate about the spar toward the Sun. **Sun-facing view** appears under **More views** on smaller screens. The angle and wing motion are simulated.

The dated examples use the December 2026 element snapshot. If the available elements no longer cover that UTC, select a time near their epoch or turn off both orbit layers to inspect the studio model. For an eclipse example with the December snapshot, compare [Gaofen in shadow](../display_satellite.html?norad=101644&earth=1&at=2026-12-15T00:00:00Z) with [Gaofen in partial sunlight](../display_satellite.html?norad=101644&earth=1&at=2026-12-15T00:05:32Z). The **Photorealistic**, **Scientific** and **Inspection** modes use the lighting described below.

Download the GLB or extract the complete OBJ archive with its MTL, textures and source notes. The files show a static deployed configuration. See [model sources and limitations](THIRD_PARTY_NOTICES.md#chinese-leo-spacecraft).

### Telescope lighting and pointing

All 15 telescopes have a **Lighting** menu in close-up. Open [Hubble above Earth](../index.html?observatory=hubble&observatoryView=object&at=2026-12-02T00:56:00Z), [Webb’s mirror view](../index.html?observatory=webb&observatoryView=object&at=2026-12-02T00:00:00Z), [Chandra’s instrument view](../index.html?observatory=chandra&observatoryView=object&at=2026-12-02T00:00:00Z) or [Gaia during its mission](../index.html?observatory=gaia&observatoryView=object&at=2020-06-01T00:00:00Z). Drag to orbit the camera. Switch to **Sun-facing view** to see the side facing the Sun at the same UTC.

Adjust **Optical axis to Sun** to change the telescope’s pointing. Gaia, Hipparcos and Planck instead offer **Spin axis to Sun**. On Hubble, Chandra, XMM-Newton and Fermi the solar wings turn to follow the Sun as you change the angle. Fixed panels move with the spacecraft. The pointing, slider limits and wing motion are illustrative. The orbit data supplies positions and velocities only.

- **Photorealistic** adds fill light and filmic exposure to show details on the shaded side. Surfaces near Earth can reflect the sunlit globe. Deep-space telescopes use a simulated reflection environment.
- **Scientific** uses the calculated sunlight, Earth shadow and an estimate of Earthshine. Webb’s cold side and Hubble in eclipse can look almost black. Use **Sun-facing view** to see the illuminated side.
- **Inspection** uses fixed studio lighting. The separate **Inspect model** viewer also uses studio lighting and offers GLB and OBJ downloads.

To watch Hubble emerge from Earth’s shadow, [start at 00:23:50 UTC on 2 December 2026](../index.html?observatory=hubble&observatoryView=object&at=2026-12-02T00:23:50Z) and play at one second per second. The lighting indicator reports partial sunlight during the transition. Turning off **Show Earth** hides the globe while preserving its shadow and reflections.

## Satellite facts

Search by name or NORAD ID and open **Catalog data** on the globe or **Satellite Facts** in the model viewer. Mission type, manufacturer, bus, owner, operator, launch date, launch vehicle, mass, planned lifetime and power appear when sources provide them. Missing values stay blank or are omitted. A catalog owner can differ from the operator. Estimated masses and uncertain mission types are marked.

A nominal orbit describes an intended location. A dated longitude is a catalog observation at the indicated UTC time. Neither gives a real-time position. The planned lifetime is a design figure. A spacecraft can remain active longer or leave service sooner. Array power and end-of-life power are separate ratings.

The reference tables use [Jonathan McDowell’s GCAT](https://planet4589.org/space/gcat/root.html) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and individual mission references. When sources disagree, the reference and alternate value are identified. The local tables load on demand. A missing table leaves the basic catalog available.

## Spacecraft models

- Search **Telesat LEO-1** or **43113** to inspect the Phase 1 spacecraft’s body-mounted solar panels and end fittings. [Open Telesat LEO-1](../display_satellite.html?norad=43113) · [Preview](../images/telesat-leo-1.png) · [Download the textured OBJ](../obj/exports/telesat-leo-1.zip)
- Search **Gravitas** or **68495** for K2 Space’s Mega-class demonstrator. Select **Payload deck** for a close look at the raised cover and surrounding tiles. [Open Gravitas](../display_satellite.html?norad=68495) · [Preview](../images/gravitas-68495.png) · [Download the textured OBJ](../obj/exports/gravitas.zip)
- Select a BeiDou MEO spacecraft by NORAD ID to inspect its antenna deck or body side. **Satellite facts** includes the IGS spacecraft and broadcast IDs, dated mass and downloads. [CAST · 43001](../display_satellite.html?norad=43001) · [SECM-A · 43245](../display_satellite.html?norad=43245) · [SECM-B · 44794](../display_satellite.html?norad=44794) · [Compare the three models at the same scale](../images/beidou-meo-models.png)
- The Spacebus examples reproduce three different solar-wing layouts. Open a spacecraft to inspect it and download its textured OBJ under **Satellite facts**. [C2 · APSTAR-6](../display_satellite.html?norad=28638) · [C3 · AMC-12](../display_satellite.html?norad=28526) · [C4 · Ciel-2](../display_satellite.html?norad=33453) · [Eurostar 3000 · Eutelsat W3A](../display_satellite.html?norad=28187) · [Compare the three Spacebus renders](../images/spacebus-c-class-models.png)
- The linked GEO model has aft and Earth-facing inspection views. Its Wavefront package includes geometry in metres, materials, textures and source notes. [Inspect the aft deck](../display_satellite.html?norad=43633&detail=aft) · [Download the OBJ package](../obj/exports/horizons-3e.zip)
- **Show Earth** places the spacecraft in front of a metre-scale WGS84 globe. Enter a NORAD ID and press Enter to use its published TLE. The viewer shows the UTC, latitude, longitude and altitude. A link with an `at` UTC parameter opens a fixed instant. If orbital data is missing or stale, **Back to model** can show an illustrative Earth at a labeled reference altitude. Orbit and footprint controls are unavailable in that view. [Open a GEO spacecraft with Earth behind it](../display_satellite.html?norad=28358&earth=1)
- **Compare with** opens a close-up of the primary spacecraft against true-scale Earth. **TLE positions** gives each independent orbit’s latitude, longitude and WGS84 altitude at the displayed UTC. **Orbit details** lists the element epochs. If the published positions of a documented servicing pair differ by more than 1 km, the comparison shows both independent orbits. Click a distant secondary’s locator to visit it or choose **Back to primary**. The locator and the panel report when Earth blocks the view.
- **View full orbit** frames both positions and their straight-line separation. **Show Orbit** adds one revolution for each spacecraft, with a solid or dashed path and a named legend. A documented docked pair stays together as one model assembly and shares one orbit. **Copy snapshot link** saves the camera, zoom, UTC, Earth and orbit settings, and the TLEs used for the comparison. [Compare two GEO spacecraft](../display_satellite.html?norad=28358&compare=36581&view=overview&orbits=1&at=2026-11-24T12%3A00%3A00Z)
- After choosing a comparison view, drag to orbit, right-drag to pan, or scroll to zoom. Touch supports one-finger orbit and two-finger pan and zoom. Choose the same preset again to reset the framing. **Inspect both models** applies the same camera to both panes so the spacecraft stay at equal scale.
- Search for **Amazon Leo** or **Kuiper** to find production spacecraft. Enable **History** to compare KuiperSat-2 (`58013`) with a production vehicle (`63724`). Each reviewed configuration includes hardware close-ups and GLB and Wavefront downloads. [Kuiper flight inventory](KUIPER_MODEL_REVIEW.md) · [Galileo flight inventory](GALILEO_MODEL_REVIEW.md) · [Argos host inventory](ARGOS_MODEL_REVIEW.md)
- For an example with published hardware dimensions, `33275` shows two 2.3 m reflectors and four panels per solar wing. [Spacecraft model references](THIRD_PARTY_NOTICES.md)

## Sky and simulation time

To explore from disk, double-click [gaia-standalone.html](../gaia-standalone.html). You can copy this one file to another computer. Opening the project's `index.html` from disk also takes you to Gaia Explorer. As you zoom or drag, the viewer loads the saved images under the camera and updates the star labels. The full sky has DSS2 imagery sampled at 77 arcseconds per pixel. Around fixed destinations, the saved images reach 4.2 and then 0.805 arcseconds per pixel. The Hubble fields in M31 reach 0.05 arcseconds per pixel. **Finest saved image at this position** means that further zoom magnifies the current photograph.

For an offline example, choose **Star clusters → M7**, zoom in and drag across the cluster. **Explore this region** lists stars in view. Select a Gaia DR3 identifier to inspect the saved measurement. The bundled catalogue samples a 0.45° radius around each prepared field through G magnitude 14 and its central 0.045° through G magnitude 19. The two samples are capped at 600 and 300 records per field. Hipparcos provides the all-sky reference stars.

Choose **Galaxies → M31** and drag past Andromeda’s disk. Nine overlapping DSS2 photographs cover the surrounding sky at 12.883 arcseconds per pixel out to at least 9° from the galaxy’s centre, with saved Gaia DR3 measurements through G magnitude 11. Beyond the saved detail, choose **Load online data** once while connected. The viewer then requests imagery and catalogue data for each new field after you stop moving.

To prepare another area before disconnecting, add its name and ICRS coordinates in degrees to `data/standalone/regions.json`, for example `[{"name":"My field","ra":120.5,"dec":-12.3}]`. In a project checkout with the npm dependencies installed, run `npm run prepare:gaia-fields` while online. Copy the rebuilt HTML file to the offline computer. Enter the field’s name in **Search the sky** to go there directly. Its saved images also load when you pan through it.

- **Views & Time → Gaia explorer** opens the bundled Hipparcos sky. Drag to pan. Zoom with the wheel or a pinch, or focus the map and press **+** or **−**. The upper-right UTC clock stays visible. **Close**, **Escape**, clearing the Gaia checkbox, or switching views brings back the Time controls with the same playback settings.
- Use **Search the sky** to find a name or catalogue identifier, such as **M31**, **Seven Sisters**, or **51 Pegasi system**. Press **Enter** to open a match. The menus below search also take you to galaxies, stars, nebulae, clusters, black holes, quasars and exoplanets. Selecting an exoplanet centres its host and shows its orbital period. **Galaxies → Milky Way** looks toward the Galactic Center. **Stars → Sol** shows the Sun’s position and apparent disk at the simulation date.
- Leave **Catalogue markers** on to see names and identifiers. Select a marker or an entry in **Explore this region** to see its record under **Object and sky information**. After you stop moving, the explorer can load fainter Gaia sources. If DR4 is unavailable, it tries DR3. A catalogue error appears beside **Retry**. Saved sources and photographs remain available offline. [Data sources and distance estimates](THIRD_PARTY_NOTICES.md#gaia-explorer)
- Choose **Galaxies → M31 · Andromeda Galaxy** to frame its optical disk. **Resolved stars** takes you to a Hubble PHAT field in the northern disk. Zoom further to inspect individual stellar images, or turn off **Catalogue markers** for a clear view of the photograph. **Fit M31** returns to the whole galaxy. The map’s accessible description gives the image source and pixel scale. [DSS2 coverage](https://skies.esac.esa.int/DSSColor/) · [Hubble PHAT](https://archive.stsci.edu/hlsp/phat)
- Solar System starts in educational mode with the existing illustrative sizes. Uncheck Educational mode for a bounded JPL-derived Solar System ephemeris, complete orbit guides and physical Sun/planet sizes. Precise playback stays inside its validated dataset; guide coverage does not extend playback.
- Satellite and Solar System views start **Live at 1 sec/s**, following current UTC. Satellite playback offers **sec/s**, **min/s** and **hour/s** beside Play/Pause. Solar System playback also offers day/s and, under Advanced, year/s. Both support pause and reverse. **Live** returns to the current time at 1 sec/s. The data status banner reports catalog freshness.
- Drag the rate slider left to reverse or right to advance. The center pauses playback. Arrow keys adjust the rate by one unit. Use **Shift** with an arrow key or the **−** and **+** buttons for 0.1-unit steps. Hold **Shift** when starting a drag for finer movement.
- Choose **↺ Now** to jump to the current UTC and center the slider at zero. The time stays paused and your selected unit, camera and layers are preserved. Choose **Live** to follow current UTC continuously at one second per second.
- Open the calendar beside the slider or select the UTC clock. Choose a day, adjust the time in seconds, minutes or hours, then choose **Go to UTC**. Single arrows change the month and double arrows change the year. While a day has focus, use the arrow keys to move by one day or one week. **Cancel** discards the draft. This pauses playback at the chosen instant. The displayed time is UTC in every time zone.
- While comparing spacecraft, **Lock selection** keeps a selected service vehicle visible when other missions are in its history. The comparison uses a common UTC for both spacecraft. **Valid** indicates usable orbital inputs. **Estimated** marks historical or backward propagation. **Unavailable** identifies a coverage gap. **Return to data** jumps to the time shown on the held scene.
- A bottom data-health disclosure shows source checks, content ages, partial coverage and update failures. The Python server checks for updates in the background; static hosting uses packaged snapshots.
- Experimental browser and authenticated server close-approach screening. No operational collision-risk or collision-probability claim.

## Historic docking replay

Open [IS-1002 / MEV-2](../index.html?scene=docking-replay) or search for **Intelsat 10-02**, **28358**, **MEV-2** or **46113** and choose **Docking replay**. The four cameras share a clock. Choose **Flyaround**, **Align** or **Grapple**, then press **Play**. **Auto** slows the approach. Use reverse, step, restart or a bookmark to revisit a detail. Expand any camera to inspect the mechanism.

The confirmed event occurred on April 12, 2021 at 17:34 UTC. The model estimates motion and intermediate times. Open **Flight imagery & sources** to compare the animation with Northrop Grumman images. **AI Support** explains capture and life extension. **Orbit archive** and **Live orbit** use separate, later catalog data. See the [replay guide](spacecraft/DOCKING_REPLAY.md) for the evidence and assumptions.

## Learning with a scene

Choose an object in the catalog or select a thumbnail in the [gallery](../README.md#explore-openbexi-earth-orbit). Standard examples open **Catalog and object information**. Learning examples open **AI Support**. Opening another section keeps the simulation running.

Use **Scene controls** on the left to return Home, reset the camera, copy a starting link with Share, enter Fullscreen or bookmark a view. Previous and Next revisit scenes or recent selections.

- Select **Live** on the camera toolbar below the slider to play at 1× from the displayed time. This keeps historical examples at their original date. On the globe, **UTC** jumps to the current time.
- Choose **1×**, **10×** or **60×** beside Live. On a narrow toolbar, use the speed menu. At 60×, one real second advances an orbit by one simulated minute. Selecting a preset also starts a paused scene.
- Use **Follow object** to center a moving spacecraft against Earth. On a narrow toolbar the button reads **Follow**. Select it again to switch to the full orbit. The control requires an available orbit and a compatible camera. Use **More views** if the toolbar is crowded.
- Drag the slider right to speed up, left past the center to reverse, or to the center to pause. Live focuses the slider so the arrow keys also work. Green indicates normal playback, blue indicates faster playback and amber indicates reverse. The rate is shown beside the slider.
- In the model viewer, **Orbit** advances a spacecraft using its orbital elements. **Rotation** turns the camera around a model for inspection, including a design such as Starlink V3 with no selected satellite. The Earth behind a design is a visual reference.
- Select **AI Support** at the top of the right panel. Set your expertise level and choose a suggested question. Answers appear directly below the suggestions. A 3D request keeps the assistant open while changing the scene.
- In **Interactive lessons**, choose **Guided lesson**, **Quiz me** or **Guided tour**. Use **Undo view** in **Scene controls** to restore a camera preset.
- A locator appears when the camera points away from Earth in supported orbital views. Select it to bring Earth behind the object. Distances are measured from the camera to Earth’s center. Reference Earth is illustrative. The star atlas, studio and comparison grids can show objects without any physical Earth position.
- The offline guide matches local lessons and simple requests such as “show the ground track”. It needs no credentials. It can only answer topics covered by these lessons.

### Try a guided lesson

Open [Starlink V3](../index.html?scene=starlink-v3) with **AI Support** open. Choose **Show me in 3D** to try a camera angle. The suggested questions change when you switch objects, move the camera or change playback. A labeled example opens a separate scene.

Open **Interactive lessons** and select **Guided lesson**. It starts with an observation, introduces a more technical explanation and asks you to predict an outcome. Feedback explains each attempt. Choose the correct answer to unlock the final exercise, then apply what you learned by changing the view. **Expertise level** sets the depth of individual answers. The lesson progresses through its own four levels. All steps work offline.

### Compare spacecraft

1. Open [Tiangong at a fixed UTC](../display_satellite.html?norad=48274&earth=1&at=2026-12-20T02:30:00Z). In **Scene controls**, select **Pin this object**.
2. Select **ISS** in the same catalog. Choose **Compare in 3D** or ask the suggested comparison question. The pin lasts until you clear it or load a new page.
3. Compare the two altitude readings with the estimated separation. The viewer calculates these from one simulation instant. A small altitude difference can coexist with a large separation. Inspect both models to compare their shapes. For model-only designs, the comparison uses the inspection view. Held or unavailable positions cannot establish a current separation.
4. Choose **End comparison**, then **Clear pin** to start a new comparison.

### Optional AI connection

Try typing **show me the Moon** and pressing **Enter**. This opens the [3D Moon](../index.html?scene=moon) locally. Direct requests for Mars, Earth, the ISS, Starlink V3 and named gallery views work the same way. The **Show Moon in 3D** button and the form’s submit button also open the view without spending a question. A model’s suggested action still requires a click.

The amber badge shows **Connecting** during sign-in, **Ready** after the model list loads and **Thinking** while the model replies. Green **Connected** confirms a usable reply from the selected model. Red **Disconnected** means the offline guide is active. Amber **Check AI** points to an error in the panel. You can read a local explanation and retry the same question after resolving the problem. To check a hosted connection, select **How far away is the Moon?** and click **Ask AI**. This can incur a provider charge. Look for **1 reply received** and read the reply below **Suggested questions**. The assistant displays token usage and an estimated cost when the service provides those figures.

Try **Show me MEV-1** from the Chandra lesson. The viewer closes the telescope, switches to 3D and adjusts any filters that exclude the object. Use **Show NORAD 44625** to select by number. **Show me its full orbit**, **Show Earth behind the spacecraft** and **Accelerate time by 60 times** use the camera and playback controls. Availability depends on the selected object and its orbital data. **Compare MEV-1 and MEV-2** opens the comparison viewer. The historical approach replay covers MEV-2 and Intelsat 10-02.

Open **Connect an AI model** to see the options for this browser and site.

- **In this browser** uses a compatible built-in model without a key. If a download is needed, review the prompt before connecting. The app sends no questions to a hosted provider in this mode. A browser without a compatible model can still use **Ask guide**.
- **OpenAI**, **Anthropic** and **Google Gemini** appear when a hosted service is configured or you are running locally. For local use, run `npm run ai:local` in a second terminal with the app on port 8000. Verify the service address and enter a personal provider key. Sponsored pilots use an access code.
- For a local model, run the bridge and [a local chat server](engineering/AI_LEARNING.md#local-chat-servers), then choose **llama.cpp on this device** or **Ollama on this device**. Neither option needs a provider key.

Select **Connect** and choose a model. The app hides the key field and clears its contents. Leave **Reconnect automatically on this device** checked on a private, trusted device. The next time you open the same site in this browser profile, the app checks the model list and restores your choice. If the service or browser cannot save the connection, the settings show a warning. On shared devices, clear the checkbox before connecting.

- **Disconnect** ends the current session, clears the conversation and pauses automatic sign-in. **Reconnect** uses the saved connection again.
- **Change API key** lets you validate a replacement. The old saved connection remains paused until the new key succeeds.
- **Forget credentials** removes the connection from this browser profile. To revoke a key everywhere, use the provider’s dashboard.

There is no per-connection question cap. **Ask AI** submits the selected question. Automatic sign-in and clicking suggestions do not generate answers. Provider quotas, service rate limits and sponsored budgets still apply. Set billing limits with your provider.

The [Hubble example](../index.html?scene=ai-assistant) shows a labeled, recorded answer from a local model. You can open it without connecting. The guide suggests questions immediately. After a reply, **Suggested questions · AI** includes follow-ups from the model. Changing the expertise level or object clears previous follow-ups.

Only use a service you trust. The indicated service receives the key to list models and on each request. **Ask AI** sends the current scene summary, learning level, available actions, question and up to three prior exchanges about the same subject. The provider may retain data and charge for use. Avoid sensitive questions. Verify answers against the displayed data, dates and sources. A model can offer a demonstration. You choose whether to run it.

Use **Forget credentials** to remove a saved connection. **Clear conversation** keeps the connection. Closing the panel keeps the session available while you explore. See [service configuration](engineering/AI_LEARNING.md) for setup, limits and validation.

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
