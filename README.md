# OpenBEXI Earth Orbit

Explore Earth’s orbit on a 3D globe or a Mercator map. Search for satellites and space stations, inspect spacecraft models, or follow telescopes and comets through the Solar System.

This simulator is designed for learning and training at every level, from beginner to expert. It has not been qualified for professional operations or orbital analysis.

**[click here for a live demo](https://arcazj.github.io/openbexi_earth_orbit/index.html)**

**v2.7.1** · [Release notes](docs/RELEASE_NOTES.md) · [ZIP](https://github.com/arcazj/openbexi_earth_orbit/releases/download/v2.7.1/openbexi-earth-orbit-2.7.1.zip) · [TAR.GZ](https://github.com/arcazj/openbexi_earth_orbit/releases/download/v2.7.1/openbexi-earth-orbit-2.7.1.tar.gz) · [Downloads and checksums](https://github.com/arcazj/openbexi_earth_orbit/releases/tag/v2.7.1)

## v2.7.0 screenshots

| Starlink v1 | Gaia explorer | Launch timeline |
| :---: | :---: | :---: |
| [![The Starlink-1008 3D model and its deployed solar array above Earth’s curved horizon](images/v2.7.0/thumbs/starlink-v1-in-orbit.jpg)](images/v2.7.0/starlink-v1-in-orbit.jpg) **Follow Starlink-1008** | [![Sirius, Rigel and Betelgeuse labeled in the Gaia explorer’s all-sky view](images/v2.7.0/thumbs/gaia-explorer.jpg)](images/v2.7.0/gaia-explorer.jpg) **Explore the all-sky map** | [![Cygnus NG-25 listed as the latest launch above dated satellite records and a histogram of launch activity](images/v2.7.0/thumbs/launch-timeline.jpg)](images/v2.7.0/launch-timeline.jpg) **Browse launch history** |

| Earth orbit | 3D models | Solar System and sky |
| :---: | :---: | :---: |
| [![3D Earth centered on Africa beside Galileo search results and NORAD IDs](images/v2.7.0/thumbs/galileo-catalog.jpg)](images/v2.7.0/galileo-catalog.jpg) **Find Galileo satellites** | [![The James Webb Space Telescope’s segmented gold mirror and layered sunshield in the model viewer](images/v2.7.0/thumbs/webb-model.jpg)](images/v2.7.0/webb-model.jpg) **Inspect Webb’s 3D model** | [![Mercury, Venus, Earth and Mars on labeled paths around the Sun in educational mode](images/v2.7.0/thumbs/inner-planets.jpg)](images/v2.7.0/inner-planets.jpg) **Explore the inner planets** |
| [![Mercator map with the International Space Station over the Indian Ocean and successive passes drawn in yellow](images/v2.7.0/thumbs/iss-ground-track.jpg)](images/v2.7.0/iss-ground-track.jpg) **Trace the ISS ground track** | [![Tiangong’s connected modules and solar arrays beside the orbital position of its Tianhe core module](images/v2.7.0/thumbs/tiangong-station.jpg)](images/v2.7.0/tiangong-station.jpg) **Tour Tiangong** | [![Encke’s plotted path relative to Earth and the Sun, with the comet’s distance and speed](images/v2.7.0/thumbs/encke-orbit.jpg)](images/v2.7.0/encke-orbit.jpg) **Follow comet 2P/Encke** |
| [![Dated re-entry records beneath the globe, with the confirmed Starlink-4406 re-entry highlighted in the status line](images/v2.7.0/thumbs/reentry-timeline.jpg)](images/v2.7.0/reentry-timeline.jpg) **Browse re-entry history** | [![Intelsat 10-02 with MEV-2 beside Astra 3B, with an estimated separation of 17,857 km at the selected time](images/v2.7.0/thumbs/geo-comparison.jpg)](images/v2.7.0/geo-comparison.jpg) **Compare GEO satellites** | [![Euclid marked on its trajectory around the Sun–Earth L2 point](images/v2.7.0/thumbs/euclid-l2.jpg)](images/v2.7.0/euclid-l2.jpg) **Trace Euclid’s orbit at L2** |
| [![Hipparcos on its elliptical orbit around Earth at the mission date of March 9, 1991](images/v2.7.0/thumbs/hipparcos-1991.jpg)](images/v2.7.0/hipparcos-1991.jpg) **Revisit Hipparcos in 1991** | [![The Hubble Space Telescope and its blue solar arrays above Earth’s limb, with its orbital speed and distance](images/v2.7.0/thumbs/hubble-in-orbit.jpg)](images/v2.7.0/hubble-in-orbit.jpg) **Follow Hubble above Earth** | [![Maia selected among the labeled Pleiades stars in the Hipparcos reference sky](images/v2.7.0/thumbs/pleiades-maia.jpg)](images/v2.7.0/pleiades-maia.jpg) **Find Maia in the Pleiades** |

## Quick Start

To use Gaia Explorer without a server, double-click [gaia-standalone.html](gaia-standalone.html) in a WebGL 2 browser. Pan or zoom to load finer saved sky images. The file includes a full-sky DSS2 layer, deeper images and Gaia DR3 star samples around the fixed destinations, and Hubble close-ups of Andromeda. Choose **Load online data** for additional coverage when connected.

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
