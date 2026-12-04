import type { FC } from 'react';
import type { WrappedDay } from '@/lib/wrapped';

const level = (count: number) => {
  if (count === 0) return 'bg-base-300/40';
  if (count < 4) return 'bg-primary/25';
  if (count < 8) return 'bg-primary/50';
  if (count < 15) return 'bg-primary/75';
  return 'bg-primary';
};

const fmt = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

const Heatmap: FC<{ weeks: WrappedDay[][] }> = ({ weeks }) => (
  <div className="overflow-x-auto pb-2">
    <div
      className="grid gap-[3px]"
      style={{
        gridTemplateRows: 'repeat(7, 10px)',
        gridAutoFlow: 'column',
        gridAutoColumns: '10px',
      }}>
      {weeks.flat().map((d) => (
        <div
          key={d.date}
          title={`${fmt(d.date)} — ${d.count} contribution${d.count === 1 ? '' : 's'}`}
          className={`h-2.5 w-2.5 rounded-[2px] ${level(d.count)}`}
        />
      ))}
    </div>
    <div className="text-base-content/40 mt-2 flex items-center justify-end gap-1.5 text-[10px]">
      Less
      <span className="bg-base-300/40 h-2.5 w-2.5 rounded-[2px]" />
      <span className="bg-primary/25 h-2.5 w-2.5 rounded-[2px]" />
      <span className="bg-primary/50 h-2.5 w-2.5 rounded-[2px]" />
      <span className="bg-primary/75 h-2.5 w-2.5 rounded-[2px]" />
      <span className="bg-primary h-2.5 w-2.5 rounded-[2px]" />
      More
    </div>
  </div>
);

export default Heatmap;
