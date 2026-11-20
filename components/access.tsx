'use client';
import {useState} from 'react';
import {api} from '@/hooks/use-demo';
import {toast} from 'sonner';
export function StaffLogin({done,back}:{done:()=>void;back:()=>void}){
 const [email,setEmail]=useState(''),[pass,setPass]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 return <main className="access-wrap"><form className="settings-panel kb-fields" onSubmit={async e=>{
  e.preventDefault();setBusy(true);try{await api({action:'login',email,password:pass});setPass('');done();}catch(ex){setError((ex as Error).message);}finally{setBusy(false);}
 }}><strong>JDO ACADEMY</strong><h1>Inloggen als medewerker</h1><label>E-mailadres<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Wachtwoord<input type="password" autoComplete="current-password" required value={pass} onChange={e=>setPass(e.target.value)}/></label>{error&&<p role="alert">{error}</p>}<button className="button primary" disabled={busy}>Inloggen</button><button type="button" className="kb-link" onClick={back}>Terug naar de website</button></form></main>;
}
export function NoteEditor({value,save}:{value:string;save:(text:string,base:string)=>Promise<unknown>}){
 const [draft,setDraft]=useState<{text:string;base:string}|null>(null),[busy,setBusy]=useState(false);
 return <div className="notes-field"><label htmlFor="crm-note">Interne notitie</label><textarea disabled={busy} id="crm-note" value={draft?.text??value} maxLength={2000} onChange={e=>setDraft({base:draft?.base??value,text:e.target.value})}/>
 {draft&&<><small>Onopgeslagen notitie</small>{draft.base!==value&&<p>Actuele tekst van je collega: {value||'(leeg)'}</p>}<button className="button secondary" disabled={busy} onClick={async()=>{setBusy(true);try{await save(draft.text,draft.base!==value?value:draft.base);setDraft(null);}catch(e){toast.error((e as Error).message);}finally{setBusy(false);}}}>{draft.base!==value?'Mijn tekst in plaats daarvan opslaan':'Notitie opslaan'}</button><button className="kb-link" onClick={()=>setDraft(null)}>Wijziging annuleren</button></>}
 <span>Alleen zichtbaar voor medewerkers</span></div>;
}
export function ImportPanel({changed}:{changed:()=>void}){
 const [raw,setRaw]=useState(''),[replace,setReplace]=useState(false),[busy,setBusy]=useState(false),[token,setToken]=useState(''),[rows,setRows]=useState<{type:string;id:string;result:string}[]>([]),[msg,setMsg]=useState('');
 async function run(apply:boolean){setBusy(true);try{const r=await api({action:'import',raw,replaceSeed:replace,...(apply?{token}:{})},true);setRows(r.report);setToken(apply?'':r.token);setMsg(apply?'Import voltooid. Conflicten zijn overgeslagen.':'Controleer de vergelijking voordat je importeert.');if(apply)changed();}catch(e){setMsg((e as Error).message);setToken('');}finally{setBusy(false);}}
 return <section className="settings-panel kb-fields"><h2>Gegevens uit deel 2 importeren</h2><p>Exporteer eerst in de oorspronkelijke browser met de instructies in INSTALLATIE.md.</p><label>JSON-export<input type="file" accept=".json,application/json" disabled={busy} onChange={async e=>{const f=e.target.files?.[0];setToken('');setRows([]);setRaw('');if(f&&f.size<8*1024*1024)setRaw(await f.text());else setMsg('Kies een bestand kleiner dan 8 MB.');}}/></label>
 <label className="kb-check-label"><input type="checkbox" checked={replace} disabled={busy} onChange={e=>{setReplace(e.target.checked);setToken('');setRows([]);}}/>Gewijzigde exportwaarden toestaan waar centraal nog de oorspronkelijke beginwaarde staat.</label>
 <button className="button secondary" disabled={!raw||busy} onClick={()=>run(false)}>Vergelijk gegevens</button>{msg&&<p role="status">{msg}</p>}
 {rows.length>0&&<details><summary>Bekijk vergelijking ({rows.length})</summary><ul>{rows.map((r,i)=><li key={i}>{r.type} · {r.id} · {r.result}</li>)}</ul></details>}
 {token&&<button className="button primary" disabled={busy} onClick={()=>run(true)}>Bevestig import</button>}</section>;
}

