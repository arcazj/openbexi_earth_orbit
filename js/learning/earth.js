// Camera-space bearing to the center of Earth. Units differ between renderers.
export function earthBearing(camera, earth, kmPerUnit, radius, reference=false) {
    if (!camera || !earth) return null;
    const local=earth.position.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert());
    const range=local.length();
    if (!(range>radius)) return null;
    const half=Math.tan(camera.fov*Math.PI/360);
    const margin=Math.asin(radius/range);
    const visible=earth.visible && Math.atan2(Math.abs(local.x),-local.z)<Math.atan(half*camera.aspect)+margin
        && Math.atan2(Math.abs(local.y),-local.z)<Math.atan(half)+margin;
    const arrow=['→','↗','↑','↖','←','↙','↓','↘'][(Math.round(Math.atan2(local.y,local.x)*4/Math.PI)+8)%8];
    return {visible, direction:!earth.visible?'Hidden':local.z>0?'Behind camera':arrow,
        cameraDistanceKm:Math.round(range*kmPerUnit),reference};
}
