# Sportydle ⚽⚾🏀

Trivia deportiva diaria con estética pixel art. Eliges un deporte, recibes una pregunta abierta
(por ejemplo "Nombra un ganador del Balón de Oro") y escribes todas las respuestas que puedas.
Cada respuesta tiene una rareza: entre más difícil, más puntos. Cada acierto, sin importar su
rareza, hace avanzar a tu jugador por la cancha hasta anotar.

## Cómo correrlo

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # tests con Vitest
npm run build      # build de producción
```

Requiere Node 18.18 o superior.

## Reglas

- **Reto diario**: una pregunta por deporte al día, la misma para todos. Se guarda en el navegador,
  así que al recargar continúas donde ibas y no se puede repetir.
- **Práctica**: preguntas al azar, sin límite.
- **3 vidas**. Cada respuesta incorrecta quita una. Repetir un error o una respuesta ya encontrada
  no castiga.
- La validación ignora mayúsculas, acentos y puntuación, acepta alias ("CR7", "Big Papi"),
  acepta el apellido solo si no lo comparten dos respuestas y tolera errores de dedo
  (1 letra en palabras de 5–7 letras, 2 en más largas).
- Al terminar puedes **compartir** el resultado en emojis, sin revelar respuestas.

## Rarezas

| Rareza       | Puntos | Color   |
| ------------ | ------ | ------- |
| Común        | 1      | gris    |
| Raro         | 2      | azul    |
| Super Raro   | 4      | morado  |
| Especial     | 8      | dorado  |
| Legendaria   | 16     | según deporte |

La rareza máxima tiene nombre propio por deporte: **CHILENA** (fútbol, verde),
**HOME RUN** (béisbol, rojo) y **GOL DE CAMPO** (basketball, naranja). Al encontrarla aparece una
animación a pantalla completa.

## Animación de avance

| Deporte    | Aciertos por anotación | Recorrido |
| ---------- | ---------------------- | --------- |
| Fútbol     | 5 | El jugador conduce el balón hacia la portería y dispara: ¡GOOOL! |
| Béisbol    | 4 | El corredor pasa por 1ª, 2ª, 3ª y llega a home: ¡CARRERA! |
| Basketball | 3 | El jugador avanza botando y tira al aro: ¡CANASTA! |

Las rarezas Especial y Legendaria además sacuden la pantalla, y todas lanzan partículas del color
de su rareza (excepto Común).

## Cómo agregar preguntas

Las preguntas viven en `src/data/{futbol,beisbol,basketball}.json`:

```json
{
  "id": "fut-011",
  "sport": "futbol",
  "prompt": "Nombra un ...",
  "answers": [
    { "name": "Nombre Canónico", "aliases": ["Apodo", "Otra forma"], "rarity": "comun" },
    { "name": "Alguien Rarísimo", "rarity": "legendaria" }
  ]
}
```

- `rarity`: `comun`, `raro`, `super_raro`, `especial` o `legendaria`.
- El `id` debe ser único. Usa preguntas con una lista **cerrada y verificable** (ganadores de un
  premio, miembros de un club), para que ninguna respuesta válida cuente como error.
- Pon un rango de fechas en el enunciado ("hasta 2025") para que la lista no quede vieja.
- Corre `npm test`: valida que no haya alias repetidos entre respuestas, que cada nombre y alias
  encuentre su propia respuesta y que cada pregunta tenga al menos una legendaria.

Agregar o quitar preguntas cambia el orden de los retos diarios de ese deporte.

## Cómo funciona la rareza

Por ahora es fija y está escrita a mano en los JSON. `src/game/rarity.ts` ya incluye
`rarityFromPercent`, que la calcularía a partir del porcentaje de partidas que encontraron cada
respuesta (≥40 % común, ≥20 % raro, ≥8 % super raro, ≥2 % especial, el resto legendaria). Para
usarla hace falta un backend que registre esas estadísticas (por ejemplo Supabase).

## Estructura

```
src/
  app/          layout, página y estilos globales (Tailwind v4, keyframes)
  components/   App, SportSelect, GameScreen, FieldScene, Sprite, RarityPop,
                LegendaryOverlay, ResultScreen, RarityBadge, Hearts
  game/         lógica pura y testeada: engine, matching, dailySeed, rarity, sports
  data/         banco de preguntas
  lib/          localStorage, estadísticas/racha y sonidos chiptune (Web Audio)
```

Todo el arte son sprites dibujados en código (SVG con píxeles), sin imágenes externas. Los
sonidos se generan en el navegador; se pueden silenciar con el botón ♪.
