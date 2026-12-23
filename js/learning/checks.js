// Explicit loopback diagnostic. Runs the normal form and viewer, with no access to credentials.
export function installChecks($,current){
    const box=document.createElement('section');
    box.innerHTML=`<strong>OpenAI connection test</strong>
        <p>Uses the selected OpenAI model. Provider charges apply. Keep this tab open.</p>
        <button type="button" class="primary" disabled>Checking bridge…</button>
        <button type="button" hidden>Stop checks</button>
        <p role="status" style="white-space:pre-line"></p>`;
    $('state').after(box);
    const [start,stop]=box.querySelectorAll('button'),output=box.querySelector('[role=status]');
    let stopped,limit=0;
    async function checkBridge(){
        start.disabled=true;
        output.textContent='Checking local bridge…';
        limit=0;
        try{
            const status=await fetch('http://127.0.0.1:8787/ai/status',{cache:'no-store',credentials:'omit',
                redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5000)});
            if(status.ok&&(await status.json()).service==='openbexi-learning')limit=7;
            else if(status.status===404)limit=1;
            output.textContent=limit===7?'Bridge ready. Run live checks sends up to seven questions.':
                limit===1?'No bridge status report. Test one MEV-1 question. Usage may be unavailable.':
                'Service check failed on port 8787.';
        }catch{
            output.textContent='Cannot reach the bridge on port 8787. Run npm run ai:local in the project and recheck.';
        }
        output.style.color=limit===7?'#82efaf':'#ffcb76';
        start.textContent=limit===7?'Run live checks':limit?'Test one reply':'Recheck bridge';
        start.disabled=false;
        return limit;
    }
    void checkBridge();
    stop.onclick=()=>{stopped=true;stop.textContent='Stopping after this request…';};
    const pause=()=>new Promise(resolve=>setTimeout(resolve,300));
    async function wait(check){
        const end=Date.now()+90000;
        while(!check()){
            if(stopped||Date.now()>end)return false;
            await pause();
        }
        return !stopped;
    }
    const submit=text=>{
        $('question').value=text;
        $('question').dispatchEvent(new Event('input'));
        $('ask').click();
    };
    const checks=[
        ['Chandra','How does an X-ray telescope focus?'],
        ['MEV-1','How does MEV-1 provide station keeping?'],
        ['MEV-2','Which client did MEV-2 dock with in April 2021?'],
        ['Moon','How far away is the Moon?'],
        ['ISS','Why do astronauts float on the ISS?'],
        ['Starlink V3','How do the solar arrays power Starlink V3?'],
        ['Hubble','What happens to Hubble’s power supply in Earth’s shadow?']
    ];
    start.onclick=async()=>{
        if(!limit){await checkBridge();return;}
        const model=$('model')?.value;
        const valid=()=>model&&$('model')?.value===model&&$('service')?.value==='openai'&&$('ask').textContent==='Ask AI';
        if(!valid()||$('ask').disabled){
            output.textContent='Wait for the scene and connect an OpenAI model before testing.';return;
        }
        if($('question').value.trim()){
            output.textContent='Send or clear your draft question before testing.';return;
        }
        // A capability change must never turn a single click into a larger batch.
        const count=limit;
        if(await checkBridge()!==count)return;
        if(!valid()||$('ask').disabled||$('question').value.trim()){
            output.textContent='The model or question changed. Review the settings before starting.';return;
        }
        start.disabled=true;stopped=false;stop.hidden=false;
        output.style.color='';
        let tokens=0,completed=0;
        try{
            output.textContent=model;
            for(const [name,question] of count===1?[checks[1]]:checks){
                if(stopped||!valid()||tokens>7500)break;
                const matches=()=>current()?.name?.toLowerCase().includes(name.toLowerCase());
                if(!matches()){
                    submit('Show me '+name);
                    if(!await wait(()=>matches()&&!$('ask').disabled)){
                        output.textContent+='\nCould not confirm '+name+'.';break;
                    }
                }
                if(!valid()||stopped)break;
                output.textContent+='\n'+name+' … ';
                submit(question);
                if(!await wait(()=>!$('ask').disabled))break;
                const usage=Number($('usage').dataset.tokens);
                if(Number.isSafeInteger(usage))tokens+=usage;
                if(!matches()||!$('byline').textContent.startsWith('AI response')||!$('explanation').textContent.trim()){
                    output.textContent+='failed. '+$('state').textContent;break;
                }
                completed++;
                output.textContent+=usage?usage+' tokens':'reply received, usage missing';
                if(!usage)break;
            }
        }catch{output.textContent+='\nCould not complete checks. Check the local service.';}
        finally{
            output.textContent+='\n'+completed+' of '+count+(count===1?' reply':' replies')+(tokens?' · '+tokens+' reported tokens':'');
            stop.hidden=true;stop.textContent='Stop checks';start.disabled=false;
            box.scrollIntoView({block:'nearest'});
        }
    };
}
