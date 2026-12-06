import catalogue from '../data/stars/sky-destinations.js';
import regions from '../data/standalone/regions.json' with { type:'json' };
import { destinationPreview, m31Overview, patch, PHAT_FIELD } from './skySurvey.js';

const destinations = Object.values(catalogue).flat();
export const extraDestinations = regions.map(({name,ra,dec},index) => {
    if (!Number.isFinite(ra) || ra<0 || ra>=360 || !Number.isFinite(dec) || Math.abs(dec)>90) {
        throw Error('Invalid ICRS coordinates in offline region '+(index+1));
    }
    return {id:'offline-'+index,name:name || `RA ${ra}°, Dec ${dec}°`,ra,dec,fov:.8};
});
// Some destinations share a sightline (e.g. M87 and M87*). The Sun moves.
export const fixedFields = [...new Map([...destinations.filter(obj => Number.isFinite(obj.ra)), ...extraDestinations,
    {...PHAT_FIELD, id:'PHAT disk'}].map(obj => [[obj.ra,obj.dec].join(','),obj])).values()];

export const atlasTiles = [];
const size = 1536;
const scale = 2 * Math.tan(16 * Math.PI/180) * 180/Math.PI * 3600 / size;
for (let ring = 0; ring <= 8; ring++) {
    const dec = -90 + ring*22.5;
    const count = Math.max(1, Math.ceil(16*Math.cos(dec*Math.PI/180)));
    for (let col = 0; col < count; col++) {
        const centre = {ra:360*col/count, dec};
        atlasTiles.push(patch(centre,size,size,scale,'DSS2 Color',`offline-sky/ring-${ring}-${col}.jpg`));
    }
}
export const detailTiles = fixedFields.map(({ra,dec}) =>
    patch({ra,dec},896,896,.8052,'DSS2 Color',`offline-sky/detail-${ra}-${dec}.jpg`));
export const contextTiles = fixedFields.map(({ra,dec}) =>
    patch({ra,dec},1024,1024,4.2,'DSS2 Color',`offline-sky/context-${ra}-${dec}.jpg`));

// Each plate spans 7.3 degrees. The six-degree spacing overlaps its neighbours, including at the corners.
export const andromedaTiles = [m31Overview];
for (const row of [-1,0,1]) {
    const dec = m31Overview.dec + row*6;
    for (const col of [-1,0,1]) {
        if (row === 0 && col === 0) continue;
        const ra = (m31Overview.ra + col*6/Math.cos(dec*Math.PI/180) + 360) % 360;
        andromedaTiles.push(patch({ra,dec},m31Overview.width,m31Overview.height,m31Overview.scale,m31Overview.survey,
            `offline-sky/andromeda-${row+1}-${col+1}.jpg`));
    }
}

// Cover nearby fields when a pan leaves the narrower Pinwheel Galaxy exposures.
const pinwheel = destinations.find(obj => obj.id === 'M101');
export const pinwheelField = patch(pinwheel,1152,1152,11.2,'DSS2 Color','offline-sky/m101-wide.jpg');
export const offlineTiles = [...atlasTiles,...andromedaTiles.slice(1),pinwheelField,...contextTiles,...detailTiles];
export const standaloneTiles = [...offlineTiles,...destinations.map(destinationPreview).filter(Boolean)];

// Keep wide-sky coverage when a drag leaves the Andromeda mosaic.
export function m31Tiles() {
    return standaloneTiles.filter(tile => atlasTiles.includes(tile) ||
        tile.direction.angleTo(m31Overview.direction) <= 12 * Math.PI / 180);
}
