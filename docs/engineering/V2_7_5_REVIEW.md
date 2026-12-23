# v2.7.5 local freeze review

The [gallery](../../README.md#explore-openbexi-earth-orbit) has 36 scenarios. Each title opens a full-size 1920 × 1200 image. Each 480 × 300 thumbnail opens the corresponding interactive scene. The 24 v2.7.4 basenames are preserved. Older images remain available for comparison outside the README.

## What changed

| Area | Earlier behavior | Preview behavior |
| --- | --- | --- |
| Navigation | Screenshots opened several different viewers | One top bar for direct selections and gallery views opens the gallery, returns home, revisits scenes, resets the current example and controls panels. Native camera and time controls remain inside the scene. |
| Playback | Standalone models and the globe used separate playback controls | Live starts at the displayed instant. A speed label and color distinguish normal, faster, reversed and paused playback. Models without a selected orbit use a labeled rotation. |
| Learning | Help and measurements were in separate views | The right panel offers questions and actions for the active selection. Answers appear below follow-ups on the left. On wide screens the original controls sit under the explanation. |
| Framing | A camera looking straight down on a vehicle could hide its shape | Several low-orbit examples now start near the horizon. The camera moves while the modeled attitude and orbital coordinates stay fixed. |
| Orientation | Earth could be outside the camera | An off-screen Earth indicator offers a return view when the scene has Earth geometry and a suitable camera command. Sky fields and studio-only views have no physical direction to Earth. |
| Replay | A modal replay occupies the view | Explore and Home remain available. Filters exits the replay before returning to the underlying catalog. |
| Public AI | No hosted assistant | Offline lessons are included. The optional service lists models on connection. A model can suggest a demonstration and a visitor decides whether to run it. |

## Visual checks

| Subject | Previous screenshot | Current screenshot | Check |
| --- | --- | --- | --- |
| Hubble | [v2.7.4](../../images/v2.7.4/hubble.jpg) | [v2.7.5](../../images/v2.7.5/hubble.jpg) | Both solar arrays can be distinguished against the limb. |
| Tiangong | [v2.7.4](../../images/v2.7.4/tiangong-station.jpg) | [v2.7.5](../../images/v2.7.5/tiangong-station.jpg) | The station remains in front of Earth. |
| Docking | — | [Working gallery](../../images/v2.7.5/docking-replay.jpg) | The working gallery now shows the IS-1002 / MEV-2 reconstruction. The frozen archive remains unchanged. |
| Andromeda | [v2.7.4](../../images/v2.7.4/andromeda.jpg) | [v2.7.5](../../images/v2.7.5/andromeda.jpg) | The example starts with packaged imagery and stars. Online loading is optional. |

Eight new scenes cover [Starlink V3](../../images/v2.7.5/starlink-v3.jpg), [Hubble in penumbra](../../images/v2.7.5/hubble-eclipse.jpg), [Chandra](../../images/v2.7.5/chandra.jpg), [the ISS orbit](../../images/v2.7.5/iss-orbit.jpg), [Shenzhou](../../images/v2.7.5/shenzhou.jpg), [outer planets](../../images/v2.7.5/solar-system.jpg), [resolved stars](../../images/v2.7.5/resolved-stars.jpg) and [Webb’s wider orbit](../../images/v2.7.5/webb-l2.jpg). The reference Earth shown with the Starlink V3 model is illustrative. A model family alone does not identify a satellite’s position.

Four additional links open activities directly. [Live and Follow](../../index.html?scene=live-follow) starts the ISS at 1× from the displayed UTC. [Ask about Hubble](../../index.html?scene=ai-assistant) shows a recorded local AI answer. [Starlink quiz](../../index.html?scene=guided-quiz) opens the prediction step. [Compare stations](../../index.html?scene=station-comparison) pairs the ISS and Tiangong at the same time.

The imported ISS model spans about 4,277 model units. The comparison renderer interprets these as inches for an approximate 109 m span. This visual estimate affects only the model in the comparison scene. The position, altitude and separation come from the orbital data.

## Local checks on December 21–22, 2026

| Check | Result |
| --- | --- |
| Previous gallery coverage | All 16 v2.7.3 and 24 v2.7.4 basenames have v2.7.5 images. |
| Static gallery | All 36 examples passed scene and control checks during capture at 1920 × 1200 and in the static viewer at 1280 × 800. The review included the shared navigation, opening a lesson, returning to the original controls and operating Live and Pause where available. The 72 new JPEGs total 13,064,602 bytes. |
| Python preview | The local server returned all 72 image files byte-for-byte. Unlisted files and the service source remained inaccessible. |
| README | All 36 thumbnails decoded at 393, 768 and 1440 CSS pixels. Each linked to the local app from the bundled viewer. |
| Reproducibility | The repeated static builds produced matching manifests. The package contains 2,373 listed files plus the asset manifest. The gallery validator checked titles, destinations, dimensions, alt text and packaged image bytes. |
| Automated suites | 84 JavaScript test files passed. Python ran 249 tests. The Windows symlink test requires privileges unavailable on this machine and was skipped. The dependency audit reported no vulnerabilities. The release engineering suite and scientific checks passed, including 544 Horizons and 48 SGP4 cases. |
| Direct selection | Searching for NORAD 37846 opened the Galileo navigation lesson. Switching to Starlink-1008 changed the questions and allowed Live and pause on the same page. |
| Browser checks | 233 passed after retries across 264 cases. The 31 skips are platform-specific. Chrome passed 151 desktop and 42 phone cases. Firefox and WebKit each passed 20. The learning tests include tablet rotation at 1024 × 768 and 768 × 1024, Follow, preset speeds, panel switching, lessons and AI connection handling. |
| Retests | 15 cases needed reruns. Changes addressed catalog validation, lazy image decoding, the map exit and server status, replay placement, orbit framing, the return from Gaia and partially visible camera controls. Several load-sensitive cases passed with less simultaneous browser work. |
| Local service | An approved preflight succeeded, an empty credential was rejected and a foreign origin was denied. With a daily cap of one, one of three concurrent simulated requests succeeded in a local SQLite check. |
| Local AI | A real Qwen2.5-0.5B-Instruct model served by llama.cpp answered a Starlink V3 solar power question through the browser. The app offered Top view and waited for the user to select it. The bridge was also exercised with Hubble and ISS questions. At 2026-12-20 02:30 UTC the model correctly identified the ISS as higher than Tianhe. The app showed 420.8 km and 387.2 km, a difference of 33.6 km. |
| Hosted service preparation | The Cloudflare Worker built in dry-run mode. The compiled handler accepted a Pages preflight and refused a different origin, missing credentials, sponsored requests and both loopback providers. No deployment or paid model call was made. |

The final checks ran on Windows with Node 22.24, Python 3.12, installed Chrome 159 and Playwright Firefox and WebKit. The phone and tablet results use emulation and viewport changes.

The small local model initially confused partial and total shadow. After a clarification in the source lesson, it correctly answered that a spacecraft at the edge of the shadow still receives some direct sunlight. The app now shows a matching lesson above a labeled model response when the texts differ. Check AI explanations against the displayed data. Model results cannot trigger a camera move without a user action.

## Performance review

Chrome 159 used the Intel Iris Xe GPU at 1280 × 720 on loopback. The [browser benchmark](../../benchmarks/v25Browser.spec.js) collected one 60-second run per configuration. These measurements describe this computer. They do not establish production percentiles.

| Catalog | Session | First interaction | Globe frame time, p95 | Heap after collection |
| --- | --- | ---: | ---: | ---: |
| Current | Cold | 6.56 s | 16.9 ms | 116 MiB |
| Current | Warm | 4.78 s | 16.9 ms | 116 MiB |
| Doubled synthetic | Cold | 6.41 s | 16.9 ms | 211 MiB |
| Doubled synthetic | Warm | 8.32 s | 16.9 ms | 211 MiB |

All four frame measurements met the 33 ms target. All four startup measurements exceeded the 4 s target. The current cold run drew the globe at 2.33 s and reached the default MEO view at 6.01 s. Profile the catalog load and initial object construction before public release. Synthetic routing bypasses the HTTP cache, so the warm synthetic run only reused the browser session and operating system cache.

## Verification scope

### Try the updated interface

1. Start with [Starlink-1008](http://127.0.0.1:8000/index.html?share=1&sat=44714&view3D=1&orbit=LEO&onlySelected=1&time=2026-12-20T00:28:00Z&warp=0). Select **Follow object** and increase the speed to **60×**. The camera should stay centered on the spacecraft. Selecting Follow again shows the orbit without resetting the date.
2. Open [Starlink V3](http://127.0.0.1:8000/index.html?scene=starlink-v3), choose **Guided lesson** and test the camera actions. Try both answers at the prediction step. An incorrect prediction explains the principle and lets you try again.
3. Open [Tiangong](http://127.0.0.1:8000/display_satellite.html?norad=48274&earth=1&at=2026-12-20T02:30:00Z), open **AI & Learn**, pin the station and select **ISS**. Compare the two positions and ask which station is higher. The displayed UTC belongs to this example.

### Test coverage

- The [gallery validator](../../scripts/screenshots.mjs) checks the rendered links, dimensions, alt text, packaged files and scene controls. Repeat with `npm run screenshots:validate -- --browser` after a build.
- The [learning tests](../../tests_browser/learning.spec.js) cover suggested questions, level selection, quiz, cameras, scene history, sharing, fullscreen, panel switching, connection state and explicit confirmation of a model suggestion. The mobile project uses Chromium device emulation.
- The [provider tests](../../tests/learning.test.js) use fixture responses. The local model check above is a separate smoke test. Verify model answers against the scene’s source data. The separate AI service has no public address in this build.
- The JavaScript ceiling increases by 92,000 bytes over v2.7.4, including 20,000 bytes for the follow controls, presets, guided lessons and comparisons in this pass. The workspace has a separate 79,000-byte ceiling. The current gallery has a 14 MB ceiling.
- Verification covers representative camera controls and the shared navigation. Physical devices, every combination of native controls, live hosted provider authorization, answer quality and published hosting need separate verification.

## Local freeze checklist

- [x] Review the 36 screenshots and their deep links, including all 24 previous examples.
- [x] Exercise navigation, playback, comparison, training, the offline fallback and local AI. Verify that the recorded example makes no automatic AI request.
- [x] Review source changes and dependencies, validate the static artifact and exercise the hosted handler locally with no public endpoint or sponsored key.
- [x] Preserve the working source and static output separately under the ignored local folder `artifacts/freeze/v2.7.5/`. The file lists and per-file SHA-256 values are in `freeze.json`. Check both archives and that manifest with `SHA256SUMS.txt`.
- [ ] After approval, verify the committed tree, run CI, rebuild from the approved commit and rehearse static rollback using the [release checklist](RELEASE_CHECKLIST.md).
- [ ] Obtain separate authorization for publication, the [Pages workflow](PAGES_DEPLOYMENT.md) and hosted AI. Keep billing and sponsored access off until explicitly approved.

## Publication status at the time of the freeze

The local and public master references matched at `0d76df575de2805a7d28b0f392c64156253a3588` at the start of review. Uncommitted local files explain the README difference. The repository README follows the branch. The live viewer uses the separate [Pages deployment workflow](../../.github/workflows/pages.yml).

The local freeze preceded publication. See the [release notes](../RELEASE_NOTES.md) and [downloads](../../release/publication-v2.7.5.json) for the subsequent release. Review the [service plan](AI_LEARNING.md) before activating hosted AI. Keep independent cost controls and start with a limited pilot. Offline lessons let visitors explore the same scenes without providing credentials.
