import assert from 'node:assert/strict';
import {createConversation, message} from '../lib/demo.ts';
import {classifyQuestion, exampleQuestionConversations, getQuestionInsights} from '../lib/question-insights.ts';

const empty = createConversation();
assert.equal(getQuestionInsights([empty]).questionCount, 0);
for (const text of ['Make-up', 'Volledig online', 'Ik heet Emma.', 'Bedankt!', 'Hallo?', 'Ik werk vier dagen per week.', 'Ik wil mijn gesprek voortzetten.']) {
  assert.deepEqual(classifyQuestion(text), [], text);
}
assert.deepEqual(classifyQuestion('Wat kost de online opleiding?'), ['cost']);
assert.deepEqual(classifyQuestion('Hoe lang duurt de opleiding?'), ['planning']);
assert.deepEqual(classifyQuestion('Hoe duur is de opleiding?'), ['cost']);
assert.deepEqual(classifyQuestion('Wat kost de opleiding en wanneer begint deze?'), ['cost', 'planning']);
assert.deepEqual(classifyQuestion('Kunnen jullie mij helpen met een visum?'), ['personal']);
assert.deepEqual(classifyQuestion('Wat is het verschil tussen online en hybride?'), ['courses']);
assert.deepEqual(classifyQuestion('Kan ik starten zonder ervaring?'), ['planning', 'admission']);
assert.deepEqual(classifyQuestion('Hoe krijg ik feedback?'), ['guidance']);
assert.deepEqual(classifyQuestion('Waar vinden de lessen plaats?'), ['location']);
assert.deepEqual(classifyQuestion('Zijn huisdieren toegestaan?'), ['other']);

const first = createConversation();
const cost = message('user', 'Wat kost de opleiding?', 'website');
const secondCost = message('user', 'Kan ik in termijnen betalen?', 'whatsapp');
first.messages.push(cost, message('assistant', 'Wat zijn je vragen over kosten?'), secondCost, cost,
  message('user', 'Ik wil mijn gesprek voortzetten.', 'whatsapp'), message('human', 'Wanneer wil je beginnen?'));
const second = createConversation();
second.messages.push(message('user', 'Wat kost de opleiding en wanneer begint deze?'));
const insights = getQuestionInsights([first, second]);
assert.equal(insights.questionCount, 3, 'Count unique customer question messages, excluding duplicated history and staff replies');
assert.equal(insights.conversationCount, 2);
assert.deepEqual(insights.topics.map(({id, count}) => [id, count]), [['cost', 3], ['planning', 1]]);
assert.equal(insights.topics[0].questions[1].channel, 'whatsapp');
assert.equal(insights.topics[0].questions[1].text, secondCost.text, 'Keep the actual customer wording');
first.messages.push(message('user', 'Wat kost de opleiding?'));
assert.equal(getQuestionInsights([first, second]).questionCount, 4, 'A newly asked repeated question is a new occurrence');
assert.equal(getQuestionInsights(exampleQuestionConversations).questionCount, 12);
assert.equal(getQuestionInsights([empty]).questionCount, 0, 'Examples never become session data');
console.log('Vraagonderwerpen, aantallen, kanaaloverdracht, voorbeeldgegevens en lege sessie gecontroleerd.');
