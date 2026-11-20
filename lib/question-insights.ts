import type { Channel, Conversation } from './demo';

export const questionTopics = [
  { id: 'cost', label: 'Kosten & betalen', suggestion: 'Zet de actuele prijs per leerweg, eventuele extra kosten en de voorwaarden voor termijnbetaling bij elkaar. Laat JDO de bedragen en voorwaarden bevestigen.' },
  { id: 'planning', label: 'Planning & tijd', suggestion: 'Beschrijf startmomenten, de duur van de opleiding en hoeveel tijd een student per week nodig heeft. Geef ook aan hoe leren te combineren is met werk.' },
  { id: 'admission', label: 'Toelating & diploma', suggestion: 'Leg uit welke ervaring of vooropleiding nodig is en welk diploma of certificaat een student ontvangt. Laat JDO de eisen en erkenning controleren.' },
  { id: 'courses', label: 'Opleidingen & leerwegen', suggestion: 'Vergelijk Online Guided, Hybride en Immersion op één plek: voor wie de leerweg is, wat je leert en hoe de lessen worden aangeboden.' },
  { id: 'guidance', label: 'Begeleiding', suggestion: 'Maak concreet welke begeleiding bij iedere leerweg hoort: wie helpt, hoe vaak er contact is en hoe studenten feedback krijgen.' },
  { id: 'location', label: 'Locatie & lessen', suggestion: 'Vermeld per leerweg waar fysieke lessen plaatsvinden, hoe studenten de locatie bereiken en welke praktische voorbereiding nodig is.' },
  { id: 'personal', label: 'Contact & maatwerk', suggestion: 'Maak duidelijk hoe een bezoeker persoonlijk advies krijgt en welke vragen individueel worden beoordeeld, zoals visa of annuleringen. Publiceer alleen bevestigde voorwaarden.' },
  { id: 'other', label: 'Overige vragen', suggestion: 'Bekijk deze vragen samen met het team. Kies welke terugkerende vragen een eigen antwoord of onderwerp op de website nodig hebben.' },
] as const;

export type QuestionTopicId = typeof questionTopics[number]['id'];
export type Question = { id: string; conversationId: string; text: string; channel: Channel };
type InsightConversation = Pick<Conversation, 'id' | 'messages'>;

// This demo uses local keyword matching; it does not send messages to an AI service.
const topicPatterns: Partial<Record<QuestionTopicId, RegExp>> = {
  cost: /\b(?:kost\w*|prijs|prijzen|betalen|betaling\w*|betaal\w*|termijn\w*|budget|korting|financier\w*|subsidie\w*|geld)\b|hoe duur|te duur/,
  planning: /\b(?:planning|rooster\w*|lestijden|studiebelasting|start\w*|beginnen|begindatum|wanneer|deadline|duurt|duren|hoelang|tijd)\b|hoe lang|per week|naast (?:mijn |je |het )?werk|combineren met|fulltime|parttime/,
  admission: /\b(?:toelating\w*|vooropleiding\w*|ervaring|beginner\w*|diploma\w*|certificaat|certificaten|erkenning|erkend|accreditatie|leeftijd|instro\w*)\b/,
  guidance: /\b(?:begeleiding|begeleider\w*|feedback|docent\w*|coach\w*|mentor\w*|ondersteuning)\b|wie geeft (?:de )?les|hulp bij (?:het leren|opdrachten)/,
  location: /\b(?:locatie\w*|adres\w*|parkeren|reizen|bereikbaarheid|reiskosten|verblijf)\b|waar\b.*\b(?:les\w*|opleiding\w*|cursus|studeren)/,
  personal: /\b(?:visum|visa|klacht\w*|annule\w*|terugbeta\w*|medewerker\w*|adviesgesprek\w*|afspraak\w*|bellen|contact|telefoon\w*|bereikbaar|stoppen)\b|persoonlijk advies/,
};
const explicitCourseQuestion = /\b(?:leerweg\w*|aanbod|verschil\w*)\b|welke (?:opleiding|cursus)|wat (?:kan ik |ga ik |zal ik )?leren/;
const generalCourse = /\b(?:opleiding\w*|cursus\w*|online|hybride|immersion|hair|make-up|visagie|kapper\w*)\b/;

export function classifyQuestion(text: string): QuestionTopicId[] {
  const value = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  if (!value || /^ik wil mijn gesprek voortzetten[.!]?$/.test(value)
    || /^(?:hoi|hallo|hi|hey|goedemorgen|goedemiddag|goedenavond|bedankt|dankjewel|dank je)[\s!?.,]*$/.test(value)) return [];
  const asksQuestion = /\?/.test(value)
    || /\b(?:wat|hoe|hoelang|welk|welke|wanneer|waar|waarom|wie|hoeveel)\b/.test(value)
    || /(?:^|[.!]\s*)(?:kan|kun|kunnen|mag|moet|moeten|is|zijn|hebben|bieden|krijg)\b/.test(value)
    || /\b(?:ik wil (?:graag )?(?:weten|meer weten|informatie)|ik twijfel over|vertel (?:me|mij)|meer informatie over|uitleg over)\b/.test(value)
    || /^(?:graag )?(?:kosten|prijzen|termijnbetaling|startdatum|startdata|toelatingseisen|begeleiding|medewerker spreken|persoonlijk advies)[.!]?$/.test(value);
  if (!asksQuestion) return [];

  const topics = Object.entries(topicPatterns)
    .filter(([, pattern]) => pattern.test(value))
    .map(([id]) => id as QuestionTopicId);
  if (explicitCourseQuestion.test(value) || (!topics.length && generalCourse.test(value))) topics.push('courses');
  return topics.length ? topics : ['other'];
}

export function getQuestionInsights(conversations: readonly InsightConversation[]) {
  const buckets = new Map<QuestionTopicId, Question[]>(questionTopics.map(topic => [topic.id, []]));
  const seen = new Set<string>();
  const conversationIds = new Set<string>();
  let questionCount = 0;
  for (const conversation of conversations) {
    for (const message of conversation.messages) {
      if (message.role !== 'user') continue;
      const id = `${conversation.id}:${message.id}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const topics = classifyQuestion(message.text);
      if (!topics.length) continue;
      questionCount += 1;
      conversationIds.add(conversation.id);
      const question = { id, conversationId: conversation.id, text: message.text, channel: message.channel };
      for (const topic of topics) buckets.get(topic)!.push(question);
    }
  }
  return {
    questionCount,
    conversationCount: conversationIds.size,
    topics: questionTopics.map(topic => ({ ...topic, questions: buckets.get(topic.id)!, count: buckets.get(topic.id)!.length }))
      .filter(topic => topic.count > 0)
      .sort((a, b) => b.count - a.count),
  };
}

// Isolated, clearly labelled sample data. These never enter the session's CRM.
const sampleQuestions = [
  'Wat kost de make-upopleiding?',
  'Kan ik in termijnen betalen?',
  'Zijn de materialen inbegrepen in de prijs?',
  'Wat is de prijs van Online Guided?',
  'Wanneer begint de volgende opleiding?',
  'Hoeveel uur per week ben ik bezig met de opleiding?',
  'Hoe lang duurt de hair-opleiding?',
  'Kan ik beginnen zonder ervaring?',
  'Welk diploma ontvang ik na de opleiding?',
  'Wat is het verschil tussen Hybride en Immersion?',
  'Welke opleiding past bij een beginnende visagist?',
  'Hoe krijg ik feedback op mijn opdrachten?',
];
export const exampleQuestionConversations: InsightConversation[] = [0, 1, 2, 3].map(index => ({
  id: `example-${index}`,
  messages: sampleQuestions.slice(index * 3, index * 3 + 3).map((text, questionIndex) => ({
    id: `example-question-${index}-${questionIndex}`,
    role: 'user',
    text,
    channel: index % 2 === 0 ? 'website' : 'whatsapp',
    time: '',
  })),
}));
