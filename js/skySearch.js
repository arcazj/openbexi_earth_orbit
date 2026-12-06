import catalogue from '../data/stars/sky-destinations.js';
import planets from '../data/stars/exoplanets.js';
import { DESTINATIONS, planetLink } from './gaiaCatalog.js';

const aliases = {
    M31:['NGC 224','Messier 31'], M33:['NGC 598'], M42:['NGC 1976','Great Orion Nebula'],
    M1:['NGC 1952'], M8:['NGC 6523'], M13:['NGC 6205'], M44:['NGC 2632','Praesepe'],
    M45:['Seven Sisters','Melotte 22'], M51:['NGC 5194'], M57:['NGC 6720'], M101:['NGC 5457'],
    'Alpha Cen C':['GJ 551','HIP 70890'], 'Sgr A*':['Sagittarius A*']
};
const types = {'Galaxies':'Galaxy','Stars':'Star','Nebulae':'Nebula','Star clusters':'Star cluster'};
const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/^messier\s*(?=\d)/,'m').replace(/[\s‐‑–’'-]/g,'');

export function skySearchIndex(stars, extras) {
    const entries = Object.entries(catalogue).flatMap(([group,rows]) => rows.map(obj => ({
        ...obj, type:types[group] || obj.name, aliases:[...(aliases[obj.id] || [])]
    })));
    const named = new Map(entries.map(obj => [normalize(obj.name),obj]));
    for (const star of stars) {
        if (!star.key.startsWith('hip:')) continue;
        const match = named.get(normalize(star.name));
        if (match) match.aliases.push(star.ident);
        else entries.push({id:star.ident,name:star.name,type:'Star',ra:star.ra,dec:star.dec,fov:1,source:star.catalogue});
    }
    for (const obj of [...DESTINATIONS,...extras]) {
        const match=entries.find(e=>e.id.toLowerCase()===obj.id || e.name.toLowerCase()===obj.id || e.name===obj.name);
        if (match) (match.aliases ??= []).push(obj.name,obj.id);
        else entries.push({...obj, type:obj.type || 'Sky field'});
    }
    const names=new Set(entries.map(obj=>normalize(obj.name)));
    for (const planet of planets) {
        if (names.has(normalize(planet.host))) continue;
        names.add(normalize(planet.host));
        entries.push({id:planet.host,name:planet.host,ra:planet.ra,dec:planet.dec,fov:planet.fov,
            type:'Exoplanet host star',source:'NASA Exoplanet Archive',recordUrl:planetLink(planet.host)});
    }
    return [...entries,...planets].map(obj => ({
        obj, terms:[obj.name,obj.id,...(obj.aliases || []),...(obj.host ? [obj.host] : [])].map(normalize)
    }));
}

function localMatches(index, query) {
    const key = normalize(query);
    if (!key) return [];
    const matches = [];
    for (const {obj,terms} of index) {
        const rank = terms.includes(key) ? 0 : terms.some(t=>t.startsWith(key)) ? 1 :
            terms.some(t=>t.includes(key)) ? 2 : normalize(obj.type).includes(key) ? 3 : 4;
        if (rank<4) matches.push({obj,rank});
    }
    return matches.sort((a,b)=>a.rank-b.rank || a.obj.name.localeCompare(b.obj.name)).slice(0,8);
}

export async function resolveSkyName(query, signal) {
    const url = 'https://cds.unistra.fr/cgi-bin/nph-sesame/-oxp/SNV?'+encodeURIComponent(query);
    const response = await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(10000)]),credentials:'omit'});
    if (!response.ok) throw Error('Name resolver unavailable');
    const xml = new DOMParser().parseFromString(await response.text(),'application/xml');
    const target = xml.querySelector('Sesame > Target');
    for (const resolver of target?.querySelectorAll('Resolver') || []) {
        const read = tag => resolver.querySelector(tag)?.textContent.trim();
        const ra = Number(read('jradeg') || NaN), dec = Number(read('jdedeg') || NaN);
        if (!(ra>=0 && ra<360 && Math.abs(dec)<=90)) continue;
        const name = (read('oname') || query).replace(/\s+/g,' ');
        const code = read('otype');
        const type = read('MType') ? 'Galaxy' : ({G:'Galaxy',ClG:'Galaxy cluster',OpC:'Open cluster',GlC:'Globular cluster',
            PN:'Planetary nebula',HII:'H II region',Pl:'Exoplanet','*':'Star'})[code] || code || 'Sky object';
        return {id:name,name,type,ra,dec,fov:1,source:'CDS Sesame',recordUrl:url};
    }
    if (target && /nothing found|no match/i.test(target.textContent)) return null;
    throw Error('Incomplete name resolver response');
}

export class SkySearch {
    constructor(index, live, findSaved, select) {
        this.index=index;
        this.live=live;
        this.findSaved=findSaved;
        this.select=select;
        this.input=document.getElementById('gaiaSearch');
        this.list=document.getElementById('gaiaMatches');
        this.status=document.getElementById('gaiaSearchStatus');
        this.retry=document.getElementById('gaiaSearchRetry');
        this.input.addEventListener('input',()=>this.search());
        this.input.addEventListener('focus',()=>{ if (this.input.value) this.search(); });
        this.input.addEventListener('keydown',event=>this.keydown(event));
        this.input.addEventListener('blur',event=>{ if (event.relatedTarget!==this.retry) this.dismiss(); });
        this.retry.addEventListener('mousedown',event=>event.preventDefault());
        this.retry.addEventListener('click',()=>{
            if (document.activeElement===this.input) this.search();
            else this.input.focus();
        });
        this.retry.addEventListener('blur',event=>{ if (event.relatedTarget!==this.input) this.dismiss(); });
        this.list.addEventListener('mousedown',event=>event.preventDefault());
        this.list.addEventListener('click',event=>{
            const option=event.target.closest('[role="option"]');
            if (option) this.choose(Number(option.dataset.index));
        });
    }

    dismiss(clear = false) {
        clearTimeout(this.timer);
        this.job?.abort();
        this.job=null;
        this.submitPending=false;
        this.results=[];
        this.active=-1;
        this.list.replaceChildren();
        this.list.hidden=true;
        this.input.setAttribute('aria-expanded','false');
        this.input.removeAttribute('aria-activedescendant');
        this.status.textContent='';
        this.retry.hidden=true;
        if (clear) this.input.value='';
    }

    search() {
        this.dismiss();
        const query=this.input.value.trim();
        if (!query) return;
        const local=localMatches(this.index,query);
        this.results=local.map(match=>match.obj);
        this.render();
        if (local[0]?.rank===0) return;
        const job=this.job=new AbortController();
        this.status.textContent=this.live() ? 'Looking up the name…' : '';
        this.timer=setTimeout(async ()=>{
            try {
                let saved;
                try { saved=await this.findSaved(query,job.signal); }
                catch (error) { if (!this.live()) throw error; }
                job.signal.throwIfAborted();
                let found=saved || (this.live() && await resolveSkyName(query,job.signal));
                if (job.signal.aborted) return;
                // A newly resolved alias can identify a destination with a saved field size and details.
                if (found && !saved) {
                    const id=normalize(found.id);
                    found=this.index.find(({obj})=>normalize(obj.id)===id || normalize(obj.name)===id)?.obj || found;
                }
                if (found && !this.results.some(obj=>normalize(obj.id)===normalize(found.id))) {
                    this.results.unshift(found);
                    if (this.active>=0) this.active++;
                }
                this.render();
                this.status.textContent=this.results.length ? '' : this.live() ? 'No matches found.' : 'No matches in the offline catalogue.';
                if (this.submitPending && this.results.length) this.choose(0);
            } catch {
                if (!job.signal.aborted) {
                    this.status.textContent=this.live() ? 'Online name lookup unavailable.' : 'Saved catalogue unavailable.';
                    this.retry.hidden=false;
                }
            } finally {
                if (this.job===job) this.job=null;
            }
        },this.live() ? 350 : 0);
    }

    render() {
        this.list.replaceChildren(...this.results.map((obj,i)=>{
            const li=document.createElement('li');
            li.id='gaiaMatch-'+i;
            li.dataset.index=i;
            li.setAttribute('role','option');
            li.setAttribute('aria-selected',String(i===this.active));
            li.textContent=[obj.name,obj.type,obj.host || (obj.id!==obj.name ? obj.id : '')].filter(Boolean).join(' · ');
            return li;
        }));
        this.list.hidden=!this.results.length;
        this.input.setAttribute('aria-expanded',String(!this.list.hidden));
        if (this.active>=0) {
            const node=this.list.children[this.active];
            this.input.setAttribute('aria-activedescendant',node.id);
            node.scrollIntoView({block:'nearest'});
        }
    }

    choose(index) {
        const obj=this.results[index];
        if (!obj) return;
        this.dismiss();
        this.select(obj);
        this.input.value=obj.name;
    }

    keydown(event) {
        if (event.key==='Escape') {
            if (this.list.hidden && !this.job && this.retry.hidden) return;
            event.preventDefault();
            this.dismiss();
        } else if (event.key==='ArrowDown' || event.key==='ArrowUp') {
            event.preventDefault();
            if (!this.results.length) this.search();
            if (!this.results.length) return;
            const n=this.results.length;
            this.active=event.key==='ArrowDown' ? (this.active+1)%n : this.active<=0 ? n-1 : this.active-1;
            this.render();
        } else if (event.key==='Enter') {
            event.preventDefault();
            if (this.job && this.active<0) this.submitPending=true;
            else if (this.results.length) this.choose(Math.max(0,this.active));
        }
    }
}
