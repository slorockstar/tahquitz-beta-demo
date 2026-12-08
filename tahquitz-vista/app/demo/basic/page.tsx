import type { Metadata } from 'next';
import '@/app/motion-tokens.css';
import HandsetBasic from '@/components/basic/HandsetBasic';

export const metadata: Metadata = {
  title: 'Tahquitz Basic — Tilt, Touch, Play',
  description: 'A clean, motion-driven cabin handset: tilt to flip through albums and films like a record crate.',
};

export default function Page() {
  return <HandsetBasic />;
}
