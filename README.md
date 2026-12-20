# OpenBEXI Earth Orbit

Explore Earth’s orbit on a 3D globe or a Mercator map. Search for satellites and space stations, inspect spacecraft models, or follow telescopes and comets through the Solar System.

This simulator is designed for learning and training at every level, from beginner to expert. It has not been qualified for professional operations or orbital analysis.

**[click here for a live demo](https://arcazj.github.io/openbexi_earth_orbit/index.html)**

**[v2.7.4](https://github.com/arcazj/openbexi_earth_orbit/releases/tag/v2.7.4)** · [Release notes](docs/RELEASE_NOTES.md) · [Download ZIP](https://github.com/arcazj/openbexi_earth_orbit/releases/download/v2.7.4/openbexi-earth-orbit-2.7.4.zip) · [Download TAR.GZ](https://github.com/arcazj/openbexi_earth_orbit/releases/download/v2.7.4/openbexi-earth-orbit-2.7.4.tar.gz) · [SHA-256 checksums](https://github.com/arcazj/openbexi_earth_orbit/releases/download/v2.7.4/SHA256SUMS.txt) · [Source ZIP](https://github.com/arcazj/openbexi_earth_orbit/archive/refs/tags/v2.7.4.zip) · [Source TAR.GZ](https://github.com/arcazj/openbexi_earth_orbit/archive/refs/tags/v2.7.4.tar.gz)

## Quick Start

With Node.js 20.19+, 22.13+, or 24.x, npm 10+, and Python 3 installed, run these commands from the project folder.

```sh
npm ci
npm run serve
```

Open [the local app](http://127.0.0.1:8000/index.html) in a WebGL 2 browser.

Explore recent Chinese LEO spacecraft in the local model viewer. Open [Gaofen-7 02](http://127.0.0.1:8000/display_satellite.html?norad=101644&earth=1&at=2026-12-15T00:30:00Z), [Qianfan 17](http://127.0.0.1:8000/display_satellite.html?norad=101281&earth=1&at=2026-12-15T00:55:00Z) or [Shenzhou-24](http://127.0.0.1:8000/display_satellite.html?norad=101512&earth=1&at=2026-12-15T00:30:00Z). The [model guide](docs/USER_GUIDE.md#recent-chinese-leo-spacecraft) lists coverage, lighting controls and download options.

Select a satellite and expand **Catalog data** to see its mission, launch, manufacturer, mass and other published specifications. The extra reference files load on selection. See the [user guide](docs/USER_GUIDE.md#satellite-facts) for coverage and sources.

If the page stalls, check [server health](http://127.0.0.1:8000/api/health) and [data status](http://127.0.0.1:8000/api/data-update-status). One server can listen on a given address and port. Use `python server.py --port 8001 --no-data-update --no-selection-refresh` for a separate offline launch. A missing docking archive leaves the globe available. See [startup and recovery](docs/engineering/DATA_MAINTENANCE.md#startup-and-recovery).

## v2.7.4 screenshots

| Hubble | James Webb | Gaofen-7 02 | Qianfan 17 |
| :---: | :---: | :---: | :---: |
| [![Hubble spacecraft model](images/v2.7.4/thumbs/hubble.jpg)](https://arcazj.github.io/openbexi_earth_orbit/display_satellite.html?norad=20580&earth=1&at=2026-12-20T02:38:33.772Z) | [![James Webb spacecraft model](images/v2.7.4/thumbs/webb.jpg)](https://arcazj.github.io/openbexi_earth_orbit/display_satellite.html?model=telescopes%2Fwebb.glb&embed=1) | [![Gaofen-7 02 spacecraft model](images/v2.7.4/thumbs/gaofen-7.jpg)](https://arcazj.github.io/openbexi_earth_orbit/display_satellite.html?norad=101644&earth=1&at=2026-12-19T19:09:50.650Z) | [![Qianfan 17 spacecraft model](images/v2.7.4/thumbs/qianfan-17.jpg)](https://arcazj.github.io/openbexi_earth_orbit/display_satellite.html?norad=101281&earth=1&at=2026-12-19T21:40:41.558Z) |

## v2.7.3 screenshots

| Cosmos | Space telescopes | Stations and flight history | Satellites |
| :---: | :---: | :---: | :---: |
| [![Andromeda and its surrounding star field](images/v2.7.3/thumbs/andromeda.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?demo=andromeda) **Andromeda** | [![James Webb Space Telescope model](images/v2.7.3/thumbs/webb-model.jpg)](https://arcazj.github.io/openbexi_earth_orbit/display_satellite.html?model=telescopes%2Fwebb.glb) **James Webb** | [![International Space Station ground track](images/v2.7.3/thumbs/iss-ground-track.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?share=1&sat=25544&mercator=1&view3D=0&showOrbit=1&onlySelected=1&orbit=LEO) **ISS ground track** | [![Starlink-1008 above Earth](images/v2.7.3/thumbs/starlink-v1-in-orbit.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?share=1&sat=44714&view3D=1&orbit=LEO&objects=PAYLOAD&onlySelected=1&dayNight=1) **Starlink-1008** |
| [![Maia in the Pleiades star cluster](images/v2.7.3/thumbs/pleiades-maia.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?demo=maia) **Maia in the Pleiades** | [![Hubble above Earth](images/v2.7.3/thumbs/hubble-in-orbit.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?observatory=hubble&observatoryView=object&at=2026-12-02T00:00:00Z) **Hubble** | [![Tiangong space station model](images/v2.7.3/thumbs/tiangong-station.jpg)](https://arcazj.github.io/openbexi_earth_orbit/display_satellite.html?norad=48274&earth=1) **Tiangong** | [![Galileo satellite search results](images/v2.7.3/thumbs/galileo-catalog.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?demo=galileo) **Galileo catalog** |
| [![The inner planets and their orbits](images/v2.7.3/thumbs/inner-planets.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?demo=inner-planets) **Inner planets** | [![Euclid at Sun-Earth L2](images/v2.7.3/thumbs/euclid-l2.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?observatory=euclid&at=2026-12-02T00:00:00Z) **Euclid at L2** | [![Launch history in the orbital catalog](images/v2.7.3/thumbs/launch-timeline.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?demo=launch-timeline) **Launch timeline** | [![Two geostationary spacecraft compared](images/v2.7.3/thumbs/geo-comparison.jpg)](https://arcazj.github.io/openbexi_earth_orbit/display_satellite.html?demo=geo-comparison) **GEO comparison** |
| [![Orbit of comet 2P/Encke](images/v2.7.3/thumbs/encke-orbit.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?observatory=2P&at=2026-12-02T00:00:00Z) **Comet Encke** | [![Hipparcos in its historical orbit](images/v2.7.3/thumbs/hipparcos-1991.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?observatory=hipparcos&at=1991-03-09T00:00:00Z) **Hipparcos in 1991** | [![Satellite re-entry history](images/v2.7.3/thumbs/reentry-timeline.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?demo=reentry-timeline) **Re-entry timeline** | [![Docking replay](images/v2.7.3/thumbs/docking-replay.jpg)](https://arcazj.github.io/openbexi_earth_orbit/index.html?replay=docking) **Docking replay** |

## Documentation

- [December 2026 catalog refresh](https://github.com/arcazj/openbexi_earth_orbit/blob/master/docs/spacecraft/ORBITAL_DATA_UPDATE.md) covers GP/OMM, compatibility TLEs, SATCAT and propagation limits.
- [User guide](docs/USER_GUIDE.md) for catalog search, camera controls, spacecraft comparisons and screenshots.
- [API reference](docs/SWAGGER.md) for local endpoints and [project documentation](docs/README.md) for setup, data sources and testing.

Orbital analyses are experimental and non-operational. Commercial use and third-party assets have separate terms. [License](LICENSE.md) · [Third-party notices](docs/THIRD_PARTY_NOTICES.md)
