import { describe, expect, it } from 'vitest';
import { QUESTIONS } from '@/data';
import { dailyQuestionIds, dateKey, dayNumber, hashString, practiceQuestionIds, seededShuffle } from './dailySeed';
import { DAILY_LENGTH, MAX_LIVES, QUESTION_SECONDS, advance, answer, currentQuestionId, endRun, newRun, rarestAnswers, secondsLeft, shareText, startClock, timeout } from './run';
import { findAnswer, levenshtein, normalize } from './matching';
import { RARITY_ORDER, rarityFromPercent, rarityLabel } from './rarity';
import { SPORTS, SPORT_IDS } from './sports';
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
    expect(dailyQuestionIds(qs, 'futbol', '2026-12-03', 8)).toEqual(dailyQuestionIds(qs, 'futbol', '2026-12-03', 8));
  });

  it('el reto diario trae preguntas distintas y cambia de un día a otro', () => {
    for (const sport of SPORT_IDS) {
      const today = dailyQuestionIds(QUESTIONS[sport], sport, '2026-12-03', DAILY_LENGTH);
      expect(today).toHaveLength(DAILY_LENGTH);
      expect(new Set(today).size).toBe(DAILY_LENGTH);
      const tomorrow = dailyQuestionIds(QUESTIONS[sport], sport, '2026-12-04', DAILY_LENGTH);
      expect(tomorrow).not.toEqual(today);
    }
  });

  it('la práctica usa todas las preguntas sin repetir', () => {
    const ids = practiceQuestionIds(QUESTIONS.beisbol, 'bei-001');
    expect(new Set(ids).size).toBe(QUESTIONS.beisbol.length);
    expect(ids[0]).not.toBe('bei-001');
  });
});

describe('run', () => {
  const q2: Question = { ...sample, id: 't-2' };
  const q3: Question = { ...sample, id: 't-3' };
  const bank = new Map([sample, q2, q3].map((q) => [q.id, q]));
  const at = (run: ReturnType<typeof newRun>) => bank.get(currentQuestionId(run)!)!;

  it('cada turno pasa a una pregunta distinta', () => {
    let run = newRun('futbol', 'daily', ['t-1', 't-2', 't-3']);
    expect(currentQuestionId(run)).toBe('t-1');
    run = answer(run, at(run), 'messi').run;
    expect(currentQuestionId(run)).toBe('t-2');
    run = timeout(run, at(run)).run;
    expect(currentQuestionId(run)).toBe('t-3');
  });

  it('las respuestas raras avanzan más', () => {
    const run = newRun('futbol', 'daily', ['t-1']);
    const common = answer(run, sample, 'messi').event;
    const rare = answer(run, sample, 'r9').event;
    expect(common.kind === 'correct' && rare.kind === 'correct').toBe(true);
    if (common.kind === 'correct' && rare.kind === 'correct') expect(rare.to).toBeGreaterThan(common.to);
  });

  it('anota al llegar al final y vuelve a la salida', () => {
    const cfg = SPORTS.futbol;
    let run = newRun('futbol', 'practice', ['t-1', 't-2', 't-3']);
    run = { ...run, progress: cfg.length - 5 };
    const { run: next, event } = answer(run, sample, 'messi');
    expect(event.kind === 'correct' && event.scored).toBe(true);
    expect(next.scores).toBe(1);
    expect(next.progress).toBe(cfg.restart);
  });

  it('en fútbol americano anota al llegar a 100 yardas y sale de su 25', () => {
    expect(advance('nfl', 25, 'comun')).toMatchObject({ to: 37, scored: false });
    expect(advance('nfl', 40, 'legendaria')).toMatchObject({ to: 100, scored: true, after: 25 });
  });

  it('en béisbol avanza bases según la rareza', () => {
    expect(advance('beisbol', 0, 'comun')).toMatchObject({ to: 1, scored: false });
    expect(advance('beisbol', 0, 'super_raro')).toMatchObject({ to: 3, scored: false });
    expect(advance('beisbol', 2, 'raro')).toMatchObject({ to: 4, scored: true, after: 0 });
    expect(advance('beisbol', 0, 'legendaria')).toMatchObject({ scored: true });
  });

  it('una respuesta que no está no castiga y sigues en la misma pregunta', () => {
    const run = newRun('futbol', 'practice', ['t-1', 't-2']);
    const { run: next, event } = answer(run, sample, 'Neymar');
    expect(event).toMatchObject({ kind: 'wrong', repeated: false });
    expect(next.lives).toBe(MAX_LIVES);
    expect(next.progress).toBe(run.progress);
    expect(currentQuestionId(next)).toBe('t-1');
    expect(next.guesses).toEqual(['Neymar']);
    expect(answer(next, sample, 'neymar ').event).toMatchObject({ kind: 'wrong', repeated: true });
    // Al acertar, los intentos fallidos quedan en el turno.
    const done = answer(next, sample, 'messi').run;
    expect(done.turns[0].misses).toEqual(['Neymar']);
    expect(done.guesses).toEqual([]);
  });

  it('el reloj corre 20 segundos por pregunta', () => {
    const run = startClock(newRun('futbol', 'practice', ['t-1']), 1000);
    expect(run.deadline).toBe(1000 + QUESTION_SECONDS * 1000);
    expect(startClock(run, 5000)).toBe(run);
    expect(secondsLeft(run, 11000)).toBe(QUESTION_SECONDS - 10);
    expect(secondsLeft(run, 99999)).toBe(0);
  });

  it('si se acaba el tiempo pierdes una vida y pasas a la siguiente', () => {
    const run = startClock(newRun('futbol', 'practice', ['t-1', 't-2']), 0);
    const { run: next, event } = timeout(run, sample);
    expect(event.kind).toBe('timeout');
    expect(next.lives).toBe(MAX_LIVES - 1);
    expect(next.progress).toBe(run.progress);
    expect(currentQuestionId(next)).toBe('t-2');
    expect(next.deadline).toBeNull();
  });

  it('sin vidas se termina el run', () => {
    let run = newRun('futbol', 'practice', ['t-1', 't-2', 't-3']);
    for (let i = 0; i < MAX_LIVES; i++) run = timeout(run, at(run)).run;
    expect(run.status).toBe('over');
    expect(answer(run, sample, 'messi').event.kind).toBe('finished');
  });

  it('el reto diario termina al acabar las preguntas', () => {
    let run = newRun('futbol', 'daily', ['t-1', 't-2']);
    run = answer(run, at(run), 'messi').run;
    run = answer(run, at(run), 'cr7').run;
    expect(run.status).toBe('over');
    expect(run.points).toBe(1 + 2);
  });

  it('ignora respuestas vacías', () => {
    const run = newRun('futbol', 'daily', ['t-1']);
    expect(answer(run, sample, '   ').event.kind).toBe('empty');
  });

  it('se puede terminar antes', () => {
    expect(endRun(newRun('futbol', 'practice', ['t-1'])).status).toBe('over');
  });

  it('identifica las respuestas más raras', () => {
    expect(rarestAnswers(sample).map((a) => a.name)).toEqual(['Randy Johnson']);
  });

  it('genera texto para compartir sin spoilers', () => {
    let run = newRun('futbol', 'daily', ['t-1', 't-2']);
    run = answer(run, at(run), 'messi').run;
    run = timeout(run, at(run)).run;
    const text = shareText(run, '2026-12-03');
    expect(text).toContain('2026-12-03');
    expect(text).toContain('⬜⌛');
    expect(text).not.toContain('Messi');
  });
});

describe('rareza', () => {
  it('usa el nombre del deporte para la legendaria', () => {
    expect(rarityLabel('legendaria', 'futbol')).toBe('Balón de Oro');
    expect(rarityLabel('especial', 'futbol')).toBe('Puskás');
    expect(rarityLabel('legendaria', 'beisbol')).toBe('Home Run');
    expect(rarityLabel('legendaria', 'basketball')).toBe('MVP');
    expect(rarityLabel('legendaria', 'nfl')).toBe('Hall of Fame');
    expect(rarityLabel('especial', 'nfl')).toBe('Pro Bowl');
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

  it('cada deporte tiene más preguntas que un reto diario', () => {
    for (const sport of SPORT_IDS) expect(QUESTIONS[sport].length).toBeGreaterThan(DAILY_LENGTH);
  });

  it('cada pregunta tiene al menos 20 respuestas, una sola legendaria y más especiales que comunes', () => {
    for (const q of all) {
      expect(q.answers.length, q.id).toBeGreaterThanOrEqual(20);
      const n = (r: string) => q.answers.filter((a) => a.rarity === r).length;
      expect(n('legendaria'), q.id).toBe(1);
      expect(n('especial'), q.id).toBeGreaterThanOrEqual(n('comun'));
    }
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
