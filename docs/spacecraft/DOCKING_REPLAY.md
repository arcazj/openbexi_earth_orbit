# ASTRA 3B and MEV-1 docking replay

[Open the interactive replay](https://arcazj.github.io/openbexi_earth_orbit/index.html?replay=docking) · [Client model](ASTRA_3B.md) · [Servicer model](MEV_1.md) · [Catalog coverage](ORBITAL_DATA_UPDATE.md)

![Four cameras at the start of the interactive example](views/replay/approach.jpg)

## What the replay can establish

Space Logistics requested permission in September 2026 to move MEV-1 to 23.5° E and begin rendezvous activities with SES ASTRA 3B. See [FCC notice, page 4](https://docs.fcc.gov/public/attachments/DOC-425160A1.pdf#page=4). No source in this release establishes their actual capture time or measured final trajectory. **Simulated docking** opens paused at a 13.49 m interface gap. Its entire relative path, durations, hold points and attitudes are illustrative. The orbit of the client is propagated to the reference UTC. That reference is an archive timestamp, chosen solely to give the animation a repeatable daylight and orbit context.

**Historical replay** steps between archive snapshots. The December 13 snapshot draws on the client's December 13 epoch and the servicer's December 8 epoch. Propagating those two records to the same snapshot time gives an estimated centre separation of about 102 km. Public elements cannot validate a docking alignment or establish physical contact. Time gaps between archived records are real. The timeline advances one snapshot every two seconds and does not draw an invented route between them.

**Live tracking** evaluates available orbital data at the current time. Open the evidence section to see how old each source is. Earth-orbit positions use TEME kilometres and UTC. OMM and compatibility TLE records are propagated with SGP4. Elements older than 72 hours are flagged. The replay suppresses propagation beyond 14 days and does not extrapolate operator vectors. An unavailable position leaves the affected cameras unpopulated. The two close views use illustrative camera placements, pointing and magnification even when the orbits are derived from published elements.

**Docked satellites** uses the dated [attachment catalog](../../js/lifeExtensionCatalog.js) at the selected time. Enable history to include concluded pairings. A reported end date marks the known reporting boundary if the physical release time was unavailable. Select either member to inspect the pair. Simulated contact never adds a confirmed relationship.

## Operating the cameras

Search for either spacecraft by name or NORAD number (36581 or 44625). Choose **Docking replay** above the main scene. Play or reverse the approach, jump to a phase, drag the time slider, or use the single-step controls. The slider allocates equal space to each phase for precise changes near contact. Auto changes the rate of playback with distance. Bookmarks last for the open session. A copied replay link specifies the mode, frame, archive revision and simulation version. A live link follows the current clock. Exit restores the underlying instruments.

Drag a view to rotate, use Shift-drag or two fingers to pan, and use the wheel or pinch to zoom. Arrow keys rotate a focused view. Home resets it. The corner controls reset or expand just one camera. Escape restores the grid before exiting. On a phone, scroll the data strip horizontally. [Phone view](views/replay/phone.jpg).

| Readout | Interpretation |
| --- | --- |
| Full orbit | Altitude above the reference ellipsoid and Earth-fixed longitude of the client. Enlarged symbols can coincide at GEO scale. |
| From ASTRA 3B | Gap between the two nominal contact planes in simulation. The estimated distance between centres replaces this in the other modes. |
| From MEV-1 | Positive closing speed means decreasing separation. Negative values in the side panel indicate increasing separation. |
| Side view | Time until illustrative contact, lateral displacement and relative axis error. The orbit-only modes omit unknown attitude and interface details. |

X follows the orbit normal, Z points toward Earth and Y completes the right-handed local frame. The simulated offsets are measured from the contact pose. The two orbit modes show centre offsets in this frame. Each small graph uses its own vertical range. Simulation plots sample the preceding part of the phase slider. Historical charts show successive archive samples.

## Visual comparison

[Pyrak and Anderson, AMOS 2021](https://amostech.com/TechnicalPapers/2021/Poster/Pyrak.pdf#page=5) show MEV-2 approaching Intelsat 10-02. Their flight images establish a useful sequence of scales. The different client, camera positions and lighting prevent a pixel-by-pixel fit. These independent renders show how the target grows from the full spacecraft to the central interface.

| 100 m · compare figure 6 | 15 m · compare figure 7 |
| --- | --- |
| ![Longer range with the solar arrays visible](views/replay/100m.jpg) | ![Close inspection at the hold](views/replay/15m.jpg) |
| **2 m · compare figure 8** | **Illustrative contact · compare figure 9** |
| ![Final alignment](views/replay/2m.jpg) | ![Three pads on the ring](views/replay/contact.jpg) |

[Archived, independently propagated positions](views/replay/archived.jpg) use the same cameras with a different distance convention.

## Implementation and validation

- [Motion and propagation](../../js/dockingMission.js) use fixed 50 ms samples of a six-degree-of-freedom kinematic reconstruction. Quintic segments give continuous position, velocity and acceleration through holds. Quaternion interpolation follows the prescribed attitude. The model does not solve the vehicle control system, thrust, mass properties or contact forces.
- [Rendering](../../js/dockingRenderer.js) shares one WebGL renderer. A separate sky pass preserves Earth's angular size without sacrificing contact precision. Solar illumination and eclipse attenuation are approximate. Reflections and fill light are artistic aids. All views use the same scene time. The renderer reduces resolution during sustained slow playback and restores it when paused.
- [Geometry tests](../../tests/dockingReplay.test.js) read both flight meshes, verify all three pads against the launch adapter and check the visible probe against the closed nozzle. The probe retracts into its sleeve to avoid showing it crossing a solid surface. Internal capture mechanics and clearances are outside this model. The rigid connected pose holds after contact.
- [Browser tests](../../tests_browser/dockingReplay.spec.js) check search, confirmed history, camera layout, controls, small screens, the static archive fallback and restoration of the map clock. [Archive tests](../../tests_python/test_docking_history.py) cover checksums, duplicate prevention, offline behavior, source failures and operator segments.

A local Chromium software-rendering check used ANGLE SwiftShader while other suites were active. Each sample measured completed application draws over 5.6 seconds. The desktop viewport was 1540 × 936 and the phone-sized viewport was 390 × 844. The first implementation averaged 5.4 and 9.1 frames/s respectively. Rigid-part batching and adaptive resolution produced 6.9 and 10.5 frames/s. After three open/play/exit cycles, Three.js reported zero remaining geometries and textures for each disposed renderer. These measurements do not establish the 60 and 30 frames/s hardware targets.

## Server and archive

Run `npm run serve` for background checks or `npm run serve -- --no-data-update --no-selection-refresh` for local offline use after installation. The [archive service](../../services/docking_history.py) checks the selected catalog and shared per-object cache once an hour. The existing provider ledger applies a [two-hour minimum](https://celestrak.org/usage-policy.php) to CelesTrak downloads. Identical records do not add history. Failures retain the prior samples. Restarting uses the same SQLite archive under the configured runtime directory.

The local HTTP endpoint is `/api/docking-history`. A server operator can supply authorized public Earth-centred CCSDS OEM KVN segments in `public-docking.oem` inside that runtime directory. Supply the international designator, TEME, UTC and six Cartesian components in km and km/s. The reader accepts that subset of OEM and rejects other frames. Interpolation uses positions and velocities within one segment, over at most 900 seconds. Only use public data approved for the server's audience. No private credentials or vector files are bundled.

GitHub Pages loads the [public archive](../../json/servicing/history.json) with the release. It has no background process. Refresh it with the following commands before a new deployment.

```sh
node scripts/python.mjs -m tools.snapshot_docking_history --refresh-pair
node tests/dockingReplay.test.js
node scripts/python.mjs -m unittest discover -s tests_python -p test_docking_history.py
npm run test:browser -- --project=chromium tests_browser/dockingReplay.spec.js
```

Add `--git-history` to the snapshot command in a full checkout to recover earlier public GP records. Snapshot creation checks the content digest and each record before replacing the published file. The history command includes public CelesTrak records for these two identities only. Deployment uses the project's verified Pages workflow.
