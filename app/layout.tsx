import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import 'leaflet/dist/leaflet.css';
import './globals.css';
import { Toaster } from 'sonner';
import LayoutWrapper from '@/components/layout/LayoutWrapper';

// ✅ Montserrat remplace Inter — toutes les graisses disponibles
const montserrat = Montserrat({ 
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-montserrat',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Élégance Pressing | Blanchisserie haut de gamme en Afrique centrale',
    template: '%s | Élégance Pressing',
  },
  description: 'Élégance Pressing offre des services de blanchisserie, nettoyage à sec et hygiène de haute qualité. Propre c\'est élégant.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className={montserrat.variable}>
      <body className="min-h-screen flex flex-col antialiased bg-background text-secondary" style={{ fontFamily: 'var(--font-montserrat), sans-serif' }}>
        <LayoutWrapper>
          {children}
        </LayoutWrapper>
        
        <Toaster 
          position="top-right" 
          richColors 
          expand={false}
          closeButton
          toastOptions={{ duration: 4000 }}
        />
      </body>
    </html>
  );
}