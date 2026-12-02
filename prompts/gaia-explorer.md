# Add a Gaia explorer to Views & Time

In OpenBEXI Earth Orbit, add an unchecked **Gaia explorer** checkbox immediately before **Solar System** in the **Views & Time** menu. Checking it opens the 3D sky view and shows the **Gaia explorer** panel directly below **Views & Time** in the **left sidebar**. [Gaia explorer layout preview](./gaia-explorer-preview.png)

Keep the other menu controls accessible and preserve the user's expanded sections, filters, and selections. Clearing the checkbox closes the Gaia panel, cancels its pending requests, and restores the previous view.

Give the Gaia panel the four sections below. Keep **Navigation** and **Object and sky information** open by default. On smaller screens, let users collapse **Overview** and **Licence**. Keep the Gaia data credit visible when **Licence** is collapsed.

## Overview

Explain how ESA’s Gaia space telescope measured the positions, parallaxes, and motions of stars to map the Milky Way in three dimensions. Explain parallax in everyday language. Include two milestones, its launch on 19 December 2013 and the end of science observations on 15 January 2025. Link to the mission and data release for readers who want more detail. [ESA Gaia factsheet](https://www.esa.int/Science_Exploration/Space_Science/Gaia/Gaia_factsheet) · [Gaia Data Release 4](https://www.cosmos.esa.int/web/gaia/dr4)

## Navigation

- Use the app’s Three.js `OrbitControls` to orbit, pan, and zoom in either direction. Add **Reset view** to restore the starting camera position, target, and zoom.
- Provide a **Destinations** dropdown with landmarks such as the Pleiades and the Large Magellanic Cloud. A second dropdown, **Explore this region**, should offer targets in the current field of view at the current zoom level. For example, choosing the Pleiades should frame the cluster, then offer individual member stars as the user zooms in.
- Selecting a star first centres it in the current sky view. Offer **Orbit this star** only when the star has a reliable distance estimate. Activating that separate action makes the star the centre of the 3D orbit.
- Query Gaia Data Release 4 (Gaia DR4) through the Gaia Archive’s Table Access Protocol (TAP) over HTTP. Confirm the available tables and columns in `TAP_SCHEMA`. Display the release in use and show a clear status if DR4 is unavailable. [Gaia Archive programmatic access](https://www.cosmos.esa.int/web/gaia-users/archive/programmatic-access)
- Start with a small, evenly distributed sample or density map covering the whole sky. As the user zooms in, lazily fetch fainter sources and finer detail for the visible region. Keep ADQL queries light with sky-region filters, a row limit, and only the columns needed for display. When a query reaches its row limit, show “Showing a sample. Zoom in for more stars.” Wait for camera movement to settle before querying, reuse cached regions when zooming back out, and ignore replies for views the user has left.
- Plot sources in 3D when their sky coordinates and distance estimates support it. Label sources with unknown distance as sky directions. Show a confirmed exoplanet system at its host star’s position and identify the host explicitly.

## Object and sky information

Update the pointing direction locally in right ascension and declination as the pointer moves, even between objects. A click, tap, or selection from **Explore this region** pins the object's details so the user can move the pointer into the panel and follow a link.

Fetch expanded Gaia details and any supplementary SIMBAD or NASA Exoplanet Archive records **only after the user selects an object**. Show its name, object type, and distance with units when available. Use the Gaia source ID for an unnamed star. Identify galaxies and exoplanet hosts when a catalogue match supports the identification. Give a one-sentence explanation and a link to the specific source record. If the user selects another object during a lookup, keep the panel tied to the newest selection.

## Licence

Tell users that Gaia data are available under **CC BY-NC 3.0 IGO**. They may share and adapt the data for non-commercial purposes if they credit the source, link to the licence, and identify any changes. For commercial use, ESA asks users to request authorisation in advance at `data.licences@esa.int`. Display the ESA/Gaia/DPAC credit for the release in use and link to the full terms. [ESA Gaia data licence](https://www.cosmos.esa.int/web/gaia-users/license) · [Creative Commons licence](https://creativecommons.org/licenses/by-nc/3.0/igo/deed.en) · [ESA archive terms](https://www.cosmos.esa.int/web/esdc/terms-and-conditions) · [Gaia credits by release](https://www.cosmos.esa.int/web/gaia-users/credits)
