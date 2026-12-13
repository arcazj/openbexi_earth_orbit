# OpenBEXI Earth Orbit

Explore Earth’s orbit on a 3D globe or a Mercator map. Search for satellites and space stations, inspect spacecraft models, or follow telescopes and comets through the Solar System.

This simulator is designed for learning and training at every level, from beginner to expert. It has not been qualified for professional operations or orbital analysis.

**[click here for a live demo](https://arcazj.github.io/openbexi_earth_orbit/index.html)**

**v2.7.1** · [Release notes](docs/RELEASE_NOTES.md) · [ZIP](https://github.com/arcazj/openbexi_earth_orbit/releases/download/v2.7.1/openbexi-earth-orbit-2.7.1.zip) · [TAR.GZ](https://github.com/arcazj/openbexi_earth_orbit/releases/download/v2.7.1/openbexi-earth-orbit-2.7.1.tar.gz) · [Downloads and checksums](https://github.com/arcazj/openbexi_earth_orbit/releases/tag/v2.7.1)

## Quick Start

With Node.js 20.19+, 22.13+, or 24.x, npm 10+, and Python 3 installed, run these commands from the project folder.

```sh
npm ci
npm run serve
```

Open [the local app](http://127.0.0.1:8000/index.html) in a WebGL 2 browser.

## Interactive gallery

Select any screenshot to open the corresponding live demo. Start with Andromeda to explore the surrounding sky in Gaia, or open the Pleiades with Maia selected.

[![Open the docking replay](images/v2.7.1/docking-replay.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?replay=docking)

**[Explore the docking replay](https://arcazj.github.io/openbexi_earth_orbit/index.html?replay=docking)**

Choose **Docked satellites** to browse confirmed pairings. Play, pause, change speed or move the time slider. The simulated approach is illustrative. Historical replay uses archived orbital data where available.

| Starlink-1008 | Andromeda | Launch timeline |
| :---: | :---: | :---: |
| [![Starlink-1008 above Earth](images/v2.7.1/thumbs/starlink-v1-in-orbit.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?share=1&sat=44714&view3D=1&orbit=LEO&objects=PAYLOAD&onlySelected=1&dayNight=1) | [![Andromeda and its surrounding star field](images/v2.7.1/thumbs/andromeda.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?demo=andromeda) | [![Launch history in the orbital catalog](images/v2.7.1/thumbs/launch-timeline.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?demo=launch-timeline) |

| Earth orbit | Spacecraft models | Solar System and sky |
| :---: | :---: | :---: |
| [![Galileo satellite search results](images/v2.7.1/thumbs/galileo-catalog.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?demo=galileo) **Galileo catalog** | [![James Webb Space Telescope model](images/v2.7.1/thumbs/webb-model.jpg)](https://arcazj.github.io/openbexi_earth_orbit/display_satellite.html?model=telescopes%2Fwebb.glb) **Webb** | [![The inner planets and their orbits](images/v2.7.1/thumbs/inner-planets.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?demo=inner-planets) **Inner planets** |
| [![International Space Station ground track](images/v2.7.1/thumbs/iss-ground-track.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?share=1&sat=25544&mercator=1&view3D=0&showOrbit=1&onlySelected=1&orbit=LEO) **ISS ground track** | [![Tiangong space station model](images/v2.7.1/thumbs/tiangong-station.jpg)](https://arcazj.github.io/openbexi_earth_orbit/display_satellite.html?norad=48274&earth=1) **Tiangong** | [![Orbit of comet 2P/Encke](images/v2.7.1/thumbs/encke-orbit.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?observatory=2P&at=2026-12-02T00:00:00Z) **Comet Encke** |
| [![Satellite re-entry history](images/v2.7.1/thumbs/reentry-timeline.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?demo=reentry-timeline) **Re-entry history** | [![Two geostationary spacecraft compared](images/v2.7.1/thumbs/geo-comparison.jpg)](https://arcazj.github.io/openbexi_earth_orbit/display_satellite.html?demo=geo-comparison) **GEO comparison** | [![Euclid at Sun-Earth L2](images/v2.7.1/thumbs/euclid-l2.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?observatory=euclid&at=2026-12-02T00:00:00Z) **Euclid at L2** |
| [![Hipparcos in its historical orbit](images/v2.7.1/thumbs/hipparcos-1991.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?observatory=hipparcos&at=1991-03-09T00:00:00Z) **Hipparcos in 1991** | [![Hubble above Earth](images/v2.7.1/thumbs/hubble-in-orbit.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?observatory=hubble&observatoryView=object&at=2026-12-02T00:00:00Z) **Hubble** | [![Maia in the Pleiades star cluster](images/v2.7.1/thumbs/pleiades-maia.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?demo=maia) **Maia in the Pleiades** |

## Documentation

- The local server checks replay data hourly while background updates are enabled. Provider refresh limits apply. Start with `npm run serve -- --no-data-update` to disable scheduled checks. GitHub Pages reads the public archive packaged with each deployment.
- [December 2026 catalog refresh](https://github.com/arcazj/openbexi_earth_orbit/blob/master/docs/spacecraft/ORBITAL_DATA_UPDATE.md) covers GP/OMM, compatibility TLEs, SATCAT and propagation limits.
- [User guide](docs/USER_GUIDE.md) for catalog search, camera controls, spacecraft comparisons and screenshots.
- [API reference](docs/SWAGGER.md) for local endpoints and [project documentation](docs/README.md) for setup, data sources and testing.

Orbital analyses are experimental and non-operational. Commercial use and third-party assets have separate terms. [License](LICENSE.md) · [Third-party notices](docs/THIRD_PARTY_NOTICES.md)
