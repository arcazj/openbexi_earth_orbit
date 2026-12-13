// Render the two spacecraft under repeatable lighting, independent of live orbital data.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const [output = 'runtime/geo-review/views', revision] = process.argv.slice(2);
mkdirSync(output, { recursive: true });
const asset = name => {
    const path = 'obj/geo/' + name + '.glb';
    const bytes = revision ? execFileSync('git', ['show', revision + ':' + path], { maxBuffer: 32 << 20 }) : readFileSync(path);
    return bytes.toString('base64');
};

async function review({ data, astra, clients }) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(960, 600);
    renderer.setClearColor(0x080f1d);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xdbeaff, 0x98a7c8, 1.6));
    for (const [x, y, z, intensity, color] of [[5, 7, 6, 2.8, 0xfff6e4], [-4,-2,-4,2.1,0xc1ddff], [1,-5,4,1,0xfafaff]]) {
        const sun = new THREE.DirectionalLight(color, intensity);
        sun.position.set(x,y,z);
        if (x===5) {
            sun.position.multiplyScalar(4);
            sun.castShadow = true;
            sun.shadow.mapSize.set(2048,2048);
            Object.assign(sun.shadow.camera,{left:-6,right:6,bottom:-6,top:6,near:20,far:65});
            sun.shadow.camera.updateProjectionMatrix();
            sun.shadow.normalBias = .007;
            sun.shadow.bias = -.0001;
        }
        scene.add(sun);
    }
    const loader = new GLTFLoader();
    const decode = base64 => Uint8Array.from(atob(base64), ch => ch.charCodeAt(0)).buffer;
    const buffer = decode(data);
    const start = performance.now();
    const model = (await loader.parseAsync(buffer, '')).scene;
    const stats = { bytes: buffer.byteLength, parseMs: +(performance.now()-start).toFixed(1),
        vertices:0, triangles:0, meshes:0 };
    const textures = new Set(), materials = new Set();
    model.traverse(node => {
        if (!node.isMesh) return;
        node.castShadow = node.receiveShadow = true;
        stats.vertices += node.geometry.attributes.position.count;
        stats.triangles += node.geometry.index.count/3;
        stats.meshes++;
        materials.add(node.material);
        for (const map of Object.values(node.material)) if (map?.isTexture) textures.add(map.image);
    });
    stats.textures = textures.size;
    stats.materials = materials.size;
    stats.rgbaMipMiB = +([...textures].reduce((n,img) => n+img.width*img.height*4*4/3,0)/2**20).toFixed(2);
    scene.add(model);
    const images = {};
    function snap(name, dir, height, at=[0,0,0], up=[0,1,0], perspective=false) {
        const half = height/2, w = half*1.6;
        const camera = perspective ? new THREE.PerspectiveCamera(22,1.6,.02,250) :
            new THREE.OrthographicCamera(-w,w,half,-half,.02,250);
        camera.position.set(...dir).setLength(perspective ? half/Math.tan(11*Math.PI/180) : 65);
        camera.position.add(new THREE.Vector3(...at));
        camera.up.set(...up);
        camera.lookAt(...at);
        renderer.render(scene,camera);
        images[name] = renderer.domElement.toDataURL('image/jpeg',.91).split(',')[1];
        return camera;
    }
    const full = astra ? 26.8 : 17;
    const cam = snap('front',[0,0,1], full);
    stats.trianglesWithShadows = renderer.info.render.triangles;
    stats.drawCallsWithShadows = renderer.info.render.calls;
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    stats.renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL';
    const next = () => new Promise(resolve => requestAnimationFrame(resolve));
    await next();
    const t = performance.now();
    for (let i=0; i<40; ++i) {
        model.rotation.x = .01*i;
        renderer.render(scene,cam);
        await next();
    }
    stats.fps = +(40000/(performance.now()-t)).toFixed(1);
    model.rotation.x = 0;
    snap('rear',[0,0,-1],full);
    for (const side of [-1,1]) {
        snap(side<0?'left':'right',[side,0,0],astra?9.4:8.5);
        snap(side<0?'bottom':'top',[0,side,0],full,[0,0,0],[0,0,1]);
    }
    snap('oblique',[.46,-.86,.68],astra?10:8,undefined,[0,0,1],true);
    snap('reverse',[-.6,.76,-.78],astra?9.6:8.6,undefined,[0,0,1],true);
    snap('deployed',[.45,-.83,1],astra?27:17,undefined,[0,1,0],true);
    if (astra) snap('launch',[-.55,-.73,.50],9,undefined,[0,0,-1]);
    snap('reference',astra?[.55,-.73,.5]:[.26,0,1],astra?8:3.6,astra?[0,0,0]:[0,0,1.9],astra?[0,0,-1]:[1,0,0]);
    snap('deck',[0,0,1],astra?9.5:3.15);
    snap('aft',[0,0,-1],astra?8.8:7.6);
    snap('array',[.1,.52,1],astra?4.2:2.65,astra?[6.51,0,0]:[4.8,0,0]);
    snap('body',[.82,-1,.42],astra?6.6:5.6,undefined,[0,0,1]);
    snap('blankets',[.13,-1,.12],astra?2.9:2.35,[0,-1.25,.45],[0,0,1]);
    snap('propulsion',[.6,.45,-1],astra?2.5:4.9,astra?[0,0,-2.23]:[0,1.7,-1.95]);
    snap('antenna',astra?[.16,1,.82]:[1,.09,-.25],astra?3.7:3.6,astra?[0,2.7,-.95]:[0,2,.1],[0,0,1]);
    if (!astra) {
        snap('probe',[.45,.33,1],2.65,[0,0,1.9]);
        for (const [id,source] of Object.entries(clients)) {
            const host = (await loader.parseAsync(decode(source), '')).scene;
            const record = serviceAttachments.find(r=>r.host.key===id);
            if (!mountAttachment(model,host,record,record.vehicle.key)) throw Error('Missing interface '+id);
            const port = host.getObjectByName(record.hostInterface);
            const contact = model.getObjectByName(record.vehicleInterface).getWorldPosition(new THREE.Vector3());
            const face = new THREE.Box3().setFromObject(port).min.z;
            if (Math.abs(face-contact.z)>1e-5) throw Error('Contact plane drift '+id);
            snap('joint-'+id,[0,-1,0],3.45,[0,0,contact.z],[0,0,1]);
            snap('pair-'+id,[.4,-.92,.58],26,[0,0,3],[0,0,1]);
            model.remove(host);
        }
    }
    renderer.dispose();
    return { stats, images };
}
const bundle = await build({ stdin: { resolveDir: process.cwd(), contents:
    "import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';" +
    "import { mountAttachment } from './js/spacecraftAttachmentMesh.js'; import { serviceAttachments } from './js/lifeExtensionCatalog.js';" +
    "window.review = " + review.toString() }, write:false, bundle:true });
const browser = await chromium.launch({ args:['--enable-unsafe-swiftshader'] });
try {
    for (const name of ['astra-3b','mev']) {
        const page = await browser.newPage();
        await page.addScriptTag({content:bundle.outputFiles[0].text});
        const clients = name==='mev' ? {26824:asset('ref-fs-1300hl-26824'),35756:asset('ref-osc-star-2-4-29495'),
            28358:asset('intelsat-10-02')} : {};
        const { stats, images } = await page.evaluate(args=>window.review(args),{data:asset(name),astra:name==='astra-3b',clients});
        for (const [view,base64] of Object.entries(images)) writeFileSync(output+'/'+name+'-'+view+'.jpg',Buffer.from(base64,'base64'));
        writeFileSync(output+'/'+name+'.json', JSON.stringify(stats,null,2)+'\n');
        console.log(name,stats);
        await page.close();
    }
} finally { await browser.close(); }
