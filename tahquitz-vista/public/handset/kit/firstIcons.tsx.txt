import React from 'react';

/* Meridian icon set — rounded 1.6px line style matching the airline's existing icons
   (plane, rayed bulb, arched-door house, thermo-fan, rounded transport controls).
   24×24 grid, round caps/joins. `off` draws the diagonal slash used for "off" states. */
export type IconName =
  | 'plane' | 'bulb' | 'readingLight' | 'home' | 'thermoFan' | 'fan' | 'rewind' | 'forward' | 'pause' | 'play'
  | 'music' | 'watch' | 'seat' | 'back' | 'bell' | 'map' | 'games' | 'cabinLight' | 'bookLight';

const P: Record<IconName, React.ReactNode> = {
  plane: <path d="M21.5 12c0-.8-.7-1.4-1.5-1.4h-4.6L10.8 3H8.9l2.3 7.6H6.4L4.8 8.4H3.3l.9 3.6-.9 3.6h1.5l1.6-2.2h4.8L8.9 21h1.9l4.6-7.6H20c.8 0 1.5-.6 1.5-1.4z" />,
  bulb: <><path d="M9.2 17.5h5.6M10 20.5h4M12 6.2a4.8 4.8 0 0 0-2.9 8.6c.4.3.6.7.6 1.2v1.5h4.6V16c0-.5.2-.9.6-1.2A4.8 4.8 0 0 0 12 6.2z" /><path d="M12 1.8v1.6M5.6 4.3l1.1 1.1M18.4 4.3l-1.1 1.1M3.2 10.4h1.6M19.2 10.4h1.6" /></>,
  readingLight: <><path d="M10.5 2.5h3M10 4h4M12 5.5a4.5 4.5 0 0 0-2.7 8.1c.4.3.6.7.6 1.1v.8h4.2v-.8c0-.4.2-.8.6-1.1A4.5 4.5 0 0 0 12 5.5z" /><path d="M7 18.5l-1.2 1.2M17 18.5l1.2 1.2M12 19v1.7M4.5 10h-1.5M21 10h-1.5M4 21.5h16" /></>,
  cabinLight: <><path d="M10.5 2.5h3M10 4h4M12 5.5a4.5 4.5 0 0 0-2.7 8.1c.4.3.6.7.6 1.1v.8h4.2v-.8c0-.4.2-.8.6-1.1A4.5 4.5 0 0 0 12 5.5z" /><path d="M7.5 18l-1 1.2M16.5 18l1 1.2M12 18.5v1.8M4.5 10h-1.5M21 10h-1.5" /></>,
  bookLight: <><path d="M10.8 2h2.4M10.4 3.3h3.2M12 4.6a3.8 3.8 0 0 0-2.3 6.8c.3.3.5.6.5 1v.6h3.6v-.6c0-.4.2-.7.5-1A3.8 3.8 0 0 0 12 4.6z" /><path d="M7 6.5H3.5v13H9c1.3 0 2.4.7 3 1.8.6-1.1 1.7-1.8 3-1.8h5.5v-13H17M8.8 15.6l-.8.9M15.2 15.6l.8.9M12 16v1.3" /></>,
  home: <path d="M4 10.4 12 3.8l8 6.6V20a1 1 0 0 1-1 1h-4.3v-4.6a2.7 2.7 0 0 0-5.4 0V21H5a1 1 0 0 1-1-1z" />,
  thermoFan: <><path d="M8 14.3V5a2 2 0 0 0-4 0v9.3a3.5 3.5 0 1 0 4 0z" /><circle cx="6" cy="17.2" r="1.2" /><path d="M16.5 11.5c-.8-2-.6-4.5 1.3-5s2.6 2 .6 3.7M16.5 11.5c2-.8 4.5-.6 5 1.3s-2 2.6-3.7.6M16.5 11.5c.8 2 .6 4.5-1.3 5s-2.6-2-.6-3.7M16.5 11.5c-2 .8-4.5.6-5-1.3s2-2.6 3.7-.6" /></>,
  fan: <path d="M12 12c-1.2-3-.9-6.8 1.9-7.5s3.9 3 .9 5.5M12 12c3-1.2 6.8-.9 7.5 1.9s-3 3.9-5.5.9M12 12c1.2 3 .9 6.8-1.9 7.5s-3.9-3-.9-5.5M12 12c-3 1.2-6.8.9-7.5-1.9s3-3.9 5.5-.9" />,
  rewind: <path d="M11 6.2v11.6a.6.6 0 0 1-1 .5L3.6 12.5a.6.6 0 0 1 0-1L10 5.7a.6.6 0 0 1 1 .5zM20.5 6.2v11.6a.6.6 0 0 1-1 .5l-6.4-5.8a.6.6 0 0 1 0-1l6.4-5.8a.6.6 0 0 1 1 .5z" />,
  forward: <path d="M13 6.2v11.6a.6.6 0 0 0 1 .5l6.4-5.8a.6.6 0 0 0 0-1L14 5.7a.6.6 0 0 0-1 .5zM3.5 6.2v11.6a.6.6 0 0 0 1 .5l6.4-5.8a.6.6 0 0 0 0-1L4.5 5.7a.6.6 0 0 0-1 .5z" />,
  pause: <path d="M7.5 4.5h1.8a.8.8 0 0 1 .8.8v13.4a.8.8 0 0 1-.8.8H7.5a.8.8 0 0 1-.8-.8V5.3a.8.8 0 0 1 .8-.8zM14.7 4.5h1.8a.8.8 0 0 1 .8.8v13.4a.8.8 0 0 1-.8.8h-1.8a.8.8 0 0 1-.8-.8V5.3a.8.8 0 0 1 .8-.8z" />,
  play: <path d="M7 4.9v14.2a.9.9 0 0 0 1.4.8l11.3-7.1a.9.9 0 0 0 0-1.6L8.4 4.1A.9.9 0 0 0 7 4.9z" />,
  music: <path d="M9 17.5V6.3l11-2v11.2M9 9.4l11-2M9 17.5a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0zM20 15.5a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0z" />,
  watch: <><path d="M4 5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 17H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 5zM9 20.5h6M12 17v3.5" /><path d="M10.3 8.6v4.8l4-2.4z" /></>,
  seat: <path d="M8.5 3.5v8.7a1.8 1.8 0 0 0 1.8 1.8h5.4l2.6 6M6.5 20.5l2.2-6.5M11 9.5h4.5" />,
  back: <path d="M15 5.5 8.5 12l6.5 6.5" />,
  bell: <path d="M6.5 9.5a5.5 5.5 0 1 1 11 0c0 5.5 2.5 7.5 2.5 7.5H4s2.5-2 2.5-7.5M10 20.5h4" />,
  map: <path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20zM9 4v13.5M15 6.5V20" />,
  games: <path d="M7 8h10a4 4 0 0 1 3.9 4.9l-.8 3.5a2 2 0 0 1-3.4.9L14.5 15h-5l-2.2 2.3a2 2 0 0 1-3.4-.9l-.8-3.5A4 4 0 0 1 7 8zM8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01" />,
};

export function MIcon({ name, size = 64, color = 'currentColor', off = false, w = 1.6 }: { name: IconName; size?: number; color?: string; off?: boolean; w?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {P[name]}
      {off && <path d="M4 20.5 20.5 4" />}
    </svg>
  );
}
