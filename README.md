# OpenBEXI Earth Orbit

Explore Earth’s orbit on a 3D globe or a Mercator map. Search for satellites and space stations, inspect spacecraft models, or follow telescopes and comets through the Solar System.

**[click here for a live demo](https://arcazj.github.io/openbexi_earth_orbit/index.html)**

**v2.7.0** · [Release notes](docs/RELEASE_NOTES.md) · [Downloads and checksums](https://github.com/arcazj/openbexi_earth_orbit/releases/tag/v2.7.0)

## v2.7.0 screenshots

| Find Galileo satellites | Trace the ISS ground track |
| :---: | :---: |
| [![3D Earth centered on Africa beside Galileo search results and NORAD IDs](images/v2.7.0/galileo-catalog.jpg)](images/v2.7.0/galileo-catalog.jpg) | [![Mercator map with the International Space Station over the Indian Ocean and successive passes drawn in yellow](images/v2.7.0/iss-ground-track.jpg)](images/v2.7.0/iss-ground-track.jpg) |

| Inspect Webb’s 3D model | Follow comet 2P/Encke |
| :---: | :---: |
| [![The James Webb Space Telescope’s segmented gold mirror and layered sunshield in the model viewer](images/v2.7.0/webb-model.jpg)](images/v2.7.0/webb-model.jpg) | [![Encke’s plotted path relative to Earth and the Sun, with the comet’s distance and speed](images/v2.7.0/encke-orbit.jpg)](images/v2.7.0/encke-orbit.jpg) |

## Quick Start

To run the app and its catalog API locally, install Node.js 20.19+, 22.13+ or 24.x, npm 10+, and Python 3. From the project directory, run

```sh
npm ci
npm run serve
```

Open [the local app](http://127.0.0.1:8000/index.html) in a WebGL 2 browser. The live demo uses a packaged catalog. The local server can refresh orbital data.

## Documentation

- [User guide](docs/USER_GUIDE.md) for catalog search, camera controls, spacecraft comparisons and screenshots.
- [API reference](docs/SWAGGER.md) for local endpoints and [project documentation](docs/README.md) for setup, data sources and testing.

Orbital analyses are experimental and non-operational. Commercial use and third-party assets have separate terms. [License](LICENSE.md) · [Third-party notices](docs/THIRD_PARTY_NOTICES.md)
