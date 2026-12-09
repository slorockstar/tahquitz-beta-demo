import type { Metadata } from 'next';
import { Patrick_Hand, DM_Serif_Display } from 'next/font/google';
import '@/app/motion-tokens.css';
import HandsetNostalgia from '@/components/nostalgia/HandsetNostalgia';

const hand = Patrick_Hand({ weight: '400', subsets: ['latin'], variable: '--hand' });
const serif = DM_Serif_Display({ weight: '400', subsets: ['latin'], variable: '--serif' });

export const metadata: Metadata = {
  title: 'Tahquitz Nostalgia — First Class, Kranich Junior Kit Included',
  description: 'A hand-made cabin handset for Lufthansa First Class: a brick 727 that builds as you scroll, stickers, wings pins and a clay plane screensaver.',
};

export default function Page() {
  return <div className={`${hand.variable} ${serif.variable}`}><HandsetNostalgia /></div>;
}
