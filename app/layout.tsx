import type { Metadata, Viewport } from 'next';
import { Inter, DM_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const dmMono = DM_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-dm-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#0C0F0F' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'Hermes Companion',
  description: 'Self-hosted web and mobile PWA client for Nous Research Hermes Agent gateway.',
  applicationName: 'Hermes Companion',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Hermes',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'Hermes Companion',
    description: 'Self-hosted web and mobile PWA client for Nous Research Hermes Agent gateway.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Hermes Companion',
    description: 'Self-hosted web and mobile PWA client for Nous Research Hermes Agent gateway.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${dmMono.variable}`} suppressHydrationWarning>
      <body
        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface font-body antialiased selection:bg-light-primary-container selection:text-light-on-primary-container"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
