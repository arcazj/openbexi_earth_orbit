import * as THREE from 'three';
import {createEarthDayNightMaterial, sunECI} from './drawDayNight.js';
import {mountSolarWings, trackSolarWings, spacecraftLight, SpacecraftLighting} from './spacecraftLighting.js';
import {telescopeReflection} from './spacecraftMesh.js';

// The model viewer is spacecraft-centred in metres. Its right-handed Earth
// frame maps inertial XYZ to X,Z,-Y (unlike the main globe's scene frame).
export function leoSunlight(position, date) {
    const {x,y,z} = sunECI(date.getTime()/86400000+2440587.5);
    const earth = position.clone().multiplyScalar(-.001);
    const sun = new THREE.Vector3(x,z,-y).multiplyScalar(149597870.7).add(earth);
    return spacecraftLight(sun,earth);
}

export function lightLeoModel(scene, earth, active, studioLights) {
    const {root,diameter} = active;
    const original = earth.material;
    earth.material = createEarthDayNightMaterial();
    earth.material.map = original.map;
    const panel = document.getElementById('leoLighting');
    const mode = document.getElementById('leoLightMode');
    const roll = document.getElementById('leoRoll');
    const status = document.getElementById('leoSunlight');
    const camera = document.getElementById('leoSunward');
    panel.hidden = camera.hidden = false;
    mode.value = 'photo';
    roll.value = '0';
    // Keep the studio materials and environment intact across orbit toggles.
    const meshes = [], copies = new Map();
    root.traverse(mesh => {
        if (!mesh.isMesh) return;
        const mat = mesh.material;
        meshes.push([mesh,mat,mesh.visible]);
        if (!copies.has(mat)) {
            const copy = mat.clone();
            copy.envMap = null;
            copies.set(mat,copy);
        }
        mesh.material = copies.get(mat);
    });
    const wings = mountSolarWings(root);
    const light = new SpacecraftLighting(scene,root,diameter*.72,telescopeReflection(true,true));
    const intensity = scene.environmentIntensity;
    const rotation = scene.environmentRotation.clone();
    const environment = scene.environment;
    studioLights.visible = false;
    function apply() {
        const state = active.lightState;
        root.quaternion.copy(active.pose.attitude);
        root.rotateZ(THREE.MathUtils.degToRad(+roll.value));
        trackSolarWings(wings,state.sun);
        document.getElementById('leoDegrees').value = roll.value+'°';
        status.textContent = mode.value==='inspection' ? 'Fixed studio lighting' :
            state.fraction===1 ? 'Full sunlight' : state.fraction===0 ? 'Umbra' :
                'Penumbra · '+Math.round(100*state.fraction)+'% sunlight';
        earth.material.userData.dayNightUniforms.earthSunDirection.value.copy(state.sun);
        light.update(state,earth,mode.value,root.quaternion);
    }
    mode.onchange = roll.oninput = apply;
    return {
        update(date) {
            active.lightState = leoSunlight(active.pose.position,date);
            apply();
        },
        render(renderer, camera) {
            const pixels = diameter*window.innerHeight/(2*camera.position.length()*Math.tan(camera.fov*Math.PI/360));
            light.render(renderer,camera,pixels);
        },
        dispose() {
            panel.hidden = camera.hidden = true;
            mode.onchange = roll.oninput = null;
            studioLights.visible = true;
            light.dispose();
            scene.environment = environment;
            scene.environmentIntensity = intensity;
            scene.environmentRotation.copy(rotation);
            earth.material.dispose();
            earth.material = original;
            for (const [mesh,mat,visible] of meshes) {
                mesh.material = mat;
                mesh.visible = visible;
            }
            for (const mat of copies.values()) mat.dispose();
            if (wings) {
                for (const part of [...wings.children]) {
                    part.position.z += wings.position.z;
                    root.add(part);
                }
                root.remove(wings);
            }
        }
    };
}
