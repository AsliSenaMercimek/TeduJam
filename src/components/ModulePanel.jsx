import React, { useMemo } from 'react';
import { Activity, Clock } from 'lucide-react';

const STATUS_META = {
  critical: {
    code: '[CRIT]',
    label: 'CRITICAL',
    badgeClass: 'border-[#EF4444] bg-[#EF4444]/15 text-[#EF4444]',
    barClass: 'bg-[#EF4444]',
    stroke: '#EF4444',
  },
  blocked: {
    code: '[LOCK]',
    label: 'BLOCKED',
    badgeClass: 'border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]',
    barClass: 'bg-[#F5A623]',
    stroke: '#F5A623',
  },
  degraded: {
    code: '[DEGR]',
    label: 'DEGRADED',
    badgeClass: 'border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]',
    barClass: 'bg-[#F5A623]',
    stroke: '#F5A623',
  },
  nominal: {
    code: '[NOM]',
    label: 'NOMINAL',
    badgeClass: 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]',
    barClass: 'bg-[#10B981]',
    stroke: '#10B981',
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
      className="tac-panel p-4 text-[#E2E8F0]"
    >
      {/* Başlık */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#262B34] pb-2.5">
        <div>
          <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-[#64748B]">
            <Activity className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
            [DIA-04] // SYS-{selectedModule.id.toUpperCase()} TELEMETRY
          </span>
          <h2 className="mt-0.5 font-display text-base font-bold text-[#E2E8F0]">
            {selectedModule.name}
          </h2>
        </div>

        <span
          className={`border px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider ${meta.badgeClass}`}
        >
          {meta.code} {meta.label}
        </span>
      </div>

      {/* Sağlık + Mevcut / Hedef */}
      <div className="mt-3 space-y-2.5 font-mono">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-[#64748B]">INTEGRITY</span>
            <span className="font-bold text-[#E2E8F0]">
              {selectedModule.health_percent}%
            </span>
          </div>
          <div
            className="h-1.5 w-full bg-[#0A0C0F] ring-1 ring-[#262B34]"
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
          <div className="border border-[#262B34] bg-[#0A0C0F] px-2.5 py-2">
            <span className="block text-[10px] text-[#64748B]">
              CURRENT ({metricLabel})
            </span>
            <strong className="text-sm text-[#E2E8F0]">
              {formatReading(selectedModule.reading, selectedModule.unit)}
            </strong>
          </div>
          <div className="border border-[#262B34] bg-[#0A0C0F] px-2.5 py-2">
            <span className="block text-[10px] text-[#64748B]">NOMINAL TARGET</span>
            <strong className="text-sm text-[#10B981]">
              {formatReading(selectedModule.nominal_reading, selectedModule.unit)}
            </strong>
          </div>
        </div>
      </div>

      {/* 6 Noktalı SVG Sensör Osiloskop Grafiği */}
      <div className="mt-3 border border-[#262B34] bg-[#0A0C0F] p-2.5">
        <div className="mb-1 flex items-center justify-between font-mono text-[10px] tracking-wider text-[#64748B]">
          <span>SENSOR TREND (21:35–22:00 UTC)</span>
          <span className="text-[#10B981]">--- TARGET: {selectedModule.nominal_reading}</span>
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
                  stroke="#262B34"
                  strokeDasharray="2 3"
                  strokeWidth="1"
                />
                <text
                  x={pad.left - 5}
                  y={y + 3}
                  textAnchor="end"
                  fill="#64748B"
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
            stroke="#10B981"
            strokeDasharray="4 3"
            strokeWidth="1.2"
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
                  fill="#0A0C0F"
                  stroke={meta.stroke}
                  strokeWidth="1.8"
                />
                <text
                  x={cx}
                  y={chartH - 6}
                  textAnchor="middle"
                  fill="#64748B"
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

      {/* Sistem Olay Kayıtları */}
      <div className="mt-3">
        <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] tracking-widest text-[#64748B]">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3 text-[#F5A623]" aria-hidden="true" />
            EVENT LOGS (CHRONOLOGICAL)
          </span>
          <span className="text-[#EF4444]">ROOT CAUSE: 21:40 PWR</span>
        </div>

        <ol className="max-h-48 divide-y divide-[#262B34] overflow-y-auto border border-[#262B34] bg-[#0A0C0F]">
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
                      ? 'bg-[#181C24] text-[#E2E8F0]'
                      : 'text-[#94A3B8] hover:bg-[#12151B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold text-[#E2E8F0]">
                      {formatClockUTC(log.timestamp)} UTC // {log.module_id.toUpperCase()}
                    </span>
                    <span
                      className={
                        isRootCause
                          ? 'font-bold text-[#EF4444]'
                          : log.severity === 'critical'
                            ? 'text-[#EF4444]'
                            : log.severity === 'warning'
                              ? 'text-[#F5A623]'
                              : 'text-[#0D9488]'
                      }
                    >
                      {isRootCause ? '[ROOT CAUSE]' : `[${log.severity.toUpperCase()}]`}
                    </span>
                  </div>
                  <p className="mt-0.5 font-sans text-xs text-[#CBD5E1]">{log.message}</p>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
