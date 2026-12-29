import type { FC, ReactNode } from 'react';

export const STORY_W = 540;
export const STORY_H = 960;
export const STORY_SLIDE_MS = 6000;

// Brand-fixed palette so exported PNGs look identical in either site theme.
export const S = {
  bg: '#0d1117',
  panel: '#161b22',
  blue: '#58a6ff',
  blueDark: '#1f6feb',
  green: '#3fb950',
  greenDark: '#238636',
  gold: '#e3b341',
  purple: '#bc8cff',
  text: '#f0f6fc',
  dim: '#8b949e',
};

export const fmt = (n: number): string => n.toLocaleString('en-US');

export const StoryFrame: FC<{ children: ReactNode }> = ({ children }) => (
  <div
    className="relative flex flex-col overflow-hidden"
    style={{
      width: STORY_W,
      height: STORY_H,
      background: `linear-gradient(180deg, ${S.bg} 0%, #010409 100%)`,
      color: S.text,
      fontFamily: 'inherit',
    }}>
    <div
      className="pointer-events-none absolute inset-0 opacity-[0.06]"
      style={{
        backgroundImage:
          'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)',
        backgroundSize: '28px 28px',
      }}
    />
    <div className="relative flex h-full flex-col p-10">{children}</div>
  </div>
);

export const StoryKicker: FC<{ children: ReactNode }> = ({ children }) => (
  <p
    className="text-[13px] font-bold tracking-[0.3em] uppercase"
    style={{ color: S.blue }}>
    {children}
  </p>
);

export const StoryBig: FC<{ children: ReactNode; size?: number }> = ({
  children,
  size = 96,
}) => (
  <div
    className="leading-none font-black"
    style={{ fontSize: size, color: S.text }}>
    {children}
  </div>
);

export const StoryLabel: FC<{ children: ReactNode }> = ({ children }) => (
  <p
    className="text-[15px] font-semibold tracking-wider uppercase"
    style={{ color: S.dim }}>
    {children}
  </p>
);

export const StoryStat: FC<{
  label: string;
  value: ReactNode;
  accent?: string;
}> = ({ label, value, accent }) => (
  <div className="rounded-2xl p-4" style={{ background: S.panel }}>
    <StoryLabel>{label}</StoryLabel>
    <div
      className="mt-1 font-black"
      style={{ fontSize: 30, color: accent ?? S.text }}>
      {value}
    </div>
  </div>
);

export const StoryFooter: FC<{ index: number; count: number }> = ({
  index,
  count,
}) => (
  <div className="mt-auto flex items-center justify-between pt-6">
    <span className="text-xs font-semibold" style={{ color: S.dim }}>
      github.com/wrapped
    </span>
    <span className="text-xs" style={{ color: S.dim }}>
      {index + 1} / {count}
    </span>
  </div>
);
