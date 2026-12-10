import type { Metadata } from 'next';
import '@/app/motion-tokens.css';
import HandsetPulse from '@/components/pulse/HandsetPulse';

export const metadata: Metadata = {
  title: 'Tahquitz Pulse — Motion First',
  description: 'The cabin handset reduced to its heartbeat: liquid navigation, a living star globe and rooms made of touchable dots.',
};

export default function Page() {
  return <HandsetPulse />;
}
