// Leesformaat voor de export van deel 2. Nieuwe gegevens worden via de server opgeslagen.
import type { Conversation } from './demo.ts';
import { states, type Knowledge } from './knowledge.ts';
import { parseSettings, type Settings } from './settings.ts';

export type DemoData = {
  conversations: Conversation[];
  active: string;
  kb: Knowledge[];
  categories: string[];
  settings: Settings;
};
export const storageKey = 'jdo-academy:demo:v2';
const record = (x: unknown): x is Record<string,unknown> => typeof x==='object' && x!==null && !Array.isArray(x);
const strings = (x: Record<string,unknown>, names: string[]) => names.every(k=>typeof x[k]==='string');
function isConversation(x: unknown): x is Conversation {
  return record(x) && strings(x,['id','stage','owner','booking','note']) &&
    ['none','waiting','human'].includes(String(x.handoff)) && ['website','whatsapp'].includes(String(x.channel)) &&
    typeof x.taskDone === 'boolean' && typeof x.followedUp === 'boolean' &&
    record(x.profile) && (x.profile.phone===undefined || typeof x.profile.phone==='string') && strings(x.profile,['name','email','interest','format','availability','experience','concern']) &&
    Array.isArray(x.messages) && x.messages.every(m=>record(m) && strings(m,['id','text','time']) &&
      (m.source===undefined || typeof m.source==='string') && (m.feedback===undefined || m.feedback==='up' || m.feedback==='down') &&
      ['user','assistant','human','system'].includes(String(m.role)) && ['website','whatsapp'].includes(String(m.channel)));
}
export function decode(raw: string): DemoData {
  const v = JSON.parse(raw);
  if (v?.version !== 2 || !Array.isArray(v.conversations)  ||
    !v.conversations.every(isConversation) || !Array.isArray(v.categories) || !v.categories.length || !v.categories.every((c:unknown)=>typeof c==='string' && c.trim()===c && c.length>=1 && c.length<=70) ||
    !Array.isArray(v.kb) || !v.kb.every((k:unknown)=>record(k) && strings(k,['id','title','body','source','category']) &&
      (k.official===undefined || typeof k.official==='boolean') && (k.reviewedAt===undefined || typeof k.reviewedAt==='string') && (k.revisionOf===undefined || typeof k.revisionOf==='string') &&
      states.includes(k.status as Knowledge['status']) && Array.isArray(k.keywords) && k.keywords.every(w=>typeof w==='string')) || !record(v.settings)) {
    throw Error('Onleesbare demo-opslag.');
  }
  return {conversations:v.conversations, active:v.conversations.some((c:Conversation)=>c.id===v.active)?v.active:v.conversations[0]?.id??'',
    kb:v.kb, categories:v.categories, settings:parseSettings(v.settings)};
}
