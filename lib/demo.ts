import { sharedPhone, validEmail } from './visitor-contact.ts';
import { compose, normalize, retrieve, type Knowledge } from './knowledge.ts';
import { defaults, type Settings } from './settings.ts';
export type { Knowledge } from './knowledge.ts';

export type Channel = 'website' | 'whatsapp';
export type Message = { id: string; role: 'user' | 'assistant' | 'human' | 'system'; text: string; channel: Channel; time: string; at?: string; source?: string; answerLanguage?:string; feedback?: 'up' | 'down' };

export type Profile = { name: string; email: string; phone?: string; interest: string; format: string; availability: string; experience: string; concern: string; replyLanguage?: string };
export type Conversation = { revision?:number; simulated?:boolean; pendingTurn?:{id:string;at:number}|null; id: string; messages: Message[]; profile: Profile; channel: Channel; stage: 'Nieuw' | 'In gesprek' | 'Opvolgen' | 'Advies gepland'; handoff: 'none' | 'waiting' | 'human'; booking: string; owner: string; note: string; taskDone: boolean; followedUp: boolean };
const originalEntries = [
 {id:'aanbod',title:'Opleidingen & leerwegen',body:'JDO Academy biedt opleidingen in hair en make-up. Er zijn drie leerwegen: Online Guided, Hybride en Immersion. Welke leerweg past, hangt af van je voorkeuren en agenda. Een program advisor helpt bij de keuze.',keywords:['opleiding','aanbod','leerweg','cursus','verschil'],source:'Interview 29 september 2026 · 01:35–03:23'},
 {id:'online',title:'Online Guided',body:'Bij Online Guided volg je de opleiding volledig online, in je eigen tempo. In het interview beschrijft JDO een pilot met maandelijkse calls met Juliette. Of deze begeleiding nu beschikbaar is, moet een adviseur bevestigen.',keywords:['online','thuis','eigen tempo','guided','begeleiding'],source:'Interview · 02:54–03:23'},
 {id:'hybride',title:'Hybride',body:'De hybride leerweg combineert online leren met fysieke lesdagen in Amsterdam. De precieze lesdata en beschikbaarheid moeten door een adviseur worden bevestigd.',keywords:['hybride','amsterdam','fysiek','combinatie','lesdagen'],source:'Interview · 02:02–02:25'},
 {id:'immersion',title:'Immersion',body:'Bij Immersion volg je de hair- of make-upopleiding online en combineer je die met een lesweek op locatie. Actuele locaties, data en beschikbaarheid moeten door JDO worden bevestigd.',keywords:['immersion','bali','locatie','buitenland','lesweek'],source:'Interview · 01:35–02:02'},
 {id:'prijs',title:'Prijzen & betalen',body:'De actuele prijs hangt af van de gekozen opleiding en leerweg. JDO bespreekt mogelijkheden voor termijnbetaling. Een adviseur moet de huidige prijs, voorwaarden en mogelijkheden bevestigen. In deze demo kunnen we geen korting of betaalregeling toezeggen.',keywords:['prijs','prijzen','kost','kosten','betalen','termijn','geld','korting','budget'],source:'Interview · 03:51 en 14:02–15:03'},
 {id:'advies',title:'Persoonlijk advies',body:'Een adviesgesprek duurt volgens het interview ongeveer 30 tot 45 minuten. De program advisor bespreekt je wensen en legt de opleidingen uit. Via de knop Plan adviesgesprek kun je in deze demo een voorbeeldafspraak kiezen. Dit maakt geen echte boeking.',keywords:['advies','afspraak','plannen','gesprek','bellen'],source:'Interview · 03:23–03:51'},
 {id:'datum',title:'Startdata & toelating',body:'Actuele startdata, toelatingseisen en beschikbare plaatsen zijn nog niet bevestigd voor dit prototype. Een medewerker van JDO kan dit persoonlijk met je bespreken.',keywords:['start','begin','wanneer','diploma','ervaring','toelating','certificaat','accreditatie'],source:'Nog te bevestigen door JDO'},
 {id:'persoonlijk',title:'Persoonlijke of onbekende vragen',body:'Voor persoonlijke omstandigheden, visa, klachten, annuleringen of afspraken die niet in de kennisbank staan, neemt een medewerker het gesprek over. De assistent doet hierover geen toezeggingen.',keywords:['visa','visum','klacht','annuleren','stoppen','medisch','ziek','terugbetalen'],source:'Afbakening van het prototype'},
];
const initialCategories: Record<string,string> = { prijs:'Prijzen en betalen', advies:'Advies en contact', persoonlijk:'Veelgestelde vragen' };
const openQuestions = [
  ['duur','Hoe lang duurt elke opleiding?', 'Opleidingen', 'duur,studiebelasting,hoelang'],
  ['locaties','Waar zijn de leslocaties?', 'Opleidingen', 'locatie,adres,parkeren'],
  ['voorwaarden','Welke betalingsvoorwaarden gelden?', 'Voorwaarden', 'voorwaarden,betaling,termijnen'],
  ['annuleren','Hoe werken annuleringen en terugbetalingen?', 'Voorwaarden', 'annuleren,terugbetaling,restitutie'],
  ['certificaten','Welk certificaat krijg ik en welke erkenning heeft het?', 'Certificaten', 'certificaat,erkenning,diploma'],
  ['materialen','Welke materialen moet ik meenemen?', 'Materialen', 'materiaal,benodigdheden,meenemen'],
  ['toegang','Hoe krijg ik toegang tot de online leeromgeving?', 'Online leeromgeving', 'toegang,inloggen,leeromgeving'],
  ['contact','Hoe en wanneer is JDO bereikbaar?', 'Advies en contact', 'contact,openingstijden,telefoon'],
  ['acties','Welke acties en kortingen gelden er?', 'Acties en bedrijfsinformatie', 'actie,korting,aanbieding'],
];
// The original interview text lives in this one catalogue. Only verified demo mechanics are initially published.
export const knowledge: Knowledge[] = [
  ...originalEntries.map(k=>({...k, category:initialCategories[k.id] ?? 'Opleidingen', status:'Concept' as const})),
  ...openQuestions.map(([id,title,category,tags])=>({id,title,category,keywords:tags.split(','),body:'',source:'Open vraag uit CONTROLE.md',status:'Concept' as const})),
  {id:'demo-afspraak',title:'Hoe plan ik een voorbeeldafspraak?', body:'Klik onderaan de chat op ‘Adviesgesprek plannen’. Kies een voorbeeldmoment en vul fictieve contactgegevens in. Je ziet de afspraak daarna in het medewerkerspaneel. Er wordt geen echte afspraak of bevestigingsmail verstuurd.',keywords:['voorbeeldboeking','voorbeeldafspraak','adviesgesprek plannen','demoafspraak'],source:'Gecontroleerde boekingsflow in dit prototype',category:'Veelgestelde vragen',status:'Goedgekeurd'},
];
// `at` is the full ISO timestamp; `time` stays for older clients and exports.
// The server runs in UTC, so the short time is fixed to Dutch time.
export function message(role:Message['role'],text:string,channel:Channel='website',source?:string):Message {const now=new Date();return {id:crypto.randomUUID(),role,text,channel,source,at:now.toISOString(),time:now.toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Amsterdam'})};}
// Date and time for display. Messages saved before `at` existed only have a time.
export function stamp(m:Pick<Message,'time'|'at'>,mode:'time'|'full'|'short'='time'):string {
  if(!m.at)return m.time;
  const d=new Date(m.at);if(Number.isNaN(d.getTime()))return m.time;
  const tz='Europe/Amsterdam',day=(x:Date)=>x.toLocaleDateString('nl-NL',{timeZone:tz});
  const time=d.toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit',timeZone:tz});
  if(mode==='time')return time;
  const today=day(d)===day(new Date());
  // Inbox: always show the day, so it is clear when the last message arrived.
  if(mode==='short'){
    const yesterday=day(d)===day(new Date(Date.now()-86400000));
    return (today?'Vandaag':yesterday?'Gisteren':d.toLocaleDateString('nl-NL',{day:'numeric',month:'short',timeZone:tz}))+' '+time;
  }
  const sameYear=d.toLocaleDateString('nl-NL',{year:'numeric',timeZone:tz})===new Date().toLocaleDateString('nl-NL',{year:'numeric',timeZone:tz});
  return (today?'Vandaag':d.toLocaleDateString('nl-NL',{weekday:'short',day:'numeric',month:'short',...(sameYear?{}:{year:'numeric'}),timeZone:tz}))+' · '+time;
}
export function createConversation(welcome = defaults.welcome):Conversation {return {id:crypto.randomUUID(),messages:[message('assistant',welcome,'website','Voorbeeldantwoord')],profile:{name:'',email:'',phone:'',interest:'',format:'',availability:'',experience:'',concern:''},channel:'website',stage:'Nieuw',handoff:'none',booking:'',owner:'Nog niet toegewezen',note:'',taskDone:false,followedUp:false};}
export function extractProfile(text:string,prior:Profile):Profile {
 const p={...prior}, t=text.toLowerCase();
 if(/make[ -]?up|visagie|visagist/.test(t)) p.interest='Make-up';
 if(/\bhair\b|kapper|haaropleiding/.test(t)) p.interest=p.interest==='Make-up'&&/ook|beide|allebei/.test(t)?'Hair & Make-up':'Hair';
 if(/beide|allebei/.test(t))p.interest='Hair & Make-up';
 if(/\bhybride\b|fysieke lessen|combinatie van|ook fysiek|in amsterdam/.test(t))p.format='Hybride';
 else if(/\bonline\b|eigen tempo|vanuit huis/.test(t))p.format='Online Guided';
 if(/immersion|lesweek/.test(t))p.format='Immersion';
 const days=text.match(/(?:ik\s+)?werk\s+(?:maar\s+)?((?:\d|vier|drie|twee|vijf|zes|een)\s+dagen|fulltime|parttime)/i);
 if(days)p.availability=days[0].replace(/^ik /i,'');
 if(/geen ervaring|beginner|nog nooit/.test(t))p.experience='Beginner';
 else if(/heb ervaring|ben kapper|ben visagist/.test(t))p.experience='Heeft ervaring';
 const name=text.match(/(?:ik heet|mijn naam is|noem me)\s+([\p{L}][\p{L}'-]*(?:\s+(?:van|de|der)\s+[\p{L}'-]+)?)/iu);
 if(name)p.name=name[1];
 const shared=sharedPhone(text);if(shared)p.phone=shared.number;
 const email=text.match(/[A-Z0-9._%+-]+@(?:[A-Z0-9-]+\.)+[A-Z]{2,}/i);if(email&&validEmail(email[0]))p.email=email[0];
 if(/te duur|budget|termijn|twijfel|betalen/.test(t))p.concern='Vragen over kosten of betaling';
 if(/visum|visa/.test(t))p.concern='Vraag over visum';
 return p;
}
export function summary(c:Conversation) {const p=c.profile;return [p.name?`${p.name} heeft interesse`: 'Bezoeker heeft interesse',p.interest?`in ${p.interest.toLowerCase()}.`:'in het opleidingsaanbod.',p.format?`Voorkeur: ${p.format}.`:'Leerweg nog te bespreken.',p.availability?`Beschikbaarheid: ${p.availability}.`:'',p.experience?`Ervaring: ${p.experience}.`:'',p.concern?`Aandachtspunt: ${p.concern}.`:'',c.booking?`Voorbeeldafspraak: ${c.booking}.`:'',c.handoff!=='none'?'Persoonlijke opvolging gevraagd.':''].filter(Boolean).join(' ');}
export function replyFor(text: string, c: Conversation, kb: Knowledge[], settings: Settings = defaults) {
  const profile = extractProfile(text,c.profile);
  const value = normalize(text);
  const history = c.messages.filter(m=>m.role==='user' && m.text!=='Ik wil mijn gesprek voortzetten.').slice(-3);
  const context = [c.profile.format,c.profile.interest,history.at(-1)?.text].filter(Boolean).join(' ');
  const result = retrieve(text,kb,context);
  const reply = (answer: string, source: string, handled = true, handoff = c.handoff, useKnowledge = false) =>
    ({text:answer, source, handled, profile, handoff, useKnowledge, retrieval:result});
  const direct = /\b(?:medewerker|adviseur)\b.*\b(?:praten|spreken|helpen|nodig|overneem\w*|overnemen)\b|\b(?:graag|met|een)\s+(?:een\s+)?(?:medewerker|adviseur)\b|\b(?:medewerker|mens|persoon|adviseur)\s+(?:spreken|inschakelen)|\b(?:spreken met|praat met|spreek met|wil|naar)\s+(?:(?:een|de|met)\s+)*(?:mens|medewerker|adviseur)\b|^(?:mens|medewerker)$/.test(value);
  const configured = settings.handoffWords.split(',').map(normalize).filter(Boolean).some(w=>(' '+value+' ').includes(' '+w+' '));
  if (direct || configured) return reply('Ik zet je vraag met de gespreksgeschiedenis klaar voor een medewerker in deze demo.', 'Overdracht aan medewerker',true,'waiting');
  if (/^(wat weet je|samenvatting|herinner je|wat zei ik)/.test(value)) return reply(summary({...c,profile}),'Gesprekscontext');
  if (/^(bedankt|dankjewel|dank je)( wel)?$/.test(value)) return reply(settings.style==='Zakelijk'?'Graag gedaan.':'Graag gedaan!','Vaste regels');
  if (/^(hallo|hoi|hi|hey|goedemorgen|goedemiddag|goedenavond)$/.test(value)) return reply(settings.style==='Zakelijk'?'Welkom. Waarmee kan ik u helpen?':'Hoi! Waarmee kan ik je helpen?', 'Vaste regels');
  if (/^(?:ik weet (?:nog |eigenlijk |echt )?(?:niet (?:goed )?waar ik moet beginnen|niet wat ik wil)|waar (?:kan|moet) ik beginnen|kun (?:je|jij) (?:me|mij) helpen|kunt u (?:me|mij) helpen)[?!. ]*$/i.test(text.trim())) {
    return reply(settings.style==='Zakelijk'?'Wat zou u het liefst willen leren? Dan kijken we samen waar u kunt beginnen.':'Wat zou je het liefst willen leren? Dan kijken we samen waar je kunt beginnen.', 'Gespreksreactie');
  }
  if (/^(?:ok[eé]?|oké|goed|helemaal goed|prima|top|duidelijk|helemaal duidelijk)[!. ]*$/i.test(text.trim()))return reply(settings.style==='Zakelijk'?'Prima. Heeft u nog een vraag?':'Prima! Heb je nog een vraag?', 'Gespreksreactie');
  if (/^(?:tot ziens|doei|fijne dag|tot later)[!. ]*$/i.test(text.trim()))return reply('Fijne dag!', 'Gespreksreactie');
  if (!text.includes('?') && !result.matches.length && !/\b(wat|hoe|kan|welke|wanneer|waar|waarom|kost|kosten|prijs|betaling|betalen)\b/.test(value)) {
    if (profile.interest && !profile.format && /hair|make[ -]?up|visagie/.test(value)) return reply('Je hebt interesse in '+profile.interest.toLowerCase()+'. Wil je online leren of zou je ook fysieke lessen willen volgen?', 'Opleidingskeuze');
    if (/ik heet|mijn naam is|noem me|@/.test(text.toLowerCase())) return reply('Dank je. Je gegevens staan in het demo-klantprofiel. Waar kan ik je verder mee helpen?', 'Klantprofiel');
    if (/twijfel|nadenken/.test(value)) return reply('Waar twijfel je vooral over: de leerweg, de beschikbare tijd of de kosten?', 'Opleidingskeuze');
  }
  const answer = compose(result.matches,result.missing,settings);
  const waiting = settings.handoffOnMissing && result.missing.length > 0;
  return reply(answer+(waiting?' Ik heb je vraag klaargezet voor een medewerker.':''), result.matches.map(k=>k.title).join(' · ') || 'Geen bevestigd antwoord', !result.missing.length, waiting?'waiting':c.handoff,true);
}
export const scenarios=[{id:'nieuw',title:'Nieuwe geïnteresseerde',detail:'Van eerste vraag naar opleidingskeuze',text:'Ik wil een make-upopleiding doen. Ik werk vier dagen per week.',name:'Emma'},{id:'twijfel',title:'Twijfelende klant',detail:'Vragen over kosten en mogelijkheden',text:'Ik wil hair online volgen, maar ik twijfel over de kosten. Kan ik in termijnen betalen?',name:'Noa'},{id:'persoonlijk',title:'Persoonlijke vraag',detail:'Van assistent naar een medewerker',text:'Ik wil make-up in Amsterdam volgen. Kunnen jullie mij helpen met een visum?',name:'Alex'}];
