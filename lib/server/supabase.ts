import {createHash,randomBytes} from 'node:crypto';
import type {Conversation} from '../demo.ts';
import type {Settings} from '../settings.ts';
import type {Knowledge} from '../knowledge.ts';

export class Issue extends Error {status:number;constructor(status:number,message:string){super(message);this.status=status;}}
export type Staff={id:string;role:'agent'|'beheerder';name:string};
export type Chat=Conversation & {revision:number;pending:{id:string;at:number}|null};
export type Catalog={version:number;settings:Settings;kb:Knowledge[];categories:string[]};
export const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
export const secret=()=>randomBytes(32).toString('hex');
export const uuid=(s:unknown):s is string=>typeof s==='string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(s);
export const stable=(x:unknown):string=>JSON.stringify(x,(_,v)=>v && typeof v==='object' && !Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export function origin(){
  const v=process.env.APP_ORIGIN || (process.env.RENDER_EXTERNAL_URL || (process.env.NODE_ENV!=='production'?'http://127.0.0.1:3000':''));
  try {const u=new URL(v);if(u.protocol==='https:' || (u.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(u.hostname)))return u.origin;} catch {}
  throw new Issue(503,'De server mist een geldig APP_ORIGIN of Render-adres.');
}
export function guard(request:Request) {
  if(request.headers.get('origin')!==origin())throw new Issue(403,'Open de app via het ingestelde websiteadres.');
  if(request.headers.get('content-type')?.split(';')[0]!=='application/json')throw new Issue(415,'JSON vereist.');
}
export async function readBody(r:Request,max:number) {
  if(Number(r.headers.get('content-length'))>max)throw new Issue(413,'Bestand of verzoek te groot.');
  const reader=r.body?.getReader();if(!reader)throw new Issue(400,'Leeg verzoek.');
  const decoder=new TextDecoder();let s='',n=0;
  for(;;){const part=await reader.read();if(part.done)break;n+=part.value.byteLength;if(n>max){await reader.cancel();throw new Issue(413,'Bestand of verzoek te groot.');}s+=decoder.decode(part.value,{stream:true});}
  try {const value=JSON.parse(s+decoder.decode());if(!value || typeof value!=='object'||Array.isArray(value))throw Error();return value;}catch{throw new Issue(400,'Ongeldige JSON.');}
}
export function cookie(r:Request,name:string){return r.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)??'';}
export function cookieValue(name:string,value:string,seconds:number) {
 return name+'='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+seconds+(origin().startsWith('https:')?'; Secure':'');
}
export function json(v:unknown,status=200,cookies:string[]=[]){const res=Response.json(v,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',Vary:'Cookie'}});cookies.forEach(c=>res.headers.append('Set-Cookie',c));return res;}
export function failure(e:unknown){return e instanceof Issue?json({error:e.message},e.status):json({error:'De wijziging kon niet worden bevestigd. Vernieuw het overzicht en probeer opnieuw.'},503);}
function config(service:boolean) {
 const url=process.env.SUPABASE_URL?.replace(/\/$/,'');const key=service?process.env.SUPABASE_SECRET_KEY:process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url || !key)throw new Issue(503,'Supabase is nog niet ingesteld. Zet SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY en SUPABASE_SECRET_KEY in de omgeving.');
 const u=new URL(url);if(u.protocol!=='https:' && !['localhost','127.0.0.1'].includes(u.hostname))throw new Issue(503,'Supabase vereist HTTPS.');
 return {url,key};
}
export async function supa(path:string,body:unknown,service:boolean,token?:string) {
 const {url,key}=config(service);
 const headers:Record<string,string>={apikey:key,'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;else if(key.startsWith('eyJ'))headers.Authorization='Bearer '+key;
 let res;try{res=await fetch(url+path,{method:body===undefined?'GET':'POST',headers,cache:'no-store',...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(20000)});}catch{throw new Issue(503,'Supabase is tijdelijk onbereikbaar. Probeer opnieuw.');}
 if(!res.ok){
   if(!service && [400,401,403,422].includes(res.status))throw new Issue(401,'Inloggen vereist. Controleer je gegevens en meld je opnieuw aan.');
   if(res.status===429)throw new Issue(429,'Te veel aanvragen. Probeer het later opnieuw.');
   throw new Issue(503,'Supabase kon het verzoek niet bevestigen. Controleer de verbinding, sleutels en SQL-installatie.');
 }
 const text=await res.text();return text?JSON.parse(text):null;
}
export function rpc<T>(name:string,params:Record<string,unknown>={}):Promise<T> {return supa('/rest/v1/rpc/jdo_'+name,params,true);}
export async function limit(bucket:string,seconds:number,max:number){if(!await rpc<boolean>('limit',{p_bucket:bucket,p_seconds:seconds,p_max:max}))throw new Issue(429,'De ingestelde gebruikslimiet is bereikt. Probeer het later opnieuw.');}
export async function staffFor(req:Request):Promise<Staff> {
 const token=cookie(req,'jdo_staff');if(!token)throw new Issue(401,'Meld je aan als medewerker.');
 const user=await supa('/auth/v1/user',undefined,false,token);
 const staff=uuid(user?.id)?await rpc<Staff|null>('staff',{p_id:user.id}):null;
 if(!staff)throw new Issue(403,'Dit account heeft geen toegang tot het medewerkerspaneel.');return staff;
}
export const admin=(s:Staff|null)=>{if(s?.role!=='beheerder')throw new Issue(403,'Deze actie vereist een beheerder.');};
export function visitor(r:Request){const token=cookie(r,'jdo_visit');if(!/^[a-f0-9]{64}$/.test(token))throw new Issue(401,'Open de chat opnieuw om een bezoekerssessie te starten.');return hash(token);}
export async function catalog(approved:boolean){const c=await rpc<Catalog|null>('catalog',{p_approved:approved});if(!c)throw new Issue(503,'Voer ook het startbestand 02-seed.sql uit.');return c;}
export const chats=(owner:string|null,id:string|null=null)=>rpc<Chat[]>('chats',{p_owner:owner,p_id:id});
export function publicChat(c:Chat,staff:boolean){const {pending,...rest}=c;return {...rest,profile:staff?rest.profile:{...rest.profile,phone:undefined},pendingTurn:pending,note:staff?rest.note:'',owner:staff?rest.owner:(c.handoff==='human'?'Medewerker':'Assistent'),taskDone:staff&&rest.taskDone};}
export function short(v:unknown,max:number,allowEmpty=false){if(typeof v!=='string' || v.length>max || (!allowEmpty&&!v.trim()))throw new Issue(400,'Controleer de ingevulde tekst.');return v.trim();}

