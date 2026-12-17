import type { Metadata, Viewport } from 'next';
import HandsetHolo2 from '@/components/holo/HandsetHolo2';

export const metadata: Metadata = {
  title: 'Tahquitz Holo 2 — Glass Dial Cabin Screen',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Holo' },
  description: 'A holographic, gyroscope-driven cabin screen controlled by a round glass dial.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, viewportFit: 'cover', themeColor: '#020a26' };

export default function Page() {
  return <HandsetHolo2 />;
}
