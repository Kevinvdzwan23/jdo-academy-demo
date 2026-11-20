import {decode} from '../repository.ts';
import {knowledge,type Conversation} from '../demo.ts';
import {defaults} from '../settings.ts';
import {catalog,chats,hash,Issue,rpc,stable,uuid,type Catalog,type Chat} from './supabase.ts';

function cleanChat({revision,pending,simulated,...c}:Chat){void revision;void pending;void simulated;return c;}
export async function migration(raw:string,replaceSeed:boolean,applyToken?:string){
 let old;try{old=decode(raw);}catch{throw new Issue(400,'Kies een geldige JSON-export uit deel 2.');}
 const ids=new Set(old.kb.map(k=>k.id)),chatIds=new Set(old.conversations.map(c=>c.id));
 if(new Set(old.categories).size!==old.categories.length || ids.size!==old.kb.length || chatIds.size!==old.conversations.length || old.kb.some(k=>!old.categories.includes(k.category) || k.revisionOf && !ids.has(k.revisionOf) || !k.id.trim() || k.id===k.revisionOf || k.id.length>80 || k.body.length>1800 || k.title.length>300) || old.conversations.some(c=>!uuid(c.id) || new Set(c.messages.map(m=>m.id)).size!==c.messages.length || !['Nieuw','In gesprek','Opvolgen','Advies gepland'].includes(c.stage)))throw new Issue(400,'Dubbele IDs, ontbrekende relaties of ongeldige gegevens gevonden. Het bestand is niet geïmporteerd.');
 const current=await catalog(false), stored=await chats(null);
 const target:Catalog=structuredClone(current);
 target.categories=[...new Set([...current.categories,...old.categories])];
 const report:{type:string;id:string;result:string}[]=[];
 const add=(type:string,id:string,result:string)=>report.push({type,id,result});
 const added:Conversation[]=[];
 for(const cat of old.categories)add('Categorie',cat,current.categories.includes(cat)?'Gelijk':'Nieuw');
 for(const k of old.kb){
  const live=current.kb.find(x=>x.id===k.id);
  if(!live){target.kb.push(k);add('Kennisbank',k.id,'Nieuw');continue;}
  if(stable(live)===stable(k)){add('Kennisbank',k.id,'Gelijk');continue;}
  if(replaceSeed && stable(live)===stable(knowledge.find(x=>x.id===k.id))){target.kb=target.kb.map(x=>x.id===k.id?k:x);add('Kennisbank',k.id,'Vervangt ongewijzigde beginwaarde');}
  else add('Kennisbank',k.id,'Conflict · centraal behouden');
 }
 if(stable(current.settings)===stable(old.settings))add('Instellingen','algemeen','Gelijk');
 else if(replaceSeed&&stable(current.settings)===stable(defaults)){target.settings=old.settings;add('Instellingen','algemeen','Vervangt ongewijzigde beginwaarde');}
 else add('Instellingen','algemeen','Conflict · centraal behouden');
 for(const c of old.conversations){const live=stored.find(x=>x.id===c.id);
  if(!live){added.push(c);add('Gesprek',c.id,'Nieuw');}
  else add('Gesprek',c.id,stable(cleanChat(live))===stable(c)?'Gelijk':'Conflict · centraal behouden');
 }
 const token=hash(stable([hash(raw),replaceSeed,current.version,report]));
 if(applyToken!==undefined){
  if(token!==applyToken)throw new Issue(409,'De gegevens zijn gewijzigd. Bekijk eerst opnieuw de vergelijking.');
  const changed=stable(current)!==stable(target);
  if(changed||added.length){
   if(!await rpc<boolean>('import',{p_version:current.version,p_catalog:changed?target:null,p_chats:added}))throw new Issue(409,'Gelijktijdige wijziging. Vraag een nieuw voorbeeld op.');
  }
 }
 return {report,token,applied:applyToken!==undefined};
}

