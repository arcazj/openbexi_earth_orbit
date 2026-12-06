// Rebuild bundled DSS2 Color images from their display WCS. Existing images are retained.
import { existsSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import catalogue from '../data/stars/sky-destinations.js';
import { destinationPreview, skyFaces, surveyCutoutUrl } from '../js/skySurvey.js';

const directory = new URL('../textures/dss-sky/',import.meta.url);
await mkdir(directory,{recursive:true});
const fields = [...skyFaces,...Object.values(catalogue).flat().map(destinationPreview).filter(Boolean)];
const pending = fields.values();

async function download() {
    for (const field of pending) {
        const path = new URL('../textures/'+field.file,import.meta.url);
        if (existsSync(path)) continue;
        const response = await fetch(surveyCutoutUrl(field),{signal:AbortSignal.timeout(90000)});
        if (!response.ok) throw Error(field.file+' HTTP '+response.status);
        const data = Buffer.from(await response.arrayBuffer());
        if (data.length < 4 || data.readUInt16BE(0) !== 0xffd8 || data.readUInt16BE(data.length-2) !== 0xffd9) {
            throw Error('Incomplete JPEG for '+field.file);
        }
        const temporary = new URL(path.href+'.part');
        await writeFile(temporary,data);
        await rename(temporary,path);
        console.log(field.file);
    }
}

await Promise.all([download(),download(),download()]);
