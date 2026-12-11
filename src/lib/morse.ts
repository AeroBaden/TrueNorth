/** International Morse code timings. One unit is a dot; a dash is three units. */
export interface MorseStep {
  on: boolean;
  duration: number;
}

const ALPHABET: Record<string, string> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
  '0': '-----',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '6': '-....',
  '7': '--...',
  '8': '---..',
  '9': '----.',
};

/**
 * Turns text into a timed on/off list.
 * Dot 1, dash 3, gap inside a letter 1, gap between letters 3, gap between words 7.
 * A trailing gap is kept, so a loop starts with a clean pause.
 */
export function morseTimeline(text: string, unitMs: number): MorseStep[] {
  const unit = Math.max(1, unitMs);
  const steps: MorseStep[] = [];
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);

  words.forEach((word, wordIndex) => {
    const letters = word.split('');
    letters.forEach((letter, letterIndex) => {
      const code = ALPHABET[letter];
      if (!code) return;
      code.split('').forEach((symbol, symbolIndex) => {
        steps.push({ on: true, duration: (symbol === '-' ? 3 : 1) * unit });
        if (symbolIndex < code.length - 1) {
          steps.push({ on: false, duration: unit });
        }
      });
      if (letterIndex < letters.length - 1) {
        steps.push({ on: false, duration: 3 * unit });
      }
    });
    if (wordIndex < words.length - 1) {
      steps.push({ on: false, duration: 7 * unit });
    }
  });

  steps.push({ on: false, duration: 3 * unit });
  return steps;
}

/** SOS in Morse: ··· --- ···, with a 160 ms dot. */
export const SOS_PATTERN: readonly MorseStep[] = morseTimeline('SOS', 160);
