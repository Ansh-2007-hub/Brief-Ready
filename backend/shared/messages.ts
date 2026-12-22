import { rows, type Draft } from './draft';

export const tones = ['friendly', 'formal', 'concise'] as const;
export type Tone = (typeof tones)[number];
const wording: Record<Tone, [string, string]> = {
  friendly: [
    'Hi! Thanks for sharing the idea. Could you help me clarify a few details?',
    'Thanks! This will help me plan the work.',
  ],
  formal: [
    'Hello,\n\nBefore I finalise the project scope, could you please confirm the following details?',
    'Thank you for your time.',
  ],
  concise: ['Quick questions before I start', ''],
};
export function clientMessage(
  draft: Draft,
  tone: Tone = 'friendly',
  all = false
) {
  const questions = rows(draft).filter(x => x.section === 'questions');
  const selected = all ? questions : questions.slice(0, 3);
  if (!selected.length) return '';
  const [opening, closing] = wording[tone];
  return [
    opening,
    selected.map((x, i) => String(i + 1) + '. ' + x.text).join('\n'),
    closing,
  ]
    .filter(Boolean)
    .join('\n\n');
}
