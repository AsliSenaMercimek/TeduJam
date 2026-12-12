import { RotateCcw, Undo2 } from 'lucide-react';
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

  const powerMod = state.modules.find((m) => m.id === 'power');
  const powerNominal = powerMod?.status === 'nominal';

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

  const elapsedRatio = Math.max(
    0,
    Math.min(1, state.mission.elapsed_min / state.mission.departure_deadline_min)
  );
  // SVG trajectory dot along quadratic Bezier M 24 34 Q 150 4 276 34
  const t = state.mission.departed ? 1 : elapsedRatio * 0.72;
  const dotX = (1 - t) * (1 - t) * 24 + 2 * (1 - t) * t * 150 + t * t * 276;
  const dotY = (1 - t) * (1 - t) * 34 + 2 * (1 - t) * t * 4 + t * t * 34;

  const previewEnergy = previewDeltas?.energy ?? 0;
  const previewOxygen = previewDeltas?.oxygen ?? 0;
  const previewDuration = previewDeltas?.duration_min ?? 0;

  return (
    <header className="sticky top-0 z-30 border-b border-[#262B34] bg-[#0A0C0F]/95 backdrop-blur-md">
      {/* Üst Satır: Görev Kimliği + Orbital Yörünge SVG + Mekanik Reset */}
      <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-4 px-4 py-2.5">
        {/* Sol: Mission Emblem & Zamanlama */}
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#F5A623]/60 bg-[#12151B]"
            aria-hidden="true"
          >
            <svg viewBox="0 0 32 32" className="h-6 w-6">
              <circle cx="16" cy="16" r="11" fill="none" stroke="#262B34" strokeWidth="1.5" />
              <ellipse
                cx="16"
                cy="16"
                rx="13"
                ry="5"
                transform="rotate(-24 16 16)"
                fill="none"
                stroke="#F5A623"
                strokeWidth="1.4"
                strokeDasharray="3 2"
              />
              <polygon points="16,6 19,16 16,22 13,16" fill="#E2E8F0" />
              <circle cx="16" cy="16" r="2" fill="#0D9488" />
            </svg>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold tracking-widest text-[#64748B]">
                [NAV-01]
              </span>
              <h1 className="font-display text-sm font-bold tracking-wider text-[#E2E8F0] sm:text-base">
                AURORA-26 // OPERATION HOMECOMING
              </h1>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs text-[#94A3B8]">
              <span>
                24 DEC 2026 // <strong className="text-[#E2E8F0]">{simClock}</strong>
              </span>
              <span className="text-[#262B34]">|</span>
              <span>
                TIME WINDOW:{' '}
                <strong
                  className={
                    remainingMin <= 60 ? 'text-[#EF4444]' : 'text-[#F5A623]'
                  }
                >
                  {remainingMin} MIN REMAINING
                </strong>
                {previewDuration > 0 && (
                  <span className="ml-1 text-[#F5A623]">(+{previewDuration}m)</span>
                )}
                <span className="ml-1.5 text-[#64748B]">// 06:00 UTC ARRIVAL</span>
              </span>
            </div>
          </div>
        </div>

        {/* Orta: SVG Orbital Homecoming Trajectory */}
        <div className="hidden min-w-[300px] max-w-[360px] flex-1 flex-col items-center lg:flex">
          <div className="flex w-full items-center justify-between font-mono text-[10px] tracking-widest text-[#64748B]">
            <span>ORBITAL HOMECOMING TRAJECTORY</span>
            <span className="text-[#F5A623]">RA 02h31m // DEC +89°</span>
          </div>
          <svg
            viewBox="0 0 300 44"
            className="mt-0.5 h-10 w-full overflow-visible"
            role="img"
            aria-label="Aurora-26 Dünya dönüş yörüngesi — Hedef 25 Aralık 06:00 UTC"
          >
            {/* Subtle star reticle */}
            <g stroke="#F5A623" strokeWidth="0.7" opacity="0.55">
              <line x1="150" y1="2" x2="150" y2="10" />
              <line x1="146" y1="6" x2="154" y2="6" />
            </g>
            {/* Dashed flight arc */}
            <path
              d="M 24 34 Q 150 4 276 34"
              fill="none"
              stroke="#262B34"
              strokeWidth="1.5"
            />
            <path
              d="M 24 34 Q 150 4 276 34"
              fill="none"
              stroke="#F5A623"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              opacity="0.85"
            />
            {/* Aurora-26 node */}
            <rect x="20" y="28" width="8" height="8" fill="#12151B" stroke="#0D9488" strokeWidth="1.5" />
            <text x="6" y="43" fill="#64748B" fontSize="8" fontFamily="JetBrains Mono, monospace">
              AURORA-26
            </text>
            {/* Earth Arrival node */}
            <circle cx="276" cy="34" r="5" fill="#0D9488" fillOpacity="0.25" stroke="#10B981" strokeWidth="1.5" />
            <circle cx="276" cy="34" r="2" fill="#10B981" />
            <text x="196" y="43" fill="#10B981" fontSize="8" fontFamily="JetBrains Mono, monospace">
              EARTH // 25 DEC 06:00
            </text>
            {/* Active mission vector marker */}
            <circle cx={dotX} cy={dotY} r="3.5" fill="#F5A623" />
            <circle cx={dotX} cy={dotY} r="6" fill="none" stroke="#F5A623" strokeWidth="0.8" opacity="0.6" />
          </svg>
        </div>

        {/* Sağ: Mekanik Kontrol Butonları */}
        <div className="flex items-center gap-2">
          {canUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1.5 border border-[#262B34] bg-[#12151B] px-3 py-2 font-mono text-xs font-semibold tracking-wider text-[#CBD5E1] transition hover:border-[#F5A623] hover:text-[#E2E8F0]"
              title="Son uygulanan komutu geri al"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>[ UNDO ]</span>
            </button>
          )}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 border border-[#F5A623]/70 bg-[#12151B] px-3.5 py-2 font-mono text-xs font-bold tracking-wider text-[#F5A623] transition hover:bg-[#F5A623]/15 hover:text-[#E2E8F0]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>[ RESET MISSION PROTOCOL ]</span>
          </button>
        </div>
      </div>

      {/* Alt Şerit: Monospace Kaynak Telemetri Barları */}
      <div className="border-t border-[#262B34] bg-[#12151B]/95">
        <div className="mx-auto grid max-w-[1480px] gap-3 px-4 py-2 sm:grid-cols-3">
          {/* POWER BUS */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-[#94A3B8]">
                POWER BUS:{' '}
                <strong className="text-[#E2E8F0]">{energy}</strong>
                {previewEnergy < 0 && (
                  <span className="ml-1 text-[#F5A623]">({previewEnergy})</span>
                )}
                <span className="text-[#64748B]"> / MIN {minEnergy}</span>
              </span>
              <span
                className={`font-semibold ${
                  powerNominal ? 'text-[#10B981]' : 'text-[#EF4444]'
                }`}
              >
                [SYS: {powerNominal ? 'NOMINAL' : 'FAULTED'}]
              </span>
            </div>
            <div className="relative h-1.5 w-full bg-[#0A0C0F] ring-1 ring-[#262B34]">
              <div
                className={`h-full transition-all duration-300 ${
                  energy < minEnergy + 20 ? 'bg-[#EF4444]' : 'bg-[#F5A623]'
                }`}
                style={{ width: `${energyPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#E2E8F0]"
                style={{ left: `${minEnergyPct}%` }}
                title={`Ayrılış alt sınırı: ${minEnergy}`}
              />
            </div>
          </div>

          {/* O2 RESERVE */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-[#94A3B8]">
                O2 RESERVE:{' '}
                <strong className="text-[#E2E8F0]">{oxygen}</strong>
                {previewOxygen < 0 && (
                  <span className="ml-1 text-[#EF4444]">({previewOxygen})</span>
                )}
                <span className="text-[#64748B]"> / MIN {minOxygen}</span>
              </span>
              <span
                className={`font-semibold ${
                  oxyRate > 1 ? 'text-[#EF4444]' : 'text-[#10B981]'
                }`}
              >
                [RATE: -{oxyRate}.0 U/MIN]
              </span>
            </div>
            <div className="relative h-1.5 w-full bg-[#0A0C0F] ring-1 ring-[#262B34]">
              <div
                className={`h-full transition-all duration-300 ${
                  oxygen < minOxygen + 50
                    ? 'bg-[#EF4444]'
                    : oxyRate > 1
                      ? 'bg-[#F5A623]'
                      : 'bg-[#10B981]'
                }`}
                style={{ width: `${oxygenPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#E2E8F0]"
                style={{ left: `${minOxygenPct}%` }}
                title={`Ayrılış alt sınırı: ${minOxygen}`}
              />
            </div>
          </div>

          {/* CAPSULE RETURN TRANSIT */}
          <div className="flex flex-col justify-between gap-1 border-t border-[#262B34] pt-1.5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-3">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-[#94A3B8]">
                CAPSULE RETURN:{' '}
                <strong className="text-[#0D9488]">
                  {state.mission.return_duration_min} MIN TRANSIT
                </strong>
              </span>
              <span className="text-[#64748B]">
                ELAPSED: <strong className="text-[#E2E8F0]">{state.mission.elapsed_min}m</strong> / 360m
              </span>
            </div>
            <div className="relative h-1.5 w-full bg-[#0A0C0F] ring-1 ring-[#262B34]">
              <div
                className="h-full bg-[#0D9488] transition-all duration-300"
                style={{ width: `${Math.min(100, elapsedRatio * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
