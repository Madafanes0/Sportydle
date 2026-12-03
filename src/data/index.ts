import type { Question, SportId } from '@/game/types';
import futbol from './futbol.json';
import beisbol from './beisbol.json';
import basketball from './basketball.json';
import nfl from './nfl.json';

export const QUESTIONS: Record<SportId, Question[]> = {
  futbol: futbol as Question[],
  beisbol: beisbol as Question[],
  basketball: basketball as Question[],
  nfl: nfl as Question[],
};

export function findQuestion(id: string): Question | undefined {
  for (const list of Object.values(QUESTIONS)) {
    const q = list.find((x) => x.id === id);
    if (q) return q;
  }
  return undefined;
}
