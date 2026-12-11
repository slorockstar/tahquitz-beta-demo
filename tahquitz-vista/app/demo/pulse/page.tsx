import type { Metadata, Viewport } from 'next';
import '@/app/motion-tokens.css';
import HandsetPulse from '@/components/pulse/HandsetPulse';

export const metadata: Metadata = {
  title: 'Tahquitz Pulse — Motion First',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Pulse' },
  description: 'The cabin handset reduced to its heartbeat: liquid navigation, a living star globe and rooms made of touchable dots.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#06195a' };

export default function Page() {
  return <HandsetPulse />;
}
