import {approve,saveDraft,normalize,type Knowledge} from '../knowledge.ts';
import {models,parseSettings} from '../settings.ts';
import {admin,catalog,Issue,rpc,short,type Staff,type Catalog} from './supabase.ts';
import {validateModel} from './openai.ts';
import type {Command} from './conversations.ts';
export async function persistCatalog(c:Catalog){if(!await rpc<boolean>('save_catalog',{p_version:c.version,p_catalog:c}))throw new Issue(409,'De kennisbank of instellingen zijn intussen gewijzigd. Heropen de actuele versie.');}
export async function editCatalog(staff:Staff,b:Command){
 const c=await catalog(false);
 if(c.version!==b.version)throw new Issue(409,'Een collega heeft wijzigingen opgeslagen. Heropen de actuele versie.');
 if(b.action!=='draft')admin(staff);
 const k=c.kb.find(i=>i.id===b.itemId);
 switch(b.action){
 case 'draft': {
  const d=b.item as Knowledge;if(!d||typeof d!=='object'||!Array.isArray(d.keywords)||d.keywords.length>18||!c.categories.includes(d.category))throw new Issue(400,'Ongeldig concept.');
  const id=short(d.id,80),old=c.kb.find(v=>v.id===id);
  if(old?.status==='Goedgekeurd')throw new Issue(409,'Bewerk het goedgekeurde antwoord via een revisie.');
  if(d.revisionOf && !c.kb.some(v=>v.id===d.revisionOf && v.status==='Goedgekeurd'))throw new Issue(409,'De gepubliceerde versie is gewijzigd.');
  const entry:Knowledge={id,title:short(d.title,300),body:short(d.body,1800,true),source:short(d.source,240,true),category:d.category,status:'Concept',keywords:d.keywords.map(t=>short(t,400)),...(d.revisionOf?{revisionOf:d.revisionOf}:{})};
  c.kb=saveDraft(c.kb,entry);break;
 }
 case 'approve':try{c.kb=approve(c.kb,String(b.itemId),b.checked===true);const published=c.kb.find(x=>x.id===(k?.revisionOf||k?.id));if(published)published.official=b.official===true;}catch(e){throw new Issue(400,(e as Error).message);}break;
 case 'mark':if(!k||!['Verouderd','Afgewezen'].includes(String(b.status)))throw new Issue(400,'Onbekende status.');k.status=b.status as Knowledge['status'];k.reviewedAt=new Date().toISOString();break;
 case 'remove':c.kb=c.kb.filter(x=>x.id!==b.itemId&&x.revisionOf!==b.itemId);break;
 case 'category':{
  const from=short(b.from,70,true),to=short(b.to,70);
  if(from && !c.categories.includes(from))throw new Issue(409,'Deze categorie is gewijzigd.');
  if(b.remove===true){if(!from||from===to||!c.categories.includes(to))throw new Issue(400,'Kies een andere bestaande categorie.');c.categories=c.categories.filter(x=>x!==from);}
  else{if(c.categories.some(x=>x!==from&&normalize(x)===normalize(to)))throw new Issue(409,'Deze categorie bestaat al.');c.categories=from?c.categories.map(x=>x===from?to:x):[...c.categories,to];}
  c.kb=c.kb.map(k=>k.category===from?{...k,category:to}:k);break;
 }
 case 'settings':{const opts=parseSettings(b.settings as Catalog['settings']);if(!models.includes(opts.model))throw new Issue(400,'Onbekend model.');opts.aiEnabled=opts.model===c.settings.model&&c.settings.aiEnabled;c.settings=opts;break;}
 case 'ai':if(b.enabled===true){if(!(Number(process.env.OPENAI_DAILY_LIMIT)>0))throw new Issue(400,'Stel op de server eerst een OPENAI_DAILY_LIMIT boven nul in.');await validateModel(c.settings.model);}c.settings.aiEnabled=b.enabled===true;break;
 default:throw new Issue(400,'Onbekende beheeractie.');
 }
 await persistCatalog(c);
}

