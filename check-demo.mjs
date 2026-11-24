import assert from 'node:assert/strict';
import test from 'node:test';
import {createConversation,replyFor,summary,knowledge,message,scenarios} from '../lib/demo.ts';
import {defaults} from '../lib/settings.ts';

const record=(id,title,body,keywords=[])=>({id,title,body,source:'Fictieve testbron',keywords,category:'Test',status:'Goedgekeurd'});
const price=record('p','Wat kost de testopleiding?','Het fictieve testbedrag is €81.',['prijs','kosten']);
const date=record('s','Wanneer start de testopleiding?','De fictieve teststart is in april.',['startdatum']);
const kb=[price,date,...knowledge];
const chat=(text,c=createConversation(),entries=kb,opts=defaults)=>replyFor(text,c,entries,opts);
test('Profiel, keuzehulp, scenario’s en kanaalcontext',()=>{
  const c=createConversation();
  const r=chat('Ik heet Emma. Ik wil make-up leren en ik werk vier dagen per week.',c);
  assert.equal(r.profile.name,'Emma'); assert.equal(r.profile.interest,'Make-up');assert.equal(r.profile.availability,'werk vier dagen');
  c.profile=r.profile;c.profile=chat('Volledig online',c).profile;
  assert.equal(c.profile.format,'Online Guided');c.channel='whatsapp';
  assert.match(chat('Wat weet je nog van mij?',c).text,/Emma.*make-up.*Online Guided/);
  assert.match(summary(c),/vier dagen/); assert.equal(scenarios.length,3);
  assert.equal(chat('Kunnen jullie mijn visum regelen?',c).handoff,'waiting');
});
test('Vaste regels gebruiken goedgekeurde bronnen en onderscheiden deelvragen',()=>{
  assert.match(chat('Wat kost dit?').text,/€81/);
  const multiple=chat('Wat kost de testopleiding en wanneer begint deze?');
  assert.match(multiple.text,/€81/);assert.match(multiple.text,/april/);
  const mixed=chat('Wat kost het en krijg ik een certificaat?');
  assert.match(mixed.text,/€81/);assert.match(mixed.text,/certificaat.*geen bevestigd/s);
  assert.equal(chat('Wat is de temperatuur op Jupiter?').handled,false);
  assert.doesNotMatch(chat('Wat kost dit?',undefined,knowledge).text,/€|termijnbetaling/);
  assert.match(chat('Hoe plan ik een voorbeeldafspraak?',undefined,knowledge).text,/fictieve contactgegevens/);
});
test('Leerweg uit de vorige klantvraag; geen bedragen van een andere leerweg',()=>{
  const c=createConversation();c.messages.push(message('user','Ik wil meer weten over Hybride.'));
  const scoped=[record('h','Wat kost Hybride?','Testprijs H.'),record('i','Wat kost Immersion?','Testprijs I.')];
  assert.equal(chat('En wat kost dat?',c,scoped).text,'Testprijs H.');
  assert.doesNotMatch(chat('Wat kost Online Guided?',c,scoped).text,/Testprijs/);
});
test('Stijl, overdrachtswoorden en onbekend-bericht hebben effect',()=>{
  const s={...defaults,style:'Zakelijk',handoffWords:'spoed',handoffOnMissing:true,missing:'Ons testantwoord ontbreekt.'};
  assert.equal(chat('spoed',undefined,kb,s).handoff,'waiting');
  assert.equal(chat('Kan ik een medewerker spreken?',undefined,kb,{...s,handoffWords:''}).handoff,'waiting');
  const r=chat('Mag mijn hond mee?',undefined,kb,s);
  assert.match(r.text,/Dank voor uw vraag.*Ons testantwoord ontbreekt/);assert.equal(r.handoff,'waiting');
  assert.match(chat('Wat kost het?',undefined,kb,{...s,style:'Informeel'}).text,/^Zeker!/);
});

test('Gespreksduur hoort alleen bij de juiste activiteit en vraag',()=>{
  const duration=record('duur-voorbeeld','Hoe lang duurt een adviesgesprek?',
    'Een adviesgesprek met Marian duurt 30 tot 45 minuten.',['opleiding','kosten','gesprek','advies','duur']);
  const c=createConversation();c.messages.push(message('user','Ik wil een adviesgesprek.'));
  const kb=[duration,...knowledge];
  for(const question of ['Hoe lang duurt de opleiding?', 'Wat kost het gesprek?', 'Waar vindt het gesprek plaats?', 'Welke materialen heb ik nodig?']){
    assert.doesNotMatch(chat(question,c,kb).text,/Marian|45 minuten/);
  }
  assert.match(chat('Hoelang duurt het adviesgesprek?',c,kb).text,/45 minuten/);
});
