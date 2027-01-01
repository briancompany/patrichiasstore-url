import { useMemo } from 'react';

export interface ActivityRadarSignal {
  id: string;
  label: string;
  category: string;
  occurredAt: string;
  severity?: 'info' | 'warning' | 'error' | 'critical';
}

interface ActivityRadarProps {
  title: string;
  description: string;
  signals: ActivityRadarSignal[];
  live?: boolean;
  maxSignals?: number;
}

function hash(value: string): number {
  let result = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    result ^= value.charCodeAt(i);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

const signalColour = (signal: ActivityRadarSignal) => {
  if (signal.severity === 'critical' || signal.severity === 'error') return '#fb5b5b';
  if (signal.severity === 'warning') return '#f3bd4f';
  if (/security|auth|denied|failed|error/i.test(signal.category)) return '#f3bd4f';
  return '#42e59a';
};

export function ActivityRadar({
  title,
  description,
  signals,
  live = false,
  maxSignals = 36,
}: ActivityRadarProps) {
  const plotted = useMemo(() => signals.slice(0, maxSignals).map((signal) => {
    const seed = hash(signal.id + signal.category);
    const angle = (seed % 360) * (Math.PI / 180);
    const ageMinutes = Math.max(0, (Date.now() - new Date(signal.occurredAt).getTime()) / 60_000);
    const radius = 16 + Math.min(1, ageMinutes / 180) * 29;
    return {
      ...signal,
      x: 50 + Math.cos(angle) * radius,
      y: 50 + Math.sin(angle) * radius,
      colour: signalColour(signal),
    };
  }), [signals, maxSignals]);

  return (
    <section className="overflow-hidden rounded-2xl border border-emerald-900/60 bg-[#07130f] text-emerald-50 shadow-[0_18px_50px_rgba(0,0,0,0.18)]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-emerald-900/60 px-4 py-3 sm:px-5">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-emerald-50">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
            {title}
          </h3>
          <p className="mt-1 text-xs text-emerald-100/55">{description}</p>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-200/70">
          <span className={live ? 'h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse' : 'h-1.5 w-1.5 rounded-full bg-slate-500'} />
          {live ? 'Live feed' : 'Recorded events'}
        </div>
      </div>

      <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(150px,0.72fr)] sm:items-center sm:p-5">
        <div className="mx-auto w-full max-w-[330px]">
          <div
            className="relative aspect-square overflow-hidden rounded-full border border-emerald-500/30"
            role="img"
            aria-label={`Radar projection of ${plotted.length} recorded events. Signal positions group event categories and do not represent geographic locations.`}
            style={{
              backgroundColor: '#071b14',
              backgroundImage: 'linear-gradient(rgba(52,211,153,.09) 1px, transparent 1px), linear-gradient(90deg, rgba(52,211,153,.09) 1px, transparent 1px), radial-gradient(circle at center, rgba(16,185,129,.12), transparent 68%)',
              backgroundSize: '25% 25%, 25% 25%, 100% 100%',
            }}
          >
            {[25, 50, 75].map((size) => (
              <div key={size} className="absolute left-1/2 top-1/2 rounded-full border border-emerald-400/20" style={{ width: `${size}%`, height: `${size}%`, transform: 'translate(-50%, -50%)' }} />
            ))}
            <div className="absolute left-1/2 top-0 h-full w-px bg-emerald-400/15" />
            <div className="absolute left-0 top-1/2 h-px w-full bg-emerald-400/15" />
            <div className="absolute left-1/2 top-1/2 h-[70%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-300/10" />
            <div
              className="absolute inset-0 rounded-full opacity-70 animate-spin"
              style={{
                animationDuration: '8s',
                background: 'conic-gradient(from 0deg, transparent 0deg, transparent 300deg, rgba(52,211,153,.02) 325deg, rgba(52,211,153,.25) 359deg, transparent 360deg)',
              }}
            />
            {plotted.map((signal) => (
              <span
                key={signal.id}
                title={`${signal.label} · ${new Date(signal.occurredAt).toLocaleString()}`}
                className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-black/30"
                style={{
                  left: `${signal.x}%`,
                  top: `${signal.y}%`,
                  backgroundColor: signal.colour,
                  boxShadow: `0 0 7px 2px ${signal.colour}88`,
                }}
              />
            ))}
            <span className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-100 shadow-[0_0_12px_3px_rgba(110,231,183,.8)]" />
            <span className="absolute left-1/2 top-2 -translate-x-1/2 text-[8px] tracking-[0.2em] text-emerald-200/55">N</span>
            <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[8px] tracking-[0.2em] text-emerald-200/55">S</span>
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[8px] tracking-[0.2em] text-emerald-200/55">W</span>
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[8px] tracking-[0.2em] text-emerald-200/55">E</span>
          </div>
        </div>

        <div className="min-w-0 space-y-3">
          <div className="rounded-xl border border-emerald-900/70 bg-emerald-950/50 p-3">
            <p className="text-[10px] uppercase tracking-[0.16em] text-emerald-200/55">Events plotted</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-emerald-300">{plotted.length}</p>
            <p className="mt-1 text-[10px] text-emerald-100/45">From the selected event window</p>
          </div>
          <div className="space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-100/55">Signal legend</p>
            <div className="flex items-center gap-2 text-xs text-emerald-50/80"><span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />Normal recorded event</div>
            <div className="flex items-center gap-2 text-xs text-emerald-50/80"><span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24]" />Warning / attention</div>
            <div className="flex items-center gap-2 text-xs text-emerald-50/80"><span className="h-2 w-2 rounded-full bg-red-400 shadow-[0_0_8px_#f87171]" />Error / critical</div>
          </div>
          <p className="border-t border-emerald-900/60 pt-3 text-[10px] leading-relaxed text-emerald-100/45">
            Signal positions are a visual grouping of real event records by category and time. They are not visitor locations or network coordinates.
          </p>
        </div>
      </div>
    </section>
  );
}
