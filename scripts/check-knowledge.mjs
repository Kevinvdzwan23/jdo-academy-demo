import assert from 'node:assert/strict';
import test from 'node:test';
import {knowledge,createConversation,message,replyFor} from '../lib/demo.ts';
import {categories,blankEntry,saveDraft,approve,editEntry,relatedEntries,proposal} from '../lib/knowledge.ts';
import {decode,storageKey} from '../lib/repository.ts';
import {defaults,parseSettings} from '../lib/settings.ts';

test('Eén catalogus met de acht oude IDs; alleen bevestigde demo-instructie is vanaf de start actief',()=>{
  for(const id of ['aanbod','online','hybride','immersion','prijs','advies','datum','persoonlijk'])assert.ok(knowledge.find(k=>k.id===id && k.status==='Concept'));
  assert.equal(knowledge.filter(k=>k.status==='Goedgekeurd').length,1);assert.equal(new Set(knowledge.map(k=>k.id)).size,knowledge.length);
});
test('Voorstel uit gekoppeld medewerkersantwoord, redactie, concept, goedkeuring, hergebruik en revisie',()=>{
  const c=createConversation();c.profile.name='Eva';c.messages.push(message('user','Ik heet Eva, hoe werkt de testkluis? Mail eva@example.org.'),
    message('human','Hoi Eva, de testkluis opent met een blauwe kaart. Bel 06-12345678.'),
    message('user','Andere klantvraag?'),message('human','Ander antwoord.'));
  const d=proposal(c,c.messages[2].id);
  const staffId=c.messages[2].id;
  c.messages.splice(2,0,message('user','Ik wil een medewerker spreken.'));
  assert.match(proposal(c,staffId).title,/testkluis/);
  assert.ok(d);assert.match(d.title,/testkluis/);assert.doesNotMatch(JSON.stringify(d),/Eva|@|12345678|Andere klantvraag/);
  d.title='Hoe werkt de testkluis?';d.body='De fictieve testkluis opent met een blauwe kaart.';d.keywords=['testkluis','kluisje'];
  const draft=saveDraft(knowledge,d);assert.doesNotMatch(replyFor('Hoe open ik het kluisje?',c,draft).text,/blauwe kaart/);
  assert.throws(()=>approve(draft,d.id,false));const live=approve(draft,d.id,true);
  assert.match(replyFor('Hoe open ik het kluisje?',c,live).text,/blauwe kaart/);
  const revision=editEntry(live[0],live);revision.body='De fictieve testkluis opent met een groene kaart.';
  const revisions=saveDraft(live,revision);assert.match(replyFor(d.title,c,revisions).text,/blauwe kaart/);
  const revised=approve(revisions,revision.id,true);assert.equal(revised.length,live.length);
  assert.match(replyFor(d.title,c,revised).text,/groene kaart/);
  for(const status of ['Afgewezen','Verouderd','Concept'])assert.doesNotMatch(replyFor(d.title,c,revised.map(k=>k.id===d.id?{...k,status}:k)).text,/groene kaart/);
  const conflict={...blankEntry(),title:d.title,body:'Een andere kaart.',source:'Test'};
  assert.equal(relatedEntries(conflict,revised)[0].label,'Mogelijk tegenstrijdig antwoord');
  assert.throws(()=>approve(saveDraft(revised,conflict),conflict.id,true),/goedgekeurde versie/);
});
test('Deel 2-export behoudt notities, taken, concepten en instellingen voor de migratie',()=>{
  const c=createConversation();c.note='Fictieve notitie';c.taskDone=true;
  const legacy={version:2,active:c.id,conversations:[c],categories,kb:knowledge,settings:{...defaults,delay:0}};
  assert.deepEqual(decode(JSON.stringify(legacy)),{active:c.id,conversations:[c],categories,kb:knowledge,settings:legacy.settings});
  assert.equal(storageKey,'jdo-academy:demo:v2');
  assert.equal(parseSettings({model:'onjuiste naam',delay:12}).model,defaults.model);assert.equal(parseSettings({delay:12}).delay,5);
  assert.equal(parseSettings({delay:-1}).delay,0);
});
test('Beschadigde of onbekende export wordt afgewezen',()=>{
  for(const raw of ['{broken','{"version":3}','{"version":2,"conversations":[{}]}'])assert.throws(()=>decode(raw));
});
