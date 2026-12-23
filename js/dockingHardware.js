import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mountAttachment} from './spacecraftAttachmentMesh.js';
import {mission} from './dockingMission.js';

const orbitalNorth=new T.Vector3(0,0,1);

// Use exactly the same contact planes and roll as the catalog assembly.
export function contactFrame(client,craft) {
    if(!mountAttachment(client,craft,mission,mission.host.key))throw Error('Attachment frame missing');
    craft.removeFromParent();
    const distance=-craft.position.z,base=craft.quaternion.clone();
    const plane=craft.getObjectByName(mission.vehicleInterface).position.z;
    const head=craft.getObjectByName('Capture_probe_head');
    const ferrule=craft.getObjectByName('Capture_probe_ferrule');
    const shaft=craft.getObjectByName('Capture_probe_shaft');
    const tip=head.position.z, lip=ferrule.position.z, center=shaft.position.z, length=shaft.scale.z;
    return {distance,plane,set(state) {
        craft.position.copy(state.offset).addScaledVector(orbitalNorth,-distance);
        craft.quaternion.copy(base).premultiply(state.rotation);
        // During grapple, extend from the sleeve through the hollow LAE bell.
        // Once latched, keep the probe fixed in client space as the three pads seat.
        const travel=-.375*(1-state.deployment)+state.deployment*state.gap;
        head.position.z=tip+travel;
        ferrule.position.z=lip+travel;
        shaft.position.z=center+travel/2;
        shaft.scale.z=length+travel;
    }};
}

// Both GLBs use +X for the array shafts and +Z for the photovoltaic fronts.
// Keep cell sheets, hinges, wiring and backplane details on the same drive.
export function solarDrive(root){
    const panels=new T.Group();
    const fittings=/^(?:Solar_cell|Solar_panel|Solar_array|Wing_|Yoke_(?!anchor)|Array_(?:yoke|insert|return|hinge|edge)|Panel_(?:hold|centre|pivot)|Hinge_tab|Backplane_conduit|Rear_stiffener|Photovoltaic_return)/;
    for(const part of [...root.children])if(fittings.test(part.name))panels.add(part);
    batchRigidParts(root);batchRigidParts(panels);
    root.add(panels);
    return sun=>{
        const local=sun.clone().applyQuaternion(root.quaternion.clone().invert());
        panels.rotation.x=Math.atan2(-local.y,local.z);
    };
}

// Bake rigid fittings into material groups once. Preserve dedicated port
// nodes, negative scales and the sliding probe as separate meshes.
function batchRigidParts(root) {
    root.updateMatrixWorld(true);
    const inverse=root.matrixWorld.clone().invert(), groups=new Map();
    root.traverse(part=>{
        if(!part.isMesh || part.children.length || part.isInstancedMesh ||
            part.matrixWorld.determinant()<0 || Array.isArray(part.material) ||
            /^(Capture_probe|Launch_adapter|Nozzle_exit|Docking_contact)/.test(part.name))return;
        const key=[part.material.uuid,!!part.geometry.index,...Object.keys(part.geometry.attributes).sort()].join();
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(part);
    });
    for(const group of groups.values()){
        if(group.length<2)continue;
        const geometry=mergeGeometries(group.map(part=>part.geometry.clone()
            .applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,part.matrixWorld))));
        if(!geometry)continue;
        for(const part of group)part.removeFromParent();
        root.add(new T.Mesh(geometry,group[0].material));
    }
}

// Aft insulation visible around the engine in the approach images. Two
// non-load-bearing skirts share the GLB's metal, normal and roughness maps.
// Keep both the internal nozzle and the bearing surface of the ring clear.
export function addBlankets(client){
    const foil=client.getObjectByName('Aft_rolled_blanket')?.material;
    if(!foil)return;
    const material=foil.clone();
    material.side=T.DoubleSide;
    material.normalScale.setScalar(1.1);
    material.color.multiplyScalar(.83);
    function skirt(inner,outer,z,square){
        const segments=128;
        const sheet=new T.RingGeometry(inner,outer,segments,12);
        const points=sheet.attributes.position;
        for(let i=0;i<points.count;i++){
            const a=i%(segments+1)*Math.PI*2/segments, t=Math.floor(i/(segments+1))/12;
            const r=inner+(outer/(square?Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a))):1)-inner)*t;
            const folds=Math.sin(a*37+3*t)+.7*Math.sin(11*a-6*t)+.45*Math.cos(a*59+t);
            const rise=.023*Math.sin(Math.PI*t)*folds+.005*Math.sin(a*23+t*47);
            points.setXYZ(i,Math.cos(a)*r,Math.sin(a)*r,z+rise);
        }
        sheet.computeVertexNormals();
        const mesh=new T.Mesh(sheet,material);
        mesh.name='Engine_blanket';
        client.add(mesh);
    }
    skirt(.37,.634,-2.93,false);
    skirt(.89,1.076,-2.825,true);
}
