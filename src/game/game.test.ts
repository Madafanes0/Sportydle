import { describe, expect, it } from 'vitest';
import { QUESTIONS } from '@/data';
import { dailyQuestion, dateKey, dayNumber, hashString, seededShuffle } from './dailySeed';
import { fieldProgress, guess, giveUp, maxScore, newGame, rarestFound, score, shareText } from './engine';
import { findAnswer, levenshtein, normalize } from './matching';
import { RARITY_ORDER, rarityFromPercent, rarityLabel } from './rarity';
import { SPORT_IDS } from './sports';
import type { Question } from './types';

const sample: Question = {
  id: 't-1',
  sport: 'futbol',
  prompt: 'Prueba',
  answers: [
    { name: 'Lionel Messi', aliases: ['Leo'], rarity: 'comun' },
    { name: 'Cristiano Ronaldo', aliases: ['CR7'], rarity: 'raro' },
    { name: 'Ronaldo Nazário', aliases: ['Ronaldo', 'R9'], rarity: 'especial' },
    { name: 'Walter Johnson', rarity: 'super_raro' },
    { name: 'Randy Johnson', rarity: 'legendaria' },
  ],
};

describe('matching', () => {
  it('normaliza acentos, mayúsculas y puntuación', () => {
    expect(normalize('  Ronaldo NAZÁRIO ')).toBe('ronaldo nazario');
    expect(normalize("Shaquille O'Neal")).toBe('shaquille oneal');
    expect(normalize('Dr. J')).toBe('dr j');
    expect(normalize('Colo-Colo')).toBe('colo colo');
  });

  it('calcula la distancia de Levenshtein', () => {
    expect(levenshtein('messi', 'mesi')).toBe(1);
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('', 'abc')).toBe(3);
  });

  it('acepta nombre, alias y apellido único', () => {
    expect(findAnswer('lionel messi', sample.answers)).toBe(0);
    expect(findAnswer('LEO', sample.answers)).toBe(0);
    expect(findAnswer('Messi', sample.answers)).toBe(0);
    expect(findAnswer('cr7', sample.answers)).toBe(1);
  });

  it('el alias explícito gana sobre el apellido de otra respuesta', () => {
    // "Ronaldo" es apellido de Cristiano pero alias explícito de Nazário.
    expect(findAnswer('Ronaldo', sample.answers)).toBe(2);
  });

  it('no acepta un apellido compartido por dos respuestas', () => {
    expect(findAnswer('Johnson', sample.answers)).toBe(-1);
    expect(findAnswer('Randy Johnson', sample.answers)).toBe(4);
  });

  it('tolera errores de dedo según el largo', () => {
    expect(findAnswer('Lionel Mesi', sample.answers)).toBe(0);
    expect(findAnswer('Cristiano Ronaldoo', sample.answers)).toBe(1);
    // Palabras cortas no admiten errores.
    expect(findAnswer('R8', sample.answers)).toBe(-1);
  });

  it('rechaza lo que no coincide', () => {
    expect(findAnswer('Neymar', sample.answers)).toBe(-1);
    expect(findAnswer('   ', sample.answers)).toBe(-1);
  });
});

describe('semilla diaria', () => {
  it('formatea la fecha local', () => {
    expect(dateKey(new Date(2026, 11, 3))).toBe('2026-12-03');
  });

  it('cuenta días desde la época', () => {
    expect(dayNumber('2026-01-01')).toBe(0);
    expect(dayNumber('2026-01-02')).toBe(1);
    expect(dayNumber('2025-12-31')).toBe(-1);
  });

  it('es determinista', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(seededShuffle([1, 2, 3, 4, 5], 42)).toEqual(seededShuffle([1, 2, 3, 4, 5], 42));
    const qs = QUESTIONS.futbol;
    expect(dailyQuestion(qs, 'futbol', '2026-12-03').id).toBe(dailyQuestion(qs, 'futbol', '2026-12-03').id);
  });

  it('no repite pregunta hasta agotar el ciclo', () => {
    for (const sport of SPORT_IDS) {
      const qs = QUESTIONS[sport];
      const ids = new Set<string>();
      for (let d = 0; d < qs.length; d++) {
        const date = new Date(Date.UTC(2026, 0, 1 + d));
        ids.add(dailyQuestion(qs, sport, date.toISOString().slice(0, 10)).id);
      }
      expect(ids.size).toBe(qs.length);
    }
  });

  it('funciona con fechas anteriores a la época', () => {
    expect(() => dailyQuestion(QUESTIONS.beisbol, 'beisbol', '2020-05-05')).not.toThrow();
  });
});

describe('motor', () => {
  it('suma respuestas correctas y no castiga repetidas', () => {
    let s = newGame(sample);
    let r = guess(s, sample, 'messi');
    expect(r.result.kind).toBe('correct');
    s = r.state;
    r = guess(s, sample, 'Lionel Messi');
    expect(r.result.kind).toBe('duplicate');
    expect(r.state.lives).toBe(3);
  });

  it('quita vidas por error, una sola vez por intento igual', () => {
    let s = newGame(sample);
    s = guess(s, sample, 'Neymar').state;
    expect(s.lives).toBe(2);
    const again = guess(s, sample, 'neymar');
    expect(again.result.kind).toBe('repeated_wrong');
    expect(again.state.lives).toBe(2);
  });

  it('termina al perder las 3 vidas', () => {
    let s = newGame(sample);
    for (const w of ['a1', 'b2', 'c3']) s = guess(s, sample, w).state;
    expect(s.status).toBe('lost');
    expect(guess(s, sample, 'messi').result.kind).toBe('finished');
  });

  it('gana al encontrar todas', () => {
    let s = newGame(sample);
    for (const a of sample.answers) s = guess(s, sample, a.name).state;
    expect(s.status).toBe('won');
    expect(score(s, sample)).toBe(maxScore(sample));
  });

  it('calcula puntaje y rareza máxima', () => {
    let s = newGame(sample);
    s = guess(s, sample, 'messi').state; // 1
    s = guess(s, sample, 'r9').state; // 8
    expect(score(s, sample)).toBe(9);
    expect(rarestFound(s, sample)).toBe('especial');
    expect(maxScore(sample)).toBe(1 + 2 + 8 + 4 + 16);
  });

  it('permite rendirse', () => {
    expect(giveUp(newGame(sample)).status).toBe('gave_up');
  });

  it('calcula el avance en la cancha', () => {
    expect(fieldProgress(0, 4)).toEqual({ step: 0, scores: 0, justScored: false });
    expect(fieldProgress(3, 4)).toEqual({ step: 3, scores: 0, justScored: false });
    expect(fieldProgress(4, 4)).toEqual({ step: 0, scores: 1, justScored: true });
  });

  it('genera texto para compartir sin spoilers', () => {
    let s = newGame(sample);
    s = guess(s, sample, 'messi').state;
    s = guess(s, sample, 'nope').state;
    const text = shareText(s, sample, '2026-12-03');
    expect(text).toContain('2026-12-03');
    expect(text).toContain('⬜');
    expect(text).not.toContain('Messi');
  });
});

describe('rareza', () => {
  it('usa el nombre del deporte para la legendaria', () => {
    expect(rarityLabel('legendaria', 'futbol')).toBe('CHILENA');
    expect(rarityLabel('legendaria', 'beisbol')).toBe('HOME RUN');
    expect(rarityLabel('legendaria', 'basketball')).toBe('GOL DE CAMPO');
    expect(rarityLabel('super_raro', 'futbol')).toBe('Super Raro');
  });

  it('convierte porcentaje en rareza', () => {
    expect(rarityFromPercent(0.5)).toBe('comun');
    expect(rarityFromPercent(0.01)).toBe('legendaria');
  });
});

describe('integridad de los datos', () => {
  const all = SPORT_IDS.flatMap((s) => QUESTIONS[s]);

  it('ids únicos y deporte correcto', () => {
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
    for (const sport of SPORT_IDS) for (const q of QUESTIONS[sport]) expect(q.sport).toBe(sport);
  });

  it('cada deporte tiene al menos 10 preguntas', () => {
    for (const sport of SPORT_IDS) expect(QUESTIONS[sport].length).toBeGreaterThanOrEqual(10);
  });

  for (const q of all) {
    describe(q.id, () => {
      it('rarezas válidas y al menos una legendaria', () => {
        for (const a of q.answers) expect(RARITY_ORDER).toContain(a.rarity);
        expect(q.answers.some((a) => a.rarity === 'legendaria')).toBe(true);
      });

      it('nombres y alias sin choques entre respuestas', () => {
        const owner = new Map<string, string>();
        for (const a of q.answers) {
          for (const raw of [a.name, ...(a.aliases ?? [])]) {
            const k = normalize(raw);
            const prev = owner.get(k);
            expect(prev === undefined || prev === a.name, `"${raw}" en ${a.name} y ${prev}`).toBe(true);
            owner.set(k, a.name);
          }
        }
      });

      it('cada nombre y alias encuentra su propia respuesta', () => {
        q.answers.forEach((a, i) => {
          for (const raw of [a.name, ...(a.aliases ?? [])]) {
            expect(findAnswer(raw, q.answers), `${q.id}: "${raw}"`).toBe(i);
          }
        });
      });
    });
  }
});
