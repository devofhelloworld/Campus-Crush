// Masks phone numbers and abusive words in anonymous text chat (ANO-5).

const ABUSIVE_WORDS = [
  'fuck',
  'fucking',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'slut',
  'whore',
  'idiot',
  'moron',
  'rape',
  'kill yourself',
  'kys',
  'madarchod',
  'behenchod',
  'chutiya',
  'harami',
];

const PHONE_REGEX = /(?:\+?\d[\d\s\-()]{6,}\d)/g;

const ABUSE_REGEX = new RegExp(
  `\\b(${ABUSIVE_WORDS.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`,
  'gi'
);

export interface FilterResult {
  text: string;
  filtered: boolean;
}

export function filterAnonymousText(input: string): FilterResult {
  let filtered = false;

  let text = input.replace(PHONE_REGEX, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length >= 7 && digits.length <= 15) {
      filtered = true;
      return '[phone removed]';
    }
    return match;
  });

  text = text.replace(ABUSE_REGEX, (match) => {
    filtered = true;
    return '*'.repeat(Math.min(match.length, 6));
  });

  return { text, filtered };
}
