import type { FC, ReactNode } from 'react';

const StatCard: FC<{
  label: string;
  value: ReactNode;
  sub?: string;
}> = ({ label, value, sub }) => (
  <div className="card border-base-300 bg-base-100 rounded-2xl border p-4">
    <p className="text-base-content/50 m-0 text-xs font-semibold tracking-wide uppercase">
      {label}
    </p>
    <p className="text-base-content m-0 mt-1 text-2xl font-bold tabular-nums">
      {value}
    </p>
    {sub && <p className="text-base-content/50 m-0 mt-1 text-xs">{sub}</p>}
  </div>
);

export default StatCard;
