import type {Knowledge} from './knowledge.ts';

export const languageRequest = /^(?:(?:hi|hello)[,! ]+)?(?:can (?:i|we) (?:ask(?: (?:my|the|some|you))?(?: questions?)?|speak|chat|write)(?: to you)? in english|(?:can|do) you (?:speak|answer|reply)(?: in)? english|english(?: please)?)[?!. ]*$/i;

// Known Dutch turns can use the existing single-call path. Everything else can
// be interpreted by the model, including languages that use the Latin alphabet.
export function familiarDutch(text:string) {
  return /\b(?:welke|hoe|opleidingen|hebben jullie|wat kost|wat zijn|kan ik|waar|graag|hoeveel|bedankt|dankjewel|hoi|hallo)\b/i.test(text)
    && !/\b(?:taal|engels|spaans|frans|duits|arabisch|antwoord in|antwoordt in|reageer in|antwoorden in|reply in|answer in|english)\b/i.test(text)
    && !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(text);
}

export function englishTurn(text:string,previous?:string) {
  if (familiarDutch(text)) return false;
  return languageRequest.test(text) || /\b(?:what|which|please|thanks|hello|how|english|can i|can you|courses|options|would like)\b/i.test(text) || previous==='en';
}

export const offlineEnglish='Multilingual answers are currently unavailable. You can ask in Dutch or request a member of the JDO team.';
export function englishRules(text:string,kb:Knowledge[]) {
  if(languageRequest.test(text.trim()))return 'Yes, you can ask in English. In this demo I can help with basic questions about the hair course. What would you like to know?';
  if(/^(?:hello|hi|hey)[!. ]*$/i.test(text))return 'Hello! How can I help?';
  if(/^(?:thank you|thanks)[!. ]*$/i.test(text))return 'You’re welcome!';
  // Translate only the verified course options. A staff edit or withdrawal
  // immediately invalidates the translation of the affected claim.
  if(/^(?:what (?:are (?:the|my) (?:hair(?:styling)? (?:course )?options|options (?:with|for) hair(?:styling)?)|hair(?:styling)? (?:courses|options) (?:are available|do you (?:offer|have)))|hair(?:styling)?(?: options)?)[?!. ]*$/i.test(text.trim())){
    const source=kb.find(k=>k.status==='Goedgekeurd'&&k.id==='jdo-bron-hair'&&k.body==='Je kunt kiezen uit Online Guided, Hybrid, Immersion en de kennismakingsvariant Discover. De volledige Hairstyling Class telt 14 modules. JDO geeft hiervoor een richtduur van ongeveer 3,5 maanden.');
    if(source)return 'For Hairstyling, you can choose Online Guided, Hybrid or Immersion. Discover is the introductory option.';
  }
  return offlineEnglish;
}
