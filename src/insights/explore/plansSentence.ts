import type { IntentionVsAction } from './intentions';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "You wrote 3 plans: 1 done, and 2 too recent to tell." Every plan is accounted for, and empty parts are left out. */
export function plansSentence(said: IntentionVsAction['said']): string | null {
  if (!said.total) return null;
  const parts = [
    said.done && `${said.done} done`,
    said.mentioned && `${said.mentioned} came up again`,
    said.open && `${said.open} never mentioned again (not the same as not done)`,
    said.recent && `${said.recent} too recent to tell`,
  ].filter(Boolean) as string[];
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  return `You wrote ${plural(said.total, 'plan', 'plans')}: ${list}.`;
}
