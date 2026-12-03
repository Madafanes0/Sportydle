import type { Answer } from './types';

/** Minúsculas, sin acentos, sin puntuación y con espacios simples. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' y ')
    .replace(/['’`.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[b.length];
}

/** Errores de dedo permitidos según el largo de lo que se escribió. */
export function allowedTypos(length: number): number {
  if (length <= 4) return 0;
  if (length <= 7) return 1;
  return 2;
}

const SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv']);

function surname(name: string): string | null {
  const parts = normalize(name).split(' ').filter((p) => !SUFFIXES.has(p));
  if (parts.length < 2) return null;
  const last = parts[parts.length - 1];
  return last.length >= 4 ? last : null;
}

interface Key {
  key: string;
  index: number;
}

/**
 * Claves aceptadas para cada respuesta: nombre y alias (explícitas) y, además,
 * el apellido solo cuando no lo comparte con otra respuesta de la misma pregunta.
 */
function buildKeys(answers: Answer[]): { explicit: Key[]; surnames: Key[] } {
  const explicit: Key[] = [];
  answers.forEach((a, index) => {
    for (const raw of [a.name, ...(a.aliases ?? [])]) {
      const key = normalize(raw);
      if (key) explicit.push({ key, index });
    }
  });

  const explicitSet = new Set(explicit.map((k) => k.key));
  const counts = new Map<string, number>();
  const surnames: Key[] = [];
  answers.forEach((a, index) => {
    const s = surname(a.name);
    if (!s) return;
    counts.set(s, (counts.get(s) ?? 0) + 1);
    surnames.push({ key: s, index });
  });

  return {
    explicit,
    // Un apellido repetido (p. ej. dos "Johnson") o que ya es alias de otra respuesta no se acepta solo.
    surnames: surnames.filter((k) => counts.get(k.key) === 1 && !explicitSet.has(k.key)),
  };
}

/**
 * Devuelve el índice de la respuesta que corresponde a lo escrito, o -1.
 * Orden: coincidencia exacta con nombre/alias → apellido único → aproximada.
 * Si la coincidencia aproximada empata entre dos respuestas distintas, no se acepta.
 */
export function findAnswer(guess: string, answers: Answer[]): number {
  const g = normalize(guess);
  if (!g) return -1;

  const { explicit, surnames } = buildKeys(answers);

  const exact = explicit.find((k) => k.key === g);
  if (exact) return exact.index;

  const bySurname = surnames.find((k) => k.key === g);
  if (bySurname) return bySurname.index;

  const max = allowedTypos(g.length);
  if (max === 0) return -1;

  let best = Infinity;
  let bestIndexes = new Set<number>();
  for (const k of [...explicit, ...surnames]) {
    const d = levenshtein(g, k.key);
    if (d > max) continue;
    if (d < best) {
      best = d;
      bestIndexes = new Set([k.index]);
    } else if (d === best) {
      bestIndexes.add(k.index);
    }
  }
  return bestIndexes.size === 1 ? [...bestIndexes][0] : -1;
}
