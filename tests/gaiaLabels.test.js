import assert from 'node:assert/strict';
import { layoutSkyLabels } from '../js/gaiaLabels.js';
import { HipparcosField } from '../js/hipparcosField.js';
import { referenceSources } from '../js/gaiaCatalog.js';

const measure = text=>text.length*7;
const stars = Array.from({length:40},(_,i)=>({x:25+(i%8)*120,y:30+Math.floor(i/8)*70,
    source:{key:'hip:'+i,name:'HIP '+i,mag:7+i/10}}));
stars[0].source.named = true;
stars[0].source.name = 'Alpheratz';
stars[1].x = stars[0].x;
const field = fov => layoutSkyLabels(stars,1000,420,fov,null,measure);
assert.ok(field(1).length>10 && field(1).length>field(45).length);
const placed=field(1);
assert.equal(placed[0].text,'Alpheratz');
assert.equal(layoutSkyLabels(stars,1000,420,1,'hip:1',measure)[0].text,'HIP 1');
assert.deepEqual(layoutSkyLabels([...stars].reverse(),1000,420,1,null,measure),placed);
for (let i=0;i<placed.length;i++) {
    const a=placed[i];
    assert(placed.slice(i+1).every(b=>a.right<=b.left || b.right<=a.left || a.top+15<=b.top || b.top+15<=a.top));
}
const edge=layoutSkyLabels([{...stars[0],x:997}],1000,420,1,null,measure)[0];
assert(edge.leftSide && edge.right<=1000);
const narrow=layoutSkyLabels([{...stars[0],x:140}],280,200,1,'hip:0',()=>180)[0];
assert(narrow.left>=0 && narrow.right<=280 && narrow.top+15<narrow.y);

const offline=new HipparcosField(()=>{});
await Promise.all([3,5,6,11].map(zone=>offline.load(zone)));
const base=referenceSources();
const near=(ra,dec)=>offline.sources({ra,dec,halfDiagonal:.55},base);
assert(near(268.447,-34.84).some(s=>s.key==='hip:87567'));
assert(near(0,0).some(s=>s.key==='hip:2')===false);
assert(near(359.9,1).some(s=>s.key==='hip:1')); // Wrap through RA 0.
assert(near(180,89.9).some(s=>s.dec>89 && !s.named)); // Include adjacent longitudes at the pole.
assert(base.some(s=>s.name==='Achird' && s.ident==='HIP 3821'));
