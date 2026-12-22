import type { Metadata, Viewport } from 'next';
import { Header } from '@/components/layout/Header';
import { InstallPwaBanner } from '@/components/ui/InstallPwaBanner';
import { AuthProvider } from '@/context/AuthContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'Krikbuzz Live — Live Cricket. Every Ball. Every Moment.',
  description:
    'Real-time cricket scoreboard, ball-by-ball updates, AI commentary, over predictions, fan chat, and grounded match Q&A.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#10b981',
};

interface RootLayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col antialiased">
        <AuthProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <InstallPwaBanner />
          <footer className="border-t border-[#151e30] bg-[#06090f] py-6">
            <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
              <p className="font-medium text-slate-400">
                Krikbuzz <span className="text-emerald-500">Live</span>
              </p>
              <p>Real-time scores, commentary, predictions &amp; fan chat</p>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
