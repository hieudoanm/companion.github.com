'use client';

import { toPng } from 'html-to-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FC } from 'react';
import {
  FiChevronLeft,
  FiDownload,
  FiPause,
  FiPlay,
  FiX,
} from 'react-icons/fi';
import type { WrappedStats } from '@/lib/wrapped';
import { S, STORY_H, STORY_SLIDE_MS, STORY_W } from './frame';
import { buildSlides } from './slides';

const StoryProgress: FC<{
  state: 'done' | 'active' | 'todo';
  paused?: boolean;
}> = ({ state, paused }) => (
  <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
    {state !== 'todo' && (
      <div
        className="h-full bg-white"
        style={
          state === 'done'
            ? { width: '100%' }
            : {
                animation: `story-progress ${STORY_SLIDE_MS}ms linear forwards`,
                animationPlayState: paused ? 'paused' : 'running',
              }
        }
      />
    )}
  </div>
);

interface StoryViewProps {
  stats: WrappedStats;
  onClose: () => void;
}

const StoryView: FC<StoryViewProps> = ({ stats, onClose }) => {
  const slides = useMemo(() => buildSlides(stats), [stats]);
  const [index, setIndex] = useState(0);
  const [scale, setScale] = useState(0);
  const [paused, setPaused] = useState(false);
  const [downloading, setDownloading] = useState<number | null>(null);
  const nodesRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const count = slides.length;
  const go = useCallback(
    (dir: 1 | -1) => setIndex((i) => (i + dir + count) % count),
    [count]
  );

  // Fit the 540x960 stage into the viewport, chrome included.
  useEffect(() => {
    const CHROME = 150;
    const fit = () =>
      setScale(
        Math.min(
          (window.innerHeight - CHROME) / STORY_H,
          (window.innerWidth - 48) / STORY_W
        )
      );
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // Auto-advance.
  useEffect(() => {
    if (paused) return;
    timerRef.current = setInterval(() => go(1), STORY_SLIDE_MS);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [go, index, paused]);

  // Keyboard navigation.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, onClose]);

  const restartTimer = () => {
    if (paused) return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => go(1), STORY_SLIDE_MS);
  };

  const download = async (i: number) => {
    const node = nodesRef.current.get(i);
    if (!node || downloading != null) return;
    setDownloading(i);
    try {
      const url = await toPng(node, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: S.bg,
      });
      const a = document.createElement('a');
      a.href = url;
      a.download = `github-wrapped-story-${stats.login}-${i + 1}.png`;
      a.click();
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div
      id="story-viewer"
      className="fixed inset-0 z-50 flex flex-col items-center overflow-hidden bg-black/95">
      <style>{`@keyframes story-progress { from { width: 0 } to { width: 100% } }`}</style>
      {/* Progress bars */}
      <div
        id="story-progress"
        className="flex w-full max-w-md gap-1.5 px-4 pt-4">
        {slides.map((_, i) => (
          <StoryProgress
            key={i}
            state={i < index ? 'done' : i === index ? 'active' : 'todo'}
            paused={paused}
          />
        ))}
      </div>

      {/* Stage */}
      <div
        id="story-stage"
        className="relative flex flex-1 items-center justify-center">
        {/* Hidden export nodes — one per slide, rendered offscreen */}
        <div
          id="story-export-layer"
          aria-hidden
          className="pointer-events-none fixed"
          style={{ left: -10000, top: 0 }}>
          {slides.map((slide, i) => (
            <div
              key={i}
              ref={(el) => {
                if (el)
                  nodesRef.current.set(
                    i,
                    el.firstElementChild as HTMLDivElement
                  );
                else nodesRef.current.delete(i);
              }}
              style={{ marginBottom: 8 }}>
              {slide}
            </div>
          ))}
        </div>

        <div
          id="story-frame"
          className="relative overflow-hidden"
          style={{ width: STORY_W * scale, height: STORY_H * scale }}>
          <div
            id="story-slide"
            className="relative"
            style={{ width: STORY_W, height: STORY_H, zoom: scale }}>
            {/* Tap zones */}
            <button
              id="story-prev-zone"
              type="button"
              aria-label="Previous story"
              onClick={() => {
                go(-1);
                restartTimer();
              }}
              className="absolute inset-y-0 left-0 z-10 w-1/3 cursor-pointer"
            />
            <button
              id="story-next-zone"
              type="button"
              aria-label="Next story"
              onClick={() => {
                go(1);
                restartTimer();
              }}
              className="absolute inset-y-0 right-0 z-10 w-1/3 cursor-pointer"
            />
            <div
              id="story-card"
              className="h-full w-full overflow-hidden rounded-2xl shadow-2xl">
              {slides[index]}
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div
        id="story-controls"
        className="flex w-full max-w-md items-center justify-between gap-3 px-4 pb-5">
        <button
          type="button"
          onClick={() => {
            go(-1);
            restartTimer();
          }}
          className="btn btn-circle btn-ghost btn-sm text-white"
          aria-label="Previous">
          <FiChevronLeft size={18} />
        </button>

        <div id="story-actions" className="flex items-center gap-2">
          <button
            id="story-pause"
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="btn btn-circle btn-ghost btn-sm text-white"
            aria-label={paused ? 'Play stories' : 'Pause stories'}>
            {paused ? <FiPlay size={16} /> : <FiPause size={16} />}
          </button>
          <button
            id="story-download"
            type="button"
            onClick={() => download(index)}
            disabled={downloading != null}
            className="btn btn-primary btn-sm gap-1.5"
            aria-label="Download this story as PNG">
            <FiDownload size={14} />
            {downloading === index ? '…' : 'PNG'}
          </button>
          <button
            id="story-close"
            type="button"
            onClick={onClose}
            className="btn btn-circle btn-ghost btn-sm text-white"
            aria-label="Close stories">
            <FiX size={18} />
          </button>
        </div>
      </div>
      <p id="story-hint" className="pb-3 text-center text-[11px] text-white/40">
        {index + 1} / {count} · arrows / tap sides to navigate · PNG exports at
        1080×1920
      </p>
    </div>
  );
};

export default StoryView;
