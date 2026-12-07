'use client';

import {useEffect, useRef, useState, type FormEvent, type CSSProperties} from 'react';
import {MessageCircle, LayoutDashboard, BookOpen, Settings2, PlugZap, Sparkles, Globe2, Smartphone, Send, Check, CheckCheck, RotateCcw, Plus, Play, UserRound, CalendarDays, Clock3, Headphones, FileText, CircleHelp, Copy, ThumbsUp, ThumbsDown, CheckCircle2, Link2, Search, Pencil, Save, X, LoaderCircle, Menu, ChevronRight, GraduationCap, Bot, CircleDot, Mail} from 'lucide-react';
import {Sidebar, SidebarProvider, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarTrigger, useSidebar} from '@/components/ui/sidebar';
import {Tabs, TabsList, TabsTrigger} from '@/components/ui/tabs';
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {Toaster} from '@/components/ui/sonner';
import {RadioGroup, RadioGroupItem} from '@/components/ui/radio-group';
import {QuestionInsights} from '@/components/question-insights';
import {toast} from 'sonner';
import {message, stamp, summary, scenarios, type Conversation, type Knowledge, type Message, type Channel} from '@/lib/demo';

import {KnowledgeManager} from '@/components/knowledge-manager';
import {BotSettings} from '@/components/bot-settings';
import {proposal} from '@/lib/knowledge';
import {StaffLogin,NoteEditor,PhoneEditor,ImportPanel} from '@/components/access';
import {useDemo} from '@/hooks/use-demo';
type View='chat'|'crm'|'knowledge'|'settings'|'connections';
type Modal='transfer'|'booking'|'scenario'|null;
const nav=[{id:'crm',label:'Gesprekken',icon:LayoutDashboard},{id:'knowledge',label:'Kennisbank',icon:BookOpen},{id:'settings',label:'Chatbotinstellingen',icon:Settings2},{id:'connections',label:'Koppelingen',icon:PlugZap}] as const;
const stages=['Nieuw','In gesprek','Opvolgen','Advies gepland'] as const;

export default function Home(){return <SidebarProvider style={{'--sidebar-width':'12.5rem'} as CSSProperties}><Workspace/><Toaster position="bottom-right" richColors/></SidebarProvider>}
function Workspace(){
 const [view,setView]=useState<View>('chat');
 const [chatOpen,setChatOpen]=useState(false);
 const chatInputRef=useRef<HTMLInputElement>(null);
 const launcherRef=useRef<HTMLButtonElement>(null);
 const [preview,setPreview]=useState(false);
 const team=view!=='chat'||preview;
 const {data,teamReady,active,setActive,error,refresh,command}=useDemo(team,team||chatOpen);
 const manager=data.staff?.role==='beheerder';
 async function execute(payload:Record<string,unknown>,success?:string){
   try{const res=await command(payload);if(success)toast.success(success);return res;}
   catch(e){toast.error((e as Error).message);return null;}
 }
 const {conversations,settings,configured}=data;
 const [pendingProposal,setPendingProposal]=useState<Knowledge|null>(null);
 const [outgoing,setOutgoing]=useState<Message|null>(null);
 const [retry,setRetry]=useState<{chat:string;text:string;key:string}|null>(null);
 const creating=useRef(false);
 const [input,setInput]=useState('');
 const [agentInput,setAgentInput]=useState('');
 const [posting,setPosting]=useState(false);
 const replyAttempt=useRef<{chat:string;text:string;key:string}|null>(null);
 const [busy,setBusy]=useState(false);
 const [modal,setModal]=useState<Modal>(null);


 const ai=settings.aiEnabled && configured===true;
 const [keyBusy,setKeyBusy]=useState(false);
 const [search,setSearch]=useState('');
 const [bookingSlot,setBookingSlot]=useState('');
 const [bookingName,setBookingName]=useState('');
 const [bookingEmail,setBookingEmail]=useState('');
 const [crmFilter,setCrmFilter]=useState('Alle');
 const scrollRef=useRef<HTMLDivElement>(null);
 const staffScrollRef=useRef<HTMLDivElement>(null);
 const liveRef=useRef({conversations,active});
 const sendLock=useRef(false);
 const {setOpenMobile}=useSidebar();
 const conv=conversations.find(c=>c.id===active);
 const previewOnly=team && !!conv && !conv.simulated;
 const [resetting,setResetting]=useState(false);
 const resetLock=useRef(false);
 const pending=conv?.pendingTurn;
 const chatLanguage=conv?.profile.replyLanguage?.split('-')[0]??'nl';
 const englishChat=chatLanguage==='en';
 const interrupted=pending && Date.now()-pending.at>=35000;
 liveRef.current={conversations,active};
 const go=(v:View)=>{const asStaff=v==='chat'&&!!data.staff;setPreview(asStaff);window.location.hash=v==='chat'?(asStaff?'teamchat':'chat'):v==='crm'?'medewerkers':v;setView(v);if(v==='chat')setChatOpen(true);setOpenMobile(false);setSearch('')};
 const openChat=()=>setChatOpen(true);
 useEffect(()=>{if(view==='chat'&&chatOpen&&!team&&data.ready&&!conv&&!error&&!creating.current){
  creating.current=true;void execute({action:'init'}).finally(()=>{creating.current=false;});
 }},[view,chatOpen,team,data.ready,conv,error]);
 const closeChat=()=>{setChatOpen(false);requestAnimationFrame(()=>launcherRef.current?.focus())};
 useEffect(()=>{const route=()=>{const hash=window.location.hash.slice(1);setView(hash==='medewerkers'?'crm':hash==='knowledge'?'knowledge':hash==='connections'?'connections':hash==='settings'?'settings':'chat');setPreview(hash==='teamchat');if(hash==='chat'||hash==='teamchat')setChatOpen(true)};route();window.addEventListener('hashchange',route);return()=>window.removeEventListener('hashchange',route)},[]);
 useEffect(()=>{if(chatOpen&&view==='chat')chatInputRef.current?.focus()},[chatOpen,view]);
 useEffect(()=>{const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'&&chatOpen&&!modal&&view==='chat'){setChatOpen(false);launcherRef.current?.focus()}};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape)},[chatOpen,modal,view]);

 useEffect(()=>{scrollRef.current?.scrollTo({top:scrollRef.current.scrollHeight,behavior:'smooth'})},[conv?.messages.length,busy,view,conv?.channel,chatOpen]);
 useEffect(()=>{staffScrollRef.current?.scrollTo({top:staffScrollRef.current.scrollHeight,behavior:'smooth'})},[active,conv?.messages.length,view]);
 useEffect(()=>setAgentInput(''),[active]);
 async function startScenario(id?:string){
  const res=await execute({action:'init',id:crypto.randomUUID(),scenario:id});if(!res)return;
  setInput('');setModal(null);go('chat');return res.active;
 }
 async function send(text:string,resumeKey?:string){
  const clean=text.trim().slice(0,1500);if(!conv||previewOnly||!clean||resetLock.current||sendLock.current)return;
  const key=resumeKey??(retry?.chat===conv.id&&retry.text===clean?retry.key:crypto.randomUUID());
  sendLock.current=true;setBusy(true);setOutgoing({...message('user',clean,conv.channel),id:key});setInput('');
  try{await command({action:'send',id:conv.id,key,text:clean});setRetry(null);}
  catch(e){setInput(clean);setRetry({chat:conv.id,text:clean,key});toast.error((e as Error).message);}
  finally{setBusy(false);sendLock.current=false;setOutgoing(null);}
 }
 async function activateAI(e:FormEvent){e.preventDefault();setKeyBusy(true);await execute({action:'ai',enabled:true,version:data.version},'OpenAI ingeschakeld.');setKeyBusy(false);}
 function disconnectAI(){void execute({action:'ai',enabled:false,version:data.version},'AI uitgeschakeld.');}
 async function transfer(){if(conv&&await execute({action:'channel',id:conv.id,channel:'whatsapp'}))setModal(null);}
 function requestHandoff(){if(conv)void execute({action:'handoff',id:conv.id},'Persoonlijke hulp gevraagd.');}
 async function resetChat(){
   if(team||!conv||resetLock.current||sendLock.current)return;
   if(!window.confirm(englishChat?'Start a new chat? Your previous conversation stays with the JDO team.':'Een nieuw gesprek starten? Je vorige gesprek blijft bewaard voor het JDO-team.'))return;
   resetLock.current=true;setResetting(true);
   try{if(await execute({action:'reset',id:conv.id})){
     setInput('');setOutgoing(null);setRetry(null);setModal(null);setBookingName('');setBookingEmail('');setBookingSlot('');
     requestAnimationFrame(()=>chatInputRef.current?.focus());
   }}finally{resetLock.current=false;setResetting(false);}
 }
 function takeOver(){if(conv)void execute({action:'take',id:conv.id},'Gesprek overgenomen.');}
 async function replyAsAgent(e:FormEvent){
   e.preventDefault();if(!conv||posting||!agentInput.trim())return;
   let attempt=replyAttempt.current;
   if(!attempt||attempt.chat!==conv.id||attempt.text!==agentInput)attempt={chat:conv.id,text:agentInput,key:crypto.randomUUID()};
   replyAttempt.current=attempt;setPosting(true);
   try{if(await execute({action:'reply',id:conv.id,key:attempt.key,text:agentInput},'Antwoord opgeslagen.')){replyAttempt.current=null;setAgentInput('');}}
   finally{setPosting(false);}
 }
 function openBooking(){if(!conv)return;setBookingName(conv.profile.name);setBookingEmail(conv.profile.email);setBookingSlot('');setModal('booking');}
 async function book(e:FormEvent){e.preventDefault();if(conv&&await execute({action:'book',id:conv.id,name:bookingName,email:bookingEmail,slot:bookingSlot},'Voorbeeldafspraak opgeslagen.'))setModal(null);}
 function followUp(){if(conv?.simulated)void execute({action:'follow',id:conv.id},'Vervolgbericht gesimuleerd.');}
 function vote(id:string,feedback:'up'|'down'){if(conv)void execute({action:'vote',id:conv.id,messageId:id,feedback});}
 async function copySummary(){if(!conv)return;try{await navigator.clipboard.writeText(summary(conv));toast.success('Samenvatting gekopieerd.')}catch{toast.error('Kopiëren lukt niet. Selecteer de tekst om die te kopiëren.')}}
 const actionsRef=useRef({send,startScenario});actionsRef.current={send,startScenario};
 useEffect(()=>{
  const context=(document as unknown as {modelContext?:{registerTool:(t:unknown,o:unknown)=>void}}).modelContext;if(!context?.registerTool)return;
  const lifecycle=new AbortController();
  try{
   context.registerTool({name:'read_demo_conversation',description:'Lees het actieve demogesprek en CRM-profiel.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,untrustedContentHint:true},execute:()=>{const s=liveRef.current;const c=s.conversations.find(c=>c.id===s.active);return c?{id:c.id,channel:c.channel,profile:c.profile,messages:c.messages,status:c.stage}:null;}},{signal:lifecycle.signal});
   context.registerTool({name:'send_demo_chat_message',description:'Verstuur tekst in de zichtbare demo-chat. Geen externe berichten.',inputSchema:{type:'object',properties:{text:{type:'string',minLength:1,maxLength:1500}},required:['text'],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:true},execute:async(x:unknown)=>{const p=x as {text?:unknown};if(typeof p.text!=='string'||!p.text.trim()||p.text.length>1500||sendLock.current)throw new Error('Ongeldig bericht of gesprek bezig');await actionsRef.current.send(p.text);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return {status:'verwerkt',conversation:liveRef.current.conversations.find(c=>c.id===liveRef.current.active)?.id};}},{signal:lifecycle.signal});
  }catch{ /* WebMCP is optional in this browser. */ }
  return ()=>lifecycle.abort();
 },[]);
 const filtered=conversations.filter(c=>(crmFilter==='Alle'||c.stage===crmFilter)&&`${c.profile.name} ${c.profile.email} ${c.profile.interest}`.toLowerCase().includes(search.toLowerCase()));
 const displayedMessages=conv && outgoing && !conv.messages.some(m=>m.id===outgoing.id)?[...conv.messages,outgoing]:conv?.messages??[];
 const totalMessages=conversations.flatMap(c=>c.messages).filter(m=>m.role==='assistant').length;
 const lastSource=conv?.messages.filter(m=>m.role==='assistant').at(-1)?.source;
 const bookingSlots=['Dinsdag · 10:00','Dinsdag · 14:30','Donderdag · 11:00'];
 const title={chat:'Welkom bij JDO Academy.',crm:'Alle aandacht voor het gesprek.',knowledge:'Eén bron voor ieder antwoord.',settings:'Chatbotinstellingen',connections:'Klaar voor de volgende stap.'}[view];
 if(team&&!teamReady)return <>{error&&<p role="status" className="sync-error">{error}</p>}<StaffLogin done={refresh} back={()=>{setPreview(false);setView('chat');window.location.hash='chat';}}/></>;
 return <>
  {error&&<div className="sync-error" role="alert">{error} <button onClick={refresh}>Opnieuw laden</button></div>}

  {view==='chat'&&<div className="visitor-page">
   <header className="visitor-header"><a href="#" className="visitor-brand" aria-label="JDO Academy home"><span className="brand-word">JDO<span>®</span></span><span className="brand-sub">ACADEMY</span></a><span className="visitor-header-note">Een nieuwe stap begint bij jou.</span></header>
   <main className="visitor-main"><div className="visitor-welcome"><span className="visitor-eyebrow">HAIR · MAKE-UP · JOUW TOEKOMST</span><h1>Welkom bij<br/><span>JDO Academy.</span></h1><p>Een vraag over onze opleidingen?<br/>We helpen je graag op weg.</p><button className="visitor-cta" onClick={openChat}><MessageCircle size={20}/>Stel je vraag<ChevronRight size={18}/></button><span className="visitor-caption">Open de chat rechtsonder om te beginnen.</span></div><div className="visitor-mark" aria-hidden="true"><span>J</span><i/></div></main>
   <footer className="visitor-footer"><span>JDO Academy · Interactief prototype</span><a href="#medewerkers" onClick={()=>go('crm')}>Medewerkerspaneel <ChevronRight size={14}/></a></footer>
   {chatOpen&&!conv&&!error&&<div className="sync-error" role="status">{team&&data.ready?<button onClick={()=>go('crm')}>Open Gesprekken om een demosituatie te starten</button>:'Gesprek ophalen…'}</div>}
   {chatOpen&&conv&&<section id="jdo-chat" className="chat-widget" role="region" aria-label="JDO Academy chat">
    <header className="widget-header"><div className="widget-avatar">JDO</div><div><h2>JDO Academy</h2><p><span className="widget-status-dot"/>{conv.handoff==='human'?'Medewerker':conv.handoff==='waiting'?'Persoonlijke hulp aangevraagd':ai?'OpenAI · '+settings.model:'Opleidingsassistent · vaste regels'}</p></div><button onClick={closeChat} aria-label="Chat minimaliseren" title="Chat minimaliseren"><span className="minimize-line"/></button></header>
           <Tabs value={conv.channel} onValueChange={v=>{if(busy||previewOnly)return;if(v==='whatsapp'&&conv.channel!=='whatsapp'&&!conv.messages.some(m=>m.channel==='whatsapp')){setModal('transfer')}else void execute({action:'channel',id:conv.id,channel:v})}} className="channel-tabs"><TabsList><TabsTrigger value="website" disabled={busy||previewOnly}><Globe2/>Website</TabsTrigger><TabsTrigger value="whatsapp" disabled={busy||previewOnly}><MessageCircle/>WhatsApp-demo</TabsTrigger></TabsList><span className="assistant-mode" aria-live="polite">{conv.handoff==='human'?'Medewerker':conv.handoff==='waiting'?'Opvolging':ai?'OpenAI actief':'Vaste regels'}</span></Tabs>
       <div className={'chat-shell '+(conv.channel==='whatsapp'?'whatsapp':'')}>
        
        <div className="chat-messages" ref={scrollRef} role="log" aria-live="polite" aria-label="Gesprek met JDO Academy"><div className="chat-date">Demogesprek</div>{displayedMessages.map(m=>m.role==='system'?<div key={m.id} className="system-message"><Link2 size={13}/>{m.text}</div>:<div key={m.id} className={'message-row '+m.role}><div className="bubble"><p dir="auto" lang={m.answerLanguage}>{m.text}</p><div className="bubble-footer"><span>{m.role==='human'?(m.source||'Medewerker'):m.role==='assistant'?(m.source?.startsWith('AI ·')?'AI-assistent':'Demo-assistent'):'Jij'}{m.role==='assistant'&&m.answerLanguage?' · '+m.answerLanguage.toUpperCase():''} · {stamp(m)}</span>{m.role==='user'&&<CheckCheck size={14}/>}</div></div>{m.role==='assistant'&&<div className="message-feedback"><span>{m.source}</span><button title="Dit antwoord helpt" aria-label="Dit antwoord helpt" aria-pressed={m.feedback==='up'} disabled={previewOnly} onClick={()=>vote(m.id,'up')}><ThumbsUp size={12}/></button><button title="Dit antwoord helpt niet" aria-label="Dit antwoord helpt niet" aria-pressed={m.feedback==='down'} disabled={previewOnly} onClick={()=>vote(m.id,'down')}><ThumbsDown size={12}/></button></div>}</div>)}{(busy||pending&&!interrupted)&&conv.handoff==='none'&&<div className="typing"><span/><span/><span/><small>Antwoord wordt voorbereid</small></div>}</div>
        {!previewOnly&&!pending&&conv.handoff==='none'&&['en','nl'].includes(chatLanguage)&&<div className="quick-replies">{(englishChat?(conv.profile.interest?['What does it cost?','Which course options are there?','Speak to a person']:['Make-up','Hair','Which courses do you offer?']):conv.profile.interest?(conv.profile.format?['Wat zijn de kosten?','Plan adviesgesprek','Medewerker spreken']:['Volledig online','Hybride in Amsterdam','Wat zijn de kosten?']):['Make-up','Hair','Welke leerwegen zijn er?']).map(text=><button key={text} disabled={busy||previewOnly} onClick={()=>text==='Plan adviesgesprek'?openBooking():send(text)}>{text}</button>)}</div>}
        {previewOnly&&<div className="widget-bottom">Klantweergave · antwoord vanuit Gesprekken.</div>}
        {interrupted&&!previewOnly&&<div className="widget-bottom"><button disabled={busy} onClick={()=>{const m=conv.messages.find(x=>x.id===pending.id);if(m)void send(m.text,m.id);}}>Bewaard klantbericht · antwoord opnieuw ophalen</button></div>}
        <form className="chat-composer" onSubmit={e=>{e.preventDefault();send(input)}}><input ref={chatInputRef} aria-label="Typ je vraag" dir="auto" placeholder={englishChat?'Ask your question…':chatLanguage!=='nl'?'…':conv.handoff!=='none'?'Voeg iets toe voor de medewerker…':'Stel je vraag over JDO…'} value={input} maxLength={1500} onChange={e=>setInput(e.target.value)} disabled={busy||previewOnly||!!pending}/><button className="send-button" title="Verstuur bericht" aria-label="Verstuur bericht" disabled={busy||previewOnly||!!pending||!input.trim()}>{busy?<LoaderCircle className="spin" size={18}/>:<Send size={18}/>}</button></form>
       </div>
       <div className="chat-actions"><button className={'button '+(conv.channel==='website'?'whatsapp-button':'secondary')} disabled={busy||previewOnly} onClick={()=>conv.channel==='website'?setModal('transfer'):openBooking()}>{conv.channel==='website'?<MessageCircle size={17}/>:<CalendarDays size={17}/>} {conv.channel==='website'?'Verder via WhatsApp':'Plan adviesgesprek'}</button><button className="widget-human-button" title="Medewerker inschakelen" aria-label="Medewerker inschakelen" disabled={previewOnly||conv.handoff!=='none'} onClick={requestHandoff}><Headphones size={16}/><span>{conv.handoff==='none'?'Medewerker':conv.handoff==='waiting'?'Aangevraagd':'In gesprek'}</span></button></div>

    <div className="widget-bottom">{conv.channel==='website'?<button onClick={openBooking} disabled={busy||previewOnly}><CalendarDays size={14}/>Adviesgesprek plannen</button>:<span>Je gesprek blijft behouden.</span>}{!team?<button type="button" disabled={busy||resetting} onClick={resetChat}><RotateCcw size={14}/>{englishChat?'Reset chat':'Chat resetten'}</button>:<span>Demonstratie</span>}</div>
   </section>}
   <button ref={launcherRef} className={'chat-launcher '+(chatOpen?'is-open':'')} aria-expanded={chatOpen} aria-controls="jdo-chat" aria-label={chatOpen?'Chat sluiten':'Chat openen'} onClick={()=>chatOpen?closeChat():openChat()}>{chatOpen?<X size={25}/>:<><MessageCircle size={25}/><span>Stel je vraag</span><span className="launcher-dot"/></>}</button>
  </div>}
  {view!=='chat'&&<>
  <Sidebar className="jdo-sidebar"><SidebarHeader className="brand-header"><div className="brand-word">JDO<span>®</span></div><div className="brand-sub">ACADEMY</div><div className="studio-label">Medewerkerspaneel</div></SidebarHeader><SidebarContent><div className="nav-label">WERKRUIMTE</div><SidebarMenu className="nav-menu">{nav.filter(n=>n.id!=='settings'||manager).map(n=><SidebarMenuItem key={n.id}><SidebarMenuButton isActive={view===n.id} onClick={()=>go(n.id)} className="nav-button"><n.icon size={19}/><span>{n.label}</span>{n.id==='crm'&&conversations.length>0&&<span className="nav-count">{conversations.length}</span>}</SidebarMenuButton></SidebarMenuItem>)}</SidebarMenu><div className="sidebar-note"><div className="note-icon"><Link2 size={22}/></div><strong>Persoonlijk verder.</strong><p>Bekijk vragen, neem een gesprek over en help een bezoeker verder.</p><div className="tiny-channels"><Globe2 size={17}/><span>+</span><MessageCircle size={17}/><span>+</span><LayoutDashboard size={17}/></div></div></SidebarContent><SidebarFooter className="sidebar-footer"><button className="button secondary" onClick={async()=>{if(await execute({action:'logout'})){setPreview(false);setView('crm');window.location.hash='medewerkers';await refresh();}}}>Uitloggen</button><a href="#chat" className="back-to-website" onClick={e=>{e.preventDefault();go('chat');}}><Globe2 size={19}/><span>Terug naar de website</span><ChevronRight size={16}/></a></SidebarFooter></Sidebar>
  <main className={"workspace "+(view==='crm'?'inbox-workspace':'')}>
   <header className="topbar"><div className="breadcrumb"><SidebarTrigger className="mobile-menu"/><span>JDO Academy</span><span className="slash">/</span><strong>{nav.find(n=>n.id===view)?.label}</strong></div><span className="demo-badge"><CircleDot size={14}/>Demoomgeving</span></header>
   <div className="page-content">
    <div className="page-heading"><div><div className="eyebrow">JDO ACADEMY · MEDEWERKERS</div><h1>{title}</h1><p>{view==='crm'?'Een overzichtelijke plek voor vragen, advies en persoonlijke opvolging.':view==='knowledge'?'Beheer vragen, controleer bronnen en keur antwoorden goed voor de chat.':view==='settings'?'Stel in hoe de assistent antwoordt en wanneer een medewerker het gesprek overneemt.':'De volledige klantreis werkt als demo. Externe verbindingen zijn apart te activeren.'}</p></div>{view==='crm'&&<button className="button primary" onClick={()=>setModal('scenario')} disabled={busy}><Play size={16}/>Start demosituatie</button>}</div>
    {view==='crm'&&<>
     <div className="stats-grid"><Stat label="Gesprekken" value={conversations.length} icon={<MessageCircle/>}/><Stat label="Antwoorden" value={totalMessages} icon={<Sparkles/>}/><Stat label="Op te volgen" value={conversations.filter(c=>c.handoff!=='none'&&!c.taskDone).length} icon={<Headphones/>}/><Stat label="Adviesafspraken" value={conversations.filter(c=>c.booking).length} icon={<CalendarDays/>}/></div>
     <div className="staff-session-note"><CircleHelp size={16}/><p><strong>Klantgesprekken.</strong> Gebruik fictieve klantgegevens. Gesprekken worden centraal bewaard.</p></div>
     <div className="crm-layout">
      <section className="crm-list" aria-label="Gesprekkenlijst">
       <div className="panel-title"><h2>Inbox</h2><span className="tag neutral">{conversations.length}</span></div>
       <div className="search-box"><Search size={16}/><input aria-label="Zoek gesprekken" placeholder="Zoek naam of interesse…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
       <Tabs value={crmFilter} onValueChange={setCrmFilter} className="filter-tabs"><TabsList aria-label="Filter gesprekken">{['Alle','Opvolgen','Advies gepland'].map(v=><TabsTrigger key={v} value={v}>{v==='Advies gepland'?'Gepland':v}</TabsTrigger>)}</TabsList></Tabs>
       <div className="conversation-list">{filtered.map(c=><button key={c.id} className={'conversation-item '+(c.id===active?'selected':'')} aria-pressed={c.id===active} disabled={busy} onClick={()=>setActive(c.id)}>
        <div className="list-avatar">{c.profile.name?c.profile.name[0]:<UserRound size={16}/>}</div>
        <div className="conversation-preview"><div className="conversation-meta"><strong>{c.profile.name||'Nieuwe bezoeker'}</strong><time>{c.messages.at(-1)?stamp(c.messages.at(-1)!,'short'):''}</time></div><p>{c.messages.filter(m=>m.role!=='system').at(-1)?.text||'Start een gesprek'}</p><div className="conversation-tags"><span className={'status-tag status-'+c.stage.toLowerCase().replace(' ','-')}>{c.stage}</span><span className="conversation-channel">{c.channel==='website'?<Globe2 size={12}/>:<MessageCircle size={12}/>}</span></div></div>
       </button>)}{!filtered.length&&<p className="empty-message">Geen gesprekken gevonden.<br/>Probeer een andere zoekterm of filter.</p>}</div>
       <div className="inbox-list-footer"><span className="session-dot"/>Centraal opgeslagen</div>
      </section>
      {conv&&<>
       <section className="crm-thread" aria-label="Geselecteerd gesprek">
        <header className="thread-header"><div className="thread-identity"><div className="list-avatar">{conv.profile.name?conv.profile.name[0]:<UserRound size={17}/>}</div><div><h2>{conv.profile.name||'Nieuwe bezoeker'}</h2><span>{conv.channel==='website'?<Globe2 size={12}/>:<MessageCircle size={12}/>} {conv.channel==='website'?'Websitechat':'WhatsApp-demo'}</span></div></div><button className="icon-button" title="Klantchat bekijken" aria-label="Klantchat bekijken" onClick={()=>go('chat')}><Globe2 size={17}/></button></header>
        <div className={'handoff-bar '+(conv.handoff==='human'?'human-active':'')}><span>{conv.handoff==='human'?<Headphones size={16}/>:<Bot size={16}/>} {conv.handoff==='human'?'Medewerker neemt deel':conv.handoff==='waiting'?'Wacht op een medewerker':'Assistent behandelt dit gesprek'}</span>{conv.handoff!=='human'?<button className="button primary" onClick={takeOver}>Overnemen</button>:<button className="button secondary" disabled={posting} onClick={async()=>{
          if(agentInput.trim()&&!window.confirm('Je antwoord is nog niet verstuurd. Toch teruggeven aan de chatbot?'))return;
          if(await execute({action:'release',id:conv.id},'De chatbot neemt het volgende bericht over.'))setAgentInput('');
        }}>{ai?'Terug naar AI':'Terug naar chatbot'}</button>}</div>
        <div className="staff-transcript" ref={staffScrollRef} role="log" aria-label="Gespreksgeschiedenis" aria-live="polite"><div className="chat-date">Gespreksgeschiedenis</div>{conv.messages.map(m=>m.role==='system'?<div key={m.id} className="system-message"><Link2 size={13}/>{m.text}</div>:<div key={m.id} className={'staff-message '+(m.role==='user'?'customer':'team')}><span className="staff-message-author">{m.role==='user'?(conv.profile.name||'Bezoeker'):m.role==='human'?(m.source||'Medewerker'):m.source?.startsWith('AI ·')?'AI-assistent':'Demo-assistent'}<time dateTime={m.at}>{stamp(m,'full')}</time></span><div className="staff-bubble"><p>{m.text}</p></div>{m.role==='assistant'&&m.feedback&&<span className="staff-feedback" title="Beoordeling door de bezoeker">{m.feedback==='up'?<ThumbsUp size={12}/>:<ThumbsDown size={12}/>}{m.feedback==='up'?' Bezoeker: dit antwoord hielp':' Bezoeker: dit antwoord hielp niet'}</span>}{m.role==='assistant'&&m.source&&<span className="staff-source">{m.source}</span>}{m.role==='human'&&<button className="kb-suggest" onClick={()=>{setPendingProposal(proposal(conv,m.id));go('knowledge');}}>Toevoegen aan kennisbank</button>}</div>)}</div>
        {conv.handoff==='human'?<form className="agent-composer" onSubmit={replyAsAgent}><label htmlFor="agent-reply"><Send size={14}/>Antwoord aan bezoeker</label><textarea id="agent-reply" disabled={posting} value={agentInput} onChange={e=>setAgentInput(e.target.value)} maxLength={1500} placeholder="Schrijf je persoonlijke antwoord…" required/><div><small>Zichtbaar in de klantchat · demo</small><button className="button primary" disabled={posting||!agentInput.trim()}><Send size={15}/>Versturen</button></div></form>:<div className="composer-paused"><Headphones size={18}/><p><strong>Wil je persoonlijk helpen?</strong><span>Neem het gesprek over om een antwoord te schrijven.</span></p></div>}
       </section>
       <aside className="crm-context" aria-label="Klantgegevens en opvolging">
        <div className="panel-title"><h2>Klantgegevens</h2><UserRound size={16}/></div>
        <div className="context-scroll"><div className="detail-profile"><div><span>Interesse</span><strong>{conv.profile.interest||'Nog onbekend'}</strong></div><div><span>Leerweg</span><strong>{conv.profile.format||'Nog onbekend'}</strong></div><div><span>Medewerker</span><strong>{conv.owner}</strong></div><div className="profile-email"><span>E-mail</span><strong>{conv.profile.email||'Nog niet gedeeld'}</strong></div>
         <PhoneEditor key={'phone:'+conv.id} value={conv.profile.phone??''} save={(phone,previous)=>command({action:'phone',id:conv.id,phone,previous})}/>
         <div><span>Status</span><span className={'status-tag status-'+conv.stage.toLowerCase().replace(' ','-')}>{conv.stage}</span></div></div>
         <div className="summary-box"><div><FileText size={15}/><strong>Gesprekssamenvatting</strong><button title="Kopieer samenvatting" aria-label="Kopieer samenvatting" onClick={copySummary}><Copy size={14}/></button></div><p>{summary(conv)}</p></div>
         <div className="context-task"><div><Headphones size={15}/><strong>Persoonlijke opvolging</strong></div><p>{conv.taskDone?'Opvolgtaak afgerond.':conv.handoff==='waiting'?'Deze bezoeker vraagt om persoonlijke hulp.':conv.handoff==='human'?'Je hebt dit gesprek overgenomen.':'Neem het gesprek over wanneer dat nodig is.'}</p>{conv.handoff==='human'&&<button className="button secondary" disabled={busy} onClick={()=>execute({action:'task',id:conv.id,done:!conv.taskDone})}>{conv.taskDone?<RotateCcw size={14}/>:<Check size={14}/>} {conv.taskDone?'Taak heropenen':'Taak afronden'}</button>}</div>
         <NoteEditor key={conv.id} value={conv.note} save={(text,previous)=>command({action:'note',id:conv.id,text,previous})}/>
         {manager&&<button className="kb-link" onClick={()=>{if(window.confirm('Dit gesprek, het klantprofiel, de berichten, de notitie en de taak definitief verwijderen?'))void execute({action:'erase',id:conv.id,revision:conv.revision},'Gesprek verwijderd.');}}>Gespreksgegevens verwijderen</button>}
         {conv.booking&&<div className="booking-notice"><CalendarDays size={17}/><span>Voorbeeldafspraak<br/><strong>{conv.booking}</strong></span></div>}
         <div className="staff-demo-tools"><span><Clock3 size={14}/>Opvolging testen</span><button className="button secondary" onClick={followUp} disabled={!conv.simulated||busy||conv.followedUp||conv.handoff!=='none'||!!conv.booking}>{conv.followedUp?'Vervolgbericht getoond':'Simuleer 24 uur later'}</button></div>
        </div>
       </aside>
      </>}
     </div>
     <div className="staff-insights"><QuestionInsights conversations={conversations} onOpenChat={()=>go('chat')}/></div>
    </>}
    {view==='knowledge'&&<KnowledgeManager data={data} command={command} manager={manager} version={data.version} proposal={pendingProposal} clearProposal={()=>setPendingProposal(null)}/>}
    {view==='settings'&&manager&&<><BotSettings settings={settings} version={data.version} configured={configured} ai={ai} busy={busy||keyBusy} onSave={(options,version)=>execute({action:'settings',settings:options,version},'Instellingen opgeslagen.')}/><ImportPanel changed={refresh}/><section className="settings-panel kb-fields"><h2>Bewaartermijn</h2><p>De serverinstelling RETENTION_DAYS bepaalt na hoeveel dagen zonder activiteit een gesprek mag worden opgeruimd. Bij nul staat opruimen uit.</p><button className="button secondary" onClick={async()=>{if(window.confirm('Alle gesprekken die buiten de ingestelde bewaartermijn vallen definitief verwijderen, inclusief berichten, notities en taken?')){const r=await execute({action:'retention'});if(r)toast.success(r.deleted+' gesprekken verwijderd.');}}}>Verlopen gesprekken opruimen</button></section></>}
    {view==='settings'&&!manager&&<p>Alleen een beheerder kan de chatbotinstellingen wijzigen.</p>}
    {view==='connections'&&<><div className="connection-hero"><div className="connection-symbol"><Link2 size={28}/></div><div><h2>De ervaring staat. De koppelingen volgen.</h2><p>Je kunt de hele klantreis nu testen. WhatsApp-berichten, afspraken en CRM-acties worden gesimuleerd.</p></div></div><div className="connections-grid">{[{icon:Bot,title:'AI-assistent',status:ai?'Ingeschakeld':configured?'Ingesteld · uit':configured===false?'Niet ingesteld':'Status onbekend',text:ai?'OpenAI selecteert goedgekeurde antwoorden voor de klantvraag.':'Zolang AI uit staat, geeft de chat herkenbare demo-antwoorden uit de vaste regels en kennisbank.',active:ai},{icon:MessageCircle,title:'WhatsApp Business',status:'Gesimuleerd',text:'De overstap neemt het gesprek en klantprofiel mee naar een WhatsApp-demo. Er worden geen echte WhatsApp-berichten verstuurd.'},{icon:LayoutDashboard,title:'MailBlue / ActiveCampaign',status:'Gesimuleerd',text:'Contacten, samenvattingen en opvolgtaken verschijnen in het demo-CRM. Aansluiting op JDO’s eigen CRM vraagt om toegang tot hun account.'},{icon:CalendarDays,title:'Adviesgesprekken',status:'Voorbeeldafspraken',text:'Je kunt een moment selecteren en in het CRM terugzien. Er wordt geen externe agenda gewijzigd of bevestigingsmail verstuurd.'}].map(item=><section className="connection-card" key={item.title}><item.icon size={27}/><span className={'tag '+(item.active?'green-tag':'neutral')}>{item.status}</span><h3>{item.title}</h3><p>{item.text}</p></section>)}</div><section className="ai-key-panel"><h3>OpenAI · {settings.model}</h3><p>{configured===null?'De serverstatus is nog niet beschikbaar. De chat werkt in demomodus.':configured?'De sleutel staat op de server. Je kunt AI voor de chat activeren.':'OpenAI is niet ingesteld. Vul voor AI de sleutel in op de server (.env.local) en herstart de app.'}</p>{manager&&(ai?<div className="key-connected"><CheckCircle2 size={21}/><span>AI ingeschakeld voor de chat</span><button className="button secondary" disabled={busy} onClick={disconnectAI}>AI uitschakelen</button></div>:configured&&<form onSubmit={activateAI}><button className="button primary" disabled={keyBusy}>{keyBusy?'Controleren…':'AI inschakelen'}</button></form>)}<small>Inschakelen controleert de modeltoegang. Bij AI-antwoorden gaan recente chatberichten en geselecteerde goedgekeurde bronnen naar OpenAI. Gebruik fictieve gegevens. Alleen echte AI-antwoorden heten ‘AI-assistent’. De gekozen modus blijft bewaard.</small></section><div className="connection-footer"><CircleHelp size={20}/><p><strong>Voor de presentatie</strong><br/>Start een demosituatie, probeer de overstap en neem het gesprek over in het CRM. Gebruik fictieve contactgegevens. Demogegevens blijven centraal bewaard.</p><button className="button primary" onClick={()=>{setModal('scenario')}}><Play size={16}/>Demo starten</button></div></>}
    <footer className="page-footer"><span>JDO ACADEMY <span>×</span> INHOLLAND PROJECTTEAM</span><span>Prototype · centrale opslag · WhatsApp en boeking gesimuleerd</span></footer>
   </div>
  </main>
  </>}
  <Dialog open={modal!==null} onOpenChange={open=>{if(!open)setModal(null)}}><DialogContent className="jdo-dialog"><DialogHeader><DialogTitle>{modal==='transfer'?'Neem je gesprek mee.':modal==='booking'?'Plan een voorbeeldgesprek.':'Kies jouw demosituatie.'}</DialogTitle><DialogDescription>{modal==='transfer'?'Vervolg het gesprek in de WhatsApp-demo. Je eerdere vragen en voorkeuren blijven beschikbaar.':modal==='booking'?'Kies een fictief moment om de boekingsflow te testen. Dit maakt geen echte afspraak.':'Elke situatie start een nieuw gesprek. Eerdere demogesprekken blijven in het medewerkerspaneel beschikbaar.'}</DialogDescription></DialogHeader>
   {modal==='transfer'&&conv&&<><div className="transfer-visual"><div><Globe2 size={27}/><span>Website</span></div><Link2 size={25}/><div><MessageCircle size={27}/><span>WhatsApp</span></div></div><div className="transfer-summary"><strong>Deze context gaat mee</strong><p>{summary(conv)}</p><span><Check size={15}/> {conv.messages.filter(m=>m.role!=='system').length} berichten blijven behouden</span></div><p className="muted small">Je opent een simulatie op deze website. Er wordt geen telefoonnummer gebruikt.</p><button className="button whatsapp-button full" onClick={transfer} disabled={busy}><MessageCircle size={18}/>Open WhatsApp-demo</button></>}
   {modal==='booking'&&<form onSubmit={book} className="booking-form"><RadioGroup className="slot-grid" value={bookingSlot} onValueChange={setBookingSlot} aria-label="Kies een voorbeeldmoment" required>{bookingSlots.map((slot,i)=><label key={slot} htmlFor={"slot-"+i} className={'slot '+(slot===bookingSlot?'selected':'')}><RadioGroupItem id={"slot-"+i} value={slot}/><CalendarDays size={18}/><span>{slot}</span></label>)}</RadioGroup><div className="form-row"><label>Voornaam<input value={bookingName} onChange={e=>setBookingName(e.target.value)} placeholder="Bijvoorbeeld Emma" required maxLength={60}/></label><label>E-mailadres<input type="email" value={bookingEmail} onChange={e=>setBookingEmail(e.target.value)} placeholder="emma@example.com" required maxLength={120}/></label></div><p className="muted small">Gebruik fictieve gegevens. Er wordt geen e-mail verstuurd.</p><button className="button primary full" disabled={!bookingSlot}><Check size={17}/>Bevestig voorbeeldafspraak</button></form>}
   {modal==='scenario'&&<div className="scenario-list">{scenarios.map((s,i)=><button key={s.id} disabled={busy} onClick={()=>startScenario(s.id)}><span className={'scenario-icon scenario-'+i}>{i===0?<GraduationCap/>:i===1?<CircleHelp/>:<Headphones/>}</span><div><strong>{s.title}</strong><p>{s.detail}</p><small>Voorbeeldklant: {s.name}</small></div><Play size={17}/></button>)}<button className="blank-scenario" disabled={busy} onClick={()=>startScenario()}><Plus size={18}/><strong>Zelf een gesprek beginnen</strong></button></div>}
  </DialogContent></Dialog>
 </>;
}
function ProfileRow({label,value,icon}:{label:string;value:string;icon:React.ReactNode}){return <div className="profile-row"><span>{icon}{label}</span><strong className={!value?'unknown':''}>{value||'Nog onbekend'}</strong></div>}
function Stat({label,value,icon}:{label:string;value:number;icon:React.ReactNode}){return <div className="stat-card"><div>{icon}<span>{label}</span></div><strong>{value.toString().padStart(2,'0')}</strong><small>in het overzicht</small></div>}
