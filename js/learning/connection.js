import {marker,saveConnection,savedConnection,forgetConnection} from './savedConnection.js';
import {publicEndpoint,sponsoredAccess,approvedEndpoint} from './config.js';
import {browserModel,askDevice} from './device.js';

const failures={
    auth:'The key or access code was rejected. Reconnect with a valid credential.',
    access:'The provider denied access. Check the project permissions or choose another model.',
    model:'This model is unavailable to your account. Select a different model in Settings.',
    options:'This model rejected a response setting. Select another text model in Settings.',
    quota:'Provider quota exhausted. Check billing or use the offline guide.',
    rate:'Request limit reached. Wait a minute and try again.',
    timeout:'The request timed out. Try a shorter question or another model.',
    incomplete:'The model reached its output limit. Ask for a shorter answer or choose another model.',
    declined:'The provider declined this question. Try rephrasing it.',
    empty:'The model returned no usable text. Retry or select another model.',
    context:'Too much context. Clear the conversation or shorten the question.',
    request:'The provider rejected this request. Shorten the question or select another model.',
    provider:'The provider did not respond properly. Try again shortly.',
    origin:'The service blocked this site. Check the allowed origins.',
    unavailable:'AI service unavailable. Try again or use the offline guide.'
};
const codes={400:'request',401:'auth',403:'origin',413:'context',429:'rate',502:'provider',503:'unavailable',504:'timeout'};
export function mountConnection($,resetChat) {
    const local=['127.0.0.1','localhost'].includes(location.hostname);
    const endpoint=local?'http://127.0.0.1:8787/ai':approvedEndpoint(publicEndpoint);
    const api=browserModel();
    const providers=endpoint?{
        openai:['OpenAI','https://platform.openai.com/api-keys'],
        anthropic:['Anthropic','https://console.anthropic.com/settings/keys'],
        gemini:['Google Gemini','https://aistudio.google.com/apikey']
    }:{};
    if(local)providers.llamacpp=['llama.cpp on this device'];
    if(local)providers.ollama=['Ollama on this device'];
    if(endpoint&&!local&&sponsoredAccess)providers.sponsored=['Sponsored access'];
    if(api)providers.device=['In this browser'];
    $('connection').innerHTML=`
      <p id="unavailable">This browser has no built-in AI available. Use the offline guide and 3D lessons.</p>
      <div id="settings" hidden>
        <label for="service">Provider</label><select id="service"></select>
        <div id="credentials">
          <small id="consent"></small>
          <label for="secret" id="tokenLabel">Personal API key</label>
          <input id="secret" type="password" spellcheck="false" autocomplete="off" maxlength="512">
          <small><a target="_blank" rel="noreferrer" id="keyHelp">Provider keys ↗</a></small>
          <label id="rememberLabel"><input type="checkbox" id="remember" checked> Reconnect automatically on this device</label>
          <button id="connect">Connect</button>
        </div>
        <div id="connected" hidden>
          <label for="model">Model</label><select id="model"></select>
          <small id="privacy"></small>
          <div class="actions"><button id="disconnect">Disconnect</button>
          <button id="changeKey">Change API key</button></div>
        </div>
        <div class="actions"><button id="reconnect" hidden>Reconnect</button>
          <button id="forget" hidden>Forget credentials</button></div>
        <small id="savedInfo"></small>
      </div>`;
    const service=$('service'),secret=$('secret'),model=$('model');
    service.replaceChildren(...Object.entries(providers).map(([id,[name]])=>new Option(name,id)));
    let credential='',grant='',connected=false,pending,session,availability,replies=0;
    let saved=null,busy=false,revision=0,writes=Promise.resolve();
    const device=()=>service.value==='device';
    const personal=()=>!!providers[service.value]?.[1];
    const metered=()=>personal()||service.value==='sponsored';
    const canSave=()=>personal()||['llamacpp','ollama'].includes(service.value);
    function status(text,mode='offline',code=''){
        $('state').dataset.reason=code;
        $('state').textContent=text;
        $('state').dataset.status=mode;
        const badge=$('connectionStatus');
        badge.dataset.status=mode;
        badge.textContent=({connected:'Connected',ready:'Ready',connecting:'Connecting',pending:'Thinking',error:'Check AI'})[mode]||'Disconnected';
        $('state').dataset.good=String(mode==='connected');
    }
    function report(progress){
        if(!connected)status('Disconnected · '+(progress||'Offline guide ready'));
        else if(progress)status(model.value+' · '+progress,'pending');
        else if(!replies)status(model.value+' · Ready to ask. Awaiting first reply.','ready');
        else status('Connected · '+model.value+' · '+replies+(replies===1?' reply received':' replies received'),'connected');
    }
    function display(){
        const choice=providers[service.value];
        $('unavailable').hidden=!!choice;
        $('settings').hidden=!choice;
        $('ask').textContent=connected?'Ask AI':'Ask guide';
        $('providerTitle').textContent=connected?choice[0]+' · Settings':'Connect an AI model';
        service.disabled=busy||connected;
        $('credentials').hidden=connected||busy;
        $('connected').hidden=!connected;
        $('forget').hidden=!saved||busy;
        $('changeKey').hidden=!personal();
        $('reconnect').hidden=!saved||connected||busy||saved.provider!==service.value;
        $('rememberLabel').hidden=!canSave();
        if(busy)status('Connecting · Checking available models…','connecting');
        else report();
        if(!choice)return;
        $('tokenLabel').textContent=service.value==='sponsored'?'Access code':'Personal API key';
        secret.hidden=secret.disabled=$('tokenLabel').hidden=!metered();
        $('keyHelp').href=choice[1]||'';
        $('keyHelp').hidden=!choice[1];
        const download=device()&&availability==='downloadable';
        $('connect').disabled=busy||(device()&&!availability);
        $('connect').textContent=download?'Download model and connect':'Connect';
        $('consent').textContent=device()?'Runs in this browser. No key or provider charges.'+
            (download?' The model download may be several GB.':''):
            !metered()?'Connect to installed models through the local bridge.':
            'Sends your '+(personal()?'key':'code')+' to '+new URL(endpoint).origin+' to list models. '+
            (personal()?'Provider charges may apply. Save only on a trusted device.':'Sponsored service limits apply.');
        $('privacy').textContent=device()?'Scene and recent questions stay in this browser.':
            'Ask AI shares the scene, question and up to three prior exchanges. '+(personal()?'Provider charges may apply.':'');
    }
    async function send(path,payload){
        const task=new AbortController();pending=task;
        const timeout=setTimeout(()=>task.abort('timeout'),device()&&path==='models'?600000:45000);
        try{
            if(device()){
                if(path==='models'){
                    session=await api.create({signal:task.signal});
                    if(task.signal.aborted){session.destroy();session=null;throw Error();}
                    return {models:['Browser AI']};
                }
                const current=session||await api.create({signal:task.signal});
                session=null;
                try{return await askDevice(current,payload,task.signal);}
                finally{current.destroy();}
            }
            // Older loopback adapters set JSON mode but omit the required format from the model input.
            if(local&&service.value==='openai'&&!grant&&path==='ask')
                payload={...payload,scene:{...payload.scene,format:'Return JSON with text and action.'}};
            const response=await fetch(endpoint+'/'+path,{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',
                referrerPolicy:'no-referrer',signal:task.signal,headers:{'Content-Type':'application/json'},
                body:JSON.stringify({provider:service.value,...(grant?{grant}:{credential}),...payload})});
            const data=await response.json().catch(()=>null);
            if(!response.ok||!data){
                const code=Object.hasOwn(failures,data?.code)?data.code:codes[response.status]||'empty';
                const message=local&&!data?.code&&[400,502].includes(response.status)
                    ?'Local bridge returned HTTP '+response.status+'. '+failures[code]:failures[code];
                throw Object.assign(Error(message),{status:response.status,code,usage:data?.usage});
            }
            return data;
        }catch(e){
            if(task.signal.reason==='timeout')throw Object.assign(Error(failures.timeout),{code:'timeout'});
            if(Object.hasOwn(failures,e.code))throw e;
            throw Object.assign(Error(local&&!device()?'Cannot reach the local AI bridge. Start npm run ai:local.':failures.unavailable),{code:'unavailable'});
        }finally{clearTimeout(timeout);if(pending===task)pending=null;}
    }
    function remember(entry){
        saved=entry;
        const id=revision;
        writes=writes.then(async()=>{
            if(entry)await saveConnection(entry);
            else await forgetConnection();
            if(id===revision)$('savedInfo').textContent=entry?'Saved on this device.':'Saved credentials removed.';
        }).catch(()=>{
            if(id===revision){
                $('savedInfo').textContent=entry?'Could not save this connection.':'Clear site data to complete removal.';
                if(entry){saved=null;display();}
            }
        });
        return writes;
    }
    function stop(){
        revision++;pending?.abort();session?.destroy();session=null;
        credential=grant=secret.value='';busy=connected=false;model.replaceChildren();
    }
    function disconnect(message, pause=true,failedAsk=false){
        stop();
        if(saved&&pause){
            try{localStorage.setItem(marker,'paused');}catch{}
            writes.then(()=>{if(saved&&!connected&&!busy)localStorage.setItem(marker,'paused');}).catch(()=>{});
        }
        if(!failedAsk)resetChat();
        display();report(message);
        $('savedInfo').textContent=saved?'Saved connection paused. Reconnect or forget it.':'';
    }
    async function connect(entry=null){
        if(busy||connected)return;
        if(entry)service.value=entry.provider;
        grant=entry?.grant||'';
        credential=entry?(local&&entry.legacyKey||''):secret.value.trim();secret.value='';
        if(!grant&&!credential&&metered()){report('Enter your key or access code.');return;}
        const id=++revision;
        const persist=canSave()&&(entry||$('remember').checked);
        busy=true;replies=0;display();
        try{
            const data=await send('models',{remember:!!persist&&!grant});
            if(id!==revision)return;
            if(!data.models?.length)throw Error('No chat models found.');
            model.replaceChildren(...data.models.map(name=>new Option(name,name)));
            const missing=entry&&!data.models.includes(entry.model);
            if(missing)model.prepend(new Option('Choose another model','',true,true));
            else if(entry)model.value=entry.model;
            if(personal()&&data.grant){grant=data.grant;credential='';}
            busy=false;connected=true;resetChat(true);display();
            if(persist&&(!personal()||grant||local)){
                const next={provider:service.value,model:missing?entry.model:model.value,grant,endpoint};
                if(local&&personal()&&!grant)next.legacyKey=credential;
                if(!entry||entry.model!==next.model||entry.grant!==grant)await remember(next);
                else localStorage.setItem(marker,'active');
                if(saved&&next.legacyKey)$('savedInfo').textContent='Encrypted in this browser. Reconnect after a bridge upgrade for additional protection.';
            }else{
                if(saved)await remember(null);
                $('savedInfo').textContent=persist?'Session only. Secure saving is unavailable on this service.':'';
            }
            if(id===revision){
                $('provider').open=!!missing;
                if(missing)status(failures.model,'error','model');
            }
        }catch(e){
            if(id!==revision)return;
            disconnect(e.message,e.status===401);
            $('state').dataset.reason=e.code||'models';
            $('provider').open=true;
        }
    }
    service.onchange=()=>{secret.value='';display();};
    $('disconnect').onclick=()=>disconnect();
    $('connect').onclick=()=>connect();
    $('reconnect').onclick=()=>connect(saved);
    $('changeKey').onclick=()=>{disconnect('Enter the replacement key.');secret.focus();};
    $('forget').onclick=async()=>{disconnect('',false);await remember(null);display();};
    model.onchange=()=>{
        if(!model.value){status(failures.model,'error','model');return;}
        replies=0;resetChat(true);display();
        if(saved)remember({...saved,model:model.value});
    };
    async function restore(){
        let flag;
        try{flag=localStorage.getItem(marker);}catch{return;}
        if(!flag)return;
        const id=++revision;
        busy=true;display();
        try{
            const entry=await savedConnection();
            if(id!==revision)return;
            busy=false;
            if(!entry||!Object.hasOwn(providers,entry.provider)||entry.endpoint!==endpoint){
                await remember(null);display();return;
            }
            saved=entry;service.value=entry.provider;
            if(flag==='active')await connect(entry);
            else{display();$('savedInfo').textContent='Saved connection paused.';}
        }catch{
            if(id!==revision)return;
            busy=false;display();report('Cannot restore this connection. Connect again.');
            $('forget').hidden=false;
        }
    }
    window.addEventListener('pagehide',stop);
    window.addEventListener('pageshow',e=>{if(e.persisted){resetChat();display();restore();}});
    window.addEventListener('storage',e=>{
        if((e.key===marker||e.key===null)&&e.newValue!=='active'){
            if(!e.newValue)saved=null;
            disconnect('Connection closed in another tab.',false);
        }
    });
    display();
    restore();
    if(api)Promise.resolve().then(()=>api.availability()).catch(()=>'unavailable').then(value=>{
        availability=value;
        if(!['available','downloadable','downloading'].includes(value))service.querySelector('option[value=device]')?.remove();
        if(!busy&&!connected)display();
    });
    return {
        get connected(){return connected;},
        cancelAsk(){if(connected&&pending){pending.abort();report();}},
        async ask(payload){
            if(!connected)throw Error('Connect first.');
            if(!model.value){$('provider').open=true;throw Error(failures.model);}
            report('Waiting for reply…');
            const request=send('ask',{...payload,model:model.value});
            const signal=pending?.signal;
            try{
                const result=await request;
                if(typeof result?.text!=='string'||!result.text.trim())throw Object.assign(Error(failures.empty),{code:'empty'});
                if(!signal?.aborted){replies++;report();}
                return result;
            }catch(error){
                if(connected&&!signal?.aborted&&error.status===401){
                    disconnect(error.message,true,true);
                    $('state').dataset.reason='auth';
                    $('provider').open=true;
                }else if(connected&&(!signal?.aborted||signal.reason==='timeout')){
                    status(model.value+' · '+error.message,'error',error.code);
                }
                throw error;
            }
        }
    };
}
