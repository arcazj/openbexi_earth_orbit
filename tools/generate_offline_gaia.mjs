// Fetch only missing snapshot assets. Rebuild the standalone HTML after refreshing them.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { andromedaTiles, fixedFields, offlineTiles, pinwheelField } from '../js/savedSkyFields.mjs';
import { surveyCutoutUrl } from '../js/skySurvey.js';
import { gaiaSource, parseTapCsv } from '../js/gaiaCatalog.js';

const root = new URL('../',import.meta.url);
const cache = new URL('artifacts/standalone-gaia-queries/',root);
const output = new URL('data/standalone/',root);
for (const dir of [cache,output,new URL('textures/offline-sky/',root)]) await fs.mkdir(dir,{recursive:true});

async function download(url, decode, attempts = 3, timeout = 40000) {
    for (let attempt=0; ; attempt++) {
        try {
            const res = await fetch(url,{signal:AbortSignal.timeout(timeout)});
            if (!res.ok) throw Error('HTTP '+res.status);
            return await decode(res);
        } catch (err) {
            if (attempt+1 >= attempts) throw Error(url+' '+err.message);
            await delay(1500*(attempt+1));
        }
    }
}

async function each(items, workers, task) {
    const iter = items.values();
    const failures = [];
    await Promise.all(Array.from({length:workers}, async () => {
        for (const item of iter) {
            try { await task(item); }
            catch (error) { failures.push(error); console.error(error.message); }
        }
    }));
    if (failures.length) throw new AggregateError(failures,'Incomplete offline snapshot');
}

async function save(file, data) {
    const tmp = new URL(file.href+'.part');
    await fs.writeFile(tmp,data);
    await fs.rename(tmp,file);
}

if (process.argv.includes('images')) {
    await each(offlineTiles,3,async p => {
        const file = new URL('textures/'+p.file,root);
        if (existsSync(file)) return;
        const data = await download(surveyCutoutUrl(p),async res => {
            const bytes = Buffer.from(await res.arrayBuffer());
            if (bytes.length<4 || bytes.readUInt16BE()!==0xffd8 || bytes.readUInt16BE(bytes.length-2)!==0xffd9) throw Error('Invalid JPEG');
            return bytes;
        });
        await save(file,data);
        console.log(p.file);
    });
}

if (process.argv.includes('stars')) {
    const columns = ['Source','RA_ICRS','DE_ICRS','Gmag','Plx','e_Plx','RUWE'];
    const schema = ['source_id','ra','dec','phot_g_mean_mag','parallax','parallax_error','ruwe'];
    function record(cells) {
        if (cells.length!==schema.length || !gaiaSource(Object.fromEntries(schema.map((key,i)=>[key,cells[i]])),'dr3')) throw Error('Invalid Gaia row');
        return [cells[0],...cells.slice(1).map(v=>v && Number.isFinite(Number(v)) ? Number(v) : null)];
    }
    async function fetchRows(field,radius,mag,limit) {
        const args = new URLSearchParams({'-source':'I/355/gaiadr3','-out':columns.join(','),'-c':field.ra+' '+field.dec,
            '-c.rd':radius,'Gmag':'<='+mag,'-sort':'Gmag','-out.max':limit});
        try {
            return await download('https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?'+args,async res => {
                const lines=(await res.text()).split(/\r?\n/);
                const start=lines.findIndex(line => line.trim()===columns.join('\t'));
                if (lines.some(l=>/^#(?:ERROR|INFO\s+Error)/i.test(l)) || start<0 || !lines[start+2]?.startsWith('---')) throw Error('Invalid VizieR table');
                const rows = lines.slice(start+3).filter(l=>l.trim() && !l.startsWith('#')).map(line=>record(line.split('\t').map(v=>v.trim())));
                if (rows.length>limit) throw Error('VizieR field exceeds the row limit');
                return rows;
            },1,15000);
        } catch {
            const query = `SELECT TOP ${limit} ${schema.join(',')} FROM gaia.dr3lite WHERE 1=CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',${field.ra},${field.dec},${radius})) AND phot_g_mean_mag<=${mag}`;
            const params = new URLSearchParams({REQUEST:'doQuery',LANG:'ADQL',FORMAT:'csv',QUERY:query,MAXREC:limit});
            return download('https://dc.g-vo.org/tap/sync?'+params,async res =>
                parseTapCsv(await res.text(),limit,schema).map(row=>record(schema.map(key=>row[key]))));
        }
    }
    const snapshot = new URL('gaia-dr3-fields.json',output);
    const existing = existsSync(snapshot) ? JSON.parse(await fs.readFile(snapshot,'utf8')) : [];
    const fieldKey = field => [field.ra,field.dec,field.radius ?? .45].join(',');
    const byPosition = new Map(existing.map(field=>[fieldKey(field),field]));
    // A 5.2-degree cone includes all four corners of each Andromeda plate.
    const areas = [...fixedFields.map(({ra,dec})=>({ra,dec})), ...andromedaTiles.map(({ra,dec})=>({ra,dec,radius:5.2})),
        {ra:pinwheelField.ra,dec:pinwheelField.dec,radius:2.6,magnitude:13}];
    const fields = areas.map(field => byPosition.get(fieldKey(field)) ?? field);
    await each(fields,3,async field => {
        if (Array.isArray(field.rows)) return;
        const records = new Map();
        const samples = field.radius ? [[field.radius,field.magnitude ?? 11,6000]] : [[.45,14,600],[.045,19,300]];
        for (const [radius,mag,limit] of samples) {
            const file = new URL(`${field.ra}_${field.dec}_${radius}.json`,cache);
            if (!existsSync(file)) {
                const rows = await fetchRows(field,radius,mag,limit);
                await save(file,JSON.stringify(rows));
            }
            for (const row of JSON.parse(await fs.readFile(file,'utf8'))) records.set(row[0],row);
        }
        field.rows=[...records.values()];
        console.log(field.ra,field.dec,field.rows.length);
    });
    await save(snapshot,JSON.stringify(fields)+'\n');
}
