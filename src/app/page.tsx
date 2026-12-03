'use client';

import dynamic from 'next/dynamic';

// El juego depende de la fecha local y de localStorage: se renderiza solo en el cliente
// para que el servidor no calcule otra "pregunta del día".
const App = dynamic(() => import('@/components/App'), {
  ssr: false,
  loading: () => (
    <main className="grid min-h-dvh place-items-center">
      <p className="text-lg text-muted anim-blink">CARGANDO...</p>
    </main>
  ),
});

export default function Page() {
  return <App />;
}
