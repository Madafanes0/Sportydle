export type SportId = 'futbol' | 'beisbol' | 'basketball' | 'nfl';

export type Rarity = 'comun' | 'raro' | 'super_raro' | 'especial' | 'legendaria';

export interface Answer {
  /** Nombre canónico que se muestra al jugador. */
  name: string;
  /** Formas alternativas aceptadas (apodos, abreviaturas, nombres antiguos). */
  aliases?: string[];
  rarity: Rarity;
}

export interface Question {
  id: string;
  sport: SportId;
  prompt: string;
  answers: Answer[];
}
