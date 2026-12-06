export function gaiaPanel(standalone = false, title = 'Gaia explorer') {
    return /* html */ `
      <section id="gaiaExplorerPanel" aria-labelledby="gaiaTitle"${standalone ? '' : ' hidden'}>
        <header><div><h2 id="gaiaTitle">${title}</h2><a id="gaiaReleaseCredit" href="https://www.cosmos.esa.int/web/gaia-users/credits" target="_blank" rel="noopener noreferrer">Gaia · ESA/Gaia/DPAC</a></div>${standalone
            ? '<button type="button" id="gaiaConnect">Load online data</button>'
            : '<button type="button" id="gaiaClose" aria-label="Close Gaia explorer">Close</button>'}</header>
        <details open id="gaiaOverview"><summary>Overview</summary>
          <p>ESA’s Gaia telescope measured star positions and motions to map the Milky Way in 3D. As Gaia travelled around the Sun, nearby stars appeared to shift against the distant sky. This shift, called parallax, reveals their distance.</p>
          <dl class="gaia-dates"><div><dt>Mission launch</dt><dd>19 Dec 2013</dd></div><div><dt>Observations ended</dt><dd>15 Jan 2025</dd></div></dl>
          <a href="https://www.esa.int/Science_Exploration/Space_Science/Gaia/Gaia_factsheet" target="_blank" rel="noopener noreferrer">Gaia mission</a> · <a href="https://www.cosmos.esa.int/web/gaia/dr4" target="_blank" rel="noopener noreferrer">Data Release 4</a>
        </details>
        <section class="gaia-section" aria-labelledby="gaiaNavigation"><div class="gaia-heading"><h3 id="gaiaNavigation">Navigation</h3><button id="gaiaReset" type="button">Reset view</button></div>
          <div id="gaiaCatalogSelectors"></div>
          <p id="gaiaDestinationInfo" aria-live="polite" hidden></p>
          <label for="gaiaDestination">Quick destinations</label><select id="gaiaDestination"><option value="">All-sky overview</option><option value="catalog" hidden>Choose a quick destination</option></select>
          <label for="gaiaRegion">Explore this region</label><select id="gaiaRegion"><option value="">Select a visible object</option></select>
          <div class="gaia-actions"><button type="button" id="gaiaZoomIn">Zoom in</button><button type="button" id="gaiaZoomOut">Zoom out</button><button type="button" id="gaiaOrbit" hidden>Orbit this star</button></div>
          <div id="gaiaM31Controls" hidden>
            <div class="gaia-actions"><button type="button" id="gaiaFitM31">Fit M31</button><button type="button" id="gaiaResolvedStars">Resolved stars</button></div>
            <small><a href="https://archive.stsci.edu/hlsp/phat" target="_blank" rel="noopener noreferrer">Hubble PHAT</a> · NASA/ESA, PHAT team</small>
          </div>
          <label class="gaia-marker-switch"><input type="checkbox" id="gaiaSurveyMarkers" checked> Catalogue markers</label>
          <p id="gaiaSurveyStatus" class="gaia-hint" role="status"></p>
          <small><a href="https://skies.esac.esa.int/DSSColor/" target="_blank" rel="noopener noreferrer">DSS2 Color</a> · STScI, Caltech, CDS</small>
          <p class="gaia-hint">Drag the sky to pan. Scroll or pinch to zoom. When orbiting a star, drag to rotate or right-drag to pan.</p>
          <p id="gaiaArchiveStatus"><strong id="gaiaBusyWarning" role="status"></strong> <span id="gaiaArchiveNote" role="status"></span></p>
          <button id="gaiaStopBlinking" type="button" hidden>Stop blinking</button>
          <button id="gaiaRetry" type="button" hidden>Retry DR4</button>
        </section>
        <section class="gaia-section" aria-labelledby="gaiaInfo"><h3 id="gaiaInfo">Object and sky information</h3>
          <p class="gaia-hint">Pointing direction · ICRS</p><output id="gaiaPointing"></output>
          <div id="gaiaObject" aria-live="polite">Select a source to pin its details.</div>
        </section>
        <details open id="gaiaLicence"><summary>Licence</summary>
          <p>Gaia data use CC BY-NC 3.0 IGO. For non-commercial sharing or adaptation, credit the source, link the licence and identify changes. Request ESA authorisation before commercial use at <a href="mailto:data.licences@esa.int">data.licences@esa.int</a>.</p>
          <a href="https://www.cosmos.esa.int/web/gaia-users/license" target="_blank" rel="noopener noreferrer">Gaia licence</a> · <a href="https://creativecommons.org/licenses/by-nc/3.0/igo/" target="_blank" rel="noopener noreferrer">Licence text</a> · <a href="https://www.cosmos.esa.int/web/esdc/terms-and-conditions" target="_blank" rel="noopener noreferrer">ESA archive terms</a>
        </details>
        <footer>Reference sky · <a href="https://cdsarc.cds.unistra.fr/viz-bin/cat/I/311" target="_blank" rel="noopener noreferrer">Hipparcos, van Leeuwen (2007) / CDS</a></footer>
      </section>`;
}
