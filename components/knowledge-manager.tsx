'use client';
import {useState, type FormEvent} from 'react';
import {BookOpen, FileText, Pencil, Plus, Search} from 'lucide-react';
import {toast} from 'sonner';
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {approve, blankEntry, editEntry, normalize, relatedEntries, saveDraft, states, type Knowledge, type State} from '@/lib/knowledge';
import type {DemoData} from '@/lib/repository';

type Props = {data:DemoData; command:(b:Record<string,unknown>)=>Promise<unknown>; manager:boolean;version:number; proposal:Knowledge|null; clearProposal:()=>void};
const reliability: Record<State,string> = {Concept:'Onbevestigd', Afgewezen:'Onbevestigd', Goedgekeurd:'Bevestigd', Verouderd:'Verouderd'};
export function KnowledgeManager({data,command,manager,version,proposal,clearProposal}:Props) {
  const [base,setBase]=useState(version);
  const [official,setOfficial]=useState(false);
  const [busy,setBusy]=useState(false);
  const [query,setQuery] = useState('');
  const [category,setCategory] = useState('');
  const [status,setStatus] = useState('');
  const [draft,setDraft] = useState<Knowledge|null>(()=>proposal && {...proposal,category:data.categories.includes(proposal.category)?proposal.category:data.categories[0]});
  const [tags,setTags] = useState('');
  const [review,setReview] = useState<string|null>(null);
  const [checked,setChecked] = useState(false);
  const [removal,setRemoval] = useState<Knowledge|null>(null);
  const [manage,setManage] = useState(false);
  const [group,setGroup] = useState('');
  const [name,setName] = useState('');
  const [moveTo,setMoveTo] = useState('');
  const {kb,categories} = data;
  const reviewing = kb.find(k=>k.id===review);
  const item = draft ?? reviewing;
  const related = item ? relatedEntries(item,kb) : [];
  const listed = kb.filter(k=>(!category || k.category===category) && (!status || k.status===status)
    && normalize([k.title,k.body,k.source,k.category,...k.keywords].join(' ')).includes(normalize(query)));
  function close() {setDraft(null);setReview(null);setRemoval(null);setManage(false);setChecked(false);clearProposal();}
  function edit(k:Knowledge) {setBase(version);const d=editEntry(k,kb);setDraft(d);setTags(d.keywords.join(', '));}
  async function commit(payload:Record<string,unknown>,label:string,expected=base) {
    if(busy)return;setBusy(true);
    try{await command({...payload,version:expected});close();toast.success(label);}
    catch(e){toast.error((e as Error).message);}finally{setBusy(false);}
  }
  function save(e:FormEvent){e.preventDefault();if(!draft)return;void commit({action:'draft',item:{...draft,keywords:tags.split(',').map(s=>s.trim()).filter(Boolean).slice(0,18)}},'Concept opgeslagen.');}
  function publish(){if(reviewing)void commit({action:'approve',itemId:reviewing.id,checked,official},'Goedgekeurd. Het antwoord is beschikbaar in de chat.');}
  function mark(id:string,status:State){void commit({action:'mark',itemId:id,status},'Status bijgewerkt.',review?base:version);}
  function changeGroup(remove=false){void commit({action:'category',from:group,to:remove?moveTo:name,remove},'Categorieën bijgewerkt.');}
  return <>
    <div className="kb-toolbar">
      <label className="kb-search"><Search size={16}/><input aria-label="Zoek in kennisbank" placeholder="Zoek op vraag, antwoord of trefwoord" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <select aria-label="Filter op categorie" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Alle categorieën</option>{categories.map(c=><option key={c}>{c}</option>)}</select>
      <select aria-label="Filter op status" value={status} onChange={e=>setStatus(e.target.value)}><option value="">Alle statussen</option>{states.map(s=><option key={s}>{s}</option>)}</select>
      {manager&&<button className="button secondary" onClick={()=>{setBase(version);setManage(true);setGroup('');setName('');setMoveTo('');}}>Categorieën beheren</button>}
      <button className="button primary" onClick={()=>edit(blankEntry(category || categories[0]))}><Plus size={16}/>Nieuwe vraag</button>
    </div>
    <p className="kb-count">{listed.length} van {kb.length} items · {kb.filter(k=>k.status==='Goedgekeurd').length} beschikbaar in de chat</p>
    <div className="knowledge-grid">{listed.map(k=><section className="knowledge-card kb-card" key={k.id}>
      <div><span className="knowledge-icon"><BookOpen size={18}/></span><h2>{k.title}</h2><button className="icon-button" aria-label={'Bewerk '+k.title} onClick={()=>edit(k)}><Pencil size={16}/></button></div>
      <div className="kb-meta"><span className={'kb-status s-'+k.status.toLowerCase()}>{k.status}</span><span>{k.category}</span></div>
      <p>{k.body || 'Het inhoudelijke antwoord moet nog door JDO worden aangeleverd.'}</p>
      <footer><FileText size={13}/>{k.source || 'Bron nog in te vullen'}</footer>
      <small>{k.official&&k.status==='Goedgekeurd'?'Officieel bevestigd door JDO':reliability[k.status]}{k.revisionOf?' · wijzigingsvoorstel':''}{k.reviewedAt?' · '+new Date(k.reviewedAt).toLocaleDateString('nl-NL'):''}</small>
      <div className="kb-card-actions">
        {manager&&k.status==='Concept'&&<button className="button secondary" onClick={()=>{setBase(version);setReview(k.id);setChecked(false);setOfficial(k.official===true);}}>Beoordelen</button>}
        {manager&&k.status==='Goedgekeurd'&&<button className="kb-link" onClick={()=>mark(k.id,'Verouderd')}>Markeer als verouderd</button>}
        {manager&&<button className="kb-link" onClick={()=>{setBase(version);setRemoval(k);}}>Verwijderen</button>}
      </div>
    </section>)}</div>
    {!listed.length&&<p className="empty-message">Geen items gevonden met deze zoekopdracht of filters.</p>}
    <Dialog open={Boolean(item || removal || manage)} onOpenChange={open=>{if(!open)close();}}>
      <DialogContent className="jdo-dialog kb-dialog"><DialogHeader><DialogTitle>{draft?'Kennisbankconcept':reviewing?'Concept beoordelen':removal?'Item verwijderen':'Categorieën beheren'}</DialogTitle>
        <DialogDescription>{draft?'Maak de vraag en het antwoord bruikbaar voor iedere bezoeker.':reviewing?'Controleer de bron en vergelijk het voorstel met bestaande informatie.':removal?'Het antwoord en bijbehorende wijzigingsvoorstellen verdwijnen uit de kennisbank.':'Kies een categorie om deze te wijzigen of voeg een nieuwe toe.'}</DialogDescription></DialogHeader>
        {draft&&<form id="kb-edit" onSubmit={save} className="kb-fields">
          <label>Vraag of onderwerp<input required maxLength={300} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
          <label>Antwoord<textarea rows={5} maxLength={1800} value={draft.body} onChange={e=>setDraft({...draft,body:e.target.value})}/></label>
          <label>Categorie<select value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
          <label>Trefwoorden, gescheiden door komma’s<input maxLength={400} value={tags} onChange={e=>{setTags(e.target.value);setDraft({...draft,keywords:e.target.value.split(',').map(s=>s.trim()).filter(Boolean)});}}/></label>
          <label>Bron of bevestiging<input maxLength={240} value={draft.source} onChange={e=>setDraft({...draft,source:e.target.value})} placeholder="Bijvoorbeeld de datum en titel van een door JDO bevestigd document"/></label>
          {proposal&&<p className="kb-help">Vraag en antwoord zijn uit het gesprek overgenomen. Verwijder herkenbare details en maak van persoonlijke afspraken een algemeen antwoord.</p>}
          {draft.revisionOf&&<p className="kb-help">De goedgekeurde versie blijft beschikbaar tot deze wijziging is goedgekeurd.</p>}
        </form>}
        {reviewing&&<div className="kb-review"><strong>{reviewing.title}</strong><p>{reviewing.body || 'Antwoord ontbreekt.'}</p><small>Bron · {reviewing.source || 'Nog niet ingevuld'}</small></div>}
        {item?.revisionOf&&<details className="kb-check"><summary>Huidig goedgekeurd antwoord</summary><p>{kb.find(k=>k.id===item.revisionOf)?.body}</p></details>}
        {item&&<div className="kb-check"><strong>Vergelijking met de kennisbank</strong>{related.length?related.map(({item:k,label})=><details key={k.id}><summary>{label} · {k.title} ({k.status})</summary><p>{k.body || 'Antwoord nog leeg.'}</p></details>):<p>Geen vergelijkbare vraag gevonden op basis van vraag en trefwoorden.</p>}</div>}
        {draft&&<button className="button primary" disabled={busy} type="submit" form="kb-edit">Opslaan als concept</button>}
        {reviewing&&<><label className="kb-check-label"><input type="checkbox" checked={official} onChange={e=>setOfficial(e.target.checked)}/>De bron is officieel bevestigd door JDO.</label><label className="kb-check-label"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>Ik heb de actuele bron, eventuele verschillen en persoonsgegevens gecontroleerd. Dit antwoord mag naar klanten.</label>
          <div className="kb-card-actions"><button className="button secondary" onClick={()=>mark(reviewing.id,'Afgewezen')}>Afwijzen</button><button className="button primary" disabled={busy || !checked || !reviewing.body.trim() || !reviewing.source.trim()} onClick={publish}>Goedkeuren</button></div></>}
        {removal&&<><strong>{removal.title}</strong><div className="kb-card-actions"><button className="button secondary" onClick={close}>Annuleren</button><button className="button primary" disabled={busy} onClick={()=>commit({action:'remove',itemId:removal.id},'Item verwijderd.')}>Definitief verwijderen</button></div></>}
        {manage&&<div className="kb-fields">
          <label>Categorie<select value={group} onChange={e=>{setGroup(e.target.value);setName(e.target.value);setMoveTo('');}}><option value="">Nieuwe categorie</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
          <label>Categorienaam<input maxLength={70} value={name} onChange={e=>setName(e.target.value)}/></label><button className="button primary" disabled={!name.trim()} onClick={()=>changeGroup()}>{group?'Naam opslaan':'Categorie toevoegen'}</button>
          {group && categories.length>1&&<><label>Items bij verwijderen verplaatsen naar<select value={moveTo} onChange={e=>setMoveTo(e.target.value)}><option value="">Kies een categorie</option>{categories.filter(c=>c!==group).map(c=><option key={c}>{c}</option>)}</select></label><button className="button secondary" disabled={!moveTo} onClick={()=>changeGroup(true)}>Categorie verwijderen en items verplaatsen</button></>}
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}

