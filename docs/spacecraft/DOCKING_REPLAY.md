# IS-1002 / MEV-2 — Historic Docking Replay

[Open the four cameras](../../index.html?scene=docking-replay) · [Inspect the aft approach](../../index.html?scene=closest-pass) · [Explore the spacecraft models](INTELSAT_10_02_MEV_2.md)

On April 12, 2021, Northrop Grumman’s Mission Extension Vehicle 2 docked with Intelsat 10-02 in operational geostationary orbit. MEV-2 assumed pointing and station keeping so the communications satellite could stay in service. [Northrop Grumman and Intelsat mission announcement](https://investor.northropgrumman.com/node/37941/pdf)

## Watch the capture

1. Select **Restart** to acquire the target at a modeled 33 km, or choose **Flyaround** to see MEV-2 move toward the engine end of the client.
2. Choose **Align** for the 15 m reference view. Look through the MEV-2 camera for the wide reflector blankets, central engine bell and circular launch adapter.
3. Choose **Grapple** and press **Play**. The probe extends into the liquid apogee engine. At **Pull in**, it draws the spacecraft together. Three pads seat on the adapter ring at **Docked**.
4. Use **AI Support** for a guided explanation. **Filters** returns to the catalog. **Back to model** opens model inspection. **Exit replay** restores the original time controls.

Each view has its own zoom, rotation, pan, reset and expand controls. Drag to orbit, use the wheel to zoom and Shift-drag to pan. With a camera focused, use the arrow keys, plus, minus and Home. Escape restores the four views before exiting. The two onboard viewpoints are virtual inspection cameras. The overview enlarges the position markers because the spacecraft are much smaller than a pixel on the orbital scale.

## Evidence and reconstruction

| Feature | Basis and limits |
| --- | --- |
| Completion time | The [mission announcement](https://investor.northropgrumman.com/node/37941/pdf) prints 1:34 p.m. with the label EST. [Spaceflight Now’s contemporary report](https://spaceflightnow.com/2021/04/13/northrop-grumman-servicer-docks-with-active-satellite-in-geosynchronous-orbit/) explicitly gives 1:34 p.m. EDT and 17:34 GMT. The clock uses **17:34 UTC**, to the published minute. |
| Approach | [Pyrak and Anderson, AMOS 2021](https://amostech.com/TechnicalPapers/2021/Poster/Pyrak.pdf#page=6) show visible-camera frames at several ranges from 33 km through 15 m, 6 m and 2 m in figures 2–8. Figure 13 shows the aft flyaround. Figure 9 shows the ready position. The range landmarks guide the animation. Exact camera poses, the modeled 48 cm hold and intermediate times are estimates. |
| Appearance | Compare the [Northrop Grumman approach image](https://media.northropgrumman.com/8d693698-865e-45f2-8d44-b385002ff011/MEV2-dock2_Original%20file.jpg) with the simulated view from MEV-2. The original textured GLBs include the reflectors, photovoltaic cells, thruster booms, optical benches and capture hardware. Colors, blanket folds and reflections are illustrative. The flight photography remains on the source sites. |
| Orbit and light | The reconstruction uses the [nominal 359° east slot](https://space.skyrocket.de/doc_sdat/intelsat-10-02.htm), equivalent to 1° west, and a circular equatorial orbit of radius 42,164.17 km. Greenwich sidereal rotation positions Earth. Apparent solar longitude and obliquity set the sunlight direction at each UTC. The model computes Earth occultation, casts shadows and points each array about its drive axis. Earthshine, background stars and exposure are visual approximations. |
| Motion | The three-hour schedule is a teaching model. Polar interpolation describes the turn around the satellite. Each segment eases between landmarks. The displayed closing rate is the derivative of the modeled range. The simulation uses one clock and 50 ms steps for reversible playback. The landing orientation, latch internals, contact forces and controller behavior are not flight measurements. |

**Range to seat** measures displacement from the final seated pose. **Axis error** is the angle between the two mating axes. **Auto** slows near contact. The slider gives each chapter equal space so the short capture sequence is easy to inspect. **Bookmark** saves an instant for the current session. **Copy link** encodes the replay version and position.

## Orbit archive and live orbit

The April 2021 reconstruction works without an archive. **Orbit archive** and **Live orbit** use separate dated orbital fits for the client. The documented attachment determines the assembled pose. Later orbital elements are never propagated back to reconstruct the docking. The archive contains public samples for NORAD 28358 and 46113. The [server](../../services/docking_history.py) can supply cached data or public Earth-centered TEME/UTC OEM segments. Live orbit uses recent elements and the current UTC. Data gaps stay visible.

The local service exposes `/api/docking-history`. Static hosting reads the [packaged archive](../../json/servicing/history.json). To add public GP snapshots from the checkout and validate the result, run the following from the repository root.

```sh
node scripts/python.mjs -m tools.snapshot_docking_history --git-history
node tests/dockingReplay.test.js
node scripts/python.mjs -m unittest discover -s tests_python -p test_docking_history.py
npm run test:browser -- --project=chromium tests_browser/dockingReplay.spec.js
```

Use `--rebuild` only when intentionally replacing the packaged series with records from the current mission’s source catalogs. Existing runtime data stays on disk. The server filters out unrelated identities before returning the archive.
