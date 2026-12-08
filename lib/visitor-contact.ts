export function validPhone(value: string) {
  return value.length <= 32 && /^\+?[\d ().-]+$/.test(value) && /^\d{6,15}$/.test(value.replace(/\D/g, ''));
}

// Only read a number the visitor explicitly offers as their own contact detail.
export function sharedPhone(text: string) {
  const match = /(?:^|[.!?,;]\s*|\b(?:en|and)\s+)(?:(?:hoi|hallo|hi|hello)[ ,]+)?(mijn (?:nieuwe? )?(?:telefoon ?nummer|tel(?:\.|efoon)?(?: ?nr\.?)?|mobiele? ?nummer|mobiel|gsm|06|nummer)|je (?:kunt|kan) (?:me|mij) bereiken op|my (?:new )?(?:phone number|mobile number|number)|you can reach me (?:on|at))\s*(?:(?:is)\s+|[:=]\s*)?(\+?\(?\d[\d ().-]*\d)(?=$|[\s!.,;])/i.exec(text.trim());
  if (!match || !validPhone(match[2])) return;
  const input = text.trim();
  const rest = [input.slice(0, match.index), input.slice(match.index + match[0].length)]
    .join(' ').trim().replace(/^[\s.,;!]*(?:(?:en|and)\s+)?/i, '').replace(/[\s.,;!]+$/, '').trim();
  return {number: match[2], rest, language: /^(my|you)\b/i.test(match[1]) ? 'en' : 'nl'};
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
