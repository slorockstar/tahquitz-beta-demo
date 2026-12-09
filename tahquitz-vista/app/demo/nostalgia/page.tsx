import type { Metadata } from 'next';
import { Patrick_Hand } from 'next/font/google';
import '@/app/motion-tokens.css';
import HandsetNostalgia from '@/components/nostalgia/HandsetNostalgia';

const hand = Patrick_Hand({ weight: '400', subsets: ['latin'], variable: '--hand' });

export const metadata: Metadata = {
  title: 'Tahquitz Nostalgia — First Class, Kranich Junior Kit Included',
  description: 'A hand-made cabin handset for Lufthansa First Class: a brick 727 that builds as you scroll, stickers, wings pins and a clay plane screensaver.',
};

export default function Page() {
  return <div className={hand.variable}><HandsetNostalgia /></div>;
}
