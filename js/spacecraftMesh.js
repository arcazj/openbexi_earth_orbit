import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

export async function loadObjMtl(entry, manager, warnings, basePath = 'obj/') {
    const mtlLoader = new MTLLoader(manager);
    mtlLoader.setPath(basePath);
    mtlLoader.setResourcePath(basePath + entry.files.mtl.slice(0, entry.files.mtl.lastIndexOf('/') + 1));

    let materials = null;
    try {
        materials = await mtlLoader.loadAsync(entry.files.mtl);
        materials.preload();
    } catch (error) {
        warnings.push(`MTL not loaded: ${basePath}${entry.files.mtl}`);
        console.warn(`MTL load failed for ${basePath}${entry.files.mtl}; loading OBJ with fallback material.`, error);
    }

    const objLoader = new OBJLoader(manager);
    objLoader.setPath(basePath);
    if (materials) objLoader.setMaterials(materials);
    const root = await objLoader.loadAsync(entry.files.obj);
    if (entry.previewDirection) {
        // OBJ cannot embed a camera. Use the same authored view as the GLB fitting path.
        const preview = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
        preview.name = 'OpenBEXIPreview';
        preview.position.fromArray(entry.previewDirection);
        preview.lookAt(0, 0, 0);
        root.add(preview);
    }
    return root;
}

// Broad illumination from the planet or sunshield gives polished surfaces
// something to reflect while leaving the orbit scene's background visible.
export function telescopeReflection(earthOrbit, studio = false) {
    const width = studio ? 256 : 128, height = width/2;
    const pixels = new Float32Array(width * height * 4);
    for (let y = 0; y < height; y++) {
        const latitude = Math.PI * ((y + .5) / height - .5);
        for (let x = 0; x < width; x++) {
            const longitude = 2 * Math.PI * ((x + .5) / width - .5);
            const light = Math.cos(latitude) * Math.cos(longitude - .7);
            const reflected = Math.max(0, -.6 * Math.sin(latitude) + .35 * light);
            const edge = Math.sin(latitude) + .3 * Math.cos(longitude + .45);
            const strip = Math.cos(longitude * 3 - .6) * Math.cos(latitude);
            const band = studio ? (earthOrbit ? .8 : 1.3) * Math.exp(-36 * edge * edge)
                + 1.7 * Math.exp(-160 * strip * strip) : (earthOrbit ? .7 : 1.3) * Math.exp(-9 * edge * edge);
            const sun = 4 * Math.pow(Math.max(0, .9 * light + .42 * Math.sin(latitude)), 36);
            const i = (y * width + x) * 4;
            if (studio) {
                pixels[i] = .025 + band + sun + reflected * (earthOrbit ? .22 : .92);
                pixels[i+1] = .028 + band + sun + reflected * (earthOrbit ? .36 : .81);
                pixels[i+2] = .04 + band + sun + reflected * (earthOrbit ? .57 : .78);
            } else {
                pixels[i] = .15 + band + sun + reflected * (earthOrbit ? .42 : .92);
                pixels[i+1] = .15 + band + sun + reflected * (earthOrbit ? .65 : .81);
                pixels[i+2] = .17 + band + sun + reflected * (earthOrbit ? 1 : .78);
            }
            pixels[i+3] = 1;
        }
    }
    const map = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.FloatType);
    map.mapping = THREE.EquirectangularReflectionMapping;
    map.needsUpdate = true;
    return map;
}

export async function loadGlb(entry, manager, basePath = 'obj/', {studio = true} = {}) {
    const loader = new GLTFLoader(manager);
    loader.setPath(basePath);
    const gltf = await loader.loadAsync(entry.files.glb);
    const root = gltf.scene || gltf.scenes?.[0] || new THREE.Group();
    const file = entry.files.glb;
    const telescope = gltf.userData?.observatory;
    const leo = gltf.userData?.leoExterior;
    if (leo) root.userData.leoExterior = leo;
    if (leo || telescope || file === 'leo/hubble.glb' || file === 'telescopes/webb.glb') {
        const reflection = studio ? telescopeReflection(Boolean(leo) || telescope?.frame === 'earth' || file === 'leo/hubble.glb', true) : null;
        root.traverse(mesh => {
            if (!mesh.material?.isMeshStandardMaterial) return;
            if (reflection) {
                mesh.material.envMap = reflection;
                mesh.material.envMapIntensity = .62;
            }
            // Retain fine solar strings at grazing angles, with mipmapped
            // sampling as the telescope recedes.
            if (mesh.material.map) mesh.material.map.anisotropy = 4;
        });
    }
    const { dimensionNote, visualReferences, referenceStatus, sources } = gltf.userData || {};
    if (typeof dimensionNote === 'string') root.userData.dimensionNote = dimensionNote;
    if (Array.isArray(visualReferences)) root.userData.visualReferences = visualReferences;
    if (typeof referenceStatus === 'string') root.userData.referenceStatus = referenceStatus;
    if (Array.isArray(sources)) root.userData.referenceTitles = Object.fromEntries(sources
        .filter(source => typeof source?.url === 'string' && typeof source.basis === 'string')
        .map(source => [source.url, source.basis]));
    return root;
}

export async function loadGlbGroup(entry, manager, basePath = 'obj/') {
    const loader = new GLTFLoader(manager);
    loader.setPath(basePath);
    const group = new THREE.Group();
    group.name = entry.displayName || entry.id;
    const glbFiles = Array.isArray(entry.files.glbs) ? entry.files.glbs : [];
    const scenes = await Promise.all(glbFiles.map(async file => {
        const gltf = await loader.loadAsync(file);
        const sceneRoot = gltf.scene || gltf.scenes?.[0] || new THREE.Group();
        sceneRoot.name = file.split('/').pop() || file;
        return sceneRoot;
    }));
    scenes.forEach(sceneRoot => group.add(sceneRoot));
    return group;
}

function disposeMaterial(material) {
    if (!material) return;
    Object.keys(material).forEach(key => {
        const value = material[key];
        if (value?.isTexture) value.dispose();
    });
    material.dispose?.();
}

export function disposeObject(root) {
    root?.traverse(child => {
        child.geometry?.dispose?.();
        if (Array.isArray(child.material)) {
            child.material.forEach(disposeMaterial);
        } else {
            disposeMaterial(child.material);
        }
    });
}
