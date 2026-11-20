'use client';
import {useState, type FormEvent} from 'react';
import {models,styles,parseSettings,type Settings} from '@/lib/settings';
type Props = {settings:Settings; version:number; ai:boolean; busy:boolean; configured:boolean|null; onSave:(settings:Settings,version:number)=>Promise<unknown>};
export function BotSettings({settings,version,ai,busy,configured,onSave}:Props) {
  const [draft,setDraft]=useState(settings);
  const [base,setBase]=useState(version);
  async function submit(e:FormEvent) {e.preventDefault();if(await onSave(parseSettings(draft),base))setBase(base+1);}
  return <form className="settings-panel kb-fields" onSubmit={submit}>
    <h2>Antwoorden in de chat</h2>
    <p className="kb-help">Actieve modus · <strong>{ai?'OpenAI · '+settings.model:'Vaste regels'}</strong>{configured===null?' · serverstatus wordt opgehaald':!configured?' · geen API-sleutel ingesteld':''}</p>
    <label>OpenAI-model<select value={draft.model} onChange={e=>setDraft({...draft,model:e.target.value as Settings['model']})}>{models.map(m=><option key={m}>{m}</option>)}</select></label>
    <small>Gekozen model · {settings.model}. Activeer AI onder Koppelingen. Bij een modelwijziging kun je de toegang daar opnieuw controleren.</small>
    <label htmlFor="reply-delay">Reactievertraging <output>{draft.delay.toLocaleString('nl-NL')} seconden</output><input id="reply-delay" aria-label="Reactievertraging" type="range" min="0" max="5" step="0.1" value={draft.delay} onChange={e=>setDraft({...draft,delay:Number(e.target.value)})}/></label>
    <label>Schrijfstijl<select value={draft.style} onChange={e=>setDraft({...draft,style:e.target.value as Settings['style']})}>{styles.map(s=><option key={s}>{s}</option>)}</select></label>
    <label>Welkomstbericht<textarea required maxLength={600} rows={3} value={draft.welcome} onChange={e=>setDraft({...draft,welcome:e.target.value})}/></label><small>Verschijnt bij nieuwe gesprekken.</small>
    <label>Bericht bij ontbrekende informatie<textarea required rows={2} maxLength={500} value={draft.missing} onChange={e=>setDraft({...draft,missing:e.target.value})}/></label>
    <h2>Overdracht naar een medewerker</h2>
    <label>Direct overdragen bij deze woorden of zinnen<input maxLength={400} value={draft.handoffWords} onChange={e=>setDraft({...draft,handoffWords:e.target.value})}/></label>
    <small>Scheid termen met komma’s. Een expliciet verzoek om een medewerker wordt altijd doorgezet.</small>
    <label className="kb-check-label"><input type="checkbox" checked={draft.handoffOnMissing} onChange={e=>setDraft({...draft,handoffOnMissing:e.target.checked})}/>Maak ook een opvolgtaak wanneer een deel van het antwoord ontbreekt.</label>
    <button className="button primary" disabled={busy || !draft.welcome.trim() || !draft.missing.trim()}>Instellingen opslaan</button>
  </form>;
}

