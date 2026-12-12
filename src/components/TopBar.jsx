import {
  Rocket,
  RotateCcw,
  Undo2,
  Zap,
  Wind,
  Clock,
  Sparkles,
} from 'lucide-react';
import {
  formatSimTimeUTC,
  getRemainingDepartureMin,
  getCurrentOxygenRate,
} from '../engine/simulationEngine.js';

export default function TopBar({
  state,
  previewDeltas,
  canUndo,
  onUndo,
  onReset,
}) {
  const simClock = formatSimTimeUTC(state);
  const remainingMin = getRemainingDepartureMin(state);
  const oxyRate = getCurrentOxygenRate(state);

  const energy = state.resources.energy_units;
  const maxEnergy = 220;
  const minEnergy = state.resources.minimum_energy_at_departure;
  const energyPct = Math.max(0, Math.min(100, (energy / maxEnergy) * 100));
  const minEnergyPct = (minEnergy / maxEnergy) * 100;

  const oxygen = state.resources.oxygen_units;
  const maxOxygen = 460;
  const minOxygen = state.resources.minimum_oxygen_at_departure;
  const oxygenPct = Math.max(0, Math.min(100, (oxygen / maxOxygen) * 100));
  const minOxygenPct = (minOxygen / maxOxygen) * 100;

  const progressPct = Math.max(
    0,
    Math.min(100, (state.mission.elapsed_min / state.mission.departure_deadline_min) * 100)
  );

  const previewEnergy = previewDeltas?.energy ?? 0;
  const previewOxygen = previewDeltas?.oxygen ?? 0;
  const previewDuration = previewDeltas?.duration_min ?? 0;

  return (
    <header className="sticky top-0 z-30 border-b border-space-700 bg-space-900/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3">
        {/* Sol: İstasyon Kimliği & Simülasyon Saati */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-aurora-gold/40 bg-space-800 text-aurora-gold">
            <Rocket className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-wide text-frost-50">
                AURORA-26
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full border border-aurora-gold/30 bg-festive-crimson/30 px-2 py-0.5 text-xs font-medium text-aurora-gold">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Operation Homecoming
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-frost-200">
              <span className="inline-flex items-center gap-1 font-mono">
                <Clock className="h-3.5 w-3.5 text-aurora-emerald" aria-hidden="true" />
                {simClock}
              </span>
              <span>
                Kalan Pencere:{' '}
                <strong
                  className={`font-mono ${
                    remainingMin <= 60 ? 'text-status-critical' : 'text-aurora-gold'
                  }`}
                >
                  {remainingMin} dk
                </strong>
                {previewDuration > 0 && (
                  <span className="ml-1 font-mono text-aurora-gold">
                    (+{previewDuration} dk)
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Orta: Enerji, Oksijen ve Dönüş Yayı */}
        <div className="flex flex-1 flex-wrap items-center justify-center gap-4">
          {/* Enerji Çubuğu */}
          <div className="min-w-[175px] flex-1 max-w-[230px]">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 font-medium text-frost-200">
                <Zap className="h-3.5 w-3.5 text-aurora-gold" aria-hidden="true" />
                Enerji
              </span>
              <span className="font-mono font-semibold text-frost-50">
                {energy}
                {previewEnergy < 0 && (
                  <span className="ml-1 text-status-blocked">{previewEnergy}</span>
                )}
                <span className="ml-1 text-frost-400">/ min {minEnergy}</span>
              </span>
            </div>
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-space-950 ring-1 ring-space-700">
              <div
                className={`h-full transition-all duration-300 ${
                  energy < minEnergy + 20 ? 'bg-status-critical' : 'bg-aurora-gold'
                }`}
                style={{ width: `${energyPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-frost-50/80"
                style={{ left: `${minEnergyPct}%` }}
                title={`Ayrılış alt sınırı: ${minEnergy}`}
              />
            </div>
          </div>

          {/* Oksijen Çubuğu */}
          <div className="min-w-[195px] flex-1 max-w-[250px]">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 font-medium text-frost-200">
                <Wind className="h-3.5 w-3.5 text-aurora-emerald" aria-hidden="true" />
                Oksijen
                <span
                  className={`rounded px-1.5 py-0.2 font-mono text-[11px] font-semibold ${
                    oxyRate > 1
                      ? 'bg-status-critical/20 text-status-critical'
                      : 'bg-status-nominal/20 text-status-nominal'
                  }`}
                >
                  -{oxyRate}/dk
                </span>
              </span>
              <span className="font-mono font-semibold text-frost-50">
                {oxygen}
                {previewOxygen < 0 && (
                  <span className="ml-1 text-status-critical">{previewOxygen}</span>
                )}
                <span className="ml-1 text-frost-400">/ min {minOxygen}</span>
              </span>
            </div>
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-space-950 ring-1 ring-space-700">
              <div
                className={`h-full transition-all duration-300 ${
                  oxygen < minOxygen + 50
                    ? 'bg-status-critical'
                    : oxyRate > 1
                      ? 'bg-status-blocked'
                      : 'bg-aurora-emerald'
                }`}
                style={{ width: `${oxygenPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-frost-50/80"
                style={{ left: `${minOxygenPct}%` }}
                title={`Ayrılış alt sınırı: ${minOxygen}`}
              />
            </div>
          </div>

          {/* Dönüş Yayı (22:00 -> 04:00 Kalkış -> 06:00 Noel Sabahı) */}
          <div className="hidden min-w-[180px] max-w-[220px] flex-1 xl:block">
            <div className="mb-1 flex items-center justify-between text-[11px] text-frost-400">
              <span>22:00</span>
              <span className="font-medium text-aurora-gold">04:00 Kalkış</span>
              <span className="text-aurora-emerald">06:00 🎄</span>
            </div>
            <div className="relative h-2 w-full rounded-full bg-space-950 ring-1 ring-space-700">
              <div
                className="h-full rounded-full bg-gradient-to-r from-aurora-emerald to-aurora-gold transition-all duration-300"
                style={{ width: `${progressPct * 0.75}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-aurora-gold"
                style={{ left: '75%' }}
                title="Son kalkış penceresi: 04:00 UTC (360 dk)"
              />
            </div>
          </div>
        </div>

        {/* Sağ: Undo & Reset Mission (Her Zaman Görünür) */}
        <div className="flex items-center gap-2">
          {canUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-space-700 bg-space-800 px-3 py-2 text-sm font-medium text-frost-200 transition hover:border-frost-400 hover:text-frost-50"
              title="Son uygulanan komutu geri al"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Geri Al</span>
            </button>
          )}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-aurora-gold/40 bg-space-800 px-3.5 py-2 text-sm font-semibold text-frost-50 transition hover:border-aurora-gold hover:bg-space-700"
          >
            <RotateCcw className="h-4 w-4 text-aurora-gold" aria-hidden="true" />
            Reset Mission
          </button>
        </div>
      </div>
    </header>
  );
}
