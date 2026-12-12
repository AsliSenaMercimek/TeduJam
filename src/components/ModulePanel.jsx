import React, { useMemo } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
} from 'lucide-react';

const STATUS_META = {
  critical: {
    label: 'KRİTİK',
    icon: AlertOctagon,
    symbol: '⛔',
    badgeClass:
      'border-status-critical bg-status-critical/20 text-frost-50',
    barClass: 'bg-status-critical',
    stroke: '#ff3b4e',
  },
  blocked: {
    label: 'KİLİTLİ',
    icon: Lock,
    symbol: '🔒',
    badgeClass:
      'border-status-blocked bg-status-blocked/20 text-frost-50',
    barClass: 'bg-status-blocked',
    stroke: '#f97316',
  },
  degraded: {
    label: 'ZAYIF',
    icon: AlertTriangle,
    symbol: '⚠️',
    badgeClass:
      'border-status-degraded bg-status-degraded/20 text-frost-50',
    barClass: 'bg-status-degraded',
    stroke: '#eab308',
  },
  nominal: {
    label: 'NOMİNAL',
    icon: CheckCircle2,
    symbol: '✓',
    badgeClass:
      'border-status-nominal bg-status-nominal/20 text-frost-50',
    barClass: 'bg-status-nominal',
    stroke: '#10b981',
  },
};

const METRIC_LABELS_TR = {
  bus_voltage: 'Hat Voltajı',
  co2_index: 'CO₂ İndeksi',
  alignment_error: 'Hizalama Hatası',
  release_ready: 'Ayrılış Kilidi',
  signal_quality: 'Sinyal Kalitesi',
  temperature: 'Kabin Sıcaklığı',
};

function formatReading(value, unit) {
  if (unit === 'boolean_01') {
    return value === 1 ? '1 (Açık / Hazır)' : '0 (Kilitli)';
  }
  if (unit === 'percent') return `%${value}`;
  if (unit === 'C') return `${value} °C`;
  return `${value} ${unit}`;
}

function formatShortUTC(iso) {
  if (!iso || typeof iso !== 'string') return '--:--';
  return iso.slice(11, 16);
}

/**
 * Seçili modülün durum özeti, 6 noktalı SVG sensör grafiği (21:35–22:00 UTC)
 * ve kronolojik event_logs zaman çizelgesi.
 */
export default function ModulePanel({
  state,
  selectedModuleId = 'power',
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

  if (!selectedModule) {
    return null;
  }

  const meta = STATUS_META[selectedModule.status] ?? STATUS_META.nominal;
  const StatusIcon = meta.icon;
  const metricLabel =
    METRIC_LABELS_TR[selectedModule.metric] ?? selectedModule.metric;

  // SVG Grafik koordinat hesabı (harici kütüphane olmadan saf SVG)
  const chartW = 320;
  const chartH = 140;
  const pad = { top: 18, right: 18, bottom: 28, left: 38 };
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

  const pointsStr = moduleTelemetry
    .map((p, idx) => `${getX(idx).toFixed(1)},${getY(Number(p.value)).toFixed(1)}`)
    .join(' ');
  const areaStr =
    moduleTelemetry.length > 0
      ? `${getX(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} ${pointsStr} ${getX(
          moduleTelemetry.length - 1
        ).toFixed(1)},${(pad.top + plotH).toFixed(1)}`
      : '';
  const nominalY = getY(nominalVal);

  const earliestLogId = sortedLogs[0]?.id;

  return (
    <section
      aria-label={`Modül Teşhis Paneli: ${selectedModule.name}`}
      className="rounded-xl border border-space-700 bg-space-900 p-4 text-frost-50"
    >
      {/* Başlık ve Durum Rozeti (salt renge bağlı kalmaz: ikon + metin) */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-space-700/80 pb-3">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wider text-frost-400">
            <Activity className="h-4 w-4 text-aurora-emerald" aria-hidden="true" />
            Modül Teşhis &amp; Telemetri
          </p>
          <h2 className="mt-1 text-lg font-bold text-frost-50">
            {selectedModule.name}
          </h2>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold ${meta.badgeClass}`}
        >
          <StatusIcon className="h-4 w-4" aria-hidden="true" />
          <span>{meta.label}</span>
        </span>
      </div>

      {/* Sağlık çubuğu + Mevcut / Hedef sensör ölçümü */}
      <div className="mt-3 space-y-2.5">
        <div>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="text-frost-200">Modül Sağlığı</span>
            <span className="font-mono font-bold text-frost-50">
              %{selectedModule.health_percent}
            </span>
          </div>
          <div
            className="h-2.5 w-full overflow-hidden rounded-full bg-space-800"
            role="progressbar"
            aria-valuenow={selectedModule.health_percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${selectedModule.name} sağlık yüzdesi`}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
              style={{ width: `${selectedModule.health_percent}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg border border-space-700/80 bg-space-950/70 px-3 py-2">
            <span className="block text-frost-400">Güncel ({metricLabel})</span>
            <strong className="font-mono text-base text-frost-50">
              {formatReading(selectedModule.reading, selectedModule.unit)}
            </strong>
          </div>
          <div className="rounded-lg border border-space-700/80 bg-space-950/70 px-3 py-2">
            <span className="block text-frost-400">Nominal Hedef</span>
            <strong className="font-mono text-base text-status-nominal">
              {formatReading(selectedModule.nominal_reading, selectedModule.unit)}
            </strong>
          </div>
        </div>
      </div>

      {/* 6 Noktalı SVG Sensör Grafiği (21:35 - 22:00 UTC) */}
      <div className="mt-4">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-sm">
          <h3 className="font-semibold text-frost-200">
            Geçmiş Sensör Trendi (21:35–22:00 UTC)
          </h3>
          {selectedModule.status === 'nominal' &&
            selectedModule.id !== 'hab' && (
              <span className="rounded bg-status-nominal/20 px-2 py-0.5 text-sm font-medium text-status-nominal">
                Onarıldı (Nominal)
              </span>
            )}
        </div>

        <div className="w-full overflow-hidden rounded-lg border border-space-700/80 bg-space-950/80 p-2">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="block h-auto w-full"
            role="img"
            aria-label={`${selectedModule.name} 21:35 ile 22:00 UTC arası ${metricLabel} sensör grafiği`}
          >
            {/* Yatay kılavuz çizgileri */}
            {[0, 0.5, 1].map((t) => {
              const y = pad.top + t * plotH;
              const val = maxVal - t * (maxVal - minVal);
              return (
                <g key={t}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={chartW - pad.right}
                    y2={y}
                    stroke="#1e2f54"
                    strokeWidth="1"
                  />
                  <text
                    x={pad.left - 6}
                    y={y + 4}
                    textAnchor="end"
                    fill="#cbd6ea"
                    fontSize="11"
                    fontFamily="ui-monospace, monospace"
                  >
                    {Number.isInteger(val) ? val : val.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Nominal hedef çizgisi */}
            <line
              x1={pad.left}
              y1={nominalY}
              x2={chartW - pad.right}
              y2={nominalY}
              stroke="#10b981"
              strokeWidth="1.25"
              strokeDasharray="4 4"
            />
            <text
              x={chartW - pad.right}
              y={Math.max(12, nominalY - 4)}
              textAnchor="end"
              fill="#10b981"
              fontSize="10.5"
              fontWeight="600"
            >
              Hedef: {nominalVal}
            </text>

            {/* Alan dolgusu + çizgi */}
            {areaStr && (
              <polygon
                points={areaStr}
                fill={meta.stroke}
                fillOpacity="0.14"
              />
            )}
            {pointsStr && (
              <polyline
                fill="none"
                stroke={meta.stroke}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={pointsStr}
              />
            )}

            {/* 6 veri noktası ve UTC saat etiketleri */}
            {moduleTelemetry.map((pt, idx) => {
              const cx = getX(idx);
              const cy = getY(Number(pt.value));
              return (
                <g key={pt.id}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r="4"
                    fill="#060b18"
                    stroke={meta.stroke}
                    strokeWidth="2.2"
                  >
                    <title>
                      {formatShortUTC(pt.timestamp)} UTC: {pt.value} {pt.unit}
                    </title>
                  </circle>
                  <text
                    x={cx}
                    y={chartH - 8}
                    textAnchor="middle"
                    fill="#cbd6ea"
                    fontSize="10.5"
                    fontFamily="ui-monospace, monospace"
                  >
                    {formatShortUTC(pt.timestamp)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Olay Zaman Çizelgesi (event_logs — 21:40 power kök neden vurgusu) */}
      <div className="mt-4">
        <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-frost-200">
          <Clock className="h-4 w-4 text-aurora-gold" aria-hidden="true" />
          Sistem Olay Kayıtları (Kronolojik)
        </h3>
        <ol className="space-y-2 text-sm">
          {sortedLogs.map((log) => {
            const isSelectedLog = log.module_id === selectedModule.id;
            const isRootCause = log.id === earliestLogId && log.module_id === 'power';
            const sevClass =
              log.severity === 'critical'
                ? 'border-status-critical/70 bg-status-critical/10'
                : log.severity === 'warning'
                  ? 'border-status-degraded/60 bg-status-degraded/10'
                  : 'border-space-700 bg-space-950/60';

            return (
              <li key={log.id}>
                <button
                  type="button"
                  onClick={() => onSelectModule?.(log.module_id)}
                  className={`w-full rounded-lg border px-3 py-2 text-left transition ${sevClass} ${
                    isSelectedLog
                      ? 'ring-2 ring-aurora-gold/80'
                      : 'hover:border-frost-400/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-frost-50">
                      {formatShortUTC(log.timestamp)} UTC ·{' '}
                      <span className="uppercase">{log.module_id}</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isRootCause && (
                        <span className="rounded bg-status-critical px-2 py-0.5 text-sm font-bold text-white">
                          İlk Olay · Kök Neden
                        </span>
                      )}
                      {log.severity === 'critical' && !isRootCause && (
                        <span className="font-semibold text-status-critical">
                          ⛔ Kritik
                        </span>
                      )}
                      {log.severity === 'warning' && (
                        <span className="font-semibold text-status-degraded">
                          ⚠️ Uyarı
                        </span>
                      )}
                      {log.severity === 'info' && (
                        <span className="font-semibold text-status-nominal">
                          ✓ Bilgi
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-frost-200">{log.message}</p>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
