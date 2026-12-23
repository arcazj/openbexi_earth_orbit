// Only the bridge or configured HTTPS Worker can unwrap a saved provider key.
// Bind the ciphertext to both origins, the provider and the format version.
const bytes=str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0));
const encoder=new TextEncoder();
export async function vault(env,request,provider){
    const secret=env.loopback?env.localVaultKey?.():env.AI_VAULT_KEY;
    if(!secret)return null;
    const raw=bytes(secret);
    if(raw.length!==32)throw Error('Invalid vault configuration');
    const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
    const additionalData=encoder.encode(JSON.stringify(['learning-v1',request.headers.get('origin'),new URL(request.url).origin,provider]));
    return {
        async seal(value){
            const iv=crypto.getRandomValues(new Uint8Array(12));
            const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,encoder.encode(value));
            return btoa(String.fromCharCode(...iv,...new Uint8Array(encrypted)));
        },
        async open(token){
            const data=bytes(token);
            const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData},key,data.slice(12));
            return new TextDecoder().decode(clear);
        }
    };
}
