import React, { useMemo } from 'react';
import { Activity, Clock } from 'lucide-react';

const STATUS_META = {
  critical: {
    code: '[CRITICAL]',
    badgeClass: 'border-[#EA580C] bg-[#EA580C]/15 text-[#EA580C]',
    barClass: 'bg-[#EA580C]',
    stroke: '#EA580C',
  },
  blocked: {
    code: '[LOCKED]',
    badgeClass: 'border-[#EA580C] bg-[#F9F8F4] text-[#EA580C]',
    barClass: 'bg-[#EA580C]',
    stroke: '#EA580C',
  },
  degraded: {
    code: '[DEGRADED]',
    badgeClass: 'border-[#B45309] bg-[#F9F8F4] text-[#B45309]',
    barClass: 'bg-[#B45309]',
    stroke: '#B45309',
  },
  nominal: {
    code: '[NOMINAL]',
    badgeClass: 'border-[#15803D] bg-[#15803D] text-[#F9F8F4]',
    barClass: 'bg-[#15803D]',
    stroke: '#15803D',
  },
};

const METRIC_LABELS_TR = {
  bus_voltage: 'BUS VOLTAGE',
  co2_index: 'CO2 INDEX',
  alignment_error: 'ALIGN DRIFT',
  release_ready: 'DOCK LOCK',
  signal_quality: 'SIGNAL LINK',
  temperature: 'CABIN TEMP',
};

function formatReading(value, unit) {
  if (unit === 'boolean_01') {
    return Number(value) === 1 ? 'OPEN (1)' : 'LOCKED (0)';
  }
  return `${value} ${unit}`;
}

function formatClockUTC(isoString) {
  if (!isoString || typeof isoString !== 'string') return '--:--';
  return isoString.slice(11, 16);
}

export default function ModulePanel({
  state,
  selectedModuleId,
  onSelectModule,
}) {
  const modules = state?.modules ?? [];
  const selectedModule =
    modules.find((m) => m.id === selectedModuleId) ?? modules[0] ?? null;

  const moduleTelemetry = useMemo(() => {
    if (!state?.telemetry || !selectedModule) return [];
    return state.telemetry
      .filter((t) => t.module_id === selectedModule.id)
      .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  }, [state?.telemetry, selectedModule]);

  const sortedLogs = useMemo(() => {
    if (!state?.event_logs) return [];
    return [...state.event_logs].sort(
      (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp)
    );
  }, [state?.event_logs]);

  if (!selectedModule) return null;

  const meta = STATUS_META[selectedModule.status] ?? STATUS_META.nominal;
  const metricLabel =
    METRIC_LABELS_TR[selectedModule.metric] ?? selectedModule.metric;

  const chartW = 320;
  const chartH = 136;
  const pad = { top: 16, right: 16, bottom: 26, left: 36 };
  const plotW = chartW - pad.left - pad.right;
  const plotH = chartH - pad.top - pad.bottom;

  const values = moduleTelemetry.map((p) => Number(p.value));
  const nominalVal = Number(selectedModule.nominal_reading);
  const allVals = [...values, nominalVal];
  let minVal = Math.min(...allVals);
  let maxVal = Math.max(...allVals);
  if (minVal === maxVal) {
    minVal -= 1;
    maxVal += 1;
  } else {
    const margin = (maxVal - minVal) * 0.14;
    minVal = Math.max(0, minVal - margin);
    maxVal += margin;
  }

  const getX = (idx) => {
    if (moduleTelemetry.length <= 1) return pad.left + plotW / 2;
    return pad.left + (idx / (moduleTelemetry.length - 1)) * plotW;
  };
  const getY = (val) => {
    const ratio = (val - minVal) / (maxVal - minVal);
    return pad.top + plotH - ratio * plotH;
  };

  const polylinePoints = moduleTelemetry
    .map((p, idx) => `${getX(idx).toFixed(1)},${getY(Number(p.value)).toFixed(1)}`)
    .join(' ');
  const nominalY = getY(nominalVal);
  const earliestLogId = sortedLogs[0]?.id;

  return (
    <section
      aria-label="Modül Teşhis ve Sensör Paneli"
      className="bp-panel p-4 text-[#1E242B]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#1E242B] pb-2.5">
        <div>
          <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-widest text-[#525866]">
            <Activity className="h-3.5 w-3.5 text-[#1D4ED8]" strokeWidth={1.5} aria-hidden="true" />
            [DIA-04] // SYS-{selectedModule.id.toUpperCase()} TELEMETRY
          </span>
          <h2 className="mt-0.5 font-display text-base font-bold tracking-tight text-[#1E242B]">
            {selectedModule.name}
          </h2>
        </div>

        <span
          className={`border px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider ${meta.badgeClass}`}
        >
          {meta.code}
        </span>
      </div>

      <div className="mt-3 space-y-2.5 font-mono">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-[#525866]">INTEGRITY</span>
            <span className="font-bold text-[#1E242B]">
              {selectedModule.health_percent}%
            </span>
          </div>
          <div
            className="h-2 w-full border border-[#1E242B] bg-[#F9F8F4]"
            role="progressbar"
            aria-valuenow={selectedModule.health_percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${selectedModule.name} sağlık yüzdesi`}
          >
            <div
              className={`h-full transition-all duration-300 ${meta.barClass}`}
              style={{ width: `${selectedModule.health_percent}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="border border-[#1E242B] bg-[#F9F8F4] px-2.5 py-2">
            <span className="block text-[10px] text-[#525866]">
              CURRENT ({metricLabel})
            </span>
            <strong className="text-sm text-[#1E242B]">
              {formatReading(selectedModule.reading, selectedModule.unit)}
            </strong>
          </div>
          <div className="border border-[#1E242B] bg-[#F9F8F4] px-2.5 py-2">
            <span className="block text-[10px] text-[#525866]">NOMINAL TARGET</span>
            <strong className="text-sm text-[#15803D]">
              {formatReading(selectedModule.nominal_reading, selectedModule.unit)}
            </strong>
          </div>
        </div>
      </div>

      {/* 6 Noktalı Blueprint SVG Sensör Grafiği */}
      <div className="mt-3 border border-[#1E242B] bg-[#F9F8F4] p-2.5">
        <div className="mb-1 flex items-center justify-between font-mono text-[10px] font-bold tracking-wider text-[#525866]">
          <span>SENSOR PLOT (21:35–22:00 UTC)</span>
          <span className="text-[#15803D]">--- TARGET: {selectedModule.nominal_reading}</span>
        </div>

        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          className="h-32 w-full overflow-visible"
          role="img"
          aria-label={`${selectedModule.name} 21:35 ile 22:00 arası 6 noktalı sensör grafiği`}
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = pad.top + plotH * ratio;
            const labelVal = maxVal - (maxVal - minVal) * ratio;
            return (
              <g key={ratio}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={chartW - pad.right}
                  y2={y}
                  stroke="#1E242B"
                  strokeOpacity="0.15"
                  strokeDasharray="2 3"
                  strokeWidth="1"
                />
                <text
                  x={pad.left - 5}
                  y={y + 3}
                  textAnchor="end"
                  fill="#525866"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {Number.isInteger(labelVal) ? labelVal : labelVal.toFixed(1)}
                </text>
              </g>
            );
          })}

          <line
            x1={pad.left}
            y1={nominalY}
            x2={chartW - pad.right}
            y2={nominalY}
            stroke="#15803D"
            strokeDasharray="4 3"
            strokeWidth="1.4"
          />

          {moduleTelemetry.length > 1 && (
            <polyline
              fill="none"
              stroke={meta.stroke}
              strokeWidth="2"
              strokeLinejoin="miter"
              points={polylinePoints}
            />
          )}

          {moduleTelemetry.map((point, idx) => {
            const cx = getX(idx);
            const cy = getY(Number(point.value));
            return (
              <g key={point.id}>
                <rect
                  x={cx - 3}
                  y={cy - 3}
                  width="6"
                  height="6"
                  fill="#F9F8F4"
                  stroke={meta.stroke}
                  strokeWidth="1.8"
                />
                <text
                  x={cx}
                  y={chartH - 6}
                  textAnchor="middle"
                  fill="#525866"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {formatClockUTC(point.timestamp)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Olay Kayıtları */}
      <div className="mt-3">
        <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] font-bold tracking-widest text-[#525866]">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3 text-[#1D4ED8]" strokeWidth={1.5} aria-hidden="true" />
            EVENT LOGS (CHRONOLOGICAL)
          </span>
          <span className="text-[#EA580C]">ROOT CAUSE: 21:40 PWR</span>
        </div>

        <ol className="max-h-48 divide-y divide-[#1E242B]/20 overflow-y-auto border border-[#1E242B] bg-[#F9F8F4]">
          {sortedLogs.map((log) => {
            const isRootCause = log.id === earliestLogId && log.module_id === 'power';
            const isCurrentModule = log.module_id === selectedModule.id;

            return (
              <li key={log.id}>
                <button
                  type="button"
                  onClick={() => onSelectModule?.(log.module_id)}
                  className={`w-full px-3 py-2 text-left font-mono text-xs transition ${
                    isCurrentModule
                      ? 'bg-[#EAE6DC] text-[#1E242B]'
                      : 'text-[#525866] hover:bg-[#F4F2EC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold text-[#1E242B]">
                      {formatClockUTC(log.timestamp)} UTC // {log.module_id.toUpperCase()}
                    </span>
                    <span
                      className={
                        isRootCause || log.severity === 'critical'
                          ? 'font-bold text-[#EA580C]'
                          : log.severity === 'warning'
                            ? 'font-bold text-[#B45309]'
                            : 'font-bold text-[#1D4ED8]'
                      }
                    >
                      {isRootCause ? '[ROOT CAUSE]' : `[${log.severity.toUpperCase()}]`}
                    </span>
                  </div>
                  <p className="mt-0.5 font-sans text-xs text-[#1E242B]">{log.message}</p>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
