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
  // Quadratic Bezier M 24 34 Q 150 4 276 34
  const t = state.mission.departed ? 1 : elapsedRatio * 0.72;
  const dotX = (1 - t) * (1 - t) * 24 + 2 * (1 - t) * t * 150 + t * t * 276;
  const dotY = (1 - t) * (1 - t) * 34 + 2 * (1 - t) * t * 4 + t * t * 34;

  const previewEnergy = previewDeltas?.energy ?? 0;
  const previewOxygen = previewDeltas?.oxygen ?? 0;
  const previewDuration = previewDeltas?.duration_min ?? 0;

  return (
    <header className="sticky top-0 z-30 border-b border-[#1E242B] bg-[#F9F8F4]/95 backdrop-blur-sm">
      {/* Üst Satır: Görev Arması + Cobalt Blueprint Yörünge Yayı + Tactile Reset */}
      <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-4 px-4 py-2.5">
        {/* Sol: Mission Crest & Zamanlama */}
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#1E242B] bg-[#EAE6DC]"
            aria-hidden="true"
          >
            <svg viewBox="0 0 32 32" className="h-6 w-6">
              <circle cx="16" cy="16" r="11" fill="none" stroke="#1E242B" strokeWidth="1.2" />
              <ellipse
                cx="16"
                cy="16"
                rx="13"
                ry="5"
                transform="rotate(-24 16 16)"
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="1.4"
                strokeDasharray="3 2"
              />
              <polygon points="16,6 19,16 16,22 13,16" fill="#1E242B" />
              <circle cx="16" cy="16" r="2" fill="#15803D" />
            </svg>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="border border-[#1E242B] bg-[#EAE6DC] px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-widest text-[#1E242B]">
                NASA-BP // NAV-01
              </span>
              <h1 className="font-display text-sm font-bold tracking-tight text-[#1E242B] sm:text-base">
                AURORA-26 // OPERATION HOMECOMING
              </h1>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs text-[#525866]">
              <span>
                24 DEC 2026 // <strong className="text-[#1E242B]">{simClock}</strong>
              </span>
              <span className="text-[#1E242B]/30">|</span>
              <span>
                TIME REMAINING:{' '}
                <strong
                  className={
                    remainingMin <= 60 ? 'text-[#EA580C]' : 'text-[#1D4ED8]'
                  }
                >
                  {remainingMin} MIN
                </strong>
                {previewDuration > 0 && (
                  <span className="ml-1 text-[#EA580C]">(+{previewDuration}m)</span>
                )}
                <span className="ml-1.5 text-[#525866]">// 06:00 UTC ARRIVAL</span>
              </span>
            </div>
          </div>
        </div>

        {/* Orta: Cobalt Blueprint SVG Orbital Homecoming Trajectory */}
        <div className="hidden min-w-[300px] max-w-[360px] flex-1 flex-col items-center lg:flex">
          <div className="flex w-full items-center justify-between font-mono text-[10px] font-semibold tracking-widest text-[#525866]">
            <span>ORBITAL HOMECOMING TRAJECTORY</span>
            <span className="text-[#1D4ED8]">DEC +89° // POLARIS</span>
          </div>
          <svg
            viewBox="0 0 300 44"
            className="mt-0.5 h-10 w-full overflow-visible"
            role="img"
            aria-label="Aurora-26 Dünya dönüş yörüngesi — Hedef 25 Aralık 06:00 UTC"
          >
            {/* Precision celestial crosshair */}
            <g stroke="#1D4ED8" strokeWidth="0.9" opacity="0.65">
              <line x1="150" y1="1" x2="150" y2="9" />
              <line x1="146" y1="5" x2="154" y2="5" />
            </g>
            {/* Dashed Cobalt Blueprint trajectory arc */}
            <path
              d="M 24 34 Q 150 4 276 34"
              fill="none"
              stroke="#1E242B"
              strokeWidth="0.8"
              opacity="0.2"
            />
            <path
              d="M 24 34 Q 150 4 276 34"
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
            {/* Aurora-26 station marker */}
            <rect x="20" y="28" width="8" height="8" fill="#F9F8F4" stroke="#1E242B" strokeWidth="1.5" />
            <text x="6" y="43" fill="#525866" fontSize="8" fontFamily="JetBrains Mono, monospace">
              AURORA-26
            </text>
            {/* Earth Arrival marker */}
            <circle cx="276" cy="34" r="5" fill="#15803D" fillOpacity="0.18" stroke="#15803D" strokeWidth="1.5" />
            <circle cx="276" cy="34" r="2" fill="#15803D" />
            <text x="172" y="43" fill="#15803D" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              EARTH ARRIVAL // 25 DEC 06:00
            </text>
            {/* Active transit dot */}
            <circle cx={dotX} cy={dotY} r="3.5" fill="#1D4ED8" />
            <circle cx={dotX} cy={dotY} r="6" fill="none" stroke="#1D4ED8" strokeWidth="1" opacity="0.5" />
          </svg>
        </div>

        {/* Sağ: Tactile Blueprint Kontrol Butonları */}
        <div className="flex items-center gap-2">
          {canUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1.5 border border-[#1E242B] bg-[#F9F8F4] px-3 py-2 font-mono text-xs font-bold tracking-wider text-[#1E242B] transition hover:bg-[#EAE6DC]"
              title="Son uygulanan komutu geri al"
            >
              <Undo2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>[ UNDO ]</span>
            </button>
          )}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 border border-[#1E242B] bg-[#1E242B] px-3.5 py-2 font-mono text-xs font-bold tracking-wider text-[#F9F8F4] transition hover:bg-[#1D4ED8] hover:border-[#1D4ED8]"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>[ RESET MISSION PROTOCOL ]</span>
          </button>
        </div>
      </div>

      {/* Alt Şerit: Monospace Kaynak Telemetri Barları */}
      <div className="border-t border-[#1E242B] bg-[#EAE6DC]">
        <div className="mx-auto grid max-w-[1480px] gap-3 px-4 py-2 sm:grid-cols-3">
          {/* BUS POWER */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-[#525866]">
                BUS POWER:{' '}
                <strong className="text-[#1E242B]">{energy}</strong>
                {previewEnergy < 0 && (
                  <span className="ml-1 font-bold text-[#EA580C]">({previewEnergy})</span>
                )}
                <span className="text-[#525866]"> / MIN {minEnergy}</span>
              </span>
              <span
                className={`font-bold ${
                  powerNominal ? 'text-[#15803D]' : 'text-[#EA580C]'
                }`}
              >
                [SYS: {powerNominal ? 'NOMINAL' : 'FAULTED'}]
              </span>
            </div>
            <div className="relative h-2 w-full border border-[#1E242B] bg-[#F9F8F4]">
              <div
                className={`h-full transition-all duration-300 ${
                  energy < minEnergy + 20 ? 'bg-[#EA580C]' : 'bg-[#1D4ED8]'
                }`}
                style={{ width: `${energyPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#1E242B]"
                style={{ left: `${minEnergyPct}%` }}
                title={`Ayrılış alt sınırı: ${minEnergy}`}
              />
            </div>
          </div>

          {/* O2 RESERVE */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-[#525866]">
                O2 RESERVE:{' '}
                <strong className="text-[#1E242B]">{oxygen}</strong>
                {previewOxygen < 0 && (
                  <span className="ml-1 font-bold text-[#EA580C]">({previewOxygen})</span>
                )}
                <span className="text-[#525866]"> / MIN {minOxygen}</span>
              </span>
              <span
                className={`font-bold ${
                  oxyRate > 1 ? 'text-[#EA580C]' : 'text-[#15803D]'
                }`}
              >
                [RATE: -{oxyRate}.0 U/MIN]
              </span>
            </div>
            <div className="relative h-2 w-full border border-[#1E242B] bg-[#F9F8F4]">
              <div
                className={`h-full transition-all duration-300 ${
                  oxygen < minOxygen + 50
                    ? 'bg-[#EA580C]'
                    : oxyRate > 1
                      ? 'bg-[#EA580C]'
                      : 'bg-[#15803D]'
                }`}
                style={{ width: `${oxygenPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#1E242B]"
                style={{ left: `${minOxygenPct}%` }}
                title={`Ayrılış alt sınırı: ${minOxygen}`}
              />
            </div>
          </div>

          {/* TRANSIT */}
          <div className="flex flex-col justify-between gap-1 border-t border-[#1E242B]/20 pt-1.5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-3">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-[#525866]">
                TRANSIT:{' '}
                <strong className="text-[#1D4ED8]">
                  {state.mission.return_duration_min} MIN
                </strong>
              </span>
              <span className="text-[#525866]">
                ELAPSED: <strong className="text-[#1E242B]">{state.mission.elapsed_min}m</strong> / 360m
              </span>
            </div>
            <div className="relative h-2 w-full border border-[#1E242B] bg-[#F9F8F4]">
              <div
                className="h-full bg-[#15803D] transition-all duration-300"
                style={{ width: `${Math.min(100, elapsedRatio * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
