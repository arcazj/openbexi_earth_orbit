# Release notes

## v2.7.5 — December 23, 2026

### Exploring the simulator

- The right panel now combines AI Support, all 36 interactive examples and the catalog. Changing a filter returns to catalog results. Home, Reset, Share, Fullscreen and bookmarks are in **Scene controls** on the left.
- Inspect the April 12, 2021 [IS-1002 / MEV-2 docking](spacecraft/DOCKING_REPLAY.md) through four synchronized views. Compare the flyaround, alignment and capture with the mission team’s photographs.
- The globe requests and validates the orbital catalog sooner. Opening a standalone gallery model skips the globe catalog, and AI controls load when requested.
- AI Support keeps answers under the suggested questions and leaves the catalog available. The assistant can restore an encrypted connection and the chosen model. The question selector has been removed. Service rate limits and sponsored budgets still apply. See [activation and cost controls](engineering/AI_LEARNING.md#public-activation).

### Tracking and learning

- Open any of 36 interactive views from the [screenshot gallery](../README.md#explore-openbexi-earth-orbit). The 24 previous scenes are joined by 12 more, including Starlink V3, Hubble at the edge of a shadow and a resolved star field.
- Use the side panels without leaving the current simulation. Follow an eight-stop tour, compare perspectives and return to a saved starting view.
- Open an object from search, the catalog or the globe to see the same navigation and learning controls as its gallery example.
- Press **Live** below the slider to play at 1× from the displayed instant. The slider changes color as you accelerate or reverse. In the model viewer, **Rotation** identifies an illustrative camera turn around a model.
- Switch to 10× or 60× playback and follow a spacecraft against Earth. The phone layout leaves room for its solar panels and keeps filters within reach.
- Take a guided lesson with a prediction and feedback, or pin a spacecraft to compare its altitude and separation with another object at the same UTC.
- Open a gallery example to follow the ISS at 1×, compare space stations, answer a Starlink prediction or see a recorded Hubble explanation. Live AI answers now include the matching lesson when available.
- Try the [offline lessons](USER_GUIDE.md#learning-with-a-scene) or connect an optional model through a separate service. Hosted AI and sponsored access remain disabled.

### Fixes and limitations

- Object requests such as “Show MEV-1” now select the matching catalog object and refresh the questions. Connection errors include guidance for reconnecting.
- The simulation uses dated orbital data. The docking replay reconstructs the approach from published information. Both are experimental and unsuitable for operational decisions.
- Performance on software rendering, physical-device testing, accessibility and independent scientific and security reviews remain open.

### Downloads

Get the static viewer as a [ZIP](https://github.com/arcazj/openbexi_earth_orbit/releases/download/v2.7.5/openbexi-earth-orbit-2.7.5.zip) or [TAR.GZ](https://github.com/arcazj/openbexi_earth_orbit/releases/download/v2.7.5/openbexi-earth-orbit-2.7.5.tar.gz). Extract the archive, serve its contents over HTTP and open `index.html`. The [GitHub release](https://github.com/arcazj/openbexi_earth_orbit/releases/tag/v2.7.5) includes checksums, verification details and the source for local server features.

## v2.7.4 — December 20, 2026

- Inspect Hubble, Webb and 13 other space telescopes with detailed surfaces and lighting that responds to the Sun. The [Satellite Model Viewer](../display_satellite.html) includes downloadable Wavefront models.
- Explore 12 additional satellite and spacecraft designs. The guide distinguishes illustrated designs from representative platforms. The model viewer shows changes in sunlight, shadow and reflected light from Earth.
- Review orbital data from December 20. The snapshot includes 19,637 GP/OMM records, 18,770 compatibility TLEs and 71,692 tracked identities. A spacecraft can have catalog information without a position. Use GP for six-digit catalog numbers.
- Inspect satellite mission facts on selection and follow synchronized docking comparisons using archived elements. Launch forecasts are dated separately from confirmed events.
- The static packages include the browser viewer and offline data. Local server features require the source distribution. The simulator remains experimental and non-operational. Check the license and third-party notices before reuse.

[Archived source](https://github.com/arcazj/openbexi_earth_orbit/tree/0d76df575de2805a7d28b0f392c64156253a3588) · [Data notes](https://github.com/arcazj/openbexi_earth_orbit/blob/0d76df575de2805a7d28b0f392c64156253a3588/docs/spacecraft/ORBITAL_DATA_UPDATE.md) · [User guide](USER_GUIDE.md)

## v2.5.0 — development prerelease

Application version **2.5.0**, experimental, non-operational. Source is public; new owner-controlled material is commercially licensed by Jean-Christophe Arcaz ([contact](mailto:arcazj@gmail.com)). Earlier MIT and upstream rights remain.

The [v2.5.0 release](https://github.com/arcazj/openbexi_earth_orbit/releases/tag/v2.5.0) includes the playback corrections below, the source archives and the verification report for that commit.

The [license](../LICENSE.md) expressly disclaims accuracy, completeness and timeliness warranties and limits liability for reliance on results to the extent permitted by law, preserving mandatory statutory rights. Results require independent verification.

- Added six-source data health, last successful checks, content times, lineage and provider delay diagnostics in the bottom disclosure. Scheduled updates retain the last good revision on failure.
- Deferred the 17.5 MB Solar System playback table until needed; retained precise default mode, educational toggle and complete guides with bounded playback.
- Corrected playback in 2.5.0: Live starts at current UTC, 1× means one second per second, and background delays no longer discard elapsed time. Satellite minutes/second and Solar System seconds/minutes/hours/days/years per second remain explicit choices. Manual dates pause; returning from Solar System restores the previous Live or historical clock.
- Planet symbols use individual nominal sidereal spin periods, including retrograde Venus/Uranus. Spin-axis orientation, texture phase and lunar libration remain illustrative; the JPL orbital validation does not qualify body attitude.
- Added 544 JPL interpolation and 48 synthetic SGP4 holdouts without relaxing tolerances.
- Fixed bounded server admission under browser connection bursts and idle preconnections; preserved legacy UI, filters, clocks and revision continuity.
- Consolidated docs under `docs/` and updated Help, packaging and notice paths. Private review materials are absent from public 2.5 commits and release assets.
- Corrected exact-commit verification for Windows short temporary paths and directory aliases while retaining root and byte-integrity checks.

Recorded delivery evidence: 67 JavaScript files passed; 197 Python tests passed with one Windows privilege skip; four browser profiles reported 60 passed and 20 profile skips, no failures/flakes/retries. These are implementation-baseline results; the publication checks record the final source separately.

Known limits: software-rendered core readiness 7.99–14.21 s versus a 4 s target; globe p95 50.1–66.7 ms versus 33 ms. Representative GPU, real Safari/iOS, full accessibility and independent scientific/security review remain pending. Legacy asset provenance is incomplete. This release performs no Pages/container/package deployment and supplies no operational collision-risk guarantee.

See [testing](TESTING.md), [roadmap](../ROADMAP.md), [licensing scope](governance/LICENSING_TRANSITION_V2_5.md) and [release checklist](engineering/RELEASE_CHECKLIST.md).
