import http from 'node:http';
import {handle} from './worker.mjs';
import {localVaultKey} from './localVault.mjs';

let windowStart=Date.now(),count=0;
const env={
    ALLOWED_ORIGINS:process.env.LEARNING_ORIGINS||'http://127.0.0.1:8000,http://localhost:8000,http://127.0.0.1:4173',
    loopback:true,localVaultKey,AI_PRICES_USD_PER_MILLION:process.env.AI_PRICES_USD_PER_MILLION,
    RATE:{limit(){
        if(Date.now()-windowStart>=60000){windowStart=Date.now();count=0;}
        return {success:++count<=20};
    }}
};
http.createServer(async(req,res)=>{
    try{
        const request=new Request(new URL(req.url,'http://127.0.0.1:8787'),{
            method:req.method,headers:req.headers,duplex:'half',body:req.method==='POST'?req:undefined});
        const response=await handle(request,env);
        res.writeHead(response.status,Object.fromEntries(response.headers));
        res.end(new Uint8Array(await response.arrayBuffer()));
    }catch{res.writeHead(400).end();}
}).listen(8787,'127.0.0.1',()=>console.log('Local learning bridge on http://127.0.0.1:8787/ai'));
