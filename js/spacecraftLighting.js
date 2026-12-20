import * as THREE from 'three';

const AU = 149597870.7, SUN = 695700, EARTH = 6378.137;
const clamp = THREE.MathUtils.clamp;

// OBJ exports use flat TRS nodes. Only marked meshes rotate about the common X spar.
export function mountSolarWings(root) {
    const parts = root.children.filter(n => Number.isFinite(n.userData.arrayPivotZ));
    if (!parts.length) return null;
    const wings = new THREE.Group();
    wings.position.z = parts[0].userData.arrayPivotZ;
    root.add(wings);
    for (const part of parts) {
        part.position.z -= wings.position.z;
        wings.add(part);
    }
    return wings;
}

export function trackSolarWings(wings, sun) {
    if (!wings) return;
    const local = sun.clone().applyQuaternion(wings.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
    if (Math.hypot(local.y,local.z) > 1e-8) wings.rotation.x = Math.atan2(-local.z,-local.y);
}

// Visible fraction of a uniformly bright solar disc. All arguments are angular
// radii or separations in radians. Handle total and annular eclipses separately.
export function sunlightFraction(sun, planet, separation) {
    if (separation >= planet + sun) return 1;
    if (separation <= Math.abs(planet - sun)) return planet >= sun ? 0 : 1 - (planet/sun)**2;
    const chord = (separation**2 + sun**2 - planet**2) / (2*separation);
    const segment = (r, x) => r*r*Math.acos(clamp(x/r,-1,1)) - x*Math.sqrt(Math.max(0,r*r-x*x));
    const covered = segment(sun, chord) + segment(planet, separation-chord);
    return clamp(1-covered/(Math.PI*sun*sun), 0, 1);
}

// Spacecraft-centred vectors in the same scene frame, in km. Keep camera
// transforms and the user's globe visibility preferences out of this calculation.
export function spacecraftLight(toSun, toEarth) {
    const distance = toSun.length(), range = toEarth.length();
    const sun = toSun.clone().normalize(), earth = toEarth.clone().normalize();
    const size = Math.min(1, EARTH/range);
    const separation = sun.angleTo(earth);
    const fraction = range < distance
        ? sunlightFraction(Math.asin(SUN/distance), Math.asin(size), separation) : 1;
    // Approximate the visible sunlit cap, tending to Lambert phase at long range.
    const phase = (Math.sin(separation)-separation*Math.cos(separation))/Math.PI;
    const lit = THREE.MathUtils.lerp(phase, Math.max(0,-earth.dot(sun)), size);
    return {sun, earth, size, fraction, flux:(AU/distance)**2, bounce:lit*size*size};
}

// Intersect the PBR reflection ray with the planet. Sample the same spinning
// globe as the background, with roughness-dependent mip bias and a soft limb.
// This avoids a cube-camera render on each simulation tick.
function reflectPlanet(material, uniforms) {
    material.customProgramCacheKey = () => 'spacecraft-earth-v1';
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.fragmentShader = `
            uniform sampler2D planetMap;
            uniform mat3 planetFrame;
            uniform vec3 toPlanet, toStar;
            uniform float planetSize, reflectedFlux, photoFill;
        ` + shader.fragmentShader.replace('#include <lights_fragment_maps>', `
            #include <lights_fragment_maps>
            vec3 ray = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, geometryNormal), viewMatrix);
            float along = dot(ray, toPlanet);
            radiance += photoFill * vec3(.62,.78,1.) * (.25 + pow(max(0.,1.-abs(along)), 3.));
            float limb = sqrt(max(0., 1.-planetSize*planetSize));
            float blur = .002 + .24 * material.roughness * material.roughness;
            if (along > limb-blur && reflectedFlux > 0.) {
                float depth = sqrt(max(0., along*along-limb*limb));
                vec3 n = normalize(ray*(along-depth)-toPlanet);
                vec3 local = planetFrame*n;
                vec2 uv = vec2(fract(atan(local.z,-local.x)/6.2831853), asin(clamp(local.y,-1.,1.))/3.14159265+.5);
                vec3 terrain = texture2D(planetMap, uv, 6.*material.roughness).rgb;
                float day = smoothstep(-.08, .12, dot(n,toStar));
                float air = pow(1.-clamp(depth/planetSize,0.,1.), 3.);
                vec3 light = (terrain + vec3(.07,.23,.49)*air) * day * reflectedFlux
                    * smoothstep(limb-blur, limb+blur, along);
                radiance += light;
                #ifdef USE_CLEARCOAT
                    clearcoatRadiance += light;
                #endif
            }
        `);
    };
}

export class SpacecraftLighting {
    constructor(scene, root, radius, studioMap, deepSpace = false) {
        this.scene = scene;
        this.radius = radius;
        this.studio = studioMap;
        this.deepSpace = deepSpace;
        this.key = new THREE.DirectionalLight(0xfffaf1);
        this.fill = new THREE.HemisphereLight(0xf3f7ff,0x99b4dc);
        this.bounce = new THREE.DirectionalLight(0x98caff);
        scene.add(this.key, this.fill, this.bounce);
        this.key.castShadow = true;
        const shadow = this.key.shadow;
        shadow.mapSize.set(1024,1024);
        shadow.normalBias = radius*.0012;
        shadow.bias = -.00015;
        shadow.autoUpdate = false;
        Object.assign(shadow.camera, {left:-radius,right:radius,bottom:-radius,top:radius,near:radius,far:5*radius});
        shadow.camera.updateProjectionMatrix();
        this.uniforms = {
            planetMap:{value:null}, planetFrame:{value:new THREE.Matrix3()},
            toPlanet:{value:null}, toStar:{value:null}, planetSize:{value:0}, reflectedFlux:{value:0}, photoFill:{value:0}
        };
        this.details = [];
        const materials = new Set();
        root.traverse(mesh => {
            if (!mesh.isMesh) return;
            mesh.castShadow = mesh.receiveShadow = true;
            if (mesh.userData.detail) this.details.push(mesh);
            for (const mat of [mesh.material].flat()) materials.add(mat);
        });
        for (const mat of materials) {
            if (!deepSpace && mat.isMeshStandardMaterial) reflectPlanet(mat, this.uniforms);
        }
    }

    update(state, globe, mode, orientation) {
        const {sun, earth, fraction, flux, size, bounce} = state;
        const studio = mode === 'inspection', photo = mode === 'photo';
        // Far from Earth, use an illustrative reflection to keep cold optics
        // legible in photo mode. Scientific mode has no studio reflections.
        const indirect = this.deepSpace && photo;
        this.scene.environment = studio || indirect ? this.studio : null;
        if (indirect) this.scene.environmentRotation.setFromQuaternion(orientation);
        else this.scene.environmentRotation.set(0,0,0);
        this.scene.environmentIntensity = indirect ? .52*flux*fraction : .72;
        this.key.position.copy(studio ? new THREE.Vector3(3,5,4).normalize() : sun).multiplyScalar(3*this.radius);
        this.key.intensity = studio ? 3.1 : Math.PI*flux*fraction*(photo ? 1.6 : 1);
        this.key.shadow.needsUpdate = true;
        this.bounce.position.copy(earth);
        this.bounce.intensity = studio ? 0 : flux*bounce*.95;
        this.fill.intensity = studio ? 1.6 : (photo ? .56 : .002) + flux*bounce*.36;
        const u = this.uniforms;
        u.planetMap.value = globe.material.map;
        u.planetFrame.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(globe.quaternion)).transpose();
        u.toPlanet.value = earth;
        u.toStar.value = sun;
        u.planetSize.value = size;
        u.reflectedFlux.value = studio || size < .01 ? 0 : flux*(photo ? 1.65 : 1.2);
        u.photoFill.value = photo ? .18 : 0;
        this.mode = mode;
    }

    render(renderer, camera, diameter) {
        const detail = diameter > 160;
        if (this.detail !== detail) {
            this.detail = detail;
            for (const mesh of this.details) mesh.visible = detail;
            this.key.shadow.needsUpdate = true;
        }
        const {toneMapping, toneMappingExposure} = renderer;
        const shadows = renderer.shadowMap.enabled;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = this.mode === 'photo' ? 1.32 : 1;
        renderer.shadowMap.enabled = detail;
        try {
            renderer.render(this.scene, camera);
        } finally {
            renderer.shadowMap.enabled = shadows;
            renderer.toneMapping = toneMapping;
            renderer.toneMappingExposure = toneMappingExposure;
        }
    }

    dispose() {
        this.scene.remove(this.key, this.fill, this.bounce);
        this.key.shadow.dispose();
        this.studio.dispose();
        this.scene.environment = null;
    }
}
