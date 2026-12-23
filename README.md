# OpenBEXI Earth Orbit

Follow the International Space Station over Earth, inspect a satellite’s solar panels or explore the stars in Andromeda. OpenBEXI Earth Orbit is a browser-based simulator for learning how spacecraft move, how they work and what we can see from space.

**[Open the live demo](https://arcazj.github.io/openbexi_earth_orbit/index.html)** · [Quick Start](#quick-start) · [Explore the gallery](#explore-openbexi-earth-orbit) · [Licenses](#licenses)

## Quick Start

You can explore the live demo in a browser or install OpenBEXI Earth Orbit on your laptop or desktop. The globe, gallery and guided lessons work without an AI account.

### Run it on your computer

1. Install Node.js 22 (22.13 or later) with npm 10 or later and Python 3.12. Use a browser with WebGL 2 enabled. See [other supported versions](docs/USER_GUIDE.md#requirements).
2. Open the [GitHub repository](https://github.com/arcazj/openbexi_earth_orbit), select **Code → Download ZIP** and extract the archive.
3. Open a terminal in the extracted folder containing `package.json`. Run these commands in order.

```sh
npm ci
npm run serve
```

Keep the terminal open and visit [OpenBEXI on your computer](http://127.0.0.1:8000/index.html). The server checks for catalog updates in the background. To skip those checks, start it with `npm run serve -- --no-data-update --no-selection-refresh`.

Press **Ctrl+C** in the terminal to stop the server. Next time, run `npm run serve` from the same folder.

### Follow the space station

1. In **Tracked Objects - Matches** on the left, choose **All** in the orbit filters.
2. In **Catalog and object information** on the right, search for `25544`, the station’s catalog number. Select **International Space Station (ISS)**.
3. Choose **View full orbit** to see its path. Select **Live**, then **60×** to advance one simulated minute per second. On narrow screens, open **Speed** to choose the rate.
4. Choose **Follow object** to keep the station centered. Use the left panel to pick another object at any time.

The simulator estimates positions from orbital data. Use it for learning and exploration. It is not qualified for operational decisions.

## Explore OpenBEXI Earth Orbit

**Select a screenshot to open its interactive scene.** Select the title above it to view the full-size image. Each caption suggests something to try.

If a screenshot opens the default globe, the published app may lack that scene. Follow [Quick Start](#quick-start) and open the [local gallery](http://127.0.0.1:8000/markdown_viewer.html?source=README.md#explore-openbexi-earth-orbit). You can also browse the scenes in the app’s right panel, starting with **Interactive Demos**.

<!-- gallery -->
### Spacecraft models

| [Hubble](images/v2.7.5/hubble.jpg) | [James Webb](images/v2.7.5/webb.jpg) | [Gaofen-7 02](images/v2.7.5/gaofen-7.jpg) | [Qianfan 17](images/v2.7.5/qianfan-17.jpg) |
| :---: | :---: | :---: | :---: |
| [![Hubble with its aperture door open and solar arrays extended](images/v2.7.5/thumbs/hubble.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=hubble) | [![Webb’s gold mirror above its layered sunshield](images/v2.7.5/thumbs/webb.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=webb) | [![Gaofen-7 02 with two cameras and solar panels on both sides](images/v2.7.5/thumbs/gaofen-7.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=gaofen-7) | [![Qianfan 17 with a single extended solar array](images/v2.7.5/thumbs/qianfan-17.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=qianfan-17) |
| Rotate Hubble to see its open aperture door and solar panels. | Look behind the gold mirror to see the layers of the sunshield. | Find the two cameras that image terrain from different angles. | Turn the satellite to see where its single solar wing meets the antenna deck. |

### Satellite tracking

| [Galileo catalog](images/v2.7.5/galileo-catalog.jpg) | [ISS ground track](images/v2.7.5/iss-ground-track.jpg) | [Starlink-1008](images/v2.7.5/starlink-v1-in-orbit.jpg) | [Tiangong](images/v2.7.5/tiangong-station.jpg) |
| :---: | :---: | :---: | :---: |
| [![Galileo search results beside navigation satellites on the globe](images/v2.7.5/thumbs/galileo-catalog.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=galileo-catalog) | [![The path of the International Space Station on a Mercator map](images/v2.7.5/thumbs/iss-ground-track.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=iss-ground-track) | [![Starlink-1008 in sunlight above Earth with its catalog data](images/v2.7.5/thumbs/starlink-v1-in-orbit.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=starlink-v1-in-orbit) | [![Tiangong space station with its three modules and deployed solar arrays](images/v2.7.5/thumbs/tiangong-station.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=tiangong-station) |
| Pick a Galileo navigation satellite from the results and locate it above Earth. | Trace the path of the International Space Station (ISS) across the map. | Follow Starlink-1008 and check its orbital data in the catalog. | Identify the station’s three modules and their solar arrays. |

### Inspection and comparison

| [Satellite facts](images/v2.7.5/satellite-facts.jpg) | [Aft close-up](images/v2.7.5/horizons-3e-aft.jpg) | [GEO models](images/v2.7.5/geo-comparison.jpg) | [Station orbits](images/v2.7.5/station-orbits.jpg) |
| :---: | :---: | :---: | :---: |
| [![Intelsat 19 with its launch vehicle, manufacturer, mass and planned lifetime](images/v2.7.5/thumbs/satellite-facts.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=satellite-facts) | [![Aft hardware and reflectors on Horizons 3e](images/v2.7.5/thumbs/horizons-3e-aft.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=horizons-3e-aft) | [![Two geostationary spacecraft shown side by side at the same scale](images/v2.7.5/thumbs/geo-comparison.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=geo-comparison) | [![Orbits of Tiangong and the ISS with their estimated separation at the same UTC](images/v2.7.5/thumbs/station-orbits.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=station-orbits) |
| Check who built Intelsat 19, how it launched and its planned lifetime. | Zoom in on the rear of Horizons 3e to inspect its reflectors. | Compare the size and shape of two geostationary satellites at the same scale. | See how far apart the ISS and Tiangong are at the same instant. |

### Flight history and replay

| [Launch timeline](images/v2.7.5/launch-timeline.jpg) | [Re-entry timeline](images/v2.7.5/reentry-timeline.jpg) | [MEV-2 — Aft inspection](images/v2.7.5/closest-pass.jpg) | [IS-1002 / MEV-2 — Historic Docking Replay](images/v2.7.5/docking-replay.jpg) |
| :---: | :---: | :---: | :---: |
| [![Launches by date with a chart of launch history below the globe](images/v2.7.5/thumbs/launch-timeline.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=launch-timeline) | [![Satellite re-entry events plotted along a timeline](images/v2.7.5/thumbs/reentry-timeline.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=reentry-timeline) | [![MEV-2 turns around Intelsat 10-02 to inspect its aft docking interface](images/v2.7.5/thumbs/closest-pass.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=closest-pass) | [![Four synchronized views of the reconstructed Intelsat 10-02 and MEV-2 final approach on April 12, 2021](images/v2.7.5/thumbs/docking-replay.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=docking-replay) |
| Compare launch activity across dates on the chart below the globe. | Explore recorded re-entries along the timeline. | Watch MEV-2 move around Intelsat 10-02 to inspect the docking point. | Replay the reconstructed 2021 docking from four synchronized cameras. |

### Space telescopes

| [Hubble in shadow](images/v2.7.5/hubble-in-orbit.jpg) | [Webb model viewer](images/v2.7.5/webb-model.jpg) | [Euclid at L2](images/v2.7.5/euclid-l2.jpg) | [Hipparcos in 1991](images/v2.7.5/hipparcos-1991.jpg) |
| :---: | :---: | :---: | :---: |
| [![Hubble in Earth’s shadow with lighting and telescope pointing controls](images/v2.7.5/thumbs/hubble-in-orbit.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=hubble-in-orbit) | [![Webb on the inspection grid with GLB and OBJ download options](images/v2.7.5/thumbs/webb-model.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=webb-model) | [![Euclid’s path around the Sun–Earth L2 point](images/v2.7.5/thumbs/euclid-l2.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=euclid-l2) | [![Historical orbit of Hipparcos around Earth in March 1991](images/v2.7.5/thumbs/hipparcos-1991.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=hipparcos-1991) |
| Adjust the lighting to inspect Hubble in Earth’s shadow. | Inspect Webb on a grid and find the GLB and OBJ model downloads. | Trace Euclid’s path around L2, beyond Earth as seen from the Sun. | Follow the telescope’s historical orbit around Earth in March 1991. |

### The sky and Solar System

| [Andromeda](images/v2.7.5/andromeda.jpg) | [Maia in the Pleiades](images/v2.7.5/pleiades-maia.jpg) | [Inner planets](images/v2.7.5/inner-planets.jpg) | [Comet Encke](images/v2.7.5/encke-orbit.jpg) |
| :---: | :---: | :---: | :---: |
| [![Andromeda and surrounding stars labeled with Gaia and Hipparcos identifiers](images/v2.7.5/thumbs/andromeda.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=andromeda) | [![Maia selected in the Pleiades star cluster in Gaia Explorer](images/v2.7.5/thumbs/pleiades-maia.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=pleiades-maia) | [![The inner Solar System with planet labels and orbital paths](images/v2.7.5/thumbs/inner-planets.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=inner-planets) | [![The path of comet 2P/Encke alongside Earth’s orbit around the Sun](images/v2.7.5/thumbs/encke-orbit.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=encke-orbit) |
| Explore Andromeda and read the catalog labels of stars in the same field. | Select Maia and read its measurements in the Gaia star catalog. | Compare the orbits of Mercury, Venus, Earth and Mars. | Compare the comet’s elongated path with Earth’s orbit around the Sun. |

### Interactive lessons

| [Starlink V3](images/v2.7.5/starlink-v3.jpg) | [Eclipse lesson](images/v2.7.5/hubble-eclipse.jpg) | [X-ray astronomy](images/v2.7.5/chandra.jpg) | [ISS orbit](images/v2.7.5/iss-orbit.jpg) |
| :---: | :---: | :---: | :---: |
| [![Starlink V3 model with questions about solar power and low Earth orbit](images/v2.7.5/thumbs/starlink-v3.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=starlink-v3) | [![Hubble crossing the edge of Earth’s shadow with a lesson on partial sunlight](images/v2.7.5/thumbs/hubble-eclipse.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=hubble-eclipse) | [![Chandra’s instrument view and the angle between its optical axis and the Sun](images/v2.7.5/thumbs/chandra.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=chandra) | [![The full path of the ISS around Earth and a lesson on orbital motion](images/v2.7.5/thumbs/iss-orbit.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=iss-orbit) |
| Explore how Starlink uses solar power in low Earth orbit. | See why Hubble still receives some sunlight at the edge of Earth’s shadow. | Inspect Chandra’s mirrors and learn how they focus X-rays. | Follow the full orbit and learn how gravity bends the station’s path. |

### More ways to explore

| [Shenzhou-24](images/v2.7.5/shenzhou.jpg) | [Outer planets](images/v2.7.5/solar-system.jpg) | [Resolved stars](images/v2.7.5/resolved-stars.jpg) | [Webb and Earth](images/v2.7.5/webb-l2.jpg) |
| :---: | :---: | :---: | :---: |
| [![Crew capsule and service module in the orbital model viewer](images/v2.7.5/thumbs/shenzhou.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=shenzhou) | [![Orbits of the inner and outer planets in the Solar System overview](images/v2.7.5/thumbs/solar-system.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=solar-system) | [![Individual stars in the Hubble PHAT field within the disk of Andromeda](images/v2.7.5/thumbs/resolved-stars.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=resolved-stars) | [![Webb’s path in the wider context of the Sun and Earth](images/v2.7.5/thumbs/webb-l2.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=webb-l2) |
| Distinguish the crew’s return capsule from the service module. | Zoom out to compare the spacing of the outer planets. | Zoom into a Hubble image to see individual stars in Andromeda. | See where Webb travels in relation to Earth and the Sun. |

### Playback and hands-on learning

| [Live and Follow](images/v2.7.5/live-follow.jpg) | [Ask about Hubble](images/v2.7.5/ai-assistant.jpg) | [Starlink quiz](images/v2.7.5/guided-quiz.jpg) | [Compare stations](images/v2.7.5/station-comparison.jpg) |
| :---: | :---: | :---: | :---: |
| [![Follow the ISS in front of Earth at 1× with playback speed controls](images/v2.7.5/thumbs/live-follow.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=live-follow) | [![Hubble with a recorded AI answer about solar power and interactive follow-up questions](images/v2.7.5/thumbs/ai-assistant.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=ai-assistant) | [![Starlink V3 with a prediction about solar power in shadow and two answer choices](images/v2.7.5/thumbs/guided-quiz.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=guided-quiz) | [![ISS and Tiangong models side by side with their estimated altitudes and separation at the same UTC](images/v2.7.5/thumbs/station-comparison.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=station-comparison) |
| Keep the ISS centered while you speed up the simulation. | Read a recorded answer about solar power and try a follow-up question. | Predict what happens to solar power in shadow, then check your answer. | Compare the two stations side by side, then check their altitudes and separation. |
<!-- /gallery -->

## Documentation

- [User guide](docs/USER_GUIDE.md) covers the catalog, camera controls, playback and guided lessons.
- [AI Support](docs/engineering/AI_LEARNING.md) explains optional models, saved connections and provider charges.
- [Docking replay](docs/spacecraft/DOCKING_REPLAY.md) describes the flight photographs and reconstructed approach.
- [API reference](docs/SWAGGER.md) lists the local server endpoints.
- [Project documentation](docs/README.md) includes setup help, data maintenance and the [release history](docs/RELEASE_NOTES.md).

## Licenses

Read the [project license](LICENSE.md) for the commercial terms that apply to new project material. Earlier material covered by the [MIT license](licenses/LEGACY_MIT.txt) retains those terms.

Third-party software, spacecraft models, images, textures and datasets have their own terms. Consult the [third-party notices](docs/THIRD_PARTY_NOTICES.md) and [data sources](docs/governance/DATA_SOURCES.md) for credits, attribution requirements and usage conditions before reusing or distributing them.
