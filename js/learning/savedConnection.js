// Encrypt the entire record, including the credential for legacy loopback bridges.
// A non-extractable browser key protects the record. Same-origin code remains trusted.
export const marker='openbexi.learning.saved';
function record(action,value){
    return new Promise((resolve,reject)=>{
        const open=indexedDB.open('openbexi-learning',1);
        open.onupgradeneeded=()=>open.result.createObjectStore('settings');
        open.onerror=open.onblocked=()=>reject(Error('Storage unavailable'));
        open.onsuccess=()=>{
            const db=open.result;
            const tx=db.transaction('settings',action==='get'?'readonly':'readwrite');
            const store=tx.objectStore('settings');
            const request=action==='put'?store.put(value,'connection'):store[action]('connection');
            tx.oncomplete=()=>resolve(request.result);
            tx.onabort=()=>reject(tx.error);
            db.close();
        };
    });
}
export async function savedConnection(){
    const stored=await record('get');
    if(!stored)return null;
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:stored.iv},stored.key,stored.data);
    return JSON.parse(new TextDecoder().decode(bytes));
}
export async function saveConnection({provider,model,grant,endpoint,legacyKey}){
    if(legacyKey&&endpoint!=='http://127.0.0.1:8787/ai')throw Error('Local bridge only');
    const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const bytes=new TextEncoder().encode(JSON.stringify({provider,model,grant,endpoint,legacyKey}));
    const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes);
    await record('put',{key,iv,data});
    localStorage.setItem(marker,'active');
}
export async function forgetConnection(){
    localStorage.removeItem(marker);
    await record('delete');
}
