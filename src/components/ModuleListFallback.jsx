import {
  AlertOctagon,
  Lock,
  AlertTriangle,
  CheckCircle2,
  Activity,
} from 'lucide-react';

const STATUS_META = {
  critical: {
    labelTR: 'KRİTİK',
    Icon: AlertOctagon,
    badgeClass: 'bg-status-critical/20 text-status-critical border-status-critical/50',
    cardBorder: 'border-status-critical/60',
  },
  blocked: {
    labelTR: 'KİLİTLİ',
    Icon: Lock,
    badgeClass: 'bg-status-blocked/20 text-status-blocked border-status-blocked/50',
    cardBorder: 'border-status-blocked/60',
  },
  degraded: {
    labelTR: 'ZAYIF',
    Icon: AlertTriangle,
    badgeClass: 'bg-status-degraded/20 text-status-degraded border-status-degraded/50',
    cardBorder: 'border-status-degraded/50',
  },
  nominal: {
    labelTR: 'NOMİNAL',
    Icon: CheckCircle2,
    badgeClass: 'bg-status-nominal/20 text-status-nominal border-status-nominal/50',
    cardBorder: 'border-status-nominal/50',
  },
};

function formatReading(mod) {
  if (mod.unit === 'boolean_01') {
    return mod.reading === 1 ? 'Açık (1)' : 'Kilitli (0)';
  }
  return `${mod.reading} ${mod.unit}`;
}

export default function ModuleListFallback({
  modules,
  selectedModuleId,
  onModuleSelect,
  fallbackReason,
}) {
  return (
    <section
      aria-label="İstasyon Modülleri Erişilebilir Liste"
      className="rounded-xl border border-space-700 bg-space-900 p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-aurora-emerald" aria-hidden="true" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-frost-200">
            İstasyon Modülleri (Klavye &amp; Erişilebilir Görünüm)
          </h2>
        </div>
        {fallbackReason && (
          <span className="rounded-md bg-space-800 px-2 py-0.5 text-xs text-frost-400">
            {fallbackReason}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((mod) => {
          const meta = STATUS_META[mod.status] ?? STATUS_META.nominal;
          const Icon = meta.Icon;
          const isSelected = selectedModuleId === mod.id;

          return (
            <button
              key={mod.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onModuleSelect(mod.id)}
              className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                isSelected
                  ? 'border-aurora-gold bg-space-800 ring-2 ring-aurora-gold/40'
                  : `${meta.cardBorder} bg-space-950/70 hover:bg-space-800/80`
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="block text-sm font-bold text-frost-50">
                    {mod.name}
                  </span>
                  <span className="font-mono text-xs text-frost-400">
                    #{mod.id}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold ${meta.badgeClass}`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {meta.labelTR}
                </span>
              </div>

              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-frost-200">
                  <span>Sağlık: %{mod.health_percent}</span>
                  <span className="font-mono">
                    {formatReading(mod)}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-space-900">
                  <div
                    className={`h-full transition-all duration-300 ${
                      mod.status === 'nominal'
                        ? 'bg-status-nominal'
                        : mod.status === 'critical'
                          ? 'bg-status-critical'
                          : mod.status === 'blocked'
                            ? 'bg-status-blocked'
                            : 'bg-status-degraded'
                    }`}
                    style={{ width: `${mod.health_percent}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
