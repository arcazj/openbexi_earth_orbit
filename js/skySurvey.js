import * as THREE from 'three';
import { M31 } from './gaiaCatalog.js';

const DEG = Math.PI / 180;
const ARCSEC = DEG / 3600;
const DSS = 'DSS2 Color';
const PHAT = 'Hubble PHAT';
const CUTOUT = 'https://alasky.cds.unistra.fr/hips-image-services/hips2fits';
export const PHAT_FIELD = {ra:11.0447921, dec:41.534378};

// Pixel centres follow FITS TAN WCS. JPEG/PNG row zero corresponds to the top of the projected field.
export function patch(centre, width, height, scale, survey, file) {
    const {ra, dec} = centre, a = ra * DEG, d = dec * DEG;
    const direction = new THREE.Vector3(Math.cos(d)*Math.cos(a), Math.sin(d), -Math.cos(d)*Math.sin(a));
    const west = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    // FITS TAN defaults to LONPOLE=0 at the north pole and 180 elsewhere.
    if (dec === 90) west.negate();
    const north = new THREE.Vector3().crossVectors(west, direction);
    return {ra, dec, width, height, scale, survey, file, direction, west, north,
        halfX:width*scale*ARCSEC/2, halfY:height*scale*ARCSEC/2};
}

const saved = [
    patch(M31,2048,2048,12.8832,DSS,'dss2-overview.jpg'),
    patch(M31,1536,1536,3.2,DSS,'dss2-inner.jpg'),
    patch(PHAT_FIELD,1024,1024,.45,PHAT,'phat-disk-context.webp'),
    patch(M31,1536,1536,.05,PHAT,'phat-nucleus.webp'),
    patch(PHAT_FIELD,1536,1536,.05,PHAT,'phat-disk-stars.webp')
];
for (const p of saved) p.file = 'm31/' + p.file;
export const m31Overview = saved[0];

// Each 90° face reaches ±1 on its tangent plane. Adjacent faces share an edge.
export const skyFaces = [[0,0],[90,0],[180,0],[270,0],[0,90],[0,-90]].map(([ra,dec]) =>
    patch({ra,dec},1536,1536,2/(1536*ARCSEC),DSS,`dss-sky/sky-${ra}-${dec}.jpg`));

export function destinationPreview(obj) {
    if (!obj || ['Milky Way','Sol','M31'].includes(obj.id)) return null;
    const name = obj.id.toLowerCase().replaceAll('*','-star').replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
    // Twice the destination's vertical extent accommodates a landscape viewport.
    const scale = 4*Math.tan(obj.fov*DEG/2)/(768*ARCSEC);
    return patch(obj,768,768,scale,DSS,`dss-sky/${name}.jpg`);
}

export function surveyCutoutUrl(p) {
    const wcs = {NAXIS:2,NAXIS1:p.width,NAXIS2:p.height,CTYPE1:'RA---TAN',CTYPE2:'DEC--TAN',RADESYS:'ICRS',
        CRVAL1:p.ra,CRVAL2:p.dec,CRPIX1:(p.width+1)/2,CRPIX2:(p.height+1)/2,CDELT1:-p.scale/3600,CDELT2:p.scale/3600};
    const hips = p.survey === PHAT ? 'CDS/P/HST/PHAT/color' : 'CDS/P/DSS2/color';
    return CUTOUT + '?' + new URLSearchParams({hips,format:p.survey === PHAT ? 'png' : 'jpg',wcs:JSON.stringify(wcs)});
}

// Project the viewport corners onto the same tangent plane as the survey image.
// Return 2 for full coverage, 1 for overlap, and 0 for a disjoint field.
function overlap(p, rays) {
    let minX=Infinity, minY=Infinity, maxX=-Infinity, maxY=-Infinity;
    for (const ray of rays) {
        const z = ray.dot(p.direction);
        if (z <= 0) return 0;
        const x = ray.dot(p.west)/z, y = ray.dot(p.north)/z;
        minX=Math.min(minX,x); maxX=Math.max(maxX,x); minY=Math.min(minY,y); maxY=Math.max(maxY,y);
    }
    if (minX > p.halfX || maxX < -p.halfX || minY > p.halfY || maxY < -p.halfY) return 0;
    return minX >= -p.halfX && maxX <= p.halfX && minY >= -p.halfY && maxY <= p.halfY ? 2 : 1;
}

async function loadImage(url, signal) {
    signal.throwIfAborted();
    // Use the browser's image loader so IDE fetch hooks cannot attach preview headers to CDS requests.
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    const cancel = () => image.removeAttribute('src');
    signal.addEventListener('abort',cancel,{once:true});
    try {
        image.src = url;
        await image.decode();
        signal.throwIfAborted();
        return image;
    } finally { signal.removeEventListener('abort',cancel); }
}

function coverageMask(image) {
    // PHAT PNG cutouts use transparent pixels outside the observed footprint.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    ctx.drawImage(image,0,0,64,64);
    return ctx.getImageData(0,0,64,64).data.filter((v,i) => i % 4 === 3);
}

function coversCentre(p, ray) {
    if (!overlap(p,[ray])) return false;
    if (!p.mask) return true;
    const z = ray.dot(p.direction);
    const col = THREE.MathUtils.clamp(Math.floor(32*(1+ray.dot(p.west)/(z*p.halfX))),0,63);
    const row = THREE.MathUtils.clamp(Math.floor(32*(1-ray.dot(p.north)/(z*p.halfY))),0,63);
    return p.mask[64*row+col] > 0;
}

function requestedPatch(view, survey) {
    const native = survey === PHAT ? .05 : .8052;
    const scale = Math.max(native,view.arcsecPerPixel,view.spanX/1792,view.spanY/1792);
    const size = span => Math.max(32,Math.ceil(span/scale*1.13/16)*16);
    return patch(view,size(view.spanX),size(view.spanY),scale,survey);
}

export class SkySurvey {
    constructor(scene, redraw, status, loadSavedImage = (file,signal) => loadImage(new URL('../textures/'+file,import.meta.url),signal), canLoadLive = () => true, tiles) {
        this.scene = scene;
        this.redraw = redraw;
        this.status = status;
        this.loadSavedImage = loadSavedImage;
        this.canLoadLive = canLoadLive;
        this.tiles = tiles;
        this.savedFields = tiles ? [...tiles,...saved] : saved;
        this.activeTiles = new Map();
        this.geometry = new THREE.PlaneGeometry(1,1);
        this.layers = new Map();
        this.local = new Set();
        this.life = new AbortController();
        this.group = new THREE.Group();
        scene.add(this.group);
    }

    setDestination(obj) {
        if (this.tiles) return; // The offline atlas follows the camera, including manual pans.
        if (this.preview) {
            this.previewLoad.abort();
            if (this.layers.has(this.preview)) this.remove(this.preview);
            this.local.delete(this.preview);
            this.failedLocal?.delete(this.preview);
        }
        this.preview = destinationPreview(obj);
        if (!this.preview) return;
        this.previewLoad = new AbortController();
        this.loadSaved(this.preview,AbortSignal.any([this.previewLoad.signal,this.life.signal]));
    }

    add(p, image) {
        const texture = new THREE.Texture(image);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.needsUpdate = true;
        const material = new THREE.MeshBasicMaterial({map:texture, transparent:true, depthWrite:false, depthTest:false, toneMapped:false});
        const mesh = new THREE.Mesh(this.geometry,material);
        mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(p.west,p.north,p.direction.clone().negate()));
        mesh.position.copy(p.direction);
        mesh.scale.set(2*p.halfX,2*p.halfY,1);
        // Draw finer images over their parents, and draw the grid and sources last.
        mesh.renderOrder = -100 - Math.log2(p.scale) + (p.file ? .001 : 0);
        this.group.add(mesh);
        this.layers.set(p,mesh);
        const remote = [...this.layers.keys()].filter(layer => !layer.file);
        if (remote.length > 4) this.remove(remote[0]);
        this.redraw();
    }

    remove(p) {
        const mesh = this.layers.get(p);
        this.group.remove(mesh);
        mesh.material.map.dispose();
        mesh.material.dispose();
        this.layers.delete(p);
    }

    loadSaved(p,signal = this.life.signal) {
        if (this.local.has(p)) return;
        this.local.add(p);
        this.loadSavedImage(p.file,signal).then(image => {
            if (!signal.aborted) this.add(p,image);
        }).catch(() => {
            if (!signal.aborted) { this.failedLocal ??= new Set(); this.failedLocal.add(p); this.redraw(); }
        });
    }

    updateTiles(fov, rays) {
        if (!this.tiles) return;
        const needed = new Set(this.tiles.filter(p => fov <= 1.35*p.height*p.scale/3600 && overlap(p,rays)));
        for (const [p,controller] of this.activeTiles) {
            if (needed.has(p)) continue;
            controller.abort();
            if (this.layers.has(p)) this.remove(p);
            this.local.delete(p);
            this.failedLocal?.delete(p);
            this.activeTiles.delete(p);
        }
        for (const p of needed) {
            if (this.activeTiles.has(p)) continue;
            const controller = new AbortController();
            this.activeTiles.set(p,controller);
            this.loadSaved(p,AbortSignal.any([controller.signal,this.life.signal]));
        }
    }

    cancel() {
        clearTimeout(this.timer);
        this.request?.abort();
        this.request = null;
        this.pending = null;
    }

    async fetchField(view, survey, controller) {
        const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(18000)]);
        try {
            let p = requestedPatch(view,survey);
            let image = await loadImage(surveyCutoutUrl(p),signal);
            if (survey === PHAT) p.mask = coverageMask(image);
            if (p.mask && !p.mask.some(Boolean)) {
                this.note = 'Outside Hubble PHAT coverage.';
                p = requestedPatch(view,DSS);
                image = await loadImage(surveyCutoutUrl(p),signal);
            }
            signal.throwIfAborted();
            this.add(p,image);
        } catch {
            if (!controller.signal.aborted) this.note = 'Live survey detail unavailable.';
        } finally {
            if (this.request === controller) {
                this.request = null;
                this.pending = null;
                this.redraw();
            }
        }
    }

    update(camera, width, height, orbiting) {
        this.group.visible = !orbiting;
        if (orbiting) { this.cancel(); this.lastView = ''; this.setStatus('Survey imagery is available in the sky view.'); return; }
        const rays = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y]) =>
            new THREE.Vector3(x,y,.5).unproject(camera).sub(camera.position).normalize());
        const spanY = 2*Math.tan(camera.fov*DEG/2)/ARCSEC;
        const arcsecPerPixel = spanY/Math.max(height,1);
        const direction = camera.getWorldDirection(new THREE.Vector3());
        const ra = (Math.atan2(-direction.z,direction.x)/DEG+360)%360, dec = Math.asin(THREE.MathUtils.clamp(direction.y,-1,1))/DEG;
        const view = {ra,dec,arcsecPerPixel,spanX:spanY*camera.aspect,spanY};
        const nearM31 = direction.angleTo(saved[0].direction) < 2.2*DEG;
        const survey = nearM31 && arcsecPerPixel <= 1.5 ? PHAT : DSS;
        const target = requestedPatch(view,survey);
        const key = [ra.toFixed(6),dec.toFixed(6),camera.fov.toFixed(6),width,height].join('/');
        if (key !== this.lastView) {
            this.updateTiles(camera.fov,rays);
            this.lastView = key;
            this.note = '';
            this.tried = false;
        }
        for (const p of skyFaces) this.loadSaved(p);
        for (const p of saved) {
            if (camera.fov <= 2*p.height*p.scale/3600 && overlap(p,rays)) this.loadSaved(p);
        }
        const coversView = p => p.survey === survey && p.scale <= target.scale*1.25 && overlap(p,rays) === 2;
        const enough = [...this.layers.keys()].some(coversView) ||
            [...this.local].some(p => !this.failedLocal?.has(p) && coversView(p));
        if (enough || camera.fov > 60 || !this.canLoadLive()) this.cancel();
        else if (!this.tried && !(this.pending && coversView(this.pending))) {
            this.cancel();
            this.pending = target;
            const job = this.request = new AbortController();
            this.timer = setTimeout(() => { this.tried = true; this.fetchField(view,survey,job); },250);
        }
        for (const [p,mesh] of this.layers) mesh.visible = skyFaces.includes(p) || camera.fov <= 2.2*p.height*p.scale/3600;
        const visible = [...this.layers.keys()].filter(p => this.layers.get(p).visible && coversCentre(p,direction))
            .sort((a,b) => a.scale-b.scale || Number(Boolean(b.file))-Number(Boolean(a.file)));
        const best = visible[0];
        let message = best ? best.survey + ' · ' + Number(best.scale.toFixed(3)) + '″/pixel.' : 'Loading survey image…';
        if (!best && skyFaces.some(p => this.failedLocal?.has(p) && coversCentre(p,direction)) && !this.request) message = 'Survey image unavailable.';
        if (best?.survey === PHAT && best.scale <= .0501 && arcsecPerPixel <= .05) message += ' Finest displayed Hubble detail.';
        else if (best && !this.canLoadLive() && best.scale > 1.25*arcsecPerPixel) {
            const finer = this.savedFields.filter(p => p.scale < best.scale && !this.failedLocal?.has(p) && coversCentre(p,direction));
            if (finer.some(p=>this.local.has(p) && !this.layers.has(p))) message += ' Loading finer saved imagery…';
            else if (finer.length) message += ' Zoom in for finer saved imagery.';
            else {
                message += ' Finest saved image at this position.';
                if (best.scale > 1.25*target.scale) message += ' Use “Load online data” to request finer survey imagery.';
            }
        }
        if (this.note) message += ' ' + this.note;
        else if (this.request) message += ' Loading finer imagery…';
        this.setStatus(message);
    }

    setStatus(text) {
        if (this.status.textContent !== text) this.status.textContent = text;
    }

    dispose() {
        this.life.abort();
        this.cancel();
        for (const p of this.layers.keys()) this.remove(p);
        this.geometry.dispose();
        this.scene.remove(this.group);
        this.setStatus('');
    }
}
