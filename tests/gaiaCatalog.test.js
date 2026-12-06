import assert from 'node:assert/strict';
import fs from 'node:fs';
import { covers, fieldForView, GaiaArchive, gaiaSource, parseTapCsv, providerUrl, referenceSources } from '../js/gaiaCatalog.js';

const spec = JSON.parse(fs.readFileSync('data/stars/gaia-queries.json','utf8'));
const id = '2835207319109249920';
const [row] = parseTapCsv('source_id,ra,dec,parallax,parallax_error,ruwe,designation\r\n'+
    id+',359.95,-1,10,0.2,1,"name with a comma, and ""quotes"""\r\n',1);
assert.equal(row.source_id,id);
assert.equal(row.designation,'name with a comma, and "quotes"');
assert.equal(gaiaSource(row).distance,100);
for (const changes of [{parallax:'-1'}, {parallax_error:''}, {ruwe:'1.9'}, {parallax_error:'3'}])
    assert.equal(gaiaSource({...row,...changes}).distance,null);
assert.equal(gaiaSource({...row,ra:''}),null);
assert.equal(gaiaSource({...row,dec:'91'}),null);
assert.throws(()=>parseTapCsv('<html>Service unavailable</html>',1));
assert.throws(()=>parseTapCsv('a,b\n1,2\n3,4',1));
assert.throws(()=>parseTapCsv('a,b\n"unterminated',1));
const field=fieldForView(359.9,0,0.9);
assert(covers(field,{...field,ra:0.1,halfDiagonal:.2}));
assert(!covers(field,{...field,ra:4,halfDiagonal:.2}));
assert(!covers(field,{...field,magnitude:21}));
assert.equal(fieldForView(1,2,25),null);
assert(covers({...field,dec:89.99},{...field,ra:120,dec:89.98,halfDiagonal:.1}));
const refs=referenceSources();
assert.equal(new Set(refs.map(s=>s.key)).size,refs.length);
assert.equal(new Set(refs.filter(s=>s.ident.startsWith('HIP')).map(s=>Math.floor(s.ra*32/360)+
    32*Math.min(15,Math.floor(8*(1+Math.sin(s.dec*Math.PI/180)))))).size,512);
assert(refs.some(s=>s.name==='Maia') && refs.some(s=>s.distance>0));
assert.equal(refs.find(s => s.key === 'lmc').id, undefined);
const deepField = referenceSources(true);
assert.equal(deepField.length - refs.length, 47);
assert.equal(new Set(deepField.map(s => s.key)).size, deepField.length);
const sourceUrl=new URL(providerUrl(spec,'source',{columns:'source_id,ra',source_id:id}));
assert.equal(sourceUrl.searchParams.get('MAXREC'),'1');
assert(sourceUrl.searchParams.get('query').endsWith('source_id='+id));

const seen=[];
const archive=new GaiaArchive(spec,'http://local',async url=>{
    const params=new URL(url).searchParams,op=params.get('op');
    seen.push({op,params});
    const responses={
        schema:'table_name,column_name\n'+['source_id','ra','dec','phot_g_mean_mag'].map(col=>'gaiadr4.gaia_source,'+col).join('\n'),
        field:'source_id,ra,dec,phot_g_mean_mag\n'+id+',0,0,12',
        identity:'main_id,otype,sp_type,ids\nDemo,*,G,"HIP 123|Gaia DR3 999"',
        planets:'pl_name,hostname\nDemo b,Demo',
        source:'source_id,ra,dec,phot_g_mean_mag\n'+id+',0,0,12'
    };
    return new Response(responses[op]);
});
const signal=new AbortController().signal;
const schema=await archive.discover(signal);
const batch=await archive.field(schema,field,signal);
assert.deepEqual(seen.map(job=>job.op),['schema','field']);
assert(seen.every(job => !job.params.has('provider')));
assert.equal(seen[1].params.get('columns'),'source_id,ra,dec,phot_g_mean_mag');
assert.equal(seen[1].params.get('order'), 'brightness');
assert.equal(batch.sources[0].distance,null);
const details=await archive.details(batch.sources[0],schema,signal);
assert.equal(details.planets[0].hostname,'Demo');
assert.equal(seen.find(job=>job.op==='planets').params.get('identifier'),'HIP 123');
assert(!seen.some(job=>job.op==='galaxy'));
for (const limitedOperation of ['source', 'identity']) {
    const limited = new GaiaArchive(spec, 'http://local', async url => new URL(url).searchParams.get('op') === limitedOperation
        ? new Response(null, {status:429, headers:{'Retry-After':'60'}})
        : new Response('source_id,ra,dec\n'));
    const selected = await limited.details(batch.sources[0], schema, signal);
    assert.equal(selected.partial, true);
    assert.equal(selected.busy?.status, limitedOperation === 'source' ? 429 : undefined);
}
const requests = [];
const linked = new GaiaArchive(spec, 'http://local', async url => {
    const params = new URL(url).searchParams;
    requests.push(params);
    const responses = {
        identity: 'main_id,otype,sp_type,ids\nMaia,*,B,Gaia DR3 123|Gaia DR4 ' + id,
        source: 'source_id,ra,dec,phot_g_mean_mag\n' + id + ',56.45,24.36,3.9',
        planets: 'pl_name,hostname\n'
    };
    return new Response(responses[params.get('op')]);
});
const maia = await linked.details(refs.find(star => star.name === 'Maia'), schema, signal);
assert.equal(maia.row.source_id, id);
assert.equal(requests.find(q => q.get('op') === 'source').get('source_id'), id);
const dr3 = {...schema, release:'dr3'};
const dr3Source = gaiaSource(row, 'dr3');
assert.equal(dr3Source.key, 'dr3:' + id);
assert.equal(dr3Source.ident, 'Gaia DR3 ' + id);
for (const mark of [{in_galaxy_candidates:'true'}, {in_galaxy_candidates:'1'}, {galaxy_candidate_id:id}]) {
    const candidate = gaiaSource({...row, ...mark}, 'dr3');
    assert.equal(candidate.type, 'Gaia galaxy candidate');
    assert.equal(candidate.distance, null);
}
assert.equal(gaiaSource({...row,in_galaxy_candidates:'false'}).type, 'Gaia source');
requests.length = 0;
await linked.details(refs.find(star => star.name === 'Maia'), dr3, signal);
const dr3Match = requests.find(q => q.get('op') === 'source');
assert.equal(dr3Match.get('release'), 'dr3');
assert.equal(dr3Match.get('source_id'), '123');
assert(new URL(linked.sourceLink(id, dr3)).searchParams.get('query').includes('FROM gaiadr3.gaia_source'));
requests.length = 0;
const mirrored = {...dr3, mirror:true};
const measurement = await linked.measurements(id, mirrored, signal);
assert.equal(measurement.row.source_id, id);
assert.equal(requests[0].get('provider'), 'gavo');
assert.equal(requests[0].get('release'), 'dr3');
assert.equal(new URL(linked.sourceLink(id, mirrored)).host, 'dc.g-vo.org');
assert.throws(() => providerUrl(spec,'schema',{release:'dr2'}));
let joinedQuery;
const direct = new GaiaArchive(spec, '', async (url, options) => {
    joinedQuery = new URL(url).searchParams.get('query');
    assert.equal(options.credentials, 'omit');
    return new Response('source_id,ra,dec,phot_g_mean_mag,galaxy_candidate_id\n'+id+',0,0,17,'+id);
});
const joined = await direct.field({...dr3,galaxy:true},field,signal);
assert.match(joinedQuery, /SELECT TOP 400 s\.source_id,s\.ra,s\.dec,s\.phot_g_mean_mag,g\.source_id AS galaxy_candidate_id FROM gaiadr3\.gaia_source AS s LEFT OUTER JOIN gaiadr3\.galaxy_candidates AS g/);
assert(joinedQuery.endsWith('ORDER BY s.phot_g_mean_mag'));
assert.equal(joined.sources[0].type, 'Gaia galaxy candidate');
for (const [radius, brightestFirst] of [[3,false], [1.3,true], [.45,true]]) {
    const fieldResult = await direct.field(mirrored, {...field,radius}, signal);
    assert.equal(fieldResult.brightestFirst, brightestFirst);
    assert.equal(joinedQuery.endsWith('ORDER BY phot_g_mean_mag'), brightestFirst);
}
for (const status of [503, 429]) {
    const ops = [];
    const degraded = new GaiaArchive(spec, 'http://local', async url => {
        const op = new URL(url).searchParams.get('op');
        ops.push(op);
        return op === 'fieldWithGalaxies' ? new Response(null,{status}) :
            new Response('source_id,ra,dec,phot_g_mean_mag\n'+id+',0,0,10');
    });
    const job = degraded.field({...schema,galaxy:true}, field, signal);
    if (status === 429) {
        await assert.rejects(job, error => error.status === 429);
        assert.deepEqual(ops, ['fieldWithGalaxies']);
    } else {
        const batch = await job;
        assert.equal(batch.sources[0].key, 'dr4:' + id);
        assert.equal(batch.classified, false);
        assert.deepEqual(ops, ['fieldWithGalaxies','field']);
    }
}
requests.length = 0;
await linked.details(dr3Source, schema, signal);
assert(!requests.some(q => q.get('op') === 'source'));
assert.throws(()=>parseTapCsv('message\n',400,['source_id']));
console.log('Gaia catalogue selection, coverage, astrometry and exact identifiers passed');
