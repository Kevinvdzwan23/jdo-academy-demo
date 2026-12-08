import {sharedPhone,validPhone,validEmail,contactThanks} from '../visitor-contact.ts';
import {createConversation,message,replyFor,summary,scenarios,type Conversation,type Message} from '../demo.ts';
import {localize,TranslationFormatError} from './localize.ts';
import {aiCandidates,redact} from '../knowledge.ts';
import {catalog,chats,Issue,limit,publicChat,rpc,short,uuid,type Chat,type Staff} from './supabase.ts';
import {answerLanguageHint,unexpectedDutch,offlineMessage,englishRules,englishTurn,familiarDutch,offlineEnglish} from '../chat-language.ts';
import {interpret,type LanguageTurn} from './interpret.ts';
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
 const agentActions=['take','release','phone','reply','note','task','follow'];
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
   case 'release': {
     if(c.messages.some(m=>m.id===key)||c.handoff==='none')return;
     if(c.handoff!=='human')throw new Issue(409,'Neem het gesprek eerst over.');
     c.handoff='none';c.pending=null;c.owner='Nog niet toegewezen';c.stage=c.booking?'Advies gepland':'In gesprek';
     added.push({...message('system','De chatbot helpt je weer bij je volgende bericht.',c.channel),id:key});
     break;
   }
   case 'phone': {
     const phone=short(b.phone,32,true);
     if(phone && !validPhone(phone))throw new Issue(400,'Vul een geldig telefoonnummer in, eventueel met landcode.');
     const current=c.profile.phone??'';
     if(current===phone)return;
     if(current!==b.previous)throw new Issue(409,'Een collega heeft het telefoonnummer gewijzigd. Controleer het nieuwe nummer.');
     c.profile={...c.profile,phone};break;
   }
   case 'reply': if(c.handoff!=='human')throw new Issue(409,'Neem dit gesprek eerst over.');add('human',short(b.text,1500),staff!.name);break;
   case 'note': {const next=short(b.text,2000,true);if(c.note===next)return;if(c.note!==b.previous)throw new Issue(409,'Een collega wijzigde de notitie. Vergelijk beide teksten.');c.note=next;break;}
   case 'task': if(typeof b.done!=='boolean'||c.handoff!=='human')throw new Issue(409,'Deze taak is niet beschikbaar.');c.taskDone=b.done;break;
   case 'follow': if(c.followedUp||c.booking||c.handoff!=='none')return;c.followedUp=true;c.stage='Opvolgen';add('system','Demotijd vooruitgezet: 24 uur later.');add('assistant','Heb je nog vragen over de opleiding? Ik help je graag verder.','Voorbeeld van een vervolgbericht');break;
   case 'channel': if(b.channel!=='website'&&b.channel!=='whatsapp')throw new Issue(400,'Onbekend kanaal.');c.channel=b.channel;
    if(c.channel==='whatsapp'&&!c.messages.some(m=>m.channel==='whatsapp')){add('system','Gesprek voortgezet in de WhatsApp-demo.');add('user','Ik wil mijn gesprek voortzetten.');add(c.handoff==='none'?'assistant':'system',c.handoff==='none'?'Welkom terug! '+summary(c):'Je verzoek om persoonlijke hulp is meegenomen.','Gesprekscontext');}break;
   case 'book': {const name=short(b.name,60),email=short(b.email,120),slot=short(b.slot,80);if(!validEmail(email)||!['Dinsdag · 10:00','Dinsdag · 14:30','Donderdag · 11:00'].includes(slot))throw new Issue(400,'Controleer het e-mailadres en tijdslot.');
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
   if(Date.now()-c.pending.at<60000)throw new Issue(409,'Dit klantbericht is bewaard. Het antwoord is nog onderweg.');
   text=c.messages.find(m=>m.id===key)!.text;
   // Reclaim an interrupted turn only after its original provider timeout.
  }else if(c.pending)throw new Issue(409,'Wacht op het vorige antwoord of haal het opnieuw op.');
  const existing=c.messages.some(m=>m.id===key);
  const r=replyFor(text,c,cat.kb,opts);
  const msg={...message('user',text,c.channel),id:key};if(!existing)c.profile=r.profile;
  c.stage=c.booking?'Advies gepland':c.handoff==='none'?'In gesprek':'Opvolgen';
  c.pending=c.handoff==='none'?{id:key,at:Date.now()}:null;
  const res=await write(owner,c,c.revision,existing?[]:[msg],existing?'resume:'+key+':'+c.revision:key,c.pending);
  if(res==='done')return;
  if(res==='saved'){if(!existing)c.messages.push(msg);saved=c;break;}
 }
 if(!saved)throw new Issue(409,'Gesprek is gewijzigd. Probeer opnieuw.');
 if(saved.handoff!=='none')return;
 const previous={...saved,messages:saved.messages.filter(m=>m.id!==key)};
 const contact=sharedPhone(text);
 if(contact?.rest)text=contact.rest;
 const r=replyFor(text,previous,cat.kb,opts);
 let answer=r.text,source=r.source,handoff=r.handoff;
 const start=Date.now();
 const priorLanguage=previous.profile.replyLanguage;
 // Exact Dutch knowledge questions keep the original low-latency path. For
 // other AI turns the model can recognize or switch to any supported language.
 const hint=answerLanguageHint(text,priorLanguage);
 const dutchExact=(!priorLanguage||priorLanguage==='nl')&&familiarDutch(text)&&cat.kb.some(k=>k.title.trim().toLowerCase()===text.trim().toLowerCase());
 const interpretTurn=!dutchExact && !(familiarDutch(text)&&!r.useKnowledge&&!priorLanguage);
 const english=hint?hint==='en':englishTurn(text,priorLanguage);
 let language=hint??(english?'en':priorLanguage);
 const needsStaff=/\b(?:speak|talk|chat) (?:to|with) (?:a |an )?(?:person|human|advisor|agent|staff member)\b/i.test(text);
 const originalTransfer=r.handled && !r.useKnowledge && r.handoff==='waiting';
 const fallback=()=>{
   if(english){
     answer=needsStaff||originalTransfer?'I’ve passed your request to the JDO team.':englishRules(text,cat.kb);
     handoff=needsStaff||originalTransfer||(opts.handoffOnMissing&&answer===offlineEnglish)?'waiting':'none';
     if(handoff==='waiting'&&!needsStaff&&!originalTransfer)answer+=' I’ve passed your request to the JDO team.';
     source='Vaste regels';
   }else if(language && language!=='nl'){
     answer=offlineMessage(language);
     if(handoff==='waiting')answer+=' Your question has been passed to the JDO team.';
   }
 };
 // The fixed thank-you exists in Dutch and English; in other languages the
 // number is still saved and the AI writes the reply.
 const phoneOnly=contact && !contact.rest && !originalTransfer && ['nl','en'].includes(contact.language);
 const simpleDutch=r.source==='Gespreksreactie' && (!priorLanguage || priorLanguage==='nl' || !/^ok[!. ]*$/i.test(text.trim()));
 if(phoneOnly){
   language=contact.language;
   answer=contactThanks(language,opts.style==='Zakelijk');source='Klantprofiel';handoff='none';
 }else if(simpleDutch){
   language='nl';handoff='none';
 }else fallback();
 if(!phoneOnly && !simpleDutch && opts.aiEnabled&&process.env.OPENAI_API_KEY&&(interpretTurn||r.useKnowledge)){
   const budget=async()=>{
     const cap=Number(process.env.OPENAI_DAILY_LIMIT??0);
     if(!Number.isSafeInteger(cap)||cap<1)throw new Issue(429,'AI-limiet bereikt.');
     await limit('ai:daily',86400,cap);
   };
   let turn:LanguageTurn|undefined;
   let rendering=false;
   let stage='taalherkenning';
   let detectedLanguage:string|undefined;
   let support:string[]|undefined;
   let general=false;
   let reasons:string[]=[];
   try{
     if(interpretTurn){
       await budget();
       turn=await interpret(previous,text,cat.kb,opts,hint);
       // The translation used for retrieval must never override a clear customer language.
       detectedLanguage=turn.language.toLowerCase();
       language=hint??detectedLanguage;
       turn={...turn,language};
     }else language='nl';
     const localized=turn?replyFor(turn.question,previous,cat.kb,opts):r;
     const transfer=turn?.transfer??'Ik heb je vraag klaargezet voor een medewerker.';
     if(turn?.intent==='handoff'||originalTransfer||(localized.handoff==='waiting'&&localized.handled&&!localized.useKnowledge)){
       answer=transfer;handoff='waiting';
     }else if(turn && ['language','greeting','thanks','conversation'].includes(turn.intent)){
       general=turn.intent==='conversation';
       answer=turn.acknowledgement.trim()||turn.missing;handoff='none';
     }else{
       const query=turn?.question??text;
       const ranked=aiCandidates(query,cat.kb,localized.retrieval.candidates,[saved.profile.format,previous.messages.filter(m=>m.role==='user').at(-1)?.text].join(' '));
       const selected=(turn?.ids??[]).flatMap(id=>cat.kb.filter(k=>k.id===id));
       const items=[...new Map([...selected,...ranked].map(k=>[k.id,k])).values()].slice(0,10);
       if(items.length){
         await budget();
         stage='antwoord';
         const result=await modelAnswer(saved,localized.retrieval.parts,items,opts,turn);
         support=result.support.length?result.support:undefined;
         reasons=result.reasons;
         answer=result.text;handoff=result.incomplete&&opts.handoffOnMissing?'waiting':'none';
       }else{
         answer=turn?.missing??opts.missing;handoff=opts.handoffOnMissing?'waiting':'none';
       }
       if(handoff==='waiting')answer+=' '+transfer;
     }
     // Verify uncertain language decisions separately from the Dutch sources.
     let refused=false;
     if(support || general || (turn && hint!=='nl')){
       rendering=true;
       stage='vertaling';
       const input={question:redact(text,saved.profile),draft:answer,hint:turn?hint:'nl',previous:priorLanguage,support,conversation:general};
       const render=async(correction?:string)=>{
         if(Date.now()-start>45000)throw new Issue(503,'Taalcontrole tijdelijk niet beschikbaar.');
         await budget();
         return localize(input,opts.model,Math.max(1,Math.min(15000,47000-(Date.now()-start))),correction);
       };
       const draftLanguage=turn?.language;
       const rendered=await render().catch(error=>{
         if(!(error instanceof TranslationFormatError))throw error;
         return render(error.message);
       }).catch(error=>{
         // The checker accepted every claim, but its rewrite changed a number or
         // name. The model answer was already written in the visitor's language and
         // checked against the sources, so use it as is when it is not Dutch.
         if(error instanceof TranslationFormatError && error.verified && support && draftLanguage
           && !['nl','af'].includes(draftLanguage.split('-')[0]) && !unexpectedDutch(answer,draftLanguage))
           return {supported:true,language:draftLanguage,text:answer};
         throw error;
       });
       language=rendered.language;
       if(rendered.supported){
         answer=rendered.text;
       }else{
         refused=true;
         answer=turn?.missing??opts.missing;
         handoff=opts.handoffOnMissing?'waiting':'none';
         if(handoff==='waiting')answer+=' '+transfer;
       }
     }
     source=refused?'AI · onvoldoende broninformatie':general?'AI · gespreksreactie':'AI · JDO-kennisbank'+(reasons.length?' · geen antwoord: '+reasons.join(', '):'');
   }catch(error){
     const reason=error instanceof Issue?'HTTP '+error.status:error instanceof TranslationFormatError?'ongeldige vertaling':error instanceof Error && /^Translation HTTP [0-9]{3}$/.test(error.message)?error.message:error instanceof Error?error.name:'onbekend';
     const detail=error instanceof Issue?reason+' '+error.message:reason;
     console.warn('[JDO chat]',stage,detail);
     if(rendering){
       // Retain the observed visitor language on failure, not a possibly wrong
       // classification derived from the Dutch search text.
       language=hint??(turn?.language!=='nl'?turn?.language:undefined)??priorLanguage??'en';
       answer=language==='nl'?opts.missing:language==='en'?englishRules(text,cat.kb):offlineMessage(language);
       if(turn && detectedLanguage===language.toLowerCase() && !unexpectedDutch(turn.unavailable,language) && (answer===offlineEnglish || answer===offlineMessage(language)))answer=turn.unavailable;
       if(handoff==='waiting' && turn && detectedLanguage===language.toLowerCase() && !unexpectedDutch(turn.transfer,language))answer+=' '+turn.transfer;
     }else if(turn){
       answer=turn.unavailable;handoff=opts.handoffOnMissing?'waiting':'none';
       if(handoff==='waiting')answer+=' '+turn.transfer;
     }
     // Show the failing step so testers can tell a timeout from a provider error.
     source='Vaste regels · AI tijdelijk niet beschikbaar ('+stage+': '+detail+')';
   }
 }
 // Also guard missing-information notices, acknowledgements and provider errors.
 if(unexpectedDutch(answer,language)){
   answer=language==='en'?englishRules(text,cat.kb):offlineMessage(language);
   source='Vaste regels · taalcorrectie';
   if(handoff==='waiting' && language==='en')answer+=' Your request has been passed to the JDO team.';
 }
 if(contact?.rest && ['nl','en'].includes(language??contact.language)){
   answer=contactThanks(language??contact.language,opts.style==='Zakelijk')+' '+answer;
 }
 await new Promise(resolve=>setTimeout(resolve,Math.max(0,opts.delay*1000-(Date.now()-start))));
 for(let i=0;i<5;i++){
  const c=await getChat(owner,id);
  if(c.handoff!=='none'||c.pending?.id!==key)return;
  if(language)c.profile={...c.profile,replyLanguage:language};
  c.handoff=handoff;if(handoff==='waiting'){c.taskDone=false;c.stage=c.booking?'Advies gepland':'Opvolgen';}
  const res=await write(owner,c,c.revision,[{...message('assistant',answer,saved.channel,source),answerLanguage:language}],'answer:'+key,null);if(res==='saved'||res==='done')return;
 }
 throw new Issue(409,'Je klantbericht is bewaard. Het antwoord kon nog niet worden bevestigd.');
}

