import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { magnitudeToPointSize, normalizeRaDeg, raDecToCartesian } from './starSkyUtils.js';
import { M31 } from './gaiaCatalog.js';
import { SkySurvey, PHAT_FIELD } from './skySurvey.js';
import { layoutSkyLabels } from './gaiaLabels.js';

const DEG = Math.PI / 180;
const SKY_RADIUS = 1e6;
const HOME = { ra: 75, dec: 10, fov: 72 };
const GRID_STEPS = [1/3600, 1/1800, 1/720, 1/360, 1/180, 1/120, 1/60, 1/30, 1/12, 1/6, 1/3, 0.5, 1, 2, 5, 10, 15, 30, 45, 90];
const skyVector = source => {
    const { x, y, z } = raDecToCartesian({raDeg: source.ra, decDeg: source.dec});
    return new THREE.Vector3(x, y, z);
};
function coordinates(v) {
    return {ra: normalizeRaDeg(Math.atan2(-v.z, v.x) / DEG), dec: Math.asin(THREE.MathUtils.clamp(v.y, -1, 1)) / DEG};
}

function equatorialGrid() {
    const material = new THREE.ShaderMaterial({
        uniforms: { spacing: { value: new THREE.Vector2(30, 30) } },
        side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false,
        vertexShader: `
            varying vec3 sightLine;
            void main() {
                sightLine = position;
                vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
                gl_Position = clip.xyww;
            }`,
        fragmentShader: `
            varying vec3 sightLine;
            uniform vec2 spacing;
            void main() {
                vec3 d = normalize(sightLine);
                vec2 degreesICRS = degrees(vec2(atan(-d.z, d.x), asin(clamp(d.y, -1.0, 1.0))));
                vec2 cells = degreesICRS / spacing;
                vec2 width = clamp(fwidth(cells), vec2(0.00001), vec2(0.5));
                vec2 edge = abs(fract(cells + 0.5) - 0.5) / width;
                float ink = 1.0 - smoothstep(0.0, 1.2, min(edge.x, edge.y));
                gl_FragColor = vec4(0.34, 0.45, 0.56, 0.37 * ink);
            }`
    });
    const grid = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), material);
    grid.frustumCulled = false;
    grid.renderOrder = -1;
    return grid;
}

export class GaiaSky {
    constructor(viewport, {onMove, onPick, onPoint, onRender, loadSavedImage, canLoadLive, tiles}) {
        this.viewport = viewport;
        viewport.innerHTML = `
            <header><strong id="gaiaFieldTitle">All-sky overview</strong><span id="gaiaFieldScale"></span><span id="gaiaLabelStatus" hidden></span></header>
            <div id="gaiaLabels" aria-hidden="true"></div>
            <span id="gaiaSurveyStatus" hidden></span>
            <div id="gaiaTargetMarker" aria-hidden="true" hidden></div>
            <div id="gaiaScaleBar" aria-hidden="true"></div>`;
        this.labels = viewport.querySelector('#gaiaLabels');
        this.heading = viewport.querySelector('header');
        this.labelNodes = new Map();
        this.labelMeasure = document.createElement('canvas').getContext('2d');
        this.scaleBar = viewport.querySelector('#gaiaScaleBar');
        this.onMove = onMove;
        this.onRender = onRender;
        this.life = new AbortController();
        this.renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, powerPreference:'low-power'});
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        const canvas = this.renderer.domElement;
        canvas.tabIndex = 0;
        canvas.setAttribute('aria-label', 'Star field. Press plus to zoom in or minus to zoom out.');
        canvas.setAttribute('aria-describedby', 'gaiaSurveyStatus');
        viewport.prepend(canvas);
        this.scene = new THREE.Scene();
        this.survey = new SkySurvey(this.scene,() => this.requestRender(),document.getElementById('gaiaSurveyStatus'),loadSavedImage,canLoadLive,tiles);
        this.camera = new THREE.PerspectiveCamera(60,1,0.0001,SKY_RADIUS*3);
        this.rig = this.camera.clone();
        this.controls = new OrbitControls(this.rig,canvas);
        this.grid = equatorialGrid();
        this.scene.add(this.grid);
        this.material = new THREE.ShaderMaterial({
            uniforms:{ratio:{value:this.renderer.getPixelRatio()}},
            vertexShader: `
                attribute float angular;
                attribute float size;
                attribute vec3 tint;
                varying vec3 vTint;
                uniform float ratio;
                void main() {
                    vTint = tint;
                    vec4 p = modelViewMatrix * vec4(position, 1.0);
                    if (angular > 0.5) p = vec4(mat3(viewMatrix) * position, 1.0);
                    gl_Position = projectionMatrix * p;
                    gl_PointSize = size * ratio;
                }`,
            fragmentShader: `
                varying vec3 vTint;
                void main() {
                    float r = 2.0 * length(gl_PointCoord - vec2(0.5));
                    if (r >= 1.0) discard;
                    float glow = exp(-4.0 * r * r);
                    gl_FragColor = vec4(mix(vTint, vec3(1.0), glow * 0.7), glow);
                }`,
            transparent:true, blending:THREE.AdditiveBlending, depthWrite:false
        });
        this.cloud = new THREE.Points(new THREE.BufferGeometry(), this.material);
        this.cloud.frustumCulled = false;
        this.scene.add(this.cloud);
        this.items = [];
        this.visible = [];
        const pointers = new Map();
        const midpoint = () => {
            const [first, second] = pointers.values();
            return second ? first.clone().lerp(second, .5) : first;
        };
        let press, wheelPoint;
        const options = {signal:this.life.signal};
        canvas.addEventListener('keydown', event => {
            if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
            if (event.key === '+') this.zoom(.55);
            else if (event.key === '-' || event.key === '−') this.zoom(1.8);
            else return;
            event.preventDefault();
        }, options);
        // OrbitControls handles dolly and pinch. Keep the sky under the wheel or pinch centre in place.
        canvas.addEventListener('wheel', event => { wheelPoint = this.pointerPosition(event); },
            {...options, capture:true, passive:true});
        this.controls.addEventListener('change', () => {
            const focus = wheelPoint ?? (pointers.size === 2 ? midpoint() : null);
            if (focus && !this.orbiting) this.placeSkyDirection(this.directionAt(focus), focus);
            this.cameraChanged();
        });
        canvas.addEventListener('wheel', () => { wheelPoint = null; }, {...options, passive:true});
        canvas.addEventListener('pointerdown', event => {
            if (!this.orbiting && (event.button === 0 || event.button === 2)) {
                pointers.set(event.pointerId, this.pointerPosition(event));
            }
            press = event.isPrimary && event.button === 0 ? [event.clientX,event.clientY] : null;
        }, options);
        canvas.addEventListener('pointermove', event => {
            const point = this.pointerPosition(event);
            if (pointers.has(event.pointerId) && event.buttons && !this.orbiting) {
                const previous = midpoint();
                pointers.set(event.pointerId, point);
                const current = midpoint();
                if (!current.equals(previous)) {
                    this.placeSkyDirection(this.directionAt(previous), current);
                    this.cameraChanged();
                }
            }
            if (press && Math.hypot(event.clientX-press[0],event.clientY-press[1]) > 5) press = null;
            onPoint(coordinates(this.directionAt(point)));
        }, options);
        const cancelPointer = event => { pointers.delete(event.pointerId); press = null; };
        canvas.addEventListener('pointercancel', cancelPointer, options);
        canvas.addEventListener('lostpointercapture', cancelPointer, options);
        canvas.addEventListener('pointerup', event => {
            pointers.delete(event.pointerId);
            if (!this.cloud.visible || !press || Math.hypot(event.clientX-press[0],event.clientY-press[1]) > 5) return;
            press = null;
            const box = canvas.getBoundingClientRect();
            const x = event.clientX-box.left, y = event.clientY-box.top;
            let closest = event.pointerType === 'mouse' ? 9 : 15, hit;
            for (const item of this.visible) {
                const d = Math.hypot(item.x-x,item.y-y);
                if (d < closest) { closest=d; hit=item.source; }
            }
            hit ??= this.placedLabels?.find(p=>x>=p.left-2 && x<=p.right+2 && y>=p.top-2 && y<=p.top+17)?.source;
            if (hit) onPick(hit);
        }, options);
        this.observer = new ResizeObserver(() => this.resize());
        this.observer.observe(viewport);
        this.reset();
        this.resize();
    }

    pointerPosition(event) {
        const box = this.renderer.domElement.getBoundingClientRect();
        return new THREE.Vector2(2*(event.clientX-box.left)/box.width-1, 1-2*(event.clientY-box.top)/box.height);
    }

    directionAt(point) {
        return new THREE.Vector3(point.x,point.y,.5).unproject(this.camera).sub(this.camera.position).normalize();
    }

    placeSkyDirection(anchor, point) {
        // The rig radius is tan(vertical FOV / 2). Find the north-up camera orientation
        // that projects the same celestial direction at the new pointer position and scale.
        const radius = this.rig.position.length();
        const x = point.x * this.camera.aspect * radius, y = point.y * radius;
        const tilt = Math.atan(y);
        // anchor.y = (sin(dec) + y*cos(dec)) / length(x, y, -1).
        const sinElevation = anchor.y * Math.hypot(x,y,1) / Math.hypot(y,1);
        let elevation = Math.asin(THREE.MathUtils.clamp(sinElevation,-1,1));
        const previousElevation = Math.asin(THREE.MathUtils.clamp(-this.rig.position.y/radius,-1,1)) + tilt;
        if (Math.abs(previousElevation) > Math.PI/2) elevation = Math.sign(previousElevation)*Math.PI - elevation;
        const dec = THREE.MathUtils.clamp(elevation-tilt,-Math.PI/2,Math.PI/2);
        const ra = Math.atan2(-anchor.z,anchor.x) + Math.atan2(x,Math.cos(dec)-y*Math.sin(dec));
        this.rig.position.copy(skyVector({ra:ra/DEG, dec:dec/DEG})).multiplyScalar(-radius);
        this.rig.lookAt(this.controls.target);
    }

    resize() {
        const w = Math.max(1,this.viewport.clientWidth), h = Math.max(1,this.viewport.clientHeight);
        this.renderer.setSize(w,h,false);
        this.rig.aspect = this.camera.aspect = w/h;
        this.rig.updateProjectionMatrix();
        if (this.fittedM31) { this.fitM31(); return; }
        this.render();
        this.onMove();
    }

    centre(source, fov = this.orbiting ? 3 : this.camera.fov) {
        this.fittedM31 = false;
        this.orbiting = false;
        this.controls.enableRotate = this.controls.enablePan = false;
        this.controls.zoomSpeed = 3;
        this.controls.minDistance = this.m31Active ? Math.tan(.0025*DEG/2) : 0.00015;
        this.controls.maxDistance = 3;
        this.controls.target.set(0,0,0);
        this.rig.position.copy(skyVector(source)).multiplyScalar(-Math.tan(fov*DEG/2));
        if (!this.controls.update()) this.cameraChanged();
        this.render();
    }

    reset() { this.centre(HOME, HOME.fov); }

    setDestination(obj, preview = obj) {
        this.destination = obj;
        this.survey.setDestination(preview);
        const marker=this.viewport.querySelector('#gaiaTargetMarker');
        if (obj?.host) marker.dataset.label=obj.host;
        else delete marker.dataset.label;
    }

    enableM31(enabled) {
        this.m31Active = enabled;
        if (!enabled) this.fittedM31 = false;
    }

    fitM31() {
        this.centre(M31,2*Math.atan(Math.tan(M31.fov*DEG/2)/Math.min(1,this.camera.aspect))/DEG);
        this.fittedM31 = true;
    }

    resolvedStars() {
        this.centre(PHAT_FIELD,Math.min(.011,.017/this.camera.aspect));
    }

    showMarkers(visible) {
        this.cloud.visible = visible;
        this.labels.hidden = !visible;
        this.requestRender();
    }

    orbit(source) {
        if (!(source.distance > 0)) return;
        this.orbiting = true;
        this.controls.enableRotate = this.controls.enablePan = true;
        this.fittedM31 = false;
        this.controls.zoomSpeed = 1;
        this.controls.minDistance = 0.001;
        this.controls.maxDistance = Math.max(100, source.distance*3);
        const v = skyVector(source);
        this.controls.target.copy(v).multiplyScalar(source.distance);
        this.rig.position.copy(this.controls.target).addScaledVector(v,-Math.min(10,source.distance*0.2));
        if (!this.controls.update()) this.cameraChanged();
        this.render();
    }

    zoom(factor) {
        const offset = this.rig.position.clone().sub(this.controls.target);
        offset.setLength(THREE.MathUtils.clamp(offset.length()*factor,this.controls.minDistance,this.controls.maxDistance));
        this.rig.position.copy(this.controls.target).add(offset);
        if (!this.controls.update()) this.cameraChanged();
    }

    field() {
        const direction = this.camera.getWorldDirection(new THREE.Vector3());
        const halfDiagonal = Math.atan(Math.tan(this.camera.fov*DEG/2)*Math.hypot(1,this.camera.aspect))/DEG;
        return {...coordinates(direction),halfDiagonal};
    }

    showsDirection(source) {
        const point = skyVector(source).add(this.camera.position).project(this.camera);
        return point.z >= -1 && point.z <= 1 && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1;
    }

    setSources(sources, pinned) {
        this.pinned = pinned?.key;
        this.items = sources.map(source => ({source, pos:skyVector(source).multiplyScalar(source.distance || SKY_RADIUS)}));
        const xyz=[], sizes=[], angular=[], tints=[];
        for (const {source:s,pos} of this.items) {
            xyz.push(pos.x,pos.y,pos.z);
            angular.push(s.distance ? 0 : 1);
            const galaxy = s.type === 'Galaxy' || s.type === 'Gaia galaxy candidate';
            sizes.push((galaxy ? 4 : 1.8) + 1.45 * magnitudeToPointSize(s.mag, s.id ? 17 : 11));
            tints.push(...(galaxy ? [1,.76,.45] : s.id ? [.67,.8,1] : [.82,.9,1]));
        }
        const geometry = new THREE.BufferGeometry();
        for (const [name,data,dimension] of [['position',xyz,3],['angular',angular,1],['size',sizes,1],['tint',tints,3]]) {
            geometry.setAttribute(name,new THREE.Float32BufferAttribute(data,dimension));
        }
        this.cloud.geometry.dispose();
        this.cloud.geometry = geometry;
        this.render();
    }

    updateGrid() {
        const {fov} = this.camera;
        const polarScale = Math.cos(this.field().dec * DEG);
        const step = degrees => GRID_STEPS.find(spacing => spacing >= degrees) ?? 90;
        this.grid.material.uniforms.spacing.value.set(step(fov / (7 * Math.max(0.05, polarScale))), step(fov / 7));
        const focalLength = this.viewport.clientHeight / (2 * Math.tan(fov * DEG / 2));
        const idealWidth = Math.min(100, this.viewport.clientWidth / 5);
        const angle = Math.atan(idealWidth / focalLength) / DEG;
        const tick = GRID_STEPS.filter(spacing => spacing <= angle).at(-1) ?? GRID_STEPS[0];
        this.scaleBar.style.width = (focalLength * Math.tan(tick * DEG)) + 'px';
        this.scaleBar.textContent = tick >= 1 ? tick + '°' : tick >= 1/60 ? Math.round(tick * 60) + '′' : Math.round(tick * 3600) + '″';
    }

    syncCamera() {
        const cam = this.camera;
        cam.quaternion.copy(this.rig.quaternion);
        if (this.orbiting) { cam.position.copy(this.rig.position); cam.fov=55; }
        else {
            cam.position.set(0,0,0);
            cam.fov = 2*Math.atan(this.rig.position.length())/DEG;
        }
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
    }

    cameraChanged() {
        this.fittedM31 = false;
        this.syncCamera();
        this.requestRender();
        this.onMove();
    }

    requestRender() {
        if (this.frame == null) this.frame = requestAnimationFrame(() => this.render());
    }

    render() {
        if (this.frame != null) cancelAnimationFrame(this.frame);
        this.frame = null;
        this.syncCamera();
        const cam = this.camera;
        this.updateGrid();
        this.survey?.update(cam,this.renderer.domElement.width,this.renderer.domElement.height,this.orbiting);
        this.renderer.render(this.scene,cam);
        const w=this.viewport.clientWidth,h=this.viewport.clientHeight;
        const projected = new THREE.Vector3();
        const marker = this.viewport.querySelector('#gaiaTargetMarker');
        marker.hidden = !this.destination || this.orbiting || !this.cloud.visible || !this.showsDirection(this.destination);
        if (!marker.hidden) {
            projected.copy(skyVector(this.destination)).project(cam);
            marker.style.left = (1+projected.x)*w/2+'px';
            marker.style.top = (1-projected.y)*h/2+'px';
            const diameter = this.destination.id === 'Sol' ? Math.max(5,h*Math.tan(.265*DEG)/Math.tan(cam.fov*DEG/2)) : 16;
            marker.style.width = marker.style.height = diameter+'px';
        }
        this.visible = [];
        for(const {source,pos} of this.items) {
            projected.copy(pos);
            if (!source.distance) projected.add(cam.position);
            projected.project(cam);
            if (projected.z < -1 || projected.z > 1 || Math.abs(projected.x)>1 || Math.abs(projected.y)>1) continue;
            this.visible.push({source,x:(1+projected.x)*w/2,y:(1-projected.y)*h/2});
        }
        this.onRender?.();
        const reserved = [this.heading,this.scaleBar].map(node => ({
            left:node.offsetLeft-3, right:node.offsetLeft+node.offsetWidth+3,
            top:node.offsetTop-2, bottom:node.offsetTop+node.offsetHeight+2
        }));
        this.placedLabels = this.cloud.visible ? layoutSkyLabels(this.visible,w,h,cam.fov,this.pinned,(text,selected) => {
            this.labelMeasure.font = selected ? 'bold 12px Arial' : '12px Arial';
            return this.labelMeasure.measureText(text).width;
        },reserved) : [];
        const shown = new Set();
        for (const item of this.placedLabels) {
            const {key} = item.source;
            let label = this.labelNodes.get(key);
            if (!label) {
                label = document.createElement('span');
                this.labels.append(label);
                this.labelNodes.set(key, label);
            }
            label.className = 'gaia-label'+(key===this.pinned ? ' pinned' : '')+(item.leftSide ? ' to-left' : '');
            if (label.textContent !== item.text) label.textContent = item.text;
            label.style.left = item.left + 'px';
            label.style.top = item.top + 'px';
            if (key===this.pinned) {
                label.style.setProperty('--pin-x',(item.x-item.left-8)+'px');
                label.style.setProperty('--pin-y',(item.y-item.top-8)+'px');
            }
            shown.add(key);
        }
        for (const [key, label] of this.labelNodes) {
            if (!shown.has(key)) { label.remove(); this.labelNodes.delete(key); }
        }
        const decimals = cam.fov < .01 ? 4 : cam.fov < 1 ? 3 : 1;
        const origin = this.destination?.id === 'Sol' ? 'Sky from Earth' : 'Sky from the Sun';
        document.getElementById('gaiaFieldScale').textContent = (this.orbiting ? 'Star-centred orbit' : origin) +
            ' · vertical field ' + cam.fov.toFixed(decimals) + '°';
    }

    dispose() {
        this.survey?.dispose();
        cancelAnimationFrame(this.frame);
        this.life.abort();
        this.observer.disconnect();
        this.controls.dispose();
        this.grid.geometry.dispose(); this.grid.material.dispose();
        this.cloud.geometry.dispose(); this.material.dispose();
        this.renderer.dispose(); this.renderer.forceContextLoss();
        this.renderer.domElement.remove();
        this.labels.replaceChildren();
        this.labelNodes.clear();
    }
}
