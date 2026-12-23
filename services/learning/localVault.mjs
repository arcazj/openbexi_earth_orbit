// The bridge keeps its encryption key outside the checkout and the served tree.
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';

function protect(data,opening){
    if(process.platform!=='win32')return data;
    const method=opening?'Unprotect':'Protect';
    const command=`
        $ErrorActionPreference='Stop'
        Add-Type -AssemblyName System.Security
        $data=[Convert]::FromBase64String([Console]::In.ReadToEnd())
        $result=[Security.Cryptography.ProtectedData]::${method}($data,$null,'CurrentUser')
        [Console]::Write([Convert]::ToBase64String($result))`;
    return execFileSync(join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),
        ['-NoProfile','-NonInteractive','-Command',command],
        {input:data,encoding:'utf8',windowsHide:true,timeout:10000,stdio:['pipe','pipe','ignore']}).trim();
}

let cached;
export function localVaultKey(){
    if(cached)return cached;
    const folder=join(homedir(),'.openbexi');
    const file=join(folder,process.platform==='win32'?'learning.dpapi':'learning.key');
    mkdirSync(folder,{recursive:true,mode:0o700});
    try{cached=protect(readFileSync(file,'utf8'),true);}
    catch(error){
        if(error.code!=='ENOENT')throw error;
        const key=randomBytes(32).toString('base64');
        writeFileSync(file,protect(key,false),{flag:'wx',mode:0o600});
        cached=key;
    }
    return cached;
}
