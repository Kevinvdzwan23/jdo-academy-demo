import {admin,catalog,chats,cookie,cookieValue,failure,guard,hash,Issue,json,limit,publicChat,readBody,rpc,secret,short,staffFor,supa,uuid,visitor} from '../../../lib/server/supabase.ts';
import {chatCommand,createChat,getChat} from '../../../lib/server/conversations.ts';
import {editCatalog} from '../../../lib/server/catalog.ts';
import {migration} from '../../../lib/server/migration.ts';
import {defaults,type Settings} from '../../../lib/settings.ts';

export const runtime='nodejs';
export const dynamic='force-dynamic';
let minute=0,reads=0;
export async function GET(req:Request){
 try{
  const now=Math.floor(Date.now()/60000);if(now!==minute){minute=now;reads=0;}
  if(++reads>3000)throw new Issue(429,'Te veel aanvragen. Probeer het over een minuut opnieuw.');
  const staff=new URL(req.url).searchParams.get('scope')==='staff'?await staffFor(req):null;
  let token=cookie(req,'jdo_visit');const cookies:string[]=[];
  if(!/^[a-f0-9]{64}$/.test(token)){token=secret();cookies.push(cookieValue('jdo_visit',token,60*60*24*30));}
  const [cat,list]=await Promise.all([
   staff?catalog(false):rpc<Settings|null>('settings').then(settings=>({version:0,kb:[],categories:[],settings})),
   chats(staff?null:hash(token))]);
  const opts=cat.settings;
  if(!opts)throw new Issue(503,'Voer ook het startbestand 02-seed.sql uit.');
  return json({staff,configured:Boolean(process.env.OPENAI_API_KEY),version:cat.version,
   kb:cat.kb,categories:cat.categories,
   settings:staff?opts:{...defaults,delay:opts.delay,model:opts.model,aiEnabled:opts.aiEnabled,welcome:opts.welcome},
   // A chat is created as soon as a visitor opens the site. Staff only see it
   // once the visitor (or a colleague) has actually written something.
   conversations:(staff?list.filter(started):list).map(c=>publicChat(c,!!staff))},200,cookies);
 }catch(e){return failure(e);}
}
function started(c:{messages:{role:string}[];booking?:string;handoff?:string;note?:string;profile?:{phone?:string;email?:string;name?:string}}){
 return c.messages.some(m=>m.role==='user'||m.role==='human')||!!c.booking||(c.handoff!==undefined&&c.handoff!=='none')
  ||!!c.note||!!c.profile?.phone||!!c.profile?.email||!!c.profile?.name;
}
function firstChatId(owner:string){
 return [owner.slice(0,8),owner.slice(8,12),'4'+owner.slice(13,16),'a'+owner.slice(17,20),owner.slice(20,32)].join('-');
}
export async function POST(req:Request){
 try{
  guard(req);
  const uploading=new URL(req.url).searchParams.has('import');
  const importer=uploading?await staffFor(req):null;if(uploading)admin(importer);
  const b=await readBody(req,uploading?16*1024*1024:45000);
  if(uploading){
   if(b.action!=='import'||typeof b.raw!=='string')throw new Issue(400,'Kies een deel 2-export.');
   return json(await migration(b.raw,b.replaceSeed===true,b.token===undefined?undefined:short(b.token,64)));
  }
  if(b.action==='login'){
   const email=short(b.email,254);await limit('login:all',60,60);await limit('login:'+hash(email.toLowerCase()),900,12);
   if(typeof b.password!=='string'||!b.password.length||b.password.length>1024)throw new Issue(400,'Vul een geldig wachtwoord in.');
   const auth=await supa('/auth/v1/token?grant_type=password',{email,password:b.password},false);
   const staff=uuid(auth?.user?.id)?await rpc('staff',{p_id:auth.user.id}):null;
   if(!staff || !auth.access_token)throw new Issue(403,'Dit account heeft geen medewerkersrol.');
   return json({ok:true},200,[cookieValue('jdo_staff',auth.access_token,Math.min(auth.expires_in||3600,3600))]);
  }
  if(b.action==='logout'){const token=cookie(req,'jdo_staff');if(token){try{await supa('/auth/v1/logout?scope=local',{},false,token);}catch{/* always remove the local credential */}}
   return json({ok:true},200,[cookieValue('jdo_staff','',0)]);}
  const staff=b.scope==='staff'?await staffFor(req):null;
  const owner=staff?null:visitor(req);
  await limit('writes:all',60,900);await limit('writes:'+ (staff?.id||owner),60,90);
  if(b.action==='reset'){
   if(staff)throw new Issue(403,'Alleen de bezoeker kan een nieuwe chat starten.');
   if(!uuid(b.id))throw new Issue(400,'Ongeldig gesprek.');
   await getChat(owner,b.id);
   await limit('new:all',60,50);
   // Identical resets of the same visitor session return the same fresh session.
   const token=hash('reset:'+cookie(req,'jdo_visit')+':'+b.id);
   const nextOwner=hash(token);
   const active=await createChat(nextOwner,null,firstChatId(nextOwner));
   return json({active},200,[cookieValue('jdo_visit',token,60*60*24*30)]);
  }
  if(b.action==='init'){
   if(staff){if(!uuid(b.id))throw new Issue(400,'Ongeldig gesprek.');return json({active:await createChat(null,staff,b.id,b.scenario)});}
   const own=await chats(owner);if(own.length)return json({active:own.at(-1)!.id});
   await limit('new:all',60,50);
   const id=firstChatId(owner!);
   return json({active:await createChat(owner,null,id)});
  }
  if(['draft','approve','mark','remove','category','settings','ai'].includes(b.action)){
   if(!staff)throw new Issue(403,'Medewerker vereist.');await editCatalog(staff,b);
  } else if(b.action==='erase'){admin(staff);if(!uuid(b.id)||typeof b.revision!=='number')throw new Issue(400,'Ongeldig gesprek.');
   if(!await rpc('erase',{p_id:b.id,p_revision:b.revision}))throw new Issue(409,'Het gesprek is gewijzigd. Controleer de inhoud opnieuw.');
  } else if(b.action==='retention'){admin(staff);const days=Number(process.env.RETENTION_DAYS);if(!Number.isSafeInteger(days)||days<1)throw new Issue(400,'Stel eerst RETENTION_DAYS op de server in.');
   return json({deleted:await rpc('retention',{p_days:days})});
  } else await chatCommand(owner,staff,b);
  return json({ok:true});
 }catch(e){return failure(e);}
}

