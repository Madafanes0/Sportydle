/** localStorage tolerante a fallos (modo privado, cuota llena, etc.). */
export function load<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sin almacenamiento el juego sigue funcionando, solo no recuerda el progreso.
  }
}

export const keys = {
  daily: (sport: string, day: string) => `sportydle:daily:${sport}:${day}`,
  stats: (sport: string) => `sportydle:stats:${sport}`,
  muted: 'sportydle:muted',
};
