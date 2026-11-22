import {createConversation,message,replyFor,summary,scenarios,type Conversation,type Message} from '../demo.ts';
import {aiCandidates} from '../knowledge.ts';
import {catalog,chats,Issue,limit,publicChat,rpc,short,uuid,type Chat,type Staff} from './supabase.ts';
import {modelAnswer} from './openai.ts';
export type Command=Record<string,unknown>;
export async function write(owner:string|null,c:Conversation,rev:number,added:Message[],key:string,pending:Chat['pending']=null,feedback:unknown=null){
 const {messages,...fields}=c;void messages;
 return rpc<string>('write_chat',{p_owner:owner,p_expected:rev,p_chat:{...fields,pending},p_messages:added,p_request:key,p_feedback:feedback});
}
export async function createChat(owner:string|null,staff:Staff|null,id:string,scenario?:unknown){
 const cat=await catalog(true);const c=createConversation(cat.settings.welcome);c.id=id;
 if(scenario){if(!staff)throw new Issue(403,'Medewerker vereist.');const s=scenarios.find(k=>k.id===scenario);if(!s)throw new Issue(400,'Onbekend scenario.');
 c.profile.name=s.name;const r=replyFor(s.text,c,cat.kb,cat.settings);c.profile=r.profile;c.handoff=r.handoff;c.stage=c.handoff==='waiting'?'Opvolgen':'In gesprek';c.messages.push(message('user',s.text),message('assistant',r.text,'website',r.source));}
 const status=await write(owner,c,0,c.messages,'init');if(!['saved','done'].includes(status))throw new Issue(409,'Dit gesprek kon niet worden gestart.');return id;
}
export async function getChat(owner:string|null,id:string){const c=(await chats(owner,id))[0];if(!c)throw new Issue(404,'Gesprek niet beschikbaar.');return c;}
export async function chatCommand(owner:string|null,staff:Staff|null,b:Command) {
 if(!uuid(b.id)||!uuid(b.key))throw new Issue(400,'Ongeldig gesprek of verzoek.');const id=b.id,key=b.key;
 const agentActions=['take','reply','note','task','follow'];
 if(agentActions.includes(String(b.action))&&!staff)throw new Issue(403,'Medewerker vereist.');
 if(staff && !agentActions.includes(String(b.action)) && !(await getChat(null,id)).simulated)throw new Issue(403,'Dit is een bezoekersgesprek. Gebruik het medewerkerspaneel om te antwoorden.');
 if(b.action==='send')return send(owner,id,key,short(b.text,1500));
 for(let attempt=0;attempt<4;attempt++){
  const c=await getChat(owner,id),added:Message[]=[];let feedback=null;
  if(b.action==='follow'&&!c.simulated)throw new Issue(403,'Start een demosituatie voor de gesimuleerde opvolging.');
  const add=(role:Message['role'],text:string,source?:string)=>added.push(message(role,text,c.channel,source));
  switch(b.action){
   case 'handoff': if(c.handoff!=='none')return; c.handoff='waiting';c.taskDone=false;c.stage=c.booking?'Advies gepland':'Opvolgen';c.pending=null;add('system','Persoonlijke hulp gevraagd. Het team ziet de gespreksgeschiedenis.');break;
   case 'take': if(c.handoff==='human')return;c.handoff='human';c.pending=null;c.owner=staff!.name;c.stage=c.booking?'Advies gepland':'Opvolgen';add('system','Een medewerker neemt het gesprek over. Automatische antwoorden zijn gepauzeerd.');break;
   case 'reply': if(c.handoff!=='human')throw new Issue(409,'Neem dit gesprek eerst over.');add('human',short(b.text,1500),staff!.name);break;
   case 'note': {const next=short(b.text,2000,true);if(c.note===next)return;if(c.note!==b.previous)throw new Issue(409,'Een collega wijzigde de notitie. Vergelijk beide teksten.');c.note=next;break;}
   case 'task': if(typeof b.done!=='boolean'||c.handoff!=='human')throw new Issue(409,'Deze taak is niet beschikbaar.');c.taskDone=b.done;break;
   case 'follow': if(c.followedUp||c.booking||c.handoff!=='none')return;c.followedUp=true;c.stage='Opvolgen';add('system','Demotijd vooruitgezet: 24 uur later.');add('assistant','Heb je nog vragen over de opleiding? Ik help je graag verder.','Voorbeeld van een vervolgbericht');break;
   case 'channel': if(b.channel!=='website'&&b.channel!=='whatsapp')throw new Issue(400,'Onbekend kanaal.');c.channel=b.channel;
    if(c.channel==='whatsapp'&&!c.messages.some(m=>m.channel==='whatsapp')){add('system','Gesprek voortgezet in de WhatsApp-demo.');add('user','Ik wil mijn gesprek voortzetten.');add(c.handoff==='none'?'assistant':'system',c.handoff==='none'?'Welkom terug! '+summary(c):'Je verzoek om persoonlijke hulp is meegenomen.','Gesprekscontext');}break;
   case 'book': {const name=short(b.name,60),email=short(b.email,120),slot=short(b.slot,80);if(!/^\S+@\S+\.\S+$/.test(email)||!['Dinsdag · 10:00','Dinsdag · 14:30','Donderdag · 11:00'].includes(slot))throw new Issue(400,'Controleer het e-mailadres en tijdslot.');
    c.booking=slot;c.profile={...c.profile,name,email};c.stage='Advies gepland';add('system','Voorbeeldafspraak gekozen: '+slot+', voor '+name+'. Er wordt geen echte afspraak of bevestigingsmail verstuurd.');break;}
   case 'vote': if(!c.messages.some(m=>m.id===b.messageId&&m.role==='assistant')||!['up','down'].includes(String(b.feedback)))throw new Issue(400,'Ongeldige feedback.');feedback={id:b.messageId,value:b.feedback};break;
   default:throw new Issue(400,'Onbekende gespreksactie.');
  }
  const res=await write(owner,c,c.revision,added,key,c.pending,feedback);if(res==='saved'||res==='done')return;
 }
 throw new Issue(409,'Het gesprek is tegelijk gewijzigd. Probeer opnieuw.');
}
async function send(owner:string|null,id:string,key:string,text:string){
 const cat=await catalog(true),opts=cat.settings;
 let saved:Chat|undefined;
 for(let i=0;i<4;i++){
  const c=await getChat(owner,id);
  if(c.messages.some(m=>m.id===key)){
   if(c.pending?.id!==key)return;
   if(Date.now()-c.pending.at<35000)throw new Issue(409,'Dit klantbericht is bewaard. Het antwoord is nog onderweg.');
   text=c.messages.find(m=>m.id===key)!.text;
   // Reclaim an interrupted turn only after its original provider timeout.
  }else if(c.pending)throw new Issue(409,'Wacht op het vorige antwoord of haal het opnieuw op.');
  const existing=c.messages.some(m=>m.id===key);
  const r=replyFor(text,c,cat.kb,opts);
  const msg={...message('user',text,c.channel),id:key};c.profile=r.profile;
  c.stage=c.booking?'Advies gepland':c.handoff==='none'?'In gesprek':'Opvolgen';
  c.pending=c.handoff==='none'?{id:key,at:Date.now()}:null;
  const res=await write(owner,c,c.revision,existing?[]:[msg],existing?'resume:'+key+':'+c.revision:key,c.pending);
  if(res==='done')return;
  if(res==='saved'){if(!existing)c.messages.push(msg);saved=c;break;}
 }
 if(!saved)throw new Issue(409,'Gesprek is gewijzigd. Probeer opnieuw.');
 if(saved.handoff!=='none')return;
 const previous={...saved,messages:saved.messages.filter(m=>m.id!==key)};
 const r=replyFor(text,previous,cat.kb,opts);
 let answer=r.text,source=r.source,handoff=r.handoff;
 const start=Date.now();
 if(opts.aiEnabled&&process.env.OPENAI_API_KEY&&r.useKnowledge){
  const items=aiCandidates(text,cat.kb,r.retrieval.candidates,[saved.profile.format,previous.messages.filter(m=>m.role==='user').at(-1)?.text].join(' '));
  if(items.length)try{
    const cap=Number(process.env.OPENAI_DAILY_LIMIT??0);if(!Number.isSafeInteger(cap)||cap<1)throw new Issue(429,'AI-limiet bereikt.');
    await limit('ai:daily',86400,cap);
    const result=await modelAnswer(saved,r.retrieval.parts,items,opts);answer=result.text;source='AI · JDO-kennisbank';handoff=result.incomplete&&opts.handoffOnMissing?'waiting':'none';
    if(handoff==='waiting')answer+=' Ik heb je vraag klaargezet voor een medewerker.';
  }catch{source='Vaste regels · AI tijdelijk niet beschikbaar';}
 }
 await new Promise(resolve=>setTimeout(resolve,Math.max(0,opts.delay*1000-(Date.now()-start))));
 for(let i=0;i<5;i++){
  const c=await getChat(owner,id);
  if(c.handoff!=='none'||c.pending?.id!==key)return;
  c.handoff=handoff;if(handoff==='waiting'){c.taskDone=false;c.stage=c.booking?'Advies gepland':'Opvolgen';}
  const res=await write(owner,c,c.revision,[message('assistant',answer,saved.channel,source)],'answer:'+key,null);if(res==='saved'||res==='done')return;
 }
 throw new Issue(409,'Je klantbericht is bewaard. Het antwoord kon nog niet worden bevestigd.');
}

