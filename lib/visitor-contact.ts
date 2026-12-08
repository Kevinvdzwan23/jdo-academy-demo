export function validPhone(value: string) {
  return value.length <= 32 && /^\+?[\d ().-]+$/.test(value) && /^\d{6,15}$/.test(value.replace(/\D/g, ''));
}

// Only read a number the visitor explicitly offers as their own contact detail.
export function sharedPhone(text: string) {
  const match = /(?:^|[.!?,;]\s*|\b(?:en|and)\s+)(?:(?:hoi|hallo|hi|hello)[ ,]+)?(mijn (?:nieuwe? )?(?:telefoon ?nummer|tel(?:\.|efoon)?(?: ?nr\.?)?|mobiele? ?nummer|mobiel|gsm|06|nummer)|je (?:kunt|kan) (?:me|mij) bereiken op|my (?:new )?(?:phone number|mobile number|number)|you can reach me (?:on|at)|meine (?:neue )?(?:telefonnummer|handynummer|nummer)|mein handy|mon (?:nouveau )?(?:num[ée]ro(?: de t[ée]l[ée]phone| de portable)?|portable|t[ée]l[ée]phone)|mi (?:nuevo )?(?:n[úu]mero(?: de tel[ée]fono| de m[óo]vil)?|tel[ée]fono|m[óo]vil)|il mio (?:nuovo )?(?:numero(?: di telefono| di cellulare)?|cellulare)|o meu (?:novo )?(?:n[úu]mero(?: de telefone| de telem[óo]vel)?|telem[óo]vel|celular)|meu (?:n[úu]mero|celular|telefone))\s*(?:(?:is|ist|est|es|è|é)\s+|[:=]\s*)?(\+?\(?\d[\d ().-]*\d)(?=$|[\s!.,;])/i.exec(text.trim());
  if (!match || !validPhone(match[2])) return;
  const input = text.trim();
  const rest = [input.slice(0, match.index), input.slice(match.index + match[0].length)]
    .join(' ').trim().replace(/^[\s.,;!]*(?:(?:en|and)\s+)?/i, '').replace(/[\s.,;!]+$/, '').trim();
  const lead = match[1].toLowerCase();
  const language = /^(my|you)\b/.test(lead) ? 'en' : /^mein/.test(lead) ? 'de' : /^mon\b/.test(lead) ? 'fr'
    : /^mi\b/.test(lead) ? 'es' : /^il mio\b/.test(lead) ? 'it' : /^(o )?meu\b/.test(lead) ? 'pt' : 'nl';
  return {number: match[2], rest, language};
}

export function contactThanks(language: string, formal: boolean) {
  if (language === 'en') return 'Thanks, I’ve noted your phone number.';
  return formal ? 'Dank u, ik heb uw telefoonnummer genoteerd.' : 'Dank je, ik heb je telefoonnummer genoteerd.';
}

// One check for e-mail addresses in chat and in the booking form: one @, a dot
// in the domain, no spaces and no empty parts such as "..".
export const emailPattern=/^[A-Z0-9._%+-]+@(?:[A-Z0-9-]+\.)+[A-Z]{2,}$/i;
export function validEmail(value: string) {
  return value.length <= 120 && emailPattern.test(value) && !/\.\.|^\.|\.@|@\./.test(value);
}
