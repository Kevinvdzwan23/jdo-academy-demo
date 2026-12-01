import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fixture,sandboxEnv} from './test-database.mjs';
import {GET,POST} from '../app/api/work/route.ts';
import {defaults} from '../lib/settings.ts';
import {knowledge,createConversation,message} from '../lib/demo.ts';
import {redact,proposal,categories} from '../lib/knowledge.ts';
import {modelAnswer} from '../lib/server/openai.ts';

test('Centrale API met werkelijke PostgreSQL-tabellen en transacties',async t=>{
 const fx=await fixture();t.after(()=>fx.close());Object.assign(process.env,sandboxEnv(fx.url));
 const origin=process.env.APP_ORIGIN;
 const make=()=>({cookies:{},scope:'visitor'});
 async function call(user,b,upload=false,otherOrigin=origin){
  const headers={'Content-Type':'application/json',origin:otherOrigin,cookie:Object.entries(user.cookies).map(([k,v])=>k+'='+v).join('; ')};
  const url=origin+'/api/work?scope='+user.scope+(upload?'&import=1':'');
  const r=b?await POST(new Request(url,{method:'POST',headers,body:JSON.stringify({scope:user.scope,key:crypto.randomUUID(),...b})})):await GET(new Request(url,{headers}));
  for(const v of r.headers.getSetCookie()){const [name,value]=v.split(';')[0].split('=');user.cookies[name]=value;}
  return {status:r.status,body:await r.json()};
 }
 async function ok(user,b,upload=false){const r=await call(user,b,upload);assert.equal(r.status,200,JSON.stringify(r.body));return r.body;}
 const visitor=make(),other=make(),agent=make(),boss=make();
 const login=async(u,role)=>{u.scope='staff';return call(u,{action:'login',email:role+'@example.org',password:'fixture'});};
 let id,otherId,entry;
 await t.test('SQL-installatie is herhaalbaar; seeds bevatten alle 18 items en de oorspronkelijke statussen',async()=>{
  for(const f of ['01-schema','02-seed'])await fx.db.exec(await readFile(new URL('../supabase/'+f+'.sql',import.meta.url),'utf8'));
  const grant=await readFile(new URL('../supabase/03-medewerker.sql',import.meta.url),'utf8');
  await assert.rejects(fx.db.exec(grant),/Geen account/);
  await fx.db.exec(grant.replace('vul-hier-je-eigen-mailadres-in','beheerder@example.org').replace("'Kevin'","'Test beheerder'"));
  const rows=(await fx.db.query('select item from jdo.knowledge order by id')).rows.map(r=>r.item);
  assert.deepEqual(rows,[...knowledge].sort((a,b)=>a.id<b.id?-1:1));
  const rights=(await fx.db.query("select has_schema_privilege('anon','jdo','usage') public_schema,has_function_privilege('authenticated','public.jdo_catalog(boolean)','execute') direct_rpc,(select bool_and(relrowsecurity) from pg_class where relnamespace='jdo'::regnamespace and relkind='r') rls")).rows[0];
  assert.deepEqual(rights,{public_schema:false,direct_rpc:false,rls:true});
 });
 await t.test('Medewerkerslogin en bevoegdheden; bezoekers hebben alleen hun eigen sessie',async()=>{
  assert.equal((await call({...make(),scope:'staff'})).status,401);
  assert.equal((await login(make(),'guest')).status,403);
  assert.equal((await login(agent,'agent')).status,200);assert.equal((await login(boss,'beheerder')).status,200);
  assert.equal((await ok(boss)).staff.role,'beheerder');
  assert.equal((await call(agent,{action:'settings',version:1,settings:defaults})).status,403);
  assert.equal((await call(boss,{action:'ai',enabled:true,version:1},false,'https://example.org')).status,403);
  await ok(visitor);await ok(other);
  id=(await ok(visitor,{action:'init'})).active;otherId=(await ok(other,{action:'init'})).active;assert.notEqual(id,otherId);
  assert.deepEqual((await ok(visitor)).conversations.map(c=>c.id),[id]);
  assert.equal((await call(other,{action:'send',id,text:'Hoi'})).status,404);
  assert.equal((await call(visitor,{action:'take',id})).status,403);
  assert.equal((await ok(visitor)).kb.length,0);
 });
 await t.test('Centrale instellingen, vaste regels, transacties, WhatsApp, boeking en feedback',async()=>{
  const s=await ok(boss);await ok(boss,{action:'settings',version:s.version,settings:{...s.settings,delay:0,model:'gpt-4.1-nano'}});
  assert.equal((await ok(other)).settings.delay,0);
  assert.equal((await call(boss,{action:'settings',version:s.version,settings:s.settings})).status,409);
  const key=crypto.randomUUID();for(let i=0;i<2;i++)await ok(visitor,{action:'send',key,id,text:'Hoe plan ik een voorbeeldafspraak?'});
  let c=(await ok(visitor)).conversations[0];assert.equal(c.messages.filter(m=>m.id===key).length,1);assert.match(c.messages.at(-1).text,/voorbeeldmoment/);
  await ok(visitor,{action:'vote',id,messageId:c.messages.at(-1).id,feedback:'up'});
  await ok(visitor,{action:'channel',id,channel:'whatsapp'});await ok(visitor,{action:'book',id,slot:'Dinsdag · 10:00',name:'Eva',email:'eva@example.org'});
  c=(await ok(visitor)).conversations[0];assert.equal(c.channel,'whatsapp');assert.equal(c.stage,'Advies gepland');assert.ok(c.messages.some(m=>m.feedback==='up'));
  const demo=(await ok(boss,{action:'init',id:crypto.randomUUID(),scenario:'nieuw'})).active;
  await ok(boss,{action:'follow',id:demo});assert.equal((await ok(boss)).conversations.find(x=>x.id===demo).followedUp,true);
  assert.equal((await call(boss,{action:'send',id,text:'Klanttekst'})).status,403);
 });
 await t.test('Overname, notities, taken, concept uit een medewerkersantwoord en publicatie',async()=>{
  await ok(visitor,{action:'send',id,text:'Hoe open ik de testkluis?'});await ok(visitor,{action:'handoff',id});await ok(agent,{action:'take',id});
  await ok(agent,{action:'note',id,previous:'',text:'Interne notitie'});await ok(agent,{action:'task',id,done:true});
  assert.equal((await call(agent,{action:'note',id,previous:'',text:'Oude versie'})).status,409);
  await ok(agent,{action:'reply',id,text:'Hoi Eva, de fictieve testkluis opent met de testkaart.'});
  let c=(await ok(agent)).conversations.find(x=>x.id===id);
  entry=proposal(c,c.messages.at(-1).id);assert.doesNotMatch(entry.body,/Eva/);entry.body='De fictieve testkluis opent met de testkaart.';entry.source='Gecontroleerde testbron';entry.keywords=['testkluis'];
  let cat=await ok(agent);await ok(agent,{action:'draft',version:cat.version,item:entry});
  await ok(other,{action:'send',id:otherId,text:'Hoe open ik de testkluis?'});assert.doesNotMatch((await ok(other)).conversations[0].messages.at(-1).text,/testkaart/);
  cat=await ok(agent);assert.equal((await call(agent,{action:'approve',itemId:entry.id,version:cat.version,checked:true})).status,403);
  await ok(boss,{action:'approve',itemId:entry.id,version:cat.version,checked:true,official:true});
  await ok(other,{action:'send',id:otherId,text:'Hoe open ik de testkluis en wat kost het?'});assert.match((await ok(other)).conversations[0].messages.at(-1).text,/testkaart.*geen bevestigd/s);
  const n=c.messages.length;await ok(visitor,{action:'send',id,text:'Dankjewel'});c=(await ok(visitor)).conversations[0];assert.equal(c.messages.length,n+1);assert.equal(c.note,'');assert.equal(c.taskDone,false);
 });
 await t.test('Een lopende automatische reactie wordt bij overname niet meer opgeslagen',async()=>{
  const cat=await ok(boss);await ok(boss,{action:'settings',version:cat.version,settings:{...cat.settings,delay:.35}});
  const req=ok(other,{action:'send',id:otherId,text:'Hoe open ik de testkluis?'});
  for(let i=0;i<30;i++){if((await fx.db.query('select pending from jdo.conversations where id=$1',[otherId])).rows[0].pending)break;await new Promise(r=>setTimeout(r,5));}
  await ok(agent,{action:'take',id:otherId});await req;
  assert.equal((await ok(other)).conversations[0].messages.at(-1).role,'system');
 });
 await t.test('Telefoonnummer, teruggave en een schone bezoekerschat',async()=>{
  const who=make();await ok(who);
  const chat=(await ok(who,{action:'init'})).active;
  const phone='+44 7700 900001';
  const update={action:'phone',id:chat,previous:'',phone};
  assert.equal((await call(who,update)).status,403);
  assert.equal((await call(agent,{...update,phone:'abc'})).status,400);
  await ok(agent,update);
  assert.equal((await call(agent,{...update,phone:'0612345678'})).status,409);
  let c=(await ok(agent)).conversations.find(x=>x.id===chat);assert.equal(c.profile.phone,phone);
  assert.equal((await ok(who)).conversations[0].profile.phone,undefined);
  await ok(agent,{...update,previous:phone,phone:''});
  await ok(agent,update);
  await ok(who,{action:'send',id:chat,text:'Hoi'});
  await ok(agent,{action:'take',id:chat});
  await ok(agent,{action:'reply',id:chat,text:'Je kunt je vraag hier stellen.'});
  assert.equal((await call(who,{action:'release',id:chat})).status,403);
  const release={action:'release',id:chat,key:crypto.randomUUID()};
  await ok(agent,release);await ok(agent,release);
  c=(await ok(who)).conversations[0];assert.equal(c.handoff,'none');assert.equal(c.messages.filter(m=>m.id===release.key).length,1);
  await ok(who,{action:'send',id:chat,text:'Hoi'});assert.equal((await ok(who)).conversations[0].messages.at(-1).role,'assistant');
  await ok(agent,{action:'take',id:chat});await ok(agent,release);assert.equal((await ok(who)).conversations[0].handoff,'human');
  assert.equal((await call(other,{action:'reset',id:chat})).status,404);
  assert.equal((await call(agent,{action:'reset',id:chat})).status,403);
  const cookieBefore={...who.cookies};const fresh=(await ok(who,{action:'reset',id:chat})).active;
  assert.notEqual(fresh,chat);
  const retry={scope:'visitor',cookies:cookieBefore};assert.equal((await ok(retry,{action:'reset',id:chat})).active,fresh);
  const list=(await ok(who)).conversations;assert.deepEqual(list.map(x=>x.id),[fresh]);assert.equal(list[0].messages.length,1);assert.equal(list[0].handoff,'none');
  assert.equal((await ok(who,{action:'init'})).active,fresh);
  assert.equal((await call(who,{action:'send',id:chat,text:'Test'})).status,404);
  c=(await ok(agent)).conversations.find(x=>x.id===chat);assert.equal(c.profile.phone,phone);assert.ok(c.messages.some(m=>m.role==='human'));
 });
 await t.test('Bezoeker deelt contactgegevens, stelt ook een vraag en behoudt overname',async()=>{
  const who=make();await ok(who);
  const chat=(await ok(who,{action:'init'})).active;
  const send=text=>ok(who,{action:'send',id:chat,text});
  const read=async()=>(await ok(agent)).conversations.find(c=>c.id===chat);
  await send('Mijn telefoonnummer is 0105033874');
  let c=await read();
  assert.equal(c.profile.phone,'0105033874');assert.match(c.messages.at(-1).text,/telefoonnummer genoteerd/i);
  await send('Mijn telefoonnummer is 06 12345678 en wat is de prijs van een privéjet?');
  c=await read();assert.equal(c.profile.phone,'06 12345678');
  assert.match(c.messages.at(-1).text,/telefoonnummer genoteerd/i);
  assert.match(c.messages.at(-1).text,/bevestigd|ontbreekt/i);
  await ok(agent,{action:'take',id:chat});
  await send('My phone number is +44 7700 900001');
  await send('Mijn ordernummer is 12345678.');
  c=await read();assert.equal(c.profile.phone,'+44 7700 900001');assert.equal(c.messages.at(-2).role,'user');
  assert.equal(c.messages.at(-1).role,'user');assert.equal(c.handoff,'human');
  assert.equal(redact('My phone number is +44 7700 900001',{phone:'0123456789'}),'My phone number is [telefoon]');
 });
 await t.test('Na onderbreking haalt de bezoeker hetzelfde reeds bewaarde bericht opnieuw op',async()=>{
  const who=make();await ok(who);
  const chat=(await ok(who,{action:'init'})).active;
  const key=crypto.randomUUID(),text='Hoe plan ik een voorbeeldafspraak?';
  const m={...message('user',text),id:key};
  await fx.db.query('insert into jdo.messages(conversation_id,id,role,item) values($1,$2,$3,$4::jsonb)',[chat,key,'user',JSON.stringify(m)]);
  await fx.db.query('update jdo.conversations set pending=$2::jsonb where id=$1',[chat,JSON.stringify({id:key,at:Date.now()-40000})]);
  assert.equal((await ok(who)).conversations[0].pendingTurn.id,key);
  assert.equal((await call(who,{action:'send',id:chat,text:'Andere vraag'})).status,409);
  await ok(who,{action:'send',id:chat,key,text:'Andere tekst bij herhaling'});
  const c=(await ok(who)).conversations[0];assert.equal(c.pendingTurn,null);assert.equal(c.messages.filter(x=>x.id===key).length,1);assert.match(c.messages.at(-1).text,/voorbeeldmoment/);
 });
 await t.test('Echte appselectie met nagebootste OpenAI, inclusief de terugval bij een bereikte daglimiet',async t=>{
  const network=globalThis.fetch.bind(globalThis);
  process.env.OPENAI_API_KEY='fixture-only';process.env.OPENAI_DAILY_LIMIT='2';
  t.after(()=>{process.env.OPENAI_API_KEY='';process.env.OPENAI_DAILY_LIMIT='0';});
  const sent=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
   if(!String(url).startsWith('https://api.openai.com/'))return network(url,opts);
   if(String(url).includes('/v1/models/'))return Response.json({id:'gpt-4.1-nano'});
   sent.push(JSON.parse(opts.body));
   if(sent.at(-1).text.format.name==='localized_reply'){
     const input=JSON.parse(sent.at(-1).input);
     return Response.json({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({language:'nl',text:input.draft,supported:true})}]}]});
   }
   return Response.json({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({selections:[{part:0,answer:'Kies een voorbeeldmoment via de knop onderaan de chat.',evidence:[{id:'demo-afspraak',quote:knowledge.at(-1).body}]}]})}]}]});
  });
  const cat=await ok(boss);await ok(boss,{action:'ai',enabled:true,version:cat.version});
  const who=make();await ok(who);const chat=(await ok(who,{action:'init'})).active;
  const text='Hoe plan ik een voorbeeldafspraak?';await ok(who,{action:'send',id:chat,text});
  assert.equal((await ok(who)).conversations[0].messages.at(-1).source,'AI · JDO-kennisbank');assert.equal(sent[0].model,'gpt-4.1-nano');
  await ok(who,{action:'send',id:chat,text});assert.match((await ok(who)).conversations[0].messages.at(-1).source,/Vaste regels/);assert.equal(sent.length,2);
  await ok(boss,{action:'ai',enabled:false,version:(await ok(boss)).version});
 });
 await t.test('Migratie vergelijkt vóór schrijven, bewaart wijzigingen en kan herhaald worden',async()=>{
  const c=createConversation();c.note='Te migreren';c.messages.push(message('user','Oude vraag?'));c.taskDone=true;
  const raw=JSON.stringify({version:2,categories,kb:knowledge.map(k=>k.id==='prijs'?{...k,body:'Eigen oude demo-invoer.'}:k),settings:{...defaults,delay:3},conversations:[c],active:c.id});
  const data={action:'import',raw,replaceSeed:true};assert.equal((await call(agent,data,true)).status,403);
  let report=await ok(boss,data,true);assert.ok(report.report.some(r=>r.id==='prijs'&&r.result.startsWith('Vervangt')));assert.ok(report.report.some(r=>r.type==='Instellingen'&&r.result.startsWith('Conflict')));
  assert.ok(!(await ok(boss)).conversations.some(x=>x.id===c.id));
  await ok(boss,{...data,token:report.token},true);report=await ok(boss,data,true);assert.equal(report.report.find(r=>r.id===c.id).result,'Gelijk');
  await ok(boss,{...data,token:report.token},true);const state=await ok(boss);assert.equal(state.conversations.filter(x=>x.id===c.id).length,1);assert.equal(state.conversations.find(x=>x.id===c.id).note,'Te migreren');
  assert.equal(state.settings.delay,.35);assert.ok(!JSON.stringify(await ok(visitor)).includes('Te migreren'));
  const imported=state.conversations.find(x=>x.id===c.id);await ok(boss,{action:'erase',id:c.id,revision:imported.revision});
  const n=(await fx.db.query('select count(*)::int n from jdo.messages where conversation_id=$1',[c.id])).rows[0].n;assert.equal(n,0);
 });
 await t.test('Bewaartermijn, ingetrokken rol en melding bij onbereikbare opslag',async t=>{
  assert.equal((await call(boss,{action:'retention'})).status,400);
  process.env.RETENTION_DAYS='30';t.after(()=>{delete process.env.RETENTION_DAYS;});
  const demo=(await ok(boss,{action:'init',id:crypto.randomUUID()})).active;
  await fx.db.query("update jdo.conversations set updated_at=now()-interval '31 days' where id=$1",[demo]);
  assert.equal((await ok(boss,{action:'retention'})).deleted,1);
  assert.ok(!(await ok(boss)).conversations.some(c=>c.id===demo));
  await fx.db.query("delete from jdo.staff where role='agent'");assert.equal((await call(agent)).status,403);
  const mock=t.mock.method(globalThis,'fetch',async()=>{throw Error('Fictief offline');});
  const unavailable=await call(visitor);assert.equal(unavailable.status,503);assert.match(unavailable.body.error,/tijdelijk onbereikbaar/);mock.mock.restore();
 });
 await t.test('Kostenlimiet wordt in PostgreSQL atomair afgedwongen',async()=>{
  const first=await fx.db.query("select public.jdo_limit('test',86400,1) ok");const again=await fx.db.query("select public.jdo_limit('test',86400,1) ok");assert.equal(first.rows[0].ok,true);assert.equal(again.rows[0].ok,false);
 });
});
test('OpenAI-mock gebruikt geselecteerd model, gemaskeerde context en alleen teruggegeven bron-ID’s',async t=>{
 const c=createConversation();c.note='privénotitie';c.profile.name='Eva';c.messages.push(message('user','Eva mailt eva@example.org over de testkluis.'));
 const k={...knowledge.at(-1),id:'demo',body:'Testantwoord.'};let sent;
 const mock=t.mock.method(globalThis,'fetch',async(u,o)=>{assert.equal(u,'https://api.openai.com/v1/responses');sent=JSON.parse(o.body);return Response.json({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({selections:[{part:0,answer:'Dit is een test.',evidence:[{id:'demo',quote:'Testantwoord.'}]}]})}]}]});});
 const r=await modelAnswer(c,['Hoe werkt het?'],[k],{...defaults,model:'gpt-4.1-nano'});assert.equal(r.text,'Dit is een test.');assert.equal(sent.model,'gpt-4.1-nano');assert.doesNotMatch(sent.input,/Eva|eva@example|privénotitie/);assert.equal(sent.store,false);
 mock.mock.mockImplementation(async()=>new Response('',{status:429}));await assert.rejects(modelAnswer(c,['Test?'],[k],defaults),/limiet/);
});


test('AI formuleert per deelvraag en laat irrelevante duur, ontbrekende bronnen en verzonnen bedragen weg',async t=>{
 const c=createConversation();c.messages.push(message('user','Hoe lang duurt de opleiding?'));
 const duration={...knowledge.at(-1),id:'d',title:'Duur van een adviesgesprek',body:'Een adviesgesprek met Marian duurt 30 tot 45 minuten.'};
 const slot={...duration,id:'b',title:'Afspraak boeken',body:'Boeken kan via de knop in de chat.'};
 let rows=[];
 t.mock.method(globalThis,'fetch',async()=>Response.json({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({selections:rows})}]}]}));
 const durationRow={part:0,answer:'Reken op 30 tot 45 minuten.',evidence:[{id:'d',quote:duration.body}]};
 rows=[durationRow];
 assert.equal((await modelAnswer(c,['Hoe lang duurt de opleiding?'],[duration],defaults)).text,defaults.missing);
 const positive=await modelAnswer(c,['Hoe lang duurt het adviesgesprek?'],[duration],defaults);
 assert.equal(positive.text,durationRow.answer);
 rows=[{part:0,answer:'Gebruik de chatknop om te boeken.',evidence:[{id:'b',quote:slot.body}]},
       {part:1,answer:'Dat kost €150.',evidence:[{id:'b',quote:slot.body}]}];
 const mixed=await modelAnswer(c,['Hoe boek ik?','Wat kost dit?'],[duration,slot],defaults);
 assert.match(mixed.text,/Gebruik de chatknop/);assert.match(mixed.text,/geen bevestigd/);assert.doesNotMatch(mixed.text,/150|Marian|minuten/);
 rows=[{...durationRow,evidence:[{id:'d',quote:'Dit citaat ontbreekt.'}]}];
 assert.equal((await modelAnswer(c,['Hoe lang duurt het gesprek?'],[duration],defaults)).text,defaults.missing);
});

test('Meertalige bezoeker gebruikt dezelfde goedgekeurde bronnen en behoudt taal bij vervolgvragen',async t=>{
 const fx=await fixture();t.after(()=>fx.close());Object.assign(process.env,sandboxEnv(fx.url));
 const {createChat,chatCommand,getChat}=await import('../lib/server/conversations.ts');
 const {catalog,rpc}=await import('../lib/server/supabase.ts');
 const {englishRules,offlineEnglish}=await import('../lib/chat-language.ts');
 const kb=await catalog(false);
 const hair={...knowledge[0],id:'jdo-bron-hair',title:'Welke opties zijn er voor hairstyling?',status:'Goedgekeurd',
   body:'Je kunt kiezen uit Online Guided, Hybrid, Immersion en de kennismakingsvariant Discover. De volledige Hairstyling Class telt 14 modules. JDO geeft hiervoor een richtduur van ongeveer 3,5 maanden.'};
 const question='What are the options with hair ?';
 const owner='test-owner',id=crypto.randomUUID();
 const save=async aiEnabled=>{
   const cat=await catalog(false);
   await rpc('save_catalog',{p_version:cat.version,p_catalog:{...cat,settings:{...cat.settings,aiEnabled,delay:0},kb:[...kb.kb,hair]}});
 };
 const ask=async text=>{
   await chatCommand(owner,null,{action:'send',id,key:crypto.randomUUID(),text});
   return (await getChat(owner,id)).messages.at(-1).text;
 };
 await save(false);await createChat(owner,null,id);
 assert.match(await ask('Can i ask the questions in english?'),/ask in English/);
 assert.match(await ask(question),/Hairstyling.*Online Guided.*Hybrid.*Immersion.*Discover/);
 assert.equal(englishRules(question,[{...hair,status:'Verouderd'}]),offlineEnglish);
 assert.equal(englishRules(question,[{...hair,body:hair.body+' Correctie.'}]),offlineEnglish);

 Object.assign(process.env,{OPENAI_API_KEY:'mock',OPENAI_DAILY_LIMIT:'75'});await save(true);
 const network=fetch.bind(globalThis);
 let target='en',kind='question',translated='Welke opties zijn er voor hairstyling?',answer='For Hairstyling you can choose Online Guided, Hybrid, Immersion or Discover.',missing='That has not been confirmed.',transfer='I have passed your question to our team.',acknowledgement='Yes, you can ask in English.',evidence=true;
 let failOneTranslation=false;
 let allowClaims=true,lastInput,requests=0,guessedLanguage,wrongFirstAnswer=false,wrongEveryAnswer=false;
 const wrong='De opties voor de opleiding Hairstyling zijn Online Guided, Hybrid, Immersion en de kennismakingsvariant Discover.';
 t.mock.method(globalThis,'fetch',async(url,options)=>{
   if(!String(url).startsWith('https://api.openai.com/'))return network(url,options);
   requests++;
   const body=JSON.parse(options.body),input=JSON.parse(body.input);
   assert.equal(body.store,false);
   let payload;
   if(body.text.format.name==='localized_reply'){
     assert(!input.titles && !input.bronnen);
     assert.equal(typeof input.question,'string');
     if(input.hint)assert.equal(input.hint,target);
     if(!allowClaims && !input.conversation)assert(input.support?.length && !input.support.join(' ').includes('guaranteed job'));
     const wrongOnce=failOneTranslation;failOneTranslation=false;
     payload={supported:allowClaims,language:target,text:!allowClaims?'':wrongEveryAnswer||wrongOnce?wrong:input.draft===wrong?answer:input.draft};
   }else if(body.text.format.name==='language_turn'){
     lastInput=input;
     assert(!input.titles.some(([i])=>i==='aanbod')); // Unapproved seed
     payload={language:guessedLanguage??target,question:translated,intent:kind,missing,unavailable:'Temporarily unavailable.',transfer,acknowledgement,ids:[hair.id,'aanbod']};
   }else{
     assert(body.instructions.includes('doeltaal '+target));
     assert(input.bronnen.some(k=>k.id===hair.id));assert(!input.bronnen.some(k=>k.id==='aanbod'));
     assert.equal(input.target_language,target);
     const generated=wrongEveryAnswer||(wrongFirstAnswer&&!body.instructions.includes('Your previous output'))?wrong:answer;
     payload={selections:[{part:0,answer:generated,evidence:evidence?[{id:hair.id,quote:hair.body.split('. ')[0]+'.'}]:[]}]};
   }
   return Response.json({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(payload)}]}]});
 });
 const initialRequests=requests;
 assert.match(await ask('Ik weet niet waar ik moet beginnen.'),/het liefst willen leren/);
 assert.match(await ask('Mijn telefoonnummer is 0105033874'),/telefoonnummer genoteerd/);
 assert.match(await ask('My phone number is +44 7700 900001'),/noted your phone number/);
 assert.equal(requests,initialRequests);
 kind='conversation';translated='Ik weet niet waar ik moet beginnen.';
 const languageAcknowledgement=acknowledgement;
 acknowledgement='What would you most like to learn?';
 assert.equal(await ask('I feel a bit lost picking a direction.'),acknowledgement);
 assert.equal((await getChat(owner,id)).messages.at(-1).source,'AI · gespreksreactie');
 acknowledgement='JDO guarantees every student a job.';allowClaims=false;
 assert.equal(await ask('I feel a bit lost picking a direction.'),missing);
 allowClaims=true;acknowledgement=languageAcknowledgement;translated='Welke opties zijn er voor hairstyling?';
 kind='language';assert.equal(await ask('Can i ask the questions in english?'),acknowledgement);
 kind='question';assert.equal(await ask(question),answer);
 const freeQuestion='Which hairstyling pathways can I choose from?';
 assert.equal(englishRules(freeQuestion,[hair]),offlineEnglish);
 const beforeRetry=requests;failOneTranslation=true;
 assert.equal(await ask(freeQuestion),answer);assert.equal(requests-beforeRetry,4);
 assert.equal((await getChat(owner,id)).messages.at(-1).source,'AI · JDO-kennisbank');
 // Same typo and grounded Dutch output as the reported issue. Simulate a
 // wrong classification and an answer that initially copies the Dutch source.
 guessedLanguage='nl';wrongFirstAnswer=true;
 let before=requests;
 assert.equal(await ask('whjat are the options with hair'),answer);
 assert.equal(requests-before,3);assert.equal(lastInput.targetLanguageHint,'en');
 wrongEveryAnswer=true;
 assert.match(await ask('whjat are the options with hair'),/^For Hairstyling/);
 guessedLanguage=undefined;wrongFirstAnswer=false;wrongEveryAnswer=false;

 answer='Online Guided comes with a guaranteed job.';allowClaims=false;
 assert.equal(await ask('What are the options with hair?'),missing);
 assert.equal((await getChat(owner,id)).messages.at(-1).source,'AI · onvoldoende broninformatie');
 allowClaims=true;
 target='es';answer='Puedes elegir Online Guided, Hybrid, Immersion o Discover.';assert.equal(await ask('¿Qué opciones hay para peluquería?'),answer);
 assert.equal((await getChat(owner,id)).profile.replyLanguage,'es');
 missing='Ese precio todavía no está confirmado.';evidence=false;
 assert.equal(await ask('¿Y el precio?'),missing);assert.equal(lastInput.previousLanguage,'es');assert(lastInput.history.some(m=>m.content?.includes('peluquería')||m.text?.includes('peluquería')));
 const maltese="X'inhuma l-għażliet għall-kura tagħha?";
 target='mt';guessedLanguage='nl';wrongFirstAnswer=true;evidence=true;
 answer='Għall-Hairstyling tista’ tagħżel Online Guided, Hybrid, Immersion jew Discover.';
 assert.equal(await ask(maltese),answer);
 assert.equal(lastInput.targetLanguageHint,'mt');
 assert.equal((await getChat(owner,id)).messages.at(-1).answerLanguage,'mt');
 before=requests;failOneTranslation=true;
 assert.equal(await ask(maltese),answer);assert.equal(requests-before,4);
 wrongEveryAnswer=true;
 assert.match(await ask(maltese),/^L-assistent multilingwi/);
 wrongEveryAnswer=false;guessedLanguage=undefined;wrongFirstAnswer=false;
 target='ar';evidence=true;answer='يمكنك اختيار Online Guided أو Hybrid أو Immersion أو Discover.';assert.equal(await ask('ما هي خيارات تصفيف الشعر؟'),answer);
 target='ja';answer='ヘアスタイリングでは Online Guided、Hybrid、Immersion、Discover を選べます。';assert.equal(await ask('ヘアスタイリングの選択肢は何ですか？'),answer);
 target='fr';kind='handoff';transfer='Votre demande a été transmise à notre équipe.';assert.equal(await ask('Je voudrais parler à une conseillère.'),transfer);
 const paused=await getChat(owner,id);assert.equal(paused.handoff,'waiting');
 const count=requests;await ask('Another question?');assert.equal(requests,count);
});

test('Een keuzeadvies in eigen woorden kan op twee goedgekeurde bronnen steunen',async t=>{
 const c=createConversation();const vraag='Ik wil thuis leren, maar soms samen oefenen. Welke optie past?';
 c.messages.push(message('user',vraag));
 const sources=[
   {...knowledge.at(-1),id:'basis-online',title:'Online Guided',body:'Bij Online Guided leer je volledig online.'},
   {...knowledge.at(-1),id:'basis-hybrid',title:'Hybrid',body:'Bij Hybrid combineer je online lessen met praktijkavonden in Amsterdam.'}];
 const advice='Als je ook samen op locatie wilt oefenen, lijkt Hybrid beter aan te sluiten. Bij Online Guided volg je alles op afstand. Past Amsterdam in je planning?';
 t.mock.method(globalThis,'fetch',async()=>Response.json({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({
   selections:[{part:0,answer:advice,evidence:sources.map(k=>({id:k.id,quote:k.body}))}]})}]}]}));
 const r=await modelAnswer(c,[vraag],sources,defaults);
 assert.equal(r.text,advice);assert.equal(r.incomplete,false);assert.deepEqual(r.support,sources.map(k=>k.title+'\n'+k.body));
});
