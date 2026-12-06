export function gaiaPanel(standalone = false, title = 'Gaia explorer') {
    return /* html */ `
      <section id="gaiaExplorerPanel" aria-labelledby="gaiaTitle"${standalone ? '' : ' hidden'}>
        <header><div><h2 id="gaiaTitle">${title}</h2><a id="gaiaReleaseCredit" href="https://www.cosmos.esa.int/web/gaia-users/credits" target="_blank" rel="noopener noreferrer">Gaia · ESA/Gaia/DPAC</a></div>${standalone
            ? '<button type="button" id="gaiaConnect">Load online data</button>'
            : '<button type="button" id="gaiaClose" aria-label="Close Gaia explorer">Close</button>'}</header>
        <details id="gaiaOverview"><summary>Overview</summary>
          <p>ESA’s Gaia telescope measured star positions and motions to map the Milky Way in 3D. As Gaia travelled around the Sun, nearby stars appeared to shift against the distant sky. This shift, called parallax, reveals their distance.</p>
          <dl class="gaia-dates"><div><dt>Mission launch</dt><dd>19 Dec 2013</dd></div><div><dt>Observations ended</dt><dd>15 Jan 2025</dd></div></dl>
          <a href="https://www.esa.int/Science_Exploration/Space_Science/Gaia/Gaia_factsheet" target="_blank" rel="noopener noreferrer">Gaia mission</a> · <a href="https://www.cosmos.esa.int/web/gaia/dr4" target="_blank" rel="noopener noreferrer">Data Release 4</a>
        </details>
        <section class="gaia-section" aria-labelledby="gaiaNavigation"><div class="gaia-heading"><h3 id="gaiaNavigation">Navigation</h3><button id="gaiaReset" type="button">Reset view</button></div>
          <div id="gaiaSearchControls">
            <label for="gaiaSearch">Search the sky</label>
            <input id="gaiaSearch" disabled type="search" placeholder="Name or catalogue identifier" maxlength="120" autocomplete="off"
              role="combobox" aria-autocomplete="list" aria-controls="gaiaMatches" aria-expanded="false">
            <ul id="gaiaMatches" role="listbox" aria-label="Matching sky objects" hidden></ul>
            <small id="gaiaSearchStatus" role="status"></small>
            <button type="button" id="gaiaSearchRetry" aria-label="Retry name lookup" hidden>Retry</button>
          </div>
          <div id="gaiaCatalogSelectors">
            <label for="gaiaExoplanets">Exoplanets<select id="gaiaExoplanets" disabled><option value="">Choose an exoplanet</option></select></label>
          </div>
          <p id="gaiaDestinationInfo" aria-live="polite" hidden></p>
          <label for="gaiaRegion">Explore this region</label><select id="gaiaRegion" aria-describedby="gaiaArchiveNote"><option value="">Select a visible object</option></select>
          <span id="gaiaArchiveNote" hidden></span>
          <div id="gaiaM31Controls" hidden>
            <div class="gaia-actions"><button type="button" id="gaiaFitM31">Fit M31</button><button type="button" id="gaiaResolvedStars">Resolved stars</button></div>
            <small><a href="https://archive.stsci.edu/hlsp/phat" target="_blank" rel="noopener noreferrer">Hubble PHAT</a> · NASA/ESA, PHAT team</small>
          </div>
          <label class="gaia-marker-switch"><input type="checkbox" id="gaiaSurveyMarkers" checked> Catalogue markers</label>
          <div id="gaiaArchiveStatus" class="gaia-actions" hidden>
            <strong id="gaiaBusyWarning" role="status"></strong>
            <button id="gaiaRetry" type="button">Retry DR4</button>
            <button id="gaiaStopBlinking" type="button" hidden>Stop blinking</button>
          </div>
        </section>
        <section class="gaia-section" aria-labelledby="gaiaInfo"><h3 id="gaiaInfo">Object and sky information</h3>
          <p class="gaia-hint">Pointing direction · ICRS</p><output id="gaiaPointing"></output>
          <div id="gaiaObject" aria-live="polite">Select a source to pin its details.</div>
          <button type="button" id="gaiaOrbit" hidden>Orbit this star</button>
        </section>
        <details open id="gaiaLicence"><summary>Licence</summary>
          <p>Gaia data use CC BY-NC 3.0 IGO. For non-commercial sharing or adaptation, credit the source, link the licence and identify changes. Request ESA authorisation before commercial use at <a href="mailto:data.licences@esa.int">data.licences@esa.int</a>.</p>
          <a href="https://www.cosmos.esa.int/web/gaia-users/license" target="_blank" rel="noopener noreferrer">Gaia licence</a> · <a href="https://creativecommons.org/licenses/by-nc/3.0/igo/" target="_blank" rel="noopener noreferrer">Licence text</a> · <a href="https://www.cosmos.esa.int/web/esdc/terms-and-conditions" target="_blank" rel="noopener noreferrer">ESA archive terms</a>
          <p><a href="https://skies.esac.esa.int/DSSColor/" target="_blank" rel="noopener noreferrer">DSS2 Color imagery</a> · STScI, Caltech, CDS</p>
        </details>
        <footer>Reference sky · <a href="https://cdsarc.cds.unistra.fr/viz-bin/cat/I/311" target="_blank" rel="noopener noreferrer">Hipparcos, van Leeuwen (2007) / CDS</a></footer>
      </section>`;
}
