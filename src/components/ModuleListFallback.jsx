const STATUS_META = {
  critical: {
    code: '[CRITICAL]',
    badgeClass: 'border-[#EF4444] bg-[#EF4444]/15 text-[#EF4444]',
    barClass: 'bg-[#EF4444]',
  },
  blocked: {
    code: '[BLOCKED]',
    badgeClass: 'border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]',
    barClass: 'bg-[#F5A623]',
  },
  degraded: {
    code: '[DEGRADED]',
    badgeClass: 'border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]',
    barClass: 'bg-[#F5A623]',
  },
  nominal: {
    code: '[NOMINAL]',
    badgeClass: 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]',
    barClass: 'bg-[#10B981]',
  },
};

const SYS_CODE = {
  power: 'SYS-PWR',
  life: 'SYS-LIFE',
  attitude: 'SYS-ATT',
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
      className="tac-panel p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#262B34] pb-2">
        <span className="font-mono text-xs font-bold tracking-wider text-[#E2E8F0]">
          [ SYSTEM TELEMETRY MATRIX // 6 MODULES ]
        </span>
        {fallbackReason && (
          <span className="font-mono text-[11px] text-[#64748B]">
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
                  ? 'border-[#F5A623] bg-[#181C24]'
                  : 'border-[#262B34] bg-[#0A0C0F] hover:border-[#64748B]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="block text-[10px] tracking-widest text-[#64748B]">
                    {SYS_CODE[mod.id] ?? mod.id.toUpperCase()}
                  </span>
                  <span className="font-sans text-sm font-bold text-[#E2E8F0]">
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
                <div className="flex items-center justify-between text-[#CBD5E1]">
                  <span>INT: {mod.health_percent}%</span>
                  <span className="font-bold">{formatReading(mod)}</span>
                </div>
                <div className="h-1.5 w-full bg-[#12151B] ring-1 ring-[#262B34]">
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
