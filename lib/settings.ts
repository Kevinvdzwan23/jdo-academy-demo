export const models = ['gpt-4.1-mini', 'gpt-4.1-nano', 'gpt-4.1'] as const;
export const styles = ['Informeel', 'Neutraal', 'Zakelijk'] as const;
export type Settings = {
  model: typeof models[number];
  delay: number;
  style: typeof styles[number];
  welcome: string;
  missing: string;
  handoffWords: string;
  handoffOnMissing: boolean;
  aiEnabled: boolean;
};
export const defaults: Settings = {
  model: 'gpt-4.1-mini', delay: 1.5, style: 'Neutraal',
  welcome: 'Hi! Welkom bij JDO Academy. Ik help je ontdekken welke opleiding bij je past. Waar ben je in geïnteresseerd: hair, make-up of wil je eerst even rondkijken?',
  missing: 'Daar heb ik nog geen bevestigd antwoord op. Een medewerker kan je hiermee helpen.',
  handoffWords: 'visa, visum, klacht, medisch, ziek, ik wil annuleren, mijn boeking annuleren, mijn geld terug',
  handoffOnMissing: false, aiEnabled: false,
};
export function parseSettings(raw: Partial<Settings> | null): Settings {
  const value = raw ?? {};
  const field = (v: unknown, fallback: string, max: number) =>
    typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback;
  return {
    model: models.includes(value.model!) ? value.model! : defaults.model,
    delay: typeof value.delay === 'number' && Number.isFinite(value.delay)
      ? Math.max(0, Math.min(5, value.delay)) : defaults.delay,
    style: styles.includes(value.style!) ? value.style! : defaults.style,
    welcome: field(value.welcome, defaults.welcome, 600),
    missing: field(value.missing, defaults.missing, 500),
    handoffWords: typeof value.handoffWords === 'string' ? value.handoffWords.trim().slice(0, 400) : defaults.handoffWords,
    handoffOnMissing: value.handoffOnMissing === true, aiEnabled: value.aiEnabled === true,
  };
}

