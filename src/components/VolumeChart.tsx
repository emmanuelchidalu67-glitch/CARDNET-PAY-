import { useState } from 'react';
import { formatGhs, type ChartPoint } from '../types';

interface VolumeChartProps {
  data: ChartPoint[];
}

export function VolumeChart({ data }: VolumeChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const maxPesewas = Math.max(
    10000,
    ...data.map((d) => Math.max(d.creditsPesewas, d.debitsPesewas))
  );

  const totalCredits = data.reduce((sum, d) => sum + d.creditsPesewas, 0);
  const totalDebits = data.reduce((sum, d) => sum + d.debitsPesewas, 0);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            7-Day Wallet Cash Flow
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Verified GHS inflows vs. withdrawals, utilities &amp; BPC spend
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs tabular-nums">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#2459E9]" />
            <span className="text-slate-600">Inflows: {formatGhs(totalCredits)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />
            <span className="text-slate-600">Outflows: {formatGhs(totalDebits)}</span>
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-2 items-end h-36 pt-4">
        {data.map((point, idx) => {
          const creditPct = Math.round((point.creditsPesewas / maxPesewas) * 100);
          const debitPct = Math.round((point.debitsPesewas / maxPesewas) * 100);
          const isHovered = activeIndex === idx;

          return (
            <button
              key={point.date}
              type="button"
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseLeave={() => setActiveIndex(null)}
              onFocus={() => setActiveIndex(idx)}
              onBlur={() => setActiveIndex(null)}
              className="group relative flex h-full flex-col items-center justify-end gap-1.5 rounded-lg px-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2459E9]"
            >
              {isHovered && (
                <div className="absolute -top-11 z-10 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] text-white shadow-md tabular-nums">
                  +{formatGhs(point.creditsPesewas)} / -{formatGhs(point.debitsPesewas)}
                </div>
              )}
              <div className="flex h-24 w-full items-end justify-center gap-1">
                <div
                  className="w-2.5 sm:w-3 rounded-t-md bg-[#2459E9] transition-all duration-200 group-hover:bg-[#1B46C2]"
                  style={{ height: `${Math.max(creditPct, point.creditsPesewas > 0 ? 10 : 4)}%` }}
                />
                <div
                  className="w-2.5 sm:w-3 rounded-t-md bg-slate-200 transition-all duration-200 group-hover:bg-slate-300"
                  style={{ height: `${Math.max(debitPct, point.debitsPesewas > 0 ? 10 : 4)}%` }}
                />
              </div>
              <span className="text-[11px] font-medium text-slate-500">{point.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
