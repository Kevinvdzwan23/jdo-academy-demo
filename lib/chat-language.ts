import type {Knowledge} from './knowledge.ts';

export const languageRequest = /^(?:(?:hi|hello)[,! ]+)?(?:can (?:i|we) (?:ask(?: (?:my|the|some|you))?(?: questions?)?|speak|chat|write)(?: to you)? in english|(?:can|do) you (?:speak|answer|reply)(?: in)? english|english(?: please)?)[?!. ]*$/i;

// Known Dutch turns can use the existing single-call path. Everything else can
// be interpreted by the model, including languages that use the Latin alphabet.
export function familiarDutch(text:string) {
  return /\b(?:welke|hoe|opleidingen|hebben jullie|wat kost|wat zijn|kan ik|waar|graag|hoeveel|bedankt|dankjewel|hoi|hallo)\b/i.test(text)
    && !/\b(?:taal|engels|spaans|frans|duits|arabisch|antwoord in|antwoordt in|reageer in|antwoorden in|reply in|answer in|english)\b/i.test(text)
    && !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(text);
}

// English evidence comes from the newest message itself, never from the
// language of earlier turns. A short question such as "what does it cost?" must
// be recognised as English even directly after Dutch turns.
const englishOpener=/^(?:(?:hi|hello|hey)[,! ]+)?(?:what|which|how|when|where|who|why|does|did|could|would|should|do (?:you|i|we|they)|can (?:i|we|you)|is there|are there|am i|i(?:'d|’d| would| want| need| am|'m|’m| have)|please|tell me|thanks|thank you)\b/i;
const englishStrong=/\b(?:cost|costs|price|prices|does|available|please|would|could|should)\b/i;
const englishWords=/\b(?:the|and|with|much|many|about|your|you|there|from|this|that|have|course|courses|classes|payment|installments?|discount|fees?|duration)\b/gi;
export function englishEvidence(text:string) {
  const t=text.trim();
  if (!t || familiarDutch(t)) return false;
  if (/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(t)) return false;
  if (englishOpener.test(t) || englishStrong.test(t)) return true;
  return new Set((t.toLowerCase().match(englishWords)??[])).size>=2;
}

export function englishTurn(text:string,previous?:string) {
  if (familiarDutch(text)) return false;
  return languageRequest.test(text) || englishEvidence(text) || /\b(?:what|which|please|thanks|hello|how|english|can i|can you|courses|options|would like)\b/i.test(text) || previous==='en';
}

export const offlineEnglish='Multilingual answers are currently unavailable. You can ask in Dutch or request a member of the JDO team.';
export function englishRules(text:string,kb:Knowledge[]) {
  if(languageRequest.test(text.trim()))return 'Yes, you can ask in English. In this demo I can help with basic questions about the hair course. What would you like to know?';
  if(/^(?:hello|hi|hey)[!. ]*$/i.test(text))return 'Hello! How can I help?';
  if(/^(?:thank you|thanks)[!. ]*$/i.test(text))return 'You’re welcome!';
  // Translate only the verified course options. A staff edit or withdrawal
  // immediately invalidates the translation of the affected claim.
  if(/^(?:(?:[a-z]{2,6} are (?:the|my) (?:hair(?:styling)? (?:course )?options|options (?:with|for) hair(?:styling)?)|what hair(?:styling)? (?:courses|options) (?:are available|do you (?:offer|have)))|hair(?:styling)?(?: options)?)[?!. ]*$/i.test(text.trim())){
    const source=kb.find(k=>k.status==='Goedgekeurd'&&k.id==='jdo-bron-hair'&&k.body==='Je kunt kiezen uit Online Guided, Hybrid, Immersion en de kennismakingsvariant Discover. De volledige Hairstyling Class telt 14 modules. JDO geeft hiervoor een richtduur van ongeveer 3,5 maanden.');
    if(source)return 'For Hairstyling, you can choose Online Guided, Hybrid or Immersion. Discover is the introductory option.';
  }
  return offlineEnglish;
}

// Use multiple words for language evidence. Brand names such as Hair and
// Immersion, quoted product names and a single misspelling do not set a language.
export function answerLanguageHint(text:string,previous?:string):string|undefined {
  if(languageRequest.test(text.trim()))return 'en';
  if(/\b(?:answer|reply|respond|speak|chat|write|parle|réponds|antwoord|reageer|schrijf|praat)\b.{0,30}\b(?:in|en|op)\b/i.test(text))return undefined;
  if(/\b(?:x['’]inhuma|x['’]inhu|għall-|għażliet|kemm jiswa|jekk jogħġbok)\b/iu.test(text))return 'mt';
  if(familiarDutch(text))return 'nl';
  if(englishEvidence(text)||/\b(?:are the|is the|can (?:i|we|you)|do you|do i|how much|tell me|would like|what(?:'s| is| are)|options (?:with|for)|and (?:the|how))\b/i.test(text))return 'en';
  // A product choice or price follow-up inherits the language already in use.
  if(previous && /^(?:(?:online guided|hybrid[e]?|immersion|discover|hair(?:styling)?|make[ -]?up)(?:\s+(?:please|dan))?|[€?!.\d\s]+)[?!. ]*$/i.test(text.trim()))return previous;
  return undefined;
}

export function unexpectedDutch(text:string,language?:string) {
  if(!language || ['nl','af'].includes(language.toLowerCase().split('-')[0]))return false;
  const strong=/\b(?:opleiding(?:en)?|leerweg(?:en)?|kennismakingsvariant|praktijkdagen|volg je|je kunt|je hebt|je krijgt|je betaalt|een medewerker|geen bevestigd|tijdelijk niet beschikbaar|ik heb je|het team|de opties voor|dat kan|graag gedaan)\b/i;
  return strong.test(text)||new Set(text.toLowerCase().match(/\b(?:het|een|zijn|voor|bij|wordt|kunnen|jullie|omdat|daar|deze|antwoord|bedankt|welke|waarmee|maanden|weken|maandelijkse)\b/g)).size>=2;
}

const offlineMessages:Record<string,string>={
  en:offlineEnglish,
  mt:'L-assistent multilingwi bħalissa mhux disponibbli. Erġa’ pprova aktar tard jew ikkuntattja lit-tim ta’ JDO.',
  de:'Die mehrsprachige Assistenz ist gerade nicht verfügbar. Bitte versuche es später noch einmal oder kontaktiere das JDO-Team.',
  fr:'L’assistant multilingue est temporairement indisponible. Réessaie plus tard ou contacte l’équipe JDO.',
  es:'El asistente multilingüe no está disponible ahora. Inténtalo más tarde o contacta con el equipo de JDO.',
  ar:'المساعد متعدد اللغات غير متاح مؤقتًا. يرجى المحاولة لاحقًا أو التواصل مع فريق JDO.',
  ja:'現在、多言語アシスタントは利用できません。後ほど再度お試しいただくか、JDOのスタッフにお問い合わせください。'
};
export function offlineMessage(language?:string){
  return offlineMessages[language?.toLowerCase().split('-')[0]??'en']??offlineEnglish;
}
