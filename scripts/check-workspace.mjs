import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import {readFile} from 'node:fs/promises';
import {fixture,sandboxEnv} from './test-database.mjs';
import {GET,POST} from '../app/api/work/route.ts';

// Mount the actual React workspace. Only browser layout, clipboard and network are simulated.
test('Medewerkerspaneel en klantchat gebruiken dezelfde centrale publicaties, instellingen, notitie en opvolgtaak',async t=>{
  const dom=new JSDOM('<html><body><div id="root"></div></body></html>',{url:'http://127.0.0.1:3000/#settings',pretendToBeVisual:true});
  const {window}=dom;
  const document=window.document;
  const globals=['window','document','navigator','Event','CustomEvent','MouseEvent','MutationObserver','HTMLElement','HTMLInputElement','HTMLTextAreaElement','HTMLSelectElement','HTMLButtonElement','Node','NodeFilter','Element','SVGElement','getComputedStyle','requestAnimationFrame','cancelAnimationFrame'];
  for(const key of globals) {
    const value=['getComputedStyle','requestAnimationFrame','cancelAnimationFrame'].includes(key)?window[key].bind(window):window[key];
    Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
  }
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  window.matchMedia=()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}});
  window.Element.prototype.getBoundingClientRect=()=>({x:0,y:0,top:0,left:0,right:600,bottom:320,width:600,height:320,toJSON(){}});
  window.HTMLElement.prototype.scrollTo=()=>{};
  window.HTMLElement.prototype.scrollIntoView=()=>{};
  globalThis.ResizeObserver=window.ResizeObserver=class {observe(){} unobserve(){} disconnect(){}};
  const fx=await fixture();Object.assign(process.env,sandboxEnv(fx.url));
  let pendingRequests=0;
  const network=globalThis.fetch.bind(globalThis),jar=new Map(),origin=window.location.origin;
  t.after(()=>fx.close());
  t.mock.method(globalThis,'fetch',async(url,options={})=>{
    if(typeof url!=='string'||!url.startsWith('/api/work'))return network(url,options);
    const headers=new Headers(options.headers);headers.set('cookie',[...jar].map(([k,v])=>k+'='+v).join('; '));
    if(options.method==='POST')headers.set('origin',origin);
    const req=new Request(origin+url,{...options,headers});
    pendingRequests++;try{
    const response=await (options.method==='POST'?POST:GET)(req);
    for(const v of response.headers.getSetCookie()){const pair=v.split(';')[0].split('=');jar.set(pair[0],pair[1]);}
    if(!response.ok && response.status!==401)console.error('Serverfout in interfacetest',JSON.parse(options.body||'{}').action,await response.clone().text());
    return response;
    }finally{pendingRequests--;}
  });
  const {createElement,act}=await import('react');
  const {createRoot}=await import('react-dom/client');
  const {default:Home}=await import('../app/page.tsx');
  const tick=()=>new Promise(r=>setTimeout(r,15));
  const flush=async(fn)=>{await act(async()=>{await fn();await tick();});for(let i=0;pendingRequests>0 && i<250;i++)await act(tick);};
  let root;
  async function mount(){root=createRoot(document.getElementById('root'));await flush(()=>root.render(createElement(Home)));}
  t.after(async()=>{await act(async()=>root?.unmount());window.close();});
  async function route(hash){await flush(()=>{window.location.hash=hash;});}
  const node=(selector,container=document)=>{const el=container.querySelector(selector);assert.ok(el,selector);return el;};
  const button=(text,container=document)=>{const el=[...container.querySelectorAll('button')].find(e=>e.textContent.trim()===text || e.getAttribute('aria-label')===text);assert.ok(el,text);return el;};
  const click=async(el)=>{assert.ok(!el.disabled,el.textContent);await flush(()=>el.click());};
  async function fill(el,value) {
    await flush(()=>{
      const setter=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set;
      setter.call(el,value);el.dispatchEvent(new window.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    });
  }
  const field=(name)=>{const el=[...document.querySelectorAll('label')].find(l=>l.textContent.startsWith(name));assert.ok(el,name);return el.control || node('input,select,textarea',el);};
  const kbCard=title=>{const c=[...document.querySelectorAll('.kb-card')].find(el=>el.querySelector('h2').textContent===title);assert.ok(c,title);return c;};
  const submitChat=async text=>{await fill(node('input[aria-label="Typ je vraag"]'),text);await click(button('Verstuur bericht'));};

  async function waitFor(f){for(let i=0;i<120;i++){if(f())return;await flush(tick);}assert.ok(f(),'Niet op tijd zichtbaar: '+f);}
  await mount();
  await waitFor(()=>document.querySelector('input[type=email]'));
  await fill(field('E-mailadres'),'beheerder@example.org');await fill(field('Wachtwoord'),'fixture');
  await click(button('Inloggen'));await waitFor(()=>document.querySelector('input[type=range]'));
  await fill(field('OpenAI-model'),'gpt-4.1-nano');
  // jsdom does not implement all slider pointer events. Keyboard/range interaction was also checked in Chrome.
  await fill(node('input[type=range]'),'0');
  await fill(field('Schrijfstijl'),'Zakelijk');await click(button('Instellingen opslaan'));
  await route('knowledge');await click(button('Categorieën beheren'));
  await fill(field('Categorienaam'),'Testgroep');await click(button('Categorie toevoegen'));
  await waitFor(()=>!document.querySelector('[role=dialog]'));await click(button('Nieuwe vraag'));
  const q='Hoe bereik ik de fictieve testbalie?';
  await fill(field('Vraag of onderwerp'),q);
  await fill(field('Antwoord'),'De fictieve testbalie is bereikbaar via balie@example.org.');
  await fill(field('Bron of bevestiging'),'Fictief contact voor deze test.');
  await fill(field('Categorie'),'Testgroep');await click(button('Opslaan als concept'));
  await waitFor(()=>[...document.querySelectorAll('.kb-card h2')].some(el=>el.textContent===q));assert.match(kbCard(q).textContent,/Concept/);
  await click(button('Categorieën beheren'));await fill(field('Categorie'),'Testgroep');
  await fill(field('Categorienaam'),'Testgroep nieuw');await click(button('Naam opslaan'));
  await waitFor(()=>!document.querySelector('[role=dialog]'));await click(button('Categorieën beheren'));await fill(field('Categorie'),'Testgroep nieuw');await fill(field('Items bij verwijderen'),'Advies en contact');
  await click(button('Categorie verwijderen en items verplaatsen'));await waitFor(()=>!document.querySelector('[role=dialog]'));
  assert.match(kbCard(q).textContent,/Advies en contact/);
  await click(button('Beoordelen',kbCard(q)));await click(field('Ik heb de actuele bron'));await click(button('Goedkeuren'));
  await waitFor(()=>!document.querySelector('[role=dialog]'));assert.match(kbCard(q).textContent,/Goedgekeurd/);
  await route('chat');await waitFor(()=>document.querySelector('input[aria-label="Typ je vraag"]'));await submitChat(q);await waitFor(()=>document.querySelector('.chat-messages')?.textContent.includes('balie@example.org'));

  assert.match(node('.chat-messages .message-row.assistant:last-of-type .bubble p').textContent,/balie@example.org/);

  await route('medewerkers');await waitFor(()=>document.querySelector('.handoff-bar'));
  await click(button('Overnemen'));await waitFor(()=>document.querySelector('#agent-reply'));
  await fill(node('#crm-note'),'Een fictieve notitie');await click(button('Notitie opslaan'));await fill(node('#agent-reply'),'Het antwoord van de demo-adviseur.');
  await click(button('Versturen'));await click(button('Taak afronden'));
  await fill(node('#crm-phone'),'+31 6 12345678');await click(button('Nummer opslaan'));
  await click(button('Toevoegen aan kennisbank'));
  assert.equal(field('Vraag of onderwerp').value,q);assert.match(field('Antwoord').value,/demo-adviseur/);
  assert.match(node('.kb-check').textContent,/Mogelijk tegenstrijdig/);
  await fill(field('Vraag of onderwerp'),'Een ander fictief onderwerp');await click(button('Opslaan als concept'));
  await waitFor(()=>!document.querySelector('[role=dialog]'));const draft=kbCard('Een ander fictief onderwerp');await click(button('Beoordelen',draft));await click(button('Afwijzen'));
  await click(button('Verwijderen',kbCard('Een ander fictief onderwerp')));await click(button('Definitief verwijderen'));
  await click(button('Markeer als verouderd',kbCard(q)));assert.match(kbCard(q).textContent,/Verouderd/);
  await route('chat');await waitFor(()=>document.querySelector('.chat-messages')?.textContent.includes('demo-adviseur'));const before=document.querySelectorAll('.message-row.assistant').length;
  await submitChat('Een vraag na de overname?');assert.equal(document.querySelectorAll('.message-row.assistant').length,before);


  await flush(()=>root.unmount());await mount();await route('medewerkers');await waitFor(()=>document.querySelector('#crm-note'));
  assert.equal(node('#crm-note').value,'Een fictieve notitie');assert.ok(button('Taak heropenen'));
  assert.match(node('.staff-transcript').textContent,/Een vraag na de overname/);
  assert.equal(node('#crm-phone').value,'+31 6 12345678');
  await click(button('Terug naar chatbot'));assert.ok(button('Overnemen'));assert.equal(document.querySelector('#agent-reply'),null);
  await route('chat');await waitFor(()=>document.querySelector('.chat-messages'));await submitChat('Hoi');
  assert.match(node('.chat-messages .message-row.assistant:last-of-type .bubble p').textContent,/Welkom/);
  await submitChat('Mijn telefoonnummer is 0105033874');
  await waitFor(()=>document.querySelector('.chat-messages')?.textContent.includes('telefoonnummer genoteerd'));
  await route('medewerkers');await waitFor(()=>document.querySelector('#crm-phone')?.value==='0105033874');
  const phoneRow=node('#crm-phone').closest('form');
  assert.match(phoneRow.previousElementSibling.textContent,/E-mail/);assert.match(phoneRow.nextElementSibling.textContent,/Status/);
  await route('chat');await waitFor(()=>document.querySelector('.chat-messages'));
  window.confirm=()=>false;await click(button('Chat resetten'));assert.match(node('.chat-messages').textContent,/demo-adviseur/);
  window.confirm=()=>true;await click(button('Chat resetten'));await waitFor(()=>document.querySelectorAll('.chat-messages .message-row').length===1);
  assert.equal(document.querySelectorAll('.chat-messages .message-row.user').length,0);
  await route('settings');assert.equal(field('OpenAI-model').value,'gpt-4.1-nano');assert.equal(node('input[type=range]').value,'0');
  await click(button('Uitloggen'));await waitFor(()=>document.querySelector('input[type=password]'));assert.equal(document.querySelector('.staff-transcript'),null);
});


test('Exportpagina leest de oorspronkelijke opslag, downloadt de volledige JSON en behoudt de bron',async()=>{
  const html=await readFile(new URL('../public/deel2-export.html',import.meta.url),'utf8');
  const dom=new JSDOM(html,{url:'http://127.0.0.1:3000/deel2-export.html',runScripts:'dangerously'});
  try{
    const w=dom.window;let data,download;
    w.Blob=Blob;w.URL.createObjectURL=blob=>{data=blob;return 'blob:test';};
    w.URL.revokeObjectURL=()=>{};w.HTMLAnchorElement.prototype.click=function(){download=this.download;};
    const button=w.document.querySelector('#save'),status=w.document.querySelector('#status');
    button.click();assert.match(status.textContent,/Geen deel 2/);
    const raw=JSON.stringify({version:2,kb:[{id:'test'}],conversations:[],settings:{delay:1.5}});
    w.localStorage.setItem('jdo-academy:demo:v2',raw);button.click();
    assert.equal(await data.text(),raw);assert.equal(download,'jdo-deel2-prive-export.json');
    assert.equal(w.localStorage.getItem('jdo-academy:demo:v2'),raw);
    assert.match(status.textContent,/1 kennisbankitems/);
  }finally{dom.window.close();}
});
