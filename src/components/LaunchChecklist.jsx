import { Rocket } from 'lucide-react';
import { checkLaunchReadiness } from '../engine/simulationEngine.js';

export default function LaunchChecklist({ state, onLaunch }) {
  const readiness = checkLaunchReadiness(state);
  const departed = state.mission.departed;
  const passedCount = readiness.checks.filter((c) => c.ok).length;
  const totalCount = readiness.checks.length;

  return (
    <section
      aria-label="Kapsül Ayrılış Kontrol Listesi"
      className="bp-panel p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#1E242B] pb-2.5">
        <div className="min-w-0">
          <span className="block font-mono text-[10px] font-bold tracking-widest text-[#525866]">
            [CHK-03] // PRE-FLIGHT VERIFICATION
          </span>
          <h2 className="font-display text-sm font-bold tracking-tight text-[#1E242B]">
            PRE-FLIGHT RETURN CHECKLIST ({passedCount}/{totalCount})
          </h2>
        </div>
        <span
          className={`shrink-0 border px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider ${
            departed
              ? 'border-[#1D4ED8] bg-[#1D4ED8] text-[#F9F8F4]'
              : readiness.ready
                ? 'border-[#15803D] bg-[#15803D] text-[#F9F8F4]'
                : 'border-[#EA580C] bg-[#EA580C]/15 text-[#EA580C]'
          }`}
        >
          {departed ? 'DEPARTED' : readiness.ready ? 'CLEARED' : 'LOCKED'}
        </span>
      </div>

      {/* Hairline-divided verification table */}
      <ul className="divide-y divide-[#1E242B]/20 border border-[#1E242B] bg-[#F9F8F4]">
        {readiness.checks.map((item) => (
          <li
            key={item.id}
            className="flex items-start gap-2.5 px-3 py-2 font-mono text-xs"
          >
            <span
              className={`mt-0.5 shrink-0 font-bold ${
                item.ok ? 'text-[#15803D]' : 'text-[#EA580C]'
              }`}
            >
              {item.ok ? '[OK]' : '[FAULT]'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-sans text-xs font-semibold text-[#1E242B]">
                {item.labelTR}
              </p>
              <p className="mt-0.5 text-[11px] text-[#525866]">{item.detailTR}</p>
            </div>
          </li>
        ))}
      </ul>

      {/* Safety-orange hazard-striped Launch Button */}
      <button
        type="button"
        onClick={onLaunch}
        disabled={departed}
        className={`mt-3.5 flex w-full items-center justify-center gap-2 border px-4 py-3 font-mono text-xs font-bold tracking-wider transition ${
          departed
            ? 'cursor-default border-[#1D4ED8] bg-[#1D4ED8] text-[#F9F8F4]'
            : readiness.ready
              ? 'border-[#15803D] bg-[#15803D] text-[#F9F8F4] hover:opacity-95'
              : 'bp-hazard border-[#EA580C] text-[#1E242B] hover:border-[#1E242B]'
        }`}
      >
        <Rocket className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span className="text-center leading-tight">
          {departed
            ? 'HOMECOMING CAPSULE IN TRANSIT'
            : readiness.ready
              ? 'INITIATE HOMECOMING LAUNCH [ AUTHORIZED ]'
              : 'INITIATE HOMECOMING LAUNCH [ LOCKED ]'}
        </span>
      </button>
    </section>
  );
}
