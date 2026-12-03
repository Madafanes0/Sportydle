import type { Metadata, Viewport } from 'next';
import { Pixelify_Sans } from 'next/font/google';
import './globals.css';

const pixelify = Pixelify_Sans({ subsets: ['latin'], variable: '--font-pixelify', display: 'swap', weight: ['400', '500', '600', '700'] });

export const metadata: Metadata = {
  title: 'Sportydle',
  description: 'Trivia deportiva diaria: cada respuesta rara hace avanzar a tu jugador. Fútbol, béisbol y basketball.',
};

export const viewport: Viewport = {
  themeColor: '#0e0b1a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={pixelify.variable}>
      <body className="min-h-dvh">
        <div id="app-root">{children}</div>
      </body>
    </html>
  );
}
