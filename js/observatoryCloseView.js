import * as THREE from 'three';
import {assetFor} from './observatoryData.js';
import {mountSolarWings, SpacecraftLighting} from './spacecraftLighting.js';

const origin = new THREE.Vector3();
// Illustrative slider limits and starting angles in degrees. These constrain
// the rendered pose, not an operational pointing or scheduling envelope.
const angles = {
    hubble:[60,150,110], webb:[85,135,120], gaia:[110,160,135],
    hipparcos:[20,65,43], planck:[155,180,173], euclid:[85,105,90],
    chandra:[60,150,105], 'xmm-newton':[70,120,100], fermi:[60,150,95],
    tess:[65,140,100], kepler:[70,120,95], spitzer:[80,120,100],
    wise:[75,110,90], spherex:[80,110,90], herschel:[75,120,95]
};

// The foreground is in metres with its origin on the moving object. A second
// camera draws the same sightline in orbit coordinates, preserving the apparent
// size of Earth or the Sun without putting metre-sized meshes billions of km away.
export class ObservatoryCloseView {
    constructor(onModel) {
        this.onModel = onModel;
        this.scene = new THREE.Scene();
        this.body = new THREE.Group();
        this.scene.add(this.body);
        this.lightMode = 'photo';
        this.backdrop = new THREE.PerspectiveCamera();
        this.preview = new THREE.Quaternion();
        this.orbitRotation = new THREE.Quaternion();
    }

    select(item) {
        if (this.item === item) return;
        this.job = null;
        this.lighting?.dispose();
        this.lighting = this.wings = this.lightState = this.globe = null;
        this.disposeModel?.();
        this.disposeModel = null;
        this.body.clear();
        this.item = item;
        this.webb = item?.id === 'webb';
        this.solarModel = item?.kind === 'telescope';
        this.instrumentView = this.solarModel && item.id !== 'hubble';
        this.spinAxis = ['gaia','hipparcos','planck'].includes(item?.id);
        [this.minAngle,this.maxAngle,this.sunAngle] = angles[item?.id] || [60,150,90];
        this.radius = 0;
        this.followRotation = null;
        this.preview.identity();
    }

    async load() {
        if (this.item?.kind !== 'telescope' || this.job || this.radius) return;
        const job = this.job = {};
        this.onModel('Loading spacecraft model…');
        try {
            const {loadGlb, disposeObject, telescopeReflection} = await import('./spacecraftMesh.js');
            if (this.job !== job) return;
            const root = await loadGlb({files:{glb:assetFor(this.item)}}, undefined, 'obj/', {studio:false});
            if (this.job !== job) { disposeObject(root); return; }
            root.updateMatrixWorld(true);
            const bounds = new THREE.Box3().setFromObject(root, true);
            const sphere = bounds.getBoundingSphere(new THREE.Sphere());
            if (!(sphere.radius > 0)) { disposeObject(root); throw Error('The model has no visible geometry.'); }
            root.getObjectByName('OpenBEXIPreview')?.getWorldQuaternion(this.preview);
            root.position.sub(sphere.center);
            this.body.add(root);
            this.disposeModel = () => disposeObject(root);
            this.radius = sphere.radius;
            const nearEarth = this.item.frame === 'earth';
            this.lighting = new SpacecraftLighting(this.scene,root,sphere.radius,telescopeReflection(nearEarth,true),!nearEarth);
            this.wings = mountSolarWings(root);
            this.applyLight();
            this.onModel('Model orientation is illustrative.', true);
        } catch (error) {
            if (this.job === job) this.onModel('Model unavailable. '+error.message);
        } finally {
            if (this.job === job) this.job = null;
        }
    }

    applyLight() {
        if (!this.lighting || !this.lightState) return;
        const {sun} = this.lightState;
        // Local +Z is the payload or scan axis, except for Webb (-Y) and
        // XMM-Newton (-Z). At quadrature the panel normal is -Y, or -Z on Webb.
        const pitch = THREE.MathUtils.degToRad((90-this.sunAngle)*(this.item.id==='xmm-newton' ? -1 : 1));
        const target = this.north.clone().projectOnPlane(sun).normalize();
        const away = sun.clone().negate();
        const basis = this.webb ? new THREE.Matrix4().lookAt(away, origin, target)
            : new THREE.Matrix4().lookAt(target, origin, away);
        this.body.quaternion.setFromRotationMatrix(basis);
        this.body.rotateX(pitch);
        if (this.wings) this.wings.rotation.x = -pitch;
        this.lighting.update(this.lightState, this.globe, this.lightMode, this.body.quaternion);
    }

    rotation(axes) {
        // The orbital camera and the Sun-relative attitude are independent.
        const outward = this.observer(axes);
        return this.orbitRotation.setFromRotationMatrix(new THREE.Matrix4().lookAt(outward, origin, axes.xAxis));
    }

    observer(axes) {
        // At low altitude the reference body fills a nadir view. Aim across its
        // limb so the spacecraft, horizon and surrounding space share the frame.
        return axes.zAxis.clone().multiplyScalar(-Math.cos(this.tilt)).addScaledVector(axes.xAxis,-Math.sin(this.tilt));
    }

    frame(view, axes, camera, controls, cometRange) {
        this.view = view;
        this.rotation(axes);
        this.followRotation = this.cameraRotation(axes).clone();
        const optics = this.instrumentView && view === 'object';
        const direction = optics ? new THREE.Vector3(0,0,1).applyQuaternion(this.preview).applyQuaternion(this.body.quaternion) :
            view === 'sunward' ? this.lightState.sun : view === 'home' ? this.outward : view === 'side' ? axes.yAxis :
            view === 'behind' ? axes.xAxis.clone().negate() : view === 'nadir' ? axes.zAxis : this.observer(axes);
        const halfAngle = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*Math.min(1,camera.aspect));
        const margin = optics ? (this.webb ? .86 : 1) : this.solarModel ? 1.04 : 1.3;
        const range = this.item.kind === 'comet' ? cometRange : margin*(this.radius || 10)/Math.sin(halfAngle);
        controls.target.set(0,0,0);
        camera.up.copy(Math.abs(direction.dot(axes.xAxis))>.99 ? axes.yAxis : axes.xAxis);
        if (optics) camera.up.set(0,1,0).applyQuaternion(this.preview).applyQuaternion(this.body.quaternion);
        if (view==='sunward') camera.up.copy(this.north);
        camera.position.copy(direction).multiplyScalar(range);
        camera.near = this.solarModel ? Math.max(.012,this.radius*.014) : Math.max(.001,range/10000);
        camera.far = range*10000;
        controls.minDistance = this.item.kind === 'comet' ? range/10000 : Math.max(.1,this.radius*.2);
        controls.maxDistance = range*1000;
        camera.updateProjectionMatrix();
        controls.update();
    }

    cameraRotation(axes) {
        if (this.view === 'sunward') {
            return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(this.lightState.sun, origin, this.north));
        }
        if (this.instrumentView && this.view === 'object') return this.body.quaternion;
        if (this.view !== 'home') return this.orbitRotation;
        const up = Math.abs(this.outward.dot(axes.xAxis))>.99 ? axes.yAxis : axes.xAxis;
        return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(this.outward, origin, up));
    }

    follow(axes, camera, controls) {
        this.rotation(axes);
        const rotation = this.cameraRotation(axes);
        if (this.followRotation && this.followRotation.angleTo(rotation)>1e-9) {
            const delta = rotation.clone().multiply(this.followRotation.clone().invert());
            camera.position.applyQuaternion(delta);
            controls.target.applyQuaternion(delta);
            camera.up.applyQuaternion(delta);
            controls.update();
        }
        this.followRotation = rotation.clone();
    }

    orbitCamera(camera, object, kmPerUnit, far) {
        const background = this.backdrop;
        background.position.copy(camera.position).multiplyScalar(.001/kmPerUnit).add(object);
        background.quaternion.copy(camera.quaternion);
        background.fov = camera.fov;
        background.aspect = camera.aspect;
        background.near = 1e-5;
        background.far = far;
        background.updateProjectionMatrix();
        background.updateMatrixWorld();
        return background;
    }
}
