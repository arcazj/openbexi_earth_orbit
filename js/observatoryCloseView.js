import * as THREE from 'three';
import {assetFor} from './observatoryData.js';

const origin = new THREE.Vector3();

// The foreground is in metres with its origin on the moving object. A second
// camera draws the same sightline in orbit coordinates, preserving the apparent
// size of Earth or the Sun without putting metre-sized meshes billions of km away.
export class ObservatoryCloseView {
    constructor(onModel) {
        this.onModel = onModel;
        this.scene = new THREE.Scene();
        this.body = new THREE.Group();
        this.scene.add(this.body, new THREE.HemisphereLight(0xf5f8ff, 0x878696, 1.9));
        const key = new THREE.DirectionalLight(0xfff3d6, 2.3);
        key.position.set(3, 5, 4);
        this.scene.add(key);
        this.backdrop = new THREE.PerspectiveCamera();
        this.previewInverse = new THREE.Quaternion();
        this.orbitRotation = new THREE.Quaternion();
    }

    select(item) {
        if (this.item === item) return;
        this.job = null;
        this.disposeModel?.();
        this.disposeModel = null;
        this.body.clear();
        this.item = item;
        this.radius = 0;
        this.followRotation = null;
        this.previewInverse.identity();
    }

    async load() {
        if (this.item?.kind !== 'telescope' || this.job || this.radius) return;
        const job = this.job = {};
        this.onModel('Loading spacecraft model…');
        try {
            const {loadGlb, disposeObject} = await import('./spacecraftMesh.js');
            if (this.job !== job) return;
            const root = await loadGlb({files:{glb:assetFor(this.item)}});
            if (this.job !== job) { disposeObject(root); return; }
            root.updateMatrixWorld(true);
            const bounds = new THREE.Box3().setFromObject(root, true);
            const sphere = bounds.getBoundingSphere(new THREE.Sphere());
            if (!(sphere.radius > 0)) { disposeObject(root); throw Error('The model has no visible geometry.'); }
            root.getObjectByName('OpenBEXIPreview')?.getWorldQuaternion(this.previewInverse);
            this.previewInverse.invert();
            root.position.sub(sphere.center);
            this.body.add(root);
            this.disposeModel = () => disposeObject(root);
            this.radius = sphere.radius;
            this.onModel('Model orientation is illustrative.', true);
        } catch (error) {
            if (this.job === job) this.onModel('Model unavailable. '+error.message);
        } finally {
            if (this.job === job) this.job = null;
        }
    }

    rotation(axes) {
        // Hold the illustrated attitude in the local orbital frame. The catalogue
        // provides the trajectory but does not provide measured spacecraft attitude.
        const outward = this.observer(axes);
        return this.orbitRotation.setFromRotationMatrix(new THREE.Matrix4().lookAt(outward, origin, axes.xAxis));
    }

    observer(axes) {
        // At low altitude the reference body fills a nadir view. Aim across its
        // limb so the spacecraft, horizon and surrounding space share the frame.
        return axes.zAxis.clone().multiplyScalar(-Math.cos(this.tilt)).addScaledVector(axes.xAxis,-Math.sin(this.tilt));
    }

    frame(view, axes, camera, controls, cometRange) {
        const rotation = this.rotation(axes);
        this.earthAligned = view === 'home';
        this.followRotation = this.earthAligned ? this.earthRotation(axes) : rotation.clone();
        const direction = this.earthAligned ? this.outward : view === 'side' ? axes.yAxis :
            view === 'behind' ? axes.xAxis.clone().negate() : view === 'nadir' ? axes.zAxis : this.observer(axes);
        const halfAngle = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*Math.min(1,camera.aspect));
        const range = this.item.kind === 'comet' ? cometRange : 1.3*(this.radius || 10)/Math.sin(halfAngle);
        controls.target.set(0,0,0);
        camera.up.copy(Math.abs(direction.dot(axes.xAxis))>.99 ? axes.yAxis : axes.xAxis);
        camera.position.copy(direction).multiplyScalar(range);
        camera.near = Math.max(.001,range/10000);
        camera.far = range*10000;
        controls.minDistance = this.item.kind === 'comet' ? range/10000 : Math.max(.1,this.radius*.2);
        controls.maxDistance = range*1000;
        camera.updateProjectionMatrix();
        controls.update();
    }

    earthRotation(axes) {
        const up = Math.abs(this.outward.dot(axes.xAxis))>.99 ? axes.yAxis : axes.xAxis;
        return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(this.outward, origin, up));
    }

    follow(axes, camera, controls) {
        this.body.quaternion.copy(this.rotation(axes)).multiply(this.previewInverse);
        const rotation = this.earthAligned ? this.earthRotation(axes) : this.orbitRotation;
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
