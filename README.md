# Sportydle ⚽⚾🏀🏈

Trivia deportiva con escenas 3D estilo toon (sombreado por bandas y contorno).
Eliges un deporte y juegas un **run**: una serie de preguntas distintas (por ejemplo "Nombra un
ganador del Balón de Oro", luego "Nombra un campeón de la Premier"...). Cada pregunta se contesta
con **una** respuesta. Entre más rara la respuesta, más avanza tu jugador en la escena 3D hasta
anotar.

## Cómo correrlo

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # tests con Vitest
npm run build      # build de producción (no lo corras con `npm run dev` abierto: comparten .next)
```

Requiere Node 18.18 o superior.

## Reglas

- **Reto diario**: 8 preguntas por deporte al día, las mismas para todos (orden sembrado por fecha).
  Se guarda en el navegador: al recargar continúas donde ibas.
- **Práctica**: preguntas al azar sin fin, hasta que se acaben las vidas.
- **20 segundos por pregunta**. Si escribes algo que no está en la lista, te avisa y sigues
  intentando sin castigo. Si se acaba el tiempo pierdes una de tus **3 vidas** y pasas a la
  siguiente pregunta. El reloj arranca cuando la escena 3D ya cargó.
- Al anotar, el jugador vuelve a la posición de reinicio y sigue sumando anotaciones.
- La validación ignora mayúsculas, acentos y puntuación, acepta alias ("CR7", "Big Papi"),
  acepta el apellido solo si no lo comparten dos respuestas y tolera errores de dedo
  (0 en palabras de hasta 4 letras, 1 hasta 7, 2 en más largas).
- Al terminar ves, por cada pregunta, tu respuesta, tus intentos fallidos y **todas las
  respuestas posibles agrupadas por rareza**. Puedes **compartir** el resultado en emojis
  (⌛ = tiempo agotado), sin revelar respuestas.

## Rarezas y avance

| Rareza     | Puntos | Fútbol (de 100 m) | Béisbol (bases) | Basketball (de 100) | Fútbol americano (de 100 yd) |
| ---------- | ------ | ----------------- | --------------- | ------------------- | ---------------------------- |
| Común      | 1      | 14                | 1 (sencillo)    | 20                  | 12                           |
| Raro       | 2      | 22                | 2 (doble)       | 30                  | 20                           |
| Super Raro | 4      | 32                | 3 (triple)      | 40                  | 30                           |
| Especial   | 8      | 45 · **Puskás**   | 4 · deslizada   | 55 · **All-Star**   | 45 · **Pro Bowl**            |
| Legendaria | 16     | 65 · **Balón de Oro** | 4 · **Home Run** | 75 · **MVP**          | 65 · **Hall of Fame**     |

Las rarezas máximas tienen jugada propia en 3D:

- **Fútbol**: Puskás → ¡RABONA!, Balón de Oro → ¡FLICK UP DE TACÓN!. Al llegar a la portería: ¡GOOOL!
- **Béisbol**: el batazo depende de la rareza; la legendaria sale del parque. ¡CARRERA! al pisar home.
- **Basketball**: All-Star → spin move; MVP que anota → ¡CLAVADA!. Si no, tiro en suspensión.
- **Fútbol americano**: arrancas en tu yarda 25 y avanzas hacia la end zone. Pro Bowl → ¡STIFF ARM!
  (apartas a un defensa), Hall of Fame → ¡HURDLE! (saltas sobre el defensa que se lanza). Al llegar:
  ¡TOUCHDOWN! con spike. Si se acaba el tiempo: ¡TACLEADO!

## Escena 3D

- `three` + `@react-three/fiber`. Todo es procedural: el muñeco es una jerarquía de cápsulas con
  poses por keyframes (`src/three/pose.ts`, `rig.ts`) y los estadios se arman con geometría y
  texturas dibujadas en canvas.
- Materiales toon de 4 tonos y contornos negros (inverted hull), render con antialias hasta
  `PIXEL_RATIO = 1.5` (`SportScene.tsx`). Para un look retro pixelado bájalo a 0.5 y usa
  `image-rendering: pixelated` en el canvas.
- La afición se dibuja persona por persona en una textura de canvas (cabeza, pelo o gorra,
  playera, brazos arriba, bufandas).
- Cada deporte tiene un "director" (`src/three/scenes/*.ts`) que traduce un evento del juego
  (acierto con rareza, fallo) a una cola de clips: posición, pose, balón y cámara por fotograma.

## Cómo agregar preguntas

Las preguntas viven en `src/data/{futbol,beisbol,basketball,nfl}.json`:

```json
{
  "id": "fut-019",
  "sport": "futbol",
  "prompt": "Nombra un ...",
  "answers": [
    { "name": "Nombre Canónico", "aliases": ["Apodo", "Otra forma"], "rarity": "comun" },
    { "name": "Alguien Rarísimo", "rarity": "legendaria" }
  ]
}
```

- `rarity`: `comun`, `raro`, `super_raro`, `especial` o `legendaria`.
- El `id` debe ser único. Usa listas **cerradas y verificables** y pon un rango de fechas en el
  enunciado ("hasta 2025").
- Cada pregunta trae entre 20 y 95 respuestas. La rareza sale de qué tan conocida es la respuesta:
  del más famoso al más oscuro, ~12% común, ~15% raro, ~43% super raro, el resto especial y
  **una sola legendaria** (la respuesta más oscura de la lista).
- Corre `npm test`: valida ids únicos, más preguntas por deporte que un reto diario, al menos 20
  respuestas por pregunta (con exactamente una legendaria), alias sin choques, que cada nombre y
  alias encuentre su propia respuesta y que cada pregunta tenga una legendaria.

Agregar o quitar preguntas cambia los retos diarios de ese deporte.

## Estructura

```
src/
  app/          layout, página y estilos globales (Tailwind v4, paneles pixel HD)
  components/   App, SportSelect, RunScreen, ResultScreen, RarityBadge, icons
  game/         lógica pura y testeada: run, matching, dailySeed, rarity, sports
  three/        escena 3D: SportScene, environments, rig, pose, toon, scenes/{futbol,beisbol,basketball,nfl}
  data/         banco de preguntas
  lib/          localStorage, estadísticas/racha y sonidos chiptune (Web Audio)
```
