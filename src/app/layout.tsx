import type { Metadata, Viewport } from 'next';
import { Rubik } from 'next/font/google';
import './globals.css';

const rubik = Rubik({ subsets: ['latin'], variable: '--font-main', display: 'swap', weight: ['400', '500', '600', '700', '800'] });

export const metadata: Metadata = {
  title: 'Sportydle',
  description: 'Trivia deportiva diaria: cada respuesta rara hace avanzar a tu jugador. Fútbol, béisbol, basketball y fútbol americano.',
};

export const viewport: Viewport = {
  themeColor: '#0e0b1a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={rubik.variable}>
      <body className="min-h-dvh">
        <div id="app-root">{children}</div>
      </body>
    </html>
  );
}
