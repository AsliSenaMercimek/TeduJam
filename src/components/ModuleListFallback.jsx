const STATUS_META = {
  critical: {
    code: '[CRITICAL]',
    badgeClass: 'border-[#EA580C] bg-[#EA580C]/15 text-[#EA580C]',
    barClass: 'bg-[#EA580C]',
  },
  blocked: {
    code: '[LOCKED]',
    badgeClass: 'border-[#EA580C] bg-[#F9F8F4] text-[#EA580C]',
    barClass: 'bg-[#EA580C]',
  },
  degraded: {
    code: '[DEGRADED]',
    badgeClass: 'border-[#B45309] bg-[#F9F8F4] text-[#B45309]',
    barClass: 'bg-[#B45309]',
  },
  nominal: {
    code: '[NOMINAL]',
    badgeClass: 'border-[#15803D] bg-[#15803D] text-[#F9F8F4]',
    barClass: 'bg-[#15803D]',
  },
};

const SYS_CODE = {
  power: 'PWR-DIST',
  life: 'LIFE-SUPP',
  attitude: 'ATT-PROP',
  dock: 'DOCK-LOCK',
  comms: 'SYS-COMMS',
  hab: 'HAB-CORE',
};

function formatReading(mod) {
  if (mod.unit === 'boolean_01') {
    return mod.reading === 1 ? 'OPEN (1)' : 'LOCKED (0)';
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
      className="bp-panel p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#1E242B] pb-2">
        <span className="font-mono text-xs font-bold tracking-wider text-[#1E242B]">
          [ SYSTEM TELEMETRY MATRIX // 6 MODULES ]
        </span>
        {fallbackReason && (
          <span className="font-mono text-[11px] text-[#525866]">
            {fallbackReason}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((mod) => {
          const meta = STATUS_META[mod.status] ?? STATUS_META.nominal;
          const isSelected = selectedModuleId === mod.id;

          return (
            <button
              key={mod.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onModuleSelect(mod.id)}
              className={`flex flex-col justify-between border p-3.5 text-left font-mono transition ${
                isSelected
                  ? 'border-2 border-[#1D4ED8] bg-[#F9F8F4]'
                  : 'border-[#1E242B] bg-[#F9F8F4]/80 hover:bg-[#F9F8F4]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="block text-[10px] font-bold tracking-widest text-[#1D4ED8]">
                    {SYS_CODE[mod.id] ?? mod.id.toUpperCase()}
                  </span>
                  <span className="font-sans text-sm font-bold text-[#1E242B]">
                    {mod.name}
                  </span>
                </div>
                <span
                  className={`border px-1.5 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                >
                  {meta.code}
                </span>
              </div>

              <div className="mt-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[#525866]">
                  <span>INT: {mod.health_percent}%</span>
                  <span className="font-bold text-[#1E242B]">{formatReading(mod)}</span>
                </div>
                <div className="h-2 w-full border border-[#1E242B] bg-[#EAE6DC]">
                  <div
                    className={`h-full transition-all duration-300 ${meta.barClass}`}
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
