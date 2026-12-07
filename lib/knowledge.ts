import {sharedPhone} from './visitor-contact.ts';
import type { Conversation } from './demo.ts';
import type { Settings } from './settings.ts';

export const states = ['Concept', 'Goedgekeurd', 'Afgewezen', 'Verouderd'] as const;
export type State = typeof states[number];
export type Knowledge = {
  id: string; title: string; body: string; keywords: string[]; source: string;
  official?: boolean; category: string; status: State; revisionOf?: string; reviewedAt?: string;
};
export const categories = ['Opleidingen', 'Prijzen en betalen', 'Advies en contact', 'Veelgestelde vragen', 'Voorwaarden', 'Certificaten', 'Materialen', 'Online leeromgeving', 'Acties en bedrijfsinformatie'];
export function blankEntry(category = categories[3]): Knowledge {
  return { id: crypto.randomUUID(), title: '', body: '', keywords: [], source: '', category, status: 'Concept' };
}
export function normalize(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\d]+/gu, ' ').trim();
}
const stop = new Set('toch eens graag wel weten meer vertellen iets eigenlijk jullie over aan alle als bij daar dat de deze die dit door een en er gaan graag heb hebben het hier hoe hoeveel hun ik in is je jij jouw jullie kan kun krijgen krijg mag me met mijn moet mogen naar of om ons onze op ook over te ter tot u uw van voor waar wat we wel welk welke wil wordt wou zijn zo zit ze weten eigenlijk geldt vertellen precies werkt werken ongeveer normaal gemiddeld trouwens hierbij nodig wanneer'.split(' '));
// Normalize Dutch question vocabulary without binding answers to fixed record IDs.
const synonyms: [string, RegExp][] = [
  ['kosten', /\b(hoe duur|wat betaal ik|kost(?:en|prijs)?|prijs|prijzen|bedrag|tarief|tarieven|budget)\b/g],
  ['betaling', /\b(termijn\w*|termijnen|betaal\w*|betaling\w*|betalen|gespreid)\b/g],
  ['duur', /\b(hoe lang|hoelang|duurt|duren|tijdsduur|studieduur)\b/g],
  ['startdatum', /\b(startdata|startdat\w*|startmoment\w*|begindat\w*|beginnen|begint|begin|start(?:en)?)\b/g],
  ['materiaal', /\b(benodigdheden|materialen|materiaal\w*|leskit|lespakket)\b/g],
  ['toegang', /\b(inlog\w*|inloggen|login|wachtwoord|toegang)\b/g],
  ['annulering', /\b(annule\w*|afzeg\w*)\b/g], ['restitutie', /\b(terugbetal\w*|terugbeta\w*|refund|geld terug)\b/g],
  ['diploma', /\b(certific\w*|diploma\w*)\b/g], ['erkenning', /\b(erkend\w*|erkenning\w*|accredit\w*)\b/g],
  ['korting', /\b(acties?|aanbieding\w*|korting\w*)\b/g], ['locatie', /\b(locaties?|adres|plaatsvinden)\b/g],
  ['opleiding', /\b(opleiding\w*|cursus\w*|studie)\b/g], ['leerweg', /\b(leerwegen|leerweg|leervorm\w*)\b/g],
  ['boeken', /\b(boek(?:en)?|reserveren|inplannen|plannen|plan)\b/g],
  ['gesprek', /\b(adviesgesprek(?:ken)?|intakegesprek(?:ken)?|kennismakingsgesprek(?:ken)?|gesprekken|intake)\b/g],
  ['voorbeeldafspraak', /\b(voorbeeldboeking|demoafspraak|voorbeeldafspraak)\b/g],
  ['openingstijd', /\b(openingstijd\w*|openingsur\w*|geopend|bereikbaar\w*)\b/g],
];
function tokens(s: string) {
  let value = normalize(s);
  for (const [token, pattern] of synonyms) value = value.replace(pattern, token);
  return new Set(value.split(/\s+/).filter(w => w.length > 1 && !stop.has(w)));
}
const facts = new Set([...synonyms.map(([k]) => k), 'begeleiding', 'parkeren', 'toelating', 'voorwaarden', 'contact']);
const broad = new Set(['opleiding','leerweg','online','guided','hybride','immersion','make','up','hair','jdo','academy','demo']);
const tracks = ['online guided','hybride','immersion','hair','make up'];
function scopes(s: string) {
  // Official names are "Hybrid" and "Hairstyling"; map them onto the track words.
  const t = ' ' + normalize(s).replace(/\bonline\b(?! guided| leeromgeving)/g, 'online guided')
    .replace(/\bhybrid\b/g, 'hybride').replace(/\bhairstyl\w*\b/g, 'hair').replace(/\bmakeup\b/g, 'make up') + ' ';
  return tracks.filter(w => t.includes(' ' + w + ' '));
}
// An item about "Make-up of Hairstyling" covers both subjects, so it is not
// specific to the subject the visitor did not mention.
function partialTracks(itemScope: string[], scope: string[]) {
  const both = itemScope.includes('hair') && itemScope.includes('make up');
  return itemScope.filter(w => !scope.includes(w) && !(both && (w === 'hair' || w === 'make up')));
}
// An amount of time answers a duration question only for the same activity.
const durationText = /\b(?:\d+(?:[.,]\d+)?|half|kwartier|een)\s*(?:min(?:uut|uten)?|uur|uren|dagen|weken|maanden|jaar)\b/i;
function asksDuration(text:string) {
  return tokens(text).has('duur') || /\b(?:hoeveel tijd|hoeveel (?:minuten|uren|weken)|tijd (?:inplannen|reserveren|uittrekken)|tijd neemt)\b/i.test(text);
}
export function durationFits(question:string, answer:string, context='', sourceTitle='') {
  if (!durationText.test(answer)) return true;
  const meeting=(text:string)=>tokens(text).has('gesprek') || /\bafspraak\b/i.test(text);
  const describesMeeting=meeting(sourceTitle+' '+answer);
  if(!describesMeeting) return true;
  // Other time limits (e.g. cancellation windows) can legitimately answer non-duration questions.
  const meetingDuration=asksDuration(sourceTitle) || /\b(?:duurt|duren|tijdsduur|minuten|minuut|kwartier)\b/i.test(answer);
  if(!meetingDuration)return true;
  const words=tokens(question);
  if(!asksDuration(question))return false;
  if(meeting(question))return true;
  if(words.has('opleiding') || words.has('leerweg') || scopes(question).length)return false;
  return meeting(context);
}
export function searchKnowledge(query: string, kb: Knowledge[], context = '') {
  const words = tokens(query);
  const wanted = [...words].filter(w => facts.has(w) && !broad.has(w));
  const explicit = scopes(query);
  const scope = explicit.length ? explicit : scopes(context);
  return kb.filter(k => k.status === 'Goedgekeurd' && k.body.trim()).map(k => {
    const key = [k.title, ...k.keywords].join(' ');
    const keys = tokens(key);
    const match = [...words].filter(w => keys.has(w));
    const subjects = [...words].filter(w=>!facts.has(w) && !broad.has(w));
    const answerWords = tokens(k.body);
    const unique = match.filter(w => !broad.has(w));
    const itemScope = scopes(key);
    const differentTrack = (group: string[]) => group.some(w=>scope.includes(w)) && group.some(w=>itemScope.includes(w)) && !group.some(w=>scope.includes(w) && itemScope.includes(w));
    const foreign = differentTrack(tracks.slice(0,3)) || differentTrack(tracks.slice(3));
    const partialScope = partialTracks(itemScope, scope).length > 0;
    const exact = normalize(k.title) === normalize(query);
    const factsInSource = tokens(k.title+' '+k.body);
    const fitsQuestion = durationFits(query,k.body,context,k.title);
    const substantive = subjects.filter(w=>!['open','leren','vertel','meer','krijg','krijgen'].includes(w));
    const coversSubject = substantive.every(w=>keys.has(w)||answerWords.has(w));
    const coversFacts = wanted.every(w=>factsInSource.has(w) ||
      (w==='duur' && durationText.test(k.body)) || (keys.has(w) && !durationText.test(k.body)));
    const relevant = fitsQuestion && !foreign && (!partialScope || exact)
      && (exact || (coversFacts && coversSubject && unique.length>0));
    const score = match.length + unique.length * 2 + scope.filter(w=>itemScope.includes(w)).length * 4 + (exact ? 20 : 0);
    return {item: k, score: relevant ? score + (k.official ? 0.5 : 0) : 0};
  }).filter(x=>x.score > 0).sort((a,b)=>b.score-a.score);
}
export function retrieve(question: string, kb: Knowledge[], context = '') {
  const compound = kb.find(k=>k.status==='Goedgekeurd' && normalize(k.title)===normalize(question));
  const parts = compound ? [question] : question.split(/[?;!\n]+|,\s*(?=(?:en |of )?(?:wat|hoe|welke|waar|kan|mag|wanneer|duur|locatie|startdat\w*|prijs|kosten)\b)|\s+(?:en|of)\s+(?=(?:wat|hoe\w*|welk\w*|waar\w*|wie|wanneer|kan|krijg|mag|moet|is|zijn|heb|kost\w*|startdat\w*|prijs|duur|locatie)\b)/i).map(p=>p.replace(/^(en|of)\s+/i,'').trim()).filter(Boolean);
  const matches: Knowledge[] = [], candidates = new Map<string, Knowledge>(), missing: string[] = [];
  let prior = scopes(question).length === 1 ? question : context;
  for (const part of parts) {
    const ranked = searchKnowledge(part,kb,prior);
    for (const {item} of ranked.slice(0,4)) candidates.set(item.id,item);
    if (!ranked.length || (ranked[1]?.score === ranked[0].score && ranked[1].item.body !== ranked[0].item.body)) missing.push(part);
    else if (!matches.some(k=>k.id === ranked[0].item.id)) matches.push(ranked[0].item);
    if (scopes(part).length) prior = part;
  }
  return { parts, matches, candidates: [...candidates.values()].slice(0,8), missing };
}
// The model gets a small shortlist. Body text can surface a paraphrase when the title alone misses it.
export function aiCandidates(question:string, kb:Knowledge[], ranked:Knowledge[], context='') {
  const refersBack=/\b(dat|die|dit|daar|daarvan|daarover|dan|daarvoor)\b/i.test(question);
  const query=tokens(question);
  const contextual=tokens(context);
  const approved=kb.filter(k=>k.status==='Goedgekeurd' && k.body.trim());
  const secondary=approved.map(item=>{
    const heading=tokens([item.title,...item.keywords].join(' ')), body=tokens(item.body);
    const score=[...query].reduce((n,w)=>n+(heading.has(w)?3:body.has(w)?1:0),0);
    return {item,score:score + (refersBack && [...contextual].some(w=>heading.has(w)) ? 0.5 : 0)};
  }).filter(hit=>hit.score>0).sort((a,b)=>b.score-a.score);
  return [...new Map([...ranked,...secondary.map(hit=>hit.item)].map(item=>[item.id,item])).values()].slice(0,8);
}
export function compose(items: Knowledge[], missing: string[], settings: Settings) {
  const opening = items.length ? ({ Informeel:'Zeker! ', Neutraal:'', Zakelijk:'Ter informatie: ' })[settings.style] : ({Informeel:'Ik kijk graag met je mee. ', Neutraal:'', Zakelijk:'Dank voor uw vraag. '})[settings.style];
  const label = missing.length && items.length ? 'Over “' + missing.join(' / ').slice(0,220) + '”: ' : '';
  return opening + [...items.map(k => k.body), ...(missing.length || !items.length ? [label + settings.missing] : [])].join('\n\n');
}
export function relatedEntries(draft: Knowledge, all: Knowledge[]) {
  const query = tokens([draft.title,...draft.keywords].join(' '));
  return all.filter(k=>k.id!==draft.id && k.id!==draft.revisionOf && k.status!=='Afgewezen').flatMap(k=>{
    const other = tokens([k.title,...k.keywords].join(' '));
    const overlap = [...query].filter(w=>other.has(w));
    const similarity = overlap.length / Math.max(1, Math.min(query.size,other.size));
    const sameQuestion = normalize(k.title) === normalize(draft.title);
    if (!sameQuestion && (similarity < .45 || !overlap.some(w=>!broad.has(w)))) return [];
    const sameAnswer = normalize(k.body) === normalize(draft.body);
    return [{ item:k, label: sameAnswer ? 'Vergelijkbaar antwoord' : 'Mogelijk tegenstrijdig antwoord', sameQuestion, sameAnswer }];
  });
}
export function editEntry(item: Knowledge, all: Knowledge[]): Knowledge {
  if (item.status !== 'Goedgekeurd') return {...item};
  return {...(all.find(k=>k.revisionOf===item.id && k.status==='Concept') ??
    {...item, id: crypto.randomUUID(), revisionOf:item.id, status:'Concept' as State, reviewedAt:undefined})};
}
export function saveDraft(all: Knowledge[], draft: Knowledge) {
  const entry: Knowledge = {...draft,title:draft.title.trim(),body:draft.body.trim(),source:draft.source.trim(),status:'Concept'};
  delete entry.reviewedAt;
  if (!entry.title) throw Error('Vul de vraag of het onderwerp in.');
  return all.some(k=>k.id===entry.id) ? all.map(k=>k.id===entry.id?entry:k) : [entry,...all];
}
export function approve(all: Knowledge[], id: string, checked: boolean): Knowledge[] {
  const item = all.find(k=>k.id===id);
  if (!item || item.status!=='Concept' || !item.title.trim() || !item.body.trim() || !item.source.trim()) throw Error('Vul een vraag, antwoord en bron in en sla het concept op.');
  if (/^(Open vraag uit CONTROLE\\.md|Nog te bevestigen door JDO)$/i.test(item.source.trim())) throw Error('Vervang de openstaande bron door de bevestiging van JDO.');
  if (!checked) throw Error('Controleer de inhoud, bron, persoonsgegevens en eventuele overlap.');
  const related = relatedEntries(item,all);
  if (related.some(r=>r.item.status==='Goedgekeurd' && r.sameQuestion)) throw Error('Er is al een goedgekeurde versie van deze vraag. Bewerk die versie of markeer deze eerst als verouderd.');
  const published: Knowledge = {...item, id:item.revisionOf ?? item.id, status:'Goedgekeurd', reviewedAt:new Date().toISOString()};
  delete published.revisionOf;
  return [published, ...all.filter(k=>k.id!==item.id && k.id!==published.id)];
}
export function redact(text: string, profile?: Conversation['profile']) {
  const supplied = sharedPhone(text);
  if (supplied) text = text.split(supplied.number).join('[telefoon]');
  const phone = profile?.phone?.trim();
  let s = (phone ? text.split(phone).join('[telefoon]') : text).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[e-mail]')
    .replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]){10,30}\b/gi,'[rekeningnummer]')
    .replace(/(?:\+31|0031|0)[\s().-]*(?:\d[\s().-]*){8,10}(?!\d)/g,'[telefoon] ')
    .replace(/\b\d{4}\s?[a-z]{2}\b/gi,'[postcode]')
    .replace(/\b[\p{L}-]+(?:straat|laan|weg|gracht|plein)\s+\d+[a-z]?\b/giu,'[adres]')
    .replace(/\b(?:order|bestelling|klantnummer|studentnummer|boekingsnummer)\s*(?:nr\.?|nummer|#|:)?\s*[\d-]{3,}/gi,'[referentie]');
  for (const name of (profile?.name ?? '').split(/\s+/).filter(n=>n.length>2)) {
    s=s.replace(new RegExp('\\b'+name.replace(/[.*+?^$\u007b\u007d()|[\]\\]/g,'\\$&')+'\\b','gi'),'[naam]');
  }
  return s.replace(/(?:ik heet|mijn naam is|noem me)\s+[\p{L}'-]+(?:\s+(?:van|der|de|den)\s+[\p{L}'-]+)*/giu,'[naam]')
    .replace(/\b(Hoi|Hallo|Beste|Hi|Dag)\s+[\p{Lu}][\p{L}'-]+(?=[,!:])/gu,'$1 [naam]');
}
export function proposal(c: Conversation, messageId: string): Knowledge | null {
  const index = c.messages.findIndex(m=>m.id===messageId && m.role==='human');
  if(index<0) return null;
  const customer = c.messages.slice(0,index).filter(m=>m.role==='user' && m.text!=='Ik wil mijn gesprek voortzetten.');
  const substantive = customer.filter(m=>! /^(?:(?:ik wil|ik wil graag|kan ik|graag|mag ik) )?(?:met )?(?:een )?(?:medewerker|adviseur|mens)(?: spreken| inschakelen)?$/.test(normalize(m.text)) &&
    !/^(bedankt|dank je|ja|nee|ok|oke)$/.test(normalize(m.text)));
  const question = substantive.at(-1) ?? customer.at(-1);
  return {...blankEntry(),title:redact(question?.text ?? '', c.profile).slice(0,300),body:redact(c.messages[index].text,c.profile),source:'Medewerkersantwoord'};
}

