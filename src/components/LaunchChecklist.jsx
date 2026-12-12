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
      className="tac-panel p-4"
    >
      {/* Üst Başlık */}
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#262B34] pb-2.5">
        <div className="min-w-0">
          <span className="block font-mono text-[10px] tracking-widest text-[#64748B]">
            [CHK-03] // LAUNCH CLEARANCE MATRIX
          </span>
          <h2 className="font-mono text-xs font-bold tracking-wider text-[#E2E8F0]">
            [ PRE-FLIGHT RETURN CHECKLIST // {passedCount} OF {totalCount} COMPLETED ]
          </h2>
        </div>
        <span
          className={`shrink-0 border px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider ${
            departed
              ? 'border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]'
              : readiness.ready
                ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                : 'border-[#EF4444]/70 bg-[#EF4444]/10 text-[#EF4444]'
          }`}
        >
          {departed ? 'DEPARTED' : readiness.ready ? 'CLEARED' : 'LOCKED'}
        </span>
      </div>

      {/* Hairline-divided high-density checklist */}
      <ul className="divide-y divide-[#262B34] border border-[#262B34] bg-[#0A0C0F]/80">
        {readiness.checks.map((item) => (
          <li
            key={item.id}
            className="flex items-start gap-2.5 px-3 py-2 font-mono text-xs"
          >
            <span
              className={`mt-0.5 shrink-0 font-bold ${
                item.ok ? 'text-[#10B981]' : 'text-[#EF4444]'
              }`}
            >
              {item.ok ? '[ OK ]' : '[ FAULT ]'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-[#E2E8F0]">{item.labelTR}</p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">{item.detailTR}</p>
            </div>
          </li>
        ))}
      </ul>

      {/* Tactical Launch Button */}
      <button
        type="button"
        onClick={onLaunch}
        disabled={departed}
        className={`mt-3.5 flex w-full items-center justify-center gap-2 border px-4 py-3 font-mono text-xs font-bold tracking-wider transition ${
          departed
            ? 'cursor-default border-[#F5A623]/60 bg-[#F5A623]/15 text-[#F5A623]'
            : readiness.ready
              ? 'border-[#10B981] bg-[#10B981] text-[#0A0C0F] hover:bg-[#10B981]/90'
              : 'tac-hazard border-[#F5A623]/70 bg-[#0A0C0F] text-[#F5A623] hover:border-[#EF4444]'
        }`}
      >
        <Rocket className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="text-center leading-tight">
          {departed
            ? 'HOMECOMING CAPSULE IN TRANSIT // EARTH BOUND'
            : readiness.ready
              ? 'LAUNCH HOMECOMING CAPSULE [ AUTHORIZED ]'
              : 'LAUNCH HOMECOMING CAPSULE [ LOCKED: RESOLVE FAULTS ]'}
        </span>
      </button>
    </section>
  );
}
