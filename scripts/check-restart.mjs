import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fixture,sandboxEnv} from './test-database.mjs';

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const directory=await mkdtemp(join(tmpdir(),'jdo-herstart-'));
const socket=createServer();socket.listen(0,'127.0.0.1');await once(socket,'listening');
const port=socket.address().port;await new Promise(resolve=>socket.close(resolve));
const origin='http://127.0.0.1:'+port;
let fx,server;
async function start(){
  fx=await fixture(directory);
  server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','0.0.0.0'],{
    env:{...process.env,...sandboxEnv(fx.url),PORT:String(port),APP_ORIGIN:origin,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1'},stdio:['ignore','pipe','pipe']});
  let log='';for(const stream of [server.stdout,server.stderr])stream.on('data',s=>{log=(log+s).slice(-3000);});
  for(let i=0;i<160;i++){
    if(server.exitCode!==null)throw Error(log);
    try{if((await fetch(origin+'/api/health')).ok)return;}catch{}
    await sleep(100);
  }
  throw Error('Productieserver niet gereed. '+log);
}
async function stop(){
  if(server && server.exitCode===null && server.signalCode===null){const end=once(server,'exit');server.kill('SIGTERM');await end;}
  server=undefined;if(fx){await fx.close();fx=undefined;}
}
function session(scope){
  const cookies=new Map();
  return async (body)=>{
    const headers={origin,'Content-Type':'application/json',cookie:[...cookies].map(([k,v])=>k+'='+v).join('; ')};
    const res=await fetch(origin+'/api/work?scope='+scope,body?{method:'POST',headers,body:JSON.stringify({scope,key:crypto.randomUUID(),...body})}:{headers});
    for(const value of res.headers.getSetCookie()){const pair=value.split(';')[0].split('=');cookies.set(pair[0],pair[1]);}
    const data=await res.json();assert.equal(res.status,200,JSON.stringify(data));return data;
  };
}
try {
  await start();
  assert.match(await (await fetch(origin)).text(),/JDO Academy/i);
  assert.equal((await fetch(origin+'/api/work?scope=staff')).status,401);
  for(const asset of ['/deel2-export.html','/favicon.svg','/fonts/inter-normal-400.ttf']){
    assert.equal((await fetch(origin+asset)).status,200,asset);
  }
  const visitor=session('visitor'),staff=session('staff');
  await visitor();const id=(await visitor({action:'init'})).active;
  await staff({action:'login',email:'beheerder@example.org',password:'fixture'});
  const config=await staff();
  await staff({action:'settings',version:config.version,settings:{...config.settings,model:'gpt-4.1-nano',delay:0}});
  await visitor({action:'send',id,text:'Hoe plan ik een voorbeeldafspraak?'});
  await staff({action:'take',id});await staff({action:'note',id,text:'Bewaarde testnotitie',previous:''});
  await staff({action:'reply',id,text:'Antwoord van de testmedewerker'});await staff({action:'task',id,done:true});
  const before=await staff();
  await stop();await start();
  const after=await staff();
  assert.deepEqual(after.conversations,before.conversations);assert.deepEqual(after.kb,before.kb);
  assert.deepEqual(after.settings,before.settings);assert.equal(after.conversations[0].note,'Bewaarde testnotitie');
  assert.equal(after.conversations[0].taskDone,true);assert.equal((await visitor()).conversations[0].note,'');
  assert.equal((await visitor()).conversations[0].messages.at(-1).text,'Antwoord van de testmedewerker');
  if(process.argv.includes('--browser')){
    const browser=spawn(process.env.PYTHON_BIN||'python3',['scripts/check-browser.py',origin],{stdio:'inherit'});
    const [code]=await once(browser,'exit');assert.equal(code,0,'Chromium-proef mislukt');
  }
  console.log('Geslaagd: twee onafhankelijke productieservers en een heropende PostgreSQL-database behouden kennisbank, model, gesprek, notitie, medewerkerantwoord en taak. Bezoekers- en medewerkerstoegang opnieuw gecontroleerd.');
} finally {await stop();await rm(directory,{recursive:true,force:true});}

