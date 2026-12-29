import {spawn} from 'node:child_process';import {resolve,join} from 'node:path';import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
const install=process.argv[2];if(!install)throw new Error('Pass installed DSH directory');
const root=process.cwd(),home=resolve('.artifacts/distribution-qa-home-20261107'),store=resolve('.artifacts/distribution-qa-store-20261107'),output=resolve('.artifacts/distribution-smoke.json');
const exe=join(install,'DeepSeek Harness.exe'),cli=join(install,'resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js');
const env={...process.env,ELECTRON_RUN_AS_NODE:'1',DSH_HOME:home,EARNINGS_DISTRIBUTION_RESULT:output,EARNINGS_DISTRIBUTION_PACKAGE:join(home,'profiles/web/node_modules/dsh-plugin-earnings-tracking')};
await mkdir(home,{recursive:true});
const launch=args=>spawn(exe,['--expose-internals',cli,...args],{env,cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']});
const run=args=>new Promise((ok,no)=>{const p=launch(args);let out='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>out+=b);p.on('error',no);p.on('exit',code=>code?no(new Error(out)):ok(out));});
if((await run(['--version'])).trim()!=='0.2.1-rc.3')throw new Error('Unverified host version');
const audit=JSON.parse(await readFile('.artifacts/distribution-audit.json','utf8'));
if(!process.argv.includes('--skip-install')){const log=await run(['plugin','--profile','web','add',audit.package,'--offline','--ignore-scripts','--store-dir',store]);await writeFile('.artifacts/distribution-install.log',log);console.log('Offline install in isolated web profile succeeded.');}
await rm(output,{force:true});
const host=launch(['web','--patch',resolve('tests/fixtures/distribution.patch.yml'),'--no-open','--port','0']);let logs='';host.stdout.on('data',b=>logs+=b);host.stderr.on('data',b=>logs+=b);
let exitCode=null;host.on('exit',code=>{exitCode=code??-1;});
try{let result;for(let i=0;i<180;i++){try{result=JSON.parse(await readFile(output,'utf8'));break;}catch{}if(exitCode!==null)throw new Error('Host exited: '+exitCode);await new Promise(r=>setTimeout(r,500));}if(!result)throw new Error('Host probe timed out');console.log(JSON.stringify(result,null,2));if(!result.ok)throw new Error('Smoke check failed');}
finally{host.kill();await writeFile('.artifacts/distribution-host.log',logs.replace(/([?&]token=)[^\s\u001b]+/g,'$1[redacted]'));}
