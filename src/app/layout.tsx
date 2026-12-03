import type { Metadata, Viewport } from 'next';
import { Press_Start_2P, VT323 } from 'next/font/google';
import './globals.css';

const press = Press_Start_2P({ weight: '400', subsets: ['latin'], variable: '--font-press', display: 'swap' });
const vt = VT323({ weight: '400', subsets: ['latin'], variable: '--font-vt', display: 'swap' });

export const metadata: Metadata = {
  title: 'Sportydle',
  description: 'Trivia deportiva diaria en pixel art: adivina respuestas y consigue las más raras.',
};

export const viewport: Viewport = {
  themeColor: '#12101f',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${press.variable} ${vt.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
