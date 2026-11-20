'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {defaults} from '@/lib/settings';
import type {DemoData} from '@/lib/repository';
import type {Staff} from '@/lib/server/supabase';

type Bundle=Omit<DemoData,'active'> & {version:number;staff:Staff|null;configured:boolean;ready?:boolean};
const empty:Bundle={conversations:[],kb:[],categories:[],settings:defaults,version:0,staff:null,configured:false};
export async function api(body:Record<string,unknown>,upload=false){
 let r:Response;
 try{r=await fetch('/api/work'+(upload?'?import=1':''),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});}catch{throw Error('Geen verbinding. Controleer de serverstatus voordat je opnieuw probeert.');}
 const result=await r.json().catch(()=>({}));if(!r.ok)throw Error(result.error||'Server tijdelijk niet beschikbaar.');return result;
}
export function useDemo(team:boolean,poll:boolean){
 const [bundle,setBundle]=useState<Bundle>(empty),[active,select]=useState(''),[error,setError]=useState(''),[auth,setAuth]=useState(false);
 const serial=useRef(0),mode=useRef(team);mode.current=team;
 const setActive=(id:string)=>{select(id);if(team){try{sessionStorage.setItem('jdo-selection',id);}catch{}}};
 const refresh=useCallback(async()=>{
  const idx=++serial.current;
  try{
   const r=await fetch('/api/work?scope='+(team?'staff':'visitor'),{cache:'no-store'});const d=await r.json();
   if(idx!==serial.current||mode.current!==team)return;
   if(!r.ok){if(r.status===401||r.status===403){setAuth(true);setBundle(empty);}throw Error(d.error||'Server niet bereikbaar.');}
   setAuth(false);setError('');setBundle({...d,ready:true});select(id=>{let choice=id;if(team&&!choice){try{choice=sessionStorage.getItem('jdo-selection')||'';}catch{}}return d.conversations.some((c:{id:string})=>c.id===choice)?choice:(d.conversations.at(-1)?.id??'');});
  }catch(e){if(idx===serial.current)setError((e as Error).message || 'Gegevens konden niet worden opgehaald.');}
 },[team]);
 useEffect(()=>{setBundle(empty);setAuth(false);setError('');select('');void refresh();return ()=>{++serial.current;};},[team,refresh]);
 useEffect(()=>{
  const tick=()=>{if(document.visibilityState!=='hidden')void refresh();};
  const tid=poll?setInterval(tick,6000):null;window.addEventListener('focus',tick);
  return ()=>{if(tid)clearInterval(tid);window.removeEventListener('focus',tick);};
 },[team,poll,refresh]);
 const command=async(b:Record<string,unknown>)=>{
  try{const result=await api({scope:team?'staff':'visitor',key:crypto.randomUUID(),...b});await refresh();if(result.active)setActive(result.active);return result;}
  catch(e){const msg=(e as Error).message;await refresh();setError(msg);throw e;}
 };
 return {data:{...bundle,active},teamReady:!team||!!bundle.staff,active,setActive,error,auth,refresh,command};
}

