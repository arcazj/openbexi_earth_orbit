import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { magnitudeToPointSize, normalizeRaDeg, raDecToCartesian } from './starSkyUtils.js';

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
    constructor(viewport, {onMove, onPick, onPoint}) {
        this.viewport = viewport;
        this.labels = viewport.querySelector('#gaiaLabels');
        this.labelNodes = new Map();
        this.scaleBar = viewport.querySelector('#gaiaScaleBar');
        this.onMove = onMove;
        this.life = new AbortController();
        this.renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, powerPreference:'low-power'});
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        const canvas = this.renderer.domElement;
        canvas.tabIndex = 0;
        canvas.setAttribute('aria-label', 'Star field. Use the Navigation controls to zoom or select a source.');
        viewport.prepend(canvas);
        this.scene = new THREE.Scene();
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
        this.controls.addEventListener('change', () => { this.render(); this.onMove(); });
        let press;
        const options = {signal:this.life.signal};
        canvas.addEventListener('pointerdown', event => {
            press = event.isPrimary && event.button === 0 ? [event.clientX,event.clientY] : null;
        }, options);
        canvas.addEventListener('pointermove', event => {
            if (press && Math.hypot(event.clientX-press[0],event.clientY-press[1]) > 5) press = null;
            const box = canvas.getBoundingClientRect();
            const v = new THREE.Vector3(2*(event.clientX-box.left)/box.width-1, 1-2*(event.clientY-box.top)/box.height, 0.5);
            onPoint(coordinates(v.unproject(this.camera).sub(this.camera.position).normalize()));
        }, options);
        canvas.addEventListener('pointercancel', () => { press = null; }, options);
        canvas.addEventListener('pointerup', event => {
            if (!press || Math.hypot(event.clientX-press[0],event.clientY-press[1]) > 5) return;
            press = null;
            const box = canvas.getBoundingClientRect();
            const x = event.clientX-box.left, y = event.clientY-box.top;
            let closest = event.pointerType === 'mouse' ? 9 : 15, hit;
            for (const item of this.visible) {
                const d = Math.hypot(item.x-x,item.y-y);
                if (d < closest) { closest=d; hit=item.source; }
            }
            if (hit) onPick(hit);
        }, options);
        this.observer = new ResizeObserver(() => this.resize());
        this.observer.observe(viewport);
        this.reset();
        this.resize();
    }

    resize() {
        const w = Math.max(1,this.viewport.clientWidth), h = Math.max(1,this.viewport.clientHeight);
        this.renderer.setSize(w,h,false);
        this.rig.aspect = this.camera.aspect = w/h;
        this.rig.updateProjectionMatrix();
        this.render();
        this.onMove();
    }

    centre(source, fov = this.orbiting ? 3 : this.camera.fov) {
        this.orbiting = false;
        this.controls.minDistance = 0.00015;
        this.controls.maxDistance = 3;
        this.controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
        this.controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
        this.controls.target.set(0,0,0);
        this.rig.position.copy(skyVector(source)).multiplyScalar(-Math.tan(fov*DEG/2));
        this.controls.update();
        this.render();
        this.onMove();
    }

    reset() { this.centre(HOME, HOME.fov); }

    orbit(source) {
        if (!(source.distance > 0)) return;
        this.orbiting = true;
        this.controls.minDistance = 0.001;
        this.controls.maxDistance = Math.max(100, source.distance*3);
        this.controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
        this.controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
        this.controls.rotateSpeed = 1;
        const v = skyVector(source);
        this.controls.target.copy(v).multiplyScalar(source.distance);
        this.rig.position.copy(this.controls.target).addScaledVector(v,-Math.min(10,source.distance*0.2));
        this.controls.update();
        this.render();
        this.onMove();
    }

    zoom(factor) {
        const offset = this.rig.position.clone().sub(this.controls.target);
        offset.setLength(THREE.MathUtils.clamp(offset.length()*factor,this.controls.minDistance,this.controls.maxDistance));
        this.rig.position.copy(this.controls.target).add(offset);
        this.controls.update();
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
            sizes.push(1.8 + 1.45 * magnitudeToPointSize(s.mag, s.id ? 17 : 11));
            tints.push(...(s.type === 'Galaxy' ? [1,.76,.45] : s.id ? [.67,.8,1] : [.82,.9,1]));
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

    render() {
        const cam = this.camera;
        cam.quaternion.copy(this.rig.quaternion);
        if (this.orbiting) { cam.position.copy(this.rig.position); cam.fov=55; }
        else {
            cam.position.set(0,0,0);
            cam.fov = 2*Math.atan(this.rig.position.length())/DEG;
            this.controls.rotateSpeed = Math.min(1, cam.fov/65);
        }
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        this.updateGrid();
        this.renderer.render(this.scene,cam);
        const w=this.viewport.clientWidth,h=this.viewport.clientHeight;
        const projected = new THREE.Vector3();
        this.visible = [];
        for(const {source,pos} of this.items) {
            projected.copy(pos);
            if (!source.distance) projected.add(cam.position);
            projected.project(cam);
            if (projected.z < -1 || projected.z > 1 || Math.abs(projected.x)>1 || Math.abs(projected.y)>1) continue;
            this.visible.push({source,x:(1+projected.x)*w/2,y:(1-projected.y)*h/2});
        }
        const named=this.visible.filter(p=>p.source.named||p.source.key===this.pinned)
            .sort((a,b)=>Number(b.source.key===this.pinned)-Number(a.source.key===this.pinned)||a.source.mag-b.source.mag);
        const shown = new Set(), positions = [];
        for (const item of named) {
            if (positions.some(p => Math.abs(p.x-item.x) < 80 && Math.abs(p.y-item.y) < 17)) continue;
            const {key, name} = item.source;
            let label = this.labelNodes.get(key);
            if (!label) {
                label = document.createElement('span');
                this.labels.append(label);
                this.labelNodes.set(key, label);
            }
            label.className = key === this.pinned ? 'gaia-label pinned' : 'gaia-label';
            if (label.textContent !== name) label.textContent = name;
            label.style.left = item.x + 'px';
            label.style.top = (item.y - 7) + 'px';
            shown.add(key);
            positions.push(item);
            if (shown.size === 10) break;
        }
        for (const [key, label] of this.labelNodes) {
            if (!shown.has(key)) { label.remove(); this.labelNodes.delete(key); }
        }
        document.getElementById('gaiaFieldScale').textContent = (this.orbiting ? 'Star-centred orbit' : 'Sky from the Sun') +
            ' · vertical field ' + cam.fov.toFixed(cam.fov < 1 ? 3 : 1) + '°';
    }

    dispose() {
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
