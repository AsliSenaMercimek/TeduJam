import { CheckCircle2, XCircle, Rocket } from 'lucide-react';
import { checkLaunchReadiness } from '../engine/simulationEngine.js';

export default function LaunchChecklist({ state, onLaunch }) {
  const readiness = checkLaunchReadiness(state);
  const departed = state.mission.departed;

  return (
    <section
      aria-label="Kapsül Ayrılış Kontrol Listesi"
      className="rounded-xl border border-space-700 bg-space-900 p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-frost-200">
          Kapsül Ayrılış Kontrol Listesi
        </h2>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
            departed
              ? 'bg-aurora-gold/20 text-aurora-gold'
              : readiness.ready
                ? 'bg-status-nominal/20 text-status-nominal'
                : 'bg-space-800 text-frost-400'
          }`}
        >
          {departed
            ? 'AYRILDI'
            : readiness.ready
              ? 'KALKIŞA HAZIR'
              : `${readiness.checks.filter((c) => c.ok).length}/${readiness.checks.length}`}
        </span>
      </div>

      <ul className="space-y-2">
        {readiness.checks.map((item) => (
          <li
            key={item.id}
            className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-sm ${
              item.ok
                ? 'border-status-nominal/30 bg-status-nominal/10'
                : 'border-space-800 bg-space-950/60'
            }`}
          >
            {item.ok ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-status-nominal"
                aria-hidden="true"
              />
            ) : (
              <XCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-status-critical"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <p className="font-medium text-frost-50">{item.labelTR}</p>
              <p className="text-xs text-frost-400">{item.detailTR}</p>
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onLaunch}
        disabled={departed}
        className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
          departed
            ? 'cursor-default border border-aurora-gold/40 bg-aurora-gold/20 text-aurora-gold'
            : readiness.ready
              ? 'bg-gradient-to-r from-status-nominal to-aurora-emerald text-space-950 shadow-lg shadow-aurora-emerald/20 hover:opacity-95'
              : 'border border-space-700 bg-space-800 text-frost-200 hover:border-status-blocked/60'
        }`}
      >
        <Rocket className="h-4 w-4" aria-hidden="true" />
        {departed
          ? 'Kapsül Dünya Yolunda!'
          : readiness.ready
            ? 'Kapsülü Ayır (Launch)'
            : 'Kapsülü Ayır (Eksikleri Kontrol Et)'}
      </button>
    </section>
  );
}
