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

## v2.7.1 screenshots

The Andromeda view shows the offline M31 explorer. In the Maia view, the Gaia sidebar shows the selected star’s catalogue record.

| Starlink-1008 | Andromeda | Launch timeline |
| :---: | :---: | :---: |
| [![Starlink-1008 above Earth](images/v2.7.1/thumbs/starlink-v1-in-orbit.jpg)](images/v2.7.1/starlink-v1-in-orbit.jpg) | [![Andromeda and its surrounding star field](images/v2.7.1/thumbs/andromeda.jpg)](images/v2.7.1/andromeda.jpg) | [![Launch history in the orbital catalog](images/v2.7.1/thumbs/launch-timeline.jpg)](images/v2.7.1/launch-timeline.jpg) |

| Earth orbit | Spacecraft models | Solar System and sky |
| :---: | :---: | :---: |
| [![Galileo satellite search results](images/v2.7.1/thumbs/galileo-catalog.jpg)](images/v2.7.1/galileo-catalog.jpg) **Galileo catalog** | [![James Webb Space Telescope model](images/v2.7.1/thumbs/webb-model.jpg)](images/v2.7.1/webb-model.jpg) **Webb** | [![The inner planets and their orbits](images/v2.7.1/thumbs/inner-planets.jpg)](images/v2.7.1/inner-planets.jpg) **Inner planets** |
| [![International Space Station ground track](images/v2.7.1/thumbs/iss-ground-track.jpg)](images/v2.7.1/iss-ground-track.jpg) **ISS ground track** | [![Tiangong space station model](images/v2.7.1/thumbs/tiangong-station.jpg)](images/v2.7.1/tiangong-station.jpg) **Tiangong** | [![Orbit of comet 2P/Encke](images/v2.7.1/thumbs/encke-orbit.jpg)](images/v2.7.1/encke-orbit.jpg) **Comet Encke** |
| [![Satellite re-entry history](images/v2.7.1/thumbs/reentry-timeline.jpg)](images/v2.7.1/reentry-timeline.jpg) **Re-entry history** | [![Two geostationary spacecraft compared](images/v2.7.1/thumbs/geo-comparison.jpg)](images/v2.7.1/geo-comparison.jpg) **GEO comparison** | [![Euclid at Sun-Earth L2](images/v2.7.1/thumbs/euclid-l2.jpg)](images/v2.7.1/euclid-l2.jpg) **Euclid at L2** |
| [![Hipparcos in its historical orbit](images/v2.7.1/thumbs/hipparcos-1991.jpg)](images/v2.7.1/hipparcos-1991.jpg) **Hipparcos in 1991** | [![Hubble above Earth](images/v2.7.1/thumbs/hubble-in-orbit.jpg)](images/v2.7.1/hubble-in-orbit.jpg) **Hubble** | [![Maia in the Pleiades star cluster](images/v2.7.1/thumbs/pleiades-maia.jpg)](images/v2.7.1/pleiades-maia.jpg) **Maia in the Pleiades** |

## Documentation

- [ASTRA 3B and MEV-1 before and after](https://github.com/arcazj/openbexi_earth_orbit/blob/master/docs/spacecraft/MODEL_VALIDATION.md) compares the deployed spacecraft, antenna placement and historical docking views. Download [ASTRA 3B](obj/exports/astra-3b.zip) or [MEV-1](obj/exports/mev-1.zip) with OBJ, materials and solar textures.
- [December 2026 catalog refresh](https://github.com/arcazj/openbexi_earth_orbit/blob/master/docs/spacecraft/ORBITAL_DATA_UPDATE.md) covers GP/OMM, compatibility TLEs, SATCAT and propagation limits.
- [User guide](docs/USER_GUIDE.md) for catalog search, camera controls, spacecraft comparisons and screenshots.
- [API reference](docs/SWAGGER.md) for local endpoints and [project documentation](docs/README.md) for setup, data sources and testing.

Orbital analyses are experimental and non-operational. Commercial use and third-party assets have separate terms. [License](LICENSE.md) · [Third-party notices](docs/THIRD_PARTY_NOTICES.md)
