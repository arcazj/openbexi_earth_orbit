# Sunlit Earth on launch, a unified catalogue, realistic telescope models, and Gaia archive status

## 1. Earth on launch

On a normal launch of `index.html`, show the full sunlit disk of Earth with the Sun directly behind the camera. Before the first globe frame, place the camera at its usual distance on the line from Earth toward the Sun at the initial simulation UTC, looking at Earth's centre. Use the globe's existing sunlight and day–night cycle. After launch, the user can orbit freely to the night side. Links that specify an object or camera view should open at their requested framing.

## 2. Compact Tracked Objects menu

Apply the same layout in `index.html` and the standalone model viewer, `display_satellite.html`. Keep **ALL**, **GEO**, **MEO**, **LEO**, **HRO**, and **Others** together in the orbit row. Under that row, arrange the object buttons in one compact grid with three equal-width columns, followed immediately by **Include history**.

```text
ALL             Payload       Debris
Rocket Body     Mission       Unknown
Space station   Telescope     Comets
```

**Space station**, **Telescope**, and **Comets** are independent catalogue shortcuts. Selecting one opens its own category in the right panel, including when an Earth-orbit filter was previously active. Keep the pressed state, match count, keyboard focus, and **Reset Filters** consistent with the selection. Keep all three labels readable and tappable on a phone.

### One catalogue list in the right panel

Move **Browse catalog results** into the right-hand **Catalog** panel. Use the telescope list as the visual model for every tracked object, including satellites, rocket bodies, debris, stations, telescopes, and comets. Browsing from the panel or choosing a category on the left should open the same list. Replace the separate results drawer and left-hand telescope and comet lists with this browser. Keep the category, tag, and history controls in the left menu.

Place one **Search** field above three tabs and a scrollable, single-column list. Use the object name as the row label and a short identifier or status when needed. Put the full catalogue fields in the selected object's details. Search the active filters by name, alias, NORAD ID, or comet designation as applicable, and retain the existing catalogue search terms. Show each matching object once, even if it also belongs to a featured category.

- **All matches** lists every record matching the search and filters, including records without a position. Open **Telescope** on this tab so all 15 missions can be browsed.
- **On map** lists matches with a valid position the Earth or Solar System view can plot at the selected simulation UTC. An object beyond the edge of the screen still qualifies.
- **Position unavailable** lists matches without a usable position at that UTC. Keep these rows selectable for catalogue details, model inspection, or a covered historical date where available.

Keep the search text when switching tabs and update the match count with the list. Selecting a row opens the existing satellite-style detail view in the right panel. **Back** returns to the same category, query, tab, and scroll position.

## 3. Realistic metallic finishes for Hubble and Webb

- **Hubble.** Match the silver thermal blankets in the two supplied screenshots. Give the cylindrical body fine foil wrinkles and visible seams between blankets. Give the metal bands and open aperture door smoother highlights. Keep the aperture interior dark and the two blue solar wings visibly divided into cells. [Hubble aperture and arrays](hubble-aperture-reference.png) · [Hubble foil close-up](hubble-foil-reference.png)
- **Webb.** Give the 18 hexagonal primary mirror segments a polished gold finish with narrow, dark gaps. Model the five sunshield layers as separate, lightly creased sheets, with reflective silver surfaces and the lavender-pink coating on the Sun-facing sides of the two hottest layers. The mirror should catch a crisp reflection while the thin shield scatters highlights along its folds. [NASA mirror photographs](https://science.nasa.gov/mission/webb/webbs-mirrors/) · [NASA sunshield photographs and coatings](https://science.nasa.gov/mission/webb/webbs-sunshield/)

Use physically based materials in the GLB. Vary roughness by surface and use fine normal-map detail for foil creases so highlights move as the camera orbits. Use the same finished models in **View spacecraft** and **Inspect model**. Preserve the material assignments in the OBJ download and include compatible colour and specular maps with its MTL.

## 4. Gaia DR4 archive-busy warning

When the Gaia explorer receives HTTP 429 from the DR4 archive, show **Gaia DR4 unavailable. Archive is busy (HTTP 429).** in bold red in the existing archive status area. From its first appearance, gently pulse the warning once every two seconds between two shades of red that are both legible against the panel. At **10 seconds of real time**, stop blinking and keep the text steady, bold, and red while the error persists. Keep the reference-sky message, cached-source count, and **Retry DR4** control steady throughout.

Announce the warning once per rate-limit episode through the existing status region. Panning, zooming, status updates, and repeated 429 responses during that episode share the original ten-second deadline. Clear the warning on recovery and cancel its timer when Gaia closes. A new 429 after recovery can start a fresh interval.

Forward the archive's optional `Retry-After` header through the Gaia proxy. Enable **Retry DR4** at the specified time, or immediately if the archive gives no delay. A 60-second delay leaves the warning steady from second ten and enables retry at second sixty. Reopening Gaia during the same outage preserves both deadlines and any **Stop blinking** choice.

With `prefers-reduced-motion: reduce`, show the steady warning immediately. During the animation, offer a keyboard-accessible **Stop blinking** action that leaves the message visible. [W3C guidance on stopping blinking content](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) · [W3C reduced-motion technique](https://www.w3.org/WAI/WCAG22/Techniques/css/C39)

## Telescope catalogue

Include retired missions in the telescope catalogue and display mission status and available orbit dates independently of the satellite **Include history** filter. A search by mission name, acronym, or former mission name should find the same spacecraft. In particular, **Kepler** and **K2** share one model, as do **WISE** and **NEOWISE**. Match the Kepler observatory by its mission identifier so a search also containing commercial Kepler satellites opens the correct model.

| Space telescope | Distinctive features to model in the deployed configuration | Mission reference |
| --- | --- | --- |
| Hubble Space Telescope (HST) | Cylindrical body, open aperture door, two solar-array wings | [Hubble](https://science.nasa.gov/mission/hubble/) |
| James Webb Space Telescope (JWST) | 18-segment primary mirror, secondary-mirror support, five-layer sunshield | [Webb](https://science.nasa.gov/mission/webb/) |
| Gaia | Wide sunshield beneath the compact body, with two viewing apertures | [Gaia](https://science.nasa.gov/mission/gaia/) |
| Hipparcos | Compact body with three solar-array wings | [Hipparcos](https://science.nasa.gov/mission/hipparcos/) |
| Euclid | Telescope baffle beside the tall sunshield and its solar-panel face | [Euclid](https://science.nasa.gov/mission/euclid/) |
| Chandra X-ray Observatory | Long optical bench joining the mirror assembly to the instrument section, with two solar wings | [Chandra](https://science.nasa.gov/mission/chandra/) |
| XMM-Newton | Three co-aligned X-ray telescopes on a shared optical bench | [XMM-Newton](https://science.nasa.gov/mission/xmm-newton/) |
| Fermi Gamma-ray Space Telescope (GLAST) | Wide, box-shaped Large Area Telescope above the spacecraft bus, with solar wings | [Fermi](https://science.nasa.gov/mission/fermi/) |
| Kepler / K2 | Large forward telescope aperture and fixed solar array along the body | [Kepler and K2](https://science.nasa.gov/mission/kepler/) |
| Transiting Exoplanet Survey Satellite (TESS) | Four camera apertures in a row between two solar-array wings | [TESS](https://science.nasa.gov/mission/tess/) |
| Spitzer Space Telescope | Cylindrical cryogenic telescope assembly shaded by its solar panel | [Spitzer](https://science.nasa.gov/mission/spitzer/) |
| Wide-field Infrared Survey Explorer (WISE / NEOWISE) | Cryostat above the spacecraft bus and a single solar-panel wing | [WISE and NEOWISE](https://science.nasa.gov/mission/neowise/) |
| SPHEREx | Three nested conical shields around the telescope | [SPHEREx](https://science.nasa.gov/mission/spherex/) |
| Herschel Space Observatory | Large exposed primary mirror, secondary-mirror supports, and tall sunshade | [Herschel](https://www.jpl.nasa.gov/missions/herschel-space-observatory/) |
| Planck | Off-axis reflector above stacked, flared thermal shields | [Planck](https://science.nasa.gov/mission/planck/) |

Deliver a distinct **Wavefront OBJ model for every telescope in the table**. Use mission photographs or engineering drawings for proportions, orientation, and visible hardware. Check the existing Hubble, Hipparcos, and SPHEREx assets first and reuse suitable geometry where its licence permits redistribution. Record the source and credit for each model and identify approximate geometry.

Use the same geometry for the in-app GLB and the downloadable OBJ. Register both in the model catalogue and package the `.obj`, its `.mtl`, and any referenced textures together under `obj/exports/`, following the existing download convention. **Inspect model** opens the selected telescope in the model panel with rotate, zoom, and download controls while keeping any available orbit visible. Load the model on demand. **Back** restores the previous view, camera and simulation time.

## Orbit view by location

When a telescope or comet has a position at the selected simulation time, selecting it in the main app opens the orbit view appropriate to its location. Mark the object on its trajectory and label the reference body or Lagrange point. In the standalone telescope viewer, add **View orbit** and carry the selected spacecraft and simulation time into the same view.

Give each selection the same camera choices as a selected satellite on the globe. Open the orbit overview first. In the right-hand selection panel, **View spacecraft** follows the telescope and shows its deployed 3D model in the main scene, with Earth or the Sun in context. **View comet** follows the comet's labelled ephemeris position. Preserve the simulation time when changing cameras. Provide **Full orbit**, **Side view**, a view from the Earth-facing or Sun-facing side, a fit for the relevant reference body or L2, and **Show Orbit**. Keep manual rotation, pan and zoom available during playback. Offer **Locate** if the object is off screen or behind Earth. Keep **Inspect model** available for independent inspection and downloads.

Use the satellite selection panel for the object name, catalogue data, UTC, position coverage and distance from the named reference. Label model orientation as illustrative. Report a comet's designation and position even when its shape is unknown. From the standalone viewer, **View spacecraft in orbit** or **Follow comet** should open the same tracking camera at the selected UTC. **Back** restores the prior selection, camera and simulation clock.

The tracking-camera reference shows Hubble above Earth's limb on 2 December 2026 at 00:40 UTC with its trajectory enabled. The catalogue layout is specified in the right-panel section above. [Hubble spacecraft view](telescopes-and-comets-preview.png)

| Orbit at the selected time | View and camera framing | Catalogue examples during science operations |
| --- | --- | --- |
| Bound to Earth, including a high or eccentric orbit | Open the **Earth** globe and frame Earth with the spacecraft’s Earth-relative orbital path. | Hubble, Hipparcos, Chandra, XMM-Newton, Fermi, TESS, WISE/NEOWISE, and SPHEREx. [Hubble’s orbit](https://science.nasa.gov/mission/hubble/overview/hubble-by-the-numbers/) |
| Operating around a Lagrange point | Open **Solar System** and zoom to the point’s neighbourhood. Label the pair of bodies and the point, such as **Sun–Earth L2**. Plot the spacecraft at its own ephemeris position and show its local path in a frame rotating with the two bodies. | Webb, Gaia, Euclid, Herschel, and Planck at Sun–Earth L2. [Webb’s orbit around L2](https://science.nasa.gov/mission/webb/orbit/) |
| Orbiting the Sun independently | Open **Solar System** and frame the Sun, the object, and the available heliocentric trajectory. | Kepler/K2, Spitzer, and the listed comets. [Spitzer’s Earth-trailing orbit](https://science.nasa.gov/mission/spitzer/) |

Use the documented mission phase and orbital data for the selected date. Re-evaluate the view when the simulation crosses a transfer, science-orbit, or disposal boundary. Draw only the part of the path covered by valid orbital elements or ephemerides. If the position is unavailable, show **Position unavailable for this date** and keep the telescope model accessible. For retired missions, provide **View at mission date** with a short, verified historical trajectory, including dates before 2020 where necessary. Show the proposed UTC date before switching. In a Lagrange-point view, **Show Sun and Earth** and **Return to local orbit** switch between the larger context and the local path at the same simulation time.

## Comets

Start with **1P/Halley**, **2P/Encke**, **67P/Churyumov–Gerasimenko**, and **C/1995 O1 (Hale–Bopp)**. Support search by common name and official designation. Selecting a comet with coverage at the selected simulation time opens a labelled marker in the Solar System view. From the standalone model viewer, offer **Open in Solar System** for that comet.

Offer the four comets as shortcuts. Accept an additional exact comet designation through an explicit, on-demand JPL lookup. Use the resolved small-body identity and Horizons ephemerides for Sun-centred positions. Fetch only the selected comet and time interval, reuse cached coverage, and show the coverage dates if a position is unavailable. Include a link to the comet’s source record. [JPL Small-Body Database](https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html) · [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/)

## Acceptance checks

- Launch the default globe at two different simulation UTCs. At each launch, verify that Earth's full visible disk is sunlit on the first frame. Rotate to the night side and advance the clock to confirm the camera stays under user control.
- In both entry points, check the three-column grid on desktop and phone. **Space station** sits directly below **Rocket Body**, with **Telescope** and **Comets** beside it. Switch among them and confirm the right-hand list, match count, and **Reset Filters** follow the selection.
- Browse a regular satellite, a rocket body, the ISS, Hubble, and Halley through the same right-hand list. With a search active, switch between **All matches**, **On map**, and **Position unavailable**. Verify counts and availability at the selected UTC. Open a result and use **Back** to recover the filtered list and scroll position.
- Open each of the 15 telescope entries. Confirm that its GLB renders and its OBJ archive imports into an independent viewer with the expected parts, materials, and textures.
- Rotate Hubble and Webb in **View spacecraft** and **Inspect model**. Compare Hubble's foil, bands, and solar cells with the supplied screenshots. Check Webb's gold segments and five shield layers against the NASA photographs from the front and side. Confirm that highlights move across the surfaces and that both OBJ downloads retain the distinct finishes when imported.
- Simulate a Gaia DR4 HTTP 429. Pan or zoom during the warning and confirm it still pulses at nine seconds and is steady, bold, and red at ten. Repeat with reduced motion enabled and with **Stop blinking** activated by keyboard. Confirm that a successful **Retry DR4** clears the warning.
- Search for **K2** and **NEOWISE**. Verify each opens the correct spacecraft. Open a retired telescope with no position for the selected date and verify its model is still usable.
- At covered science dates, select **Hubble**, **Webb**, and **Spitzer**. Verify that Hubble’s path surrounds Earth, Webb’s path is framed near Sun–Earth L2, and Spitzer’s path is shown around the Sun. Repeat through **View orbit** and confirm the selected time is preserved.
- For a mission with a documented orbit change, move between covered dates on either side of the change and verify the view and trajectory match each phase.
- Find **67P** by designation and **Halley** by name. Verify each marker against Horizons at a known epoch and check the unavailable-position message outside coverage.
- Verify the all-missions list, historical-date action and Back restoration, both L2 scales at the same UTC, and a fifth comet found by exact designation.
- Compare satellite, telescope and comet selections. Follow Hubble with Earth behind it, Webb at L2 and Halley in its solar orbit. Switch between the close-up, side and full-orbit views, toggle the trajectory, and verify that playback follows the same object and that manual camera changes persist. Check the controls on desktop and phone.
