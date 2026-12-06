// Lay out labels in CSS pixels. Input coordinates are projected catalogue positions.
export function layoutSkyLabels(visible, width, height, fov, pinned, measure, reserved = []) {
    const detail = Math.max(0, Math.log2(60/fov));
    const limit = Math.min(22,6.5+2.3*detail);
    let budget = Math.max(1,Math.floor(width*height / Math.max(6500,35000/(1+detail*.65))));
    const landmark = s => Number(Boolean(s.named) || s.type === 'Gaia galaxy candidate');
    const candidates = visible.filter(({source:s}) => s.key===pinned || s.mag <= limit)
        .sort(({source:a},{source:b}) => Number(b.key===pinned)-Number(a.key===pinned) ||
            landmark(b)-landmark(a) || a.mag-b.mag || a.key.localeCompare(b.key));
    const placed = [];
    for (const {source,x,y} of candidates) {
        if (placed.some(p=>Math.abs(p.x-x)<6 && Math.abs(p.y-y)<6)) continue;
        const selected = source.key === pinned;
        const text = source.type === 'Gaia galaxy candidate' && !source.named ? 'Galaxy candidate' : source.name;
        const length = Math.ceil(measure(text,selected))+(selected ? 13 : 9);
        const beside = Math.max(0,Math.min(height-15,y-7));
        const centred = Math.max(0,Math.min(width-length,x-length/2));
        const positions = [[x,beside,false],[x-length,beside,true],[centred,y>=24 ? y-23 : y+8,false]];
        for (const [left,top,leftSide] of positions) {
            const right = left+length;
            if (left < 0 || right > width) continue;
            if (top<0 || top+15>height) continue;
            if (reserved.some(r=>left<r.right && right>r.left && top<r.bottom && top+15>r.top)) continue;
            if (placed.some(p=>left<p.right+5 && right>p.left-5 && top<p.top+18 && top+18>p.top)) continue;
            placed.push({source,text,x,y,left,right,top,leftSide});
            // A full Gaia identifier takes about three times the space of a short HIP label.
            budget -= Math.max(1,length/64);
            break;
        }
        if (budget <= 0) break;
    }
    return placed;
}
