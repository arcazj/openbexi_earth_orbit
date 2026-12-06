import { GaiaArchive, M31 } from '../js/gaiaCatalog.js';
import { GaiaExplorer } from '../js/gaiaExplorer.js';
import settings from '../data/stars/gaia-queries.json';
import { extraDestinations, m31Tiles, standaloneTiles } from './standalone-sky-fields.mjs';
import { StandaloneGaiaCatalogue } from './standalone-gaia-catalogue.mjs';
import fields from '../data/standalone/gaia-dr3-fields.json';

async function loadSavedImage(file, signal) {
    const image = new Image();
    image.src = document.getElementById('survey/' + file).textContent;
    await image.decode();
    signal.throwIfAborted();
    return image;
}

try {
    const explorer = new GaiaExplorer('', Date.now, {
        archive: new GaiaArchive(settings, ''),
        savedStars: new StandaloneGaiaCatalogue(fields),
        tiles: STANDALONE_M31 ? m31Tiles() : standaloneTiles,
        extraDestinations,
        loadSavedImage,
        live: false
    });
    explorer.open();
    if (STANDALONE_M31) explorer.goTo(M31);
} catch (error) {
    document.getElementById('gaiaConnect').hidden = true;
    document.getElementById('gaiaArchiveNote').textContent =
        'Could not open the sky view. Use a browser with WebGL 2 enabled. ' + error.message;
}
