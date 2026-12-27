import '@fontsource-variable/plus-jakarta-sans';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ImpersonationProvider } from '@/components/ImpersonationProvider';
import { ThemeProvider } from '@/components/ThemeProvider';
import { ToastProvider } from '@/components/ToastProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'Homeey | Perawatan Rumah & Kawasan',
  description:
    'Portal Website Homeey untuk Pengelola, Pengembang, dan Admin Utama dalam memantau laporan perawatan rumah, keamanan kawasan, dan mutu bangunan.',
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('homeey-theme');
    document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'light';
  } catch (e) {
    document.documentElement.dataset.theme = 'light';
  }
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ThemeProvider>
          <ImpersonationProvider>
            <ToastProvider>{children}</ToastProvider>
          </ImpersonationProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
