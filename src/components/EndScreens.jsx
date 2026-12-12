import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Rocket,
  RotateCcw,
  Sparkles,
  Star,
  Undo2,
  X,
  XCircle,
} from 'lucide-react';
import {
  evaluateMissionScore,
  getStrategyComparison,
} from '../engine/scoring.js';
import { formatSimTimeUTC } from '../engine/simulationEngine.js';

function formatArrivalUTC(state) {
  const iso = state?.mission?.arrival_time;
  if (iso && typeof iso === 'string') {
    const day = iso.slice(8, 10);
    const time = iso.slice(11, 16);
    return `${day} Ara ${time} UTC`;
  }
  const depMs =
    Date.parse(state.meta.as_of) +
    (state.mission.elapsed_min + state.mission.return_duration_min) * 60000;
  const computed = new Date(depMs).toISOString();
  return `${computed.slice(8, 10)} Ara ${computed.slice(11, 16)} UTC`;
}

/**
 * Görev Sonu Ekranları:
 * 1) Zafer (departed === true): 1–3 ⭐ şeffaf puanlama, Hızlı vs Ekonomik karşılaştırma tablosu,
 *    mürettebat aile mesajları ve Tekrar Oyna (Reset).
 * 2) Başarısızlık / Kilitlenme (missionAnalysis.status === 'unwinnable'):
 *    Neden analizi, Son Karara Geri Dön ve Reset aksiyonları.
 */
export default function EndScreens({
  state,
  missionAnalysis = null,
  invalidAttempts = 0,
  canUndo = false,
  onUndo,
  onReset,
}) {
  const isVictory = Boolean(state?.mission?.departed);
  const isUnwinnable = !isVictory && missionAnalysis?.status === 'unwinnable';
  const mode = isVictory ? 'victory' : isUnwinnable ? 'failure' : null;

  // Kullanıcının 3D kalkışı/durumu inceleyebilmesi için geçici küçültme desteği
  const [minimizedMode, setMinimizedMode] = useState(null);

  useEffect(() => {
    setMinimizedMode(null);
  }, [mode, state?.mission?.elapsed_min]);

  // Esc tuşu ile modalı küçült
  useEffect(() => {
    if (!mode || minimizedMode === mode) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMinimizedMode(mode);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, minimizedMode]);

  const score = useMemo(() => {
    if (!isVictory || !state) return null;
    return evaluateMissionScore(state, { invalidAttempts });
  }, [isVictory, state, invalidAttempts]);

  const comparison = useMemo(() => {
    if (!isVictory || !state) return [];
    return getStrategyComparison(state);
  }, [isVictory, state]);

  if (!mode) return null;

  // Küçültüldüyse altta erişilebilir geri açma çubuğu göster
  if (minimizedMode === mode) {
    return (
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-xl border border-aurora-gold/70 bg-space-900/95 px-4 py-2.5 text-sm shadow-2xl backdrop-blur">
        <span className="font-semibold text-frost-50">
          {isVictory
            ? `★ ${score?.stars ?? 1}/3 — Görev Tamamlandı`
            : '⛔ Görev Kilitlendi'}
        </span>
        <button
          type="button"
          onClick={() => setMinimizedMode(null)}
          className="rounded-lg bg-aurora-gold px-3 py-1 text-sm font-bold text-space-950 hover:brightness-110"
        >
          Özeti Aç
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-space-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="endscreen-title"
    >
      <div className="relative max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border-2 border-space-700 bg-space-900 p-5 text-frost-50 shadow-2xl sm:p-6">
        <button
          type="button"
          onClick={() => setMinimizedMode(mode)}
          aria-label="Özeti küçült ve sahneyi incele"
          className="absolute right-4 top-4 rounded-lg border border-space-700 bg-space-800 p-1.5 text-frost-200 hover:border-aurora-gold hover:text-frost-50"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        {isVictory && score ? (
          <div className="space-y-5">
            {/* Zafer Başlığı */}
            <header className="pr-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-aurora-gold/60 bg-aurora-gold/15 px-3 py-1 text-sm font-bold text-aurora-gold">
                <Rocket className="h-4 w-4" aria-hidden="true" />
                OPERATION HOMECOMING BAŞARILI
              </div>
              <h2
                id="endscreen-title"
                className="mt-2 text-2xl font-extrabold text-frost-50"
              >
                Mürettebat Noel Sabahı Dünya’da!
              </h2>
              <p className="mt-1 text-sm text-frost-200">{score.summaryTR}</p>

              {/* Zaman özeti */}
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg border border-space-700 bg-space-950/75 px-3 py-2 text-sm">
                  <span className="block text-frost-400">Kapsül Ayrılışı</span>
                  <strong className="font-mono text-base text-frost-50">
                    {formatSimTimeUTC(state)} ({state.mission.elapsed_min} dk)
                  </strong>
                </div>
                <div className="rounded-lg border border-status-nominal/50 bg-status-nominal/10 px-3 py-2 text-sm">
                  <span className="block text-frost-200">Dünya’ya Varış</span>
                  <strong className="font-mono text-base text-status-nominal">
                    {formatArrivalUTC(state)}
                  </strong>
                </div>
                <div className="rounded-lg border border-space-700 bg-space-950/75 px-3 py-2 text-sm">
                  <span className="block text-frost-400">Seçilen Strateji</span>
                  <strong className="text-sm text-aurora-gold">
                    {score.strategyLabelTR}
                  </strong>
                </div>
              </div>
            </header>

            {/* Şeffaf 1–3 Yıldız Derecelendirmesi */}
            <section
              aria-label="Yıldız Puanlama Kriterleri"
              className="rounded-xl border border-aurora-gold/40 bg-space-950/80 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-frost-50">
                  Görev Derecelendirmesi ({score.stars} / 3 Yıldız)
                </h3>
                <div
                  className="flex items-center gap-1"
                  aria-label={`${score.stars} üzerinden 3 yıldız`}
                >
                  {[1, 2, 3].map((lvl) => (
                    <Star
                      key={lvl}
                      className={`h-6 w-6 ${
                        lvl <= score.stars
                          ? 'fill-aurora-gold text-aurora-gold'
                          : 'text-space-700'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>

              <ul className="mt-3 space-y-2 text-sm">
                {score.criteria.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start gap-2 rounded-lg border border-space-800 bg-space-900/70 px-3 py-2"
                  >
                    {item.passed ? (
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
                    <div>
                      <p className="font-semibold text-frost-50">
                        {item.labelTR}
                      </p>
                      <p className="text-sm text-frost-400">{item.detailTR}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {/* Hızlı (life_fast) vs Ekonomik (life_eco) vs Senin Planın Tablosu */}
            <section aria-label="Strateji Karşılaştırma Tablosu">
              <h3 className="mb-2 text-base font-bold text-frost-50">
                Strateji Karşılaştırması: Hızlı vs Ekonomik
              </h3>
              <div className="overflow-x-auto rounded-xl border border-space-700 bg-space-950/80">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-space-700 bg-space-800/80 text-frost-200">
                      <th className="px-3 py-2.5 font-semibold">Plan</th>
                      <th className="px-3 py-2.5 font-semibold">Süre</th>
                      <th className="px-3 py-2.5 font-semibold">Çıkış</th>
                      <th className="px-3 py-2.5 font-semibold">Enerji</th>
                      <th className="px-3 py-2.5 font-semibold">Oksijen</th>
                      <th className="px-3 py-2.5 font-semibold">
                        Pil (S/P/Sc)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.map((row) => (
                      <tr
                        key={row.id}
                        className={`border-b border-space-800 last:border-b-0 ${
                          row.isCurrent
                            ? 'bg-aurora-gold/15 font-semibold text-frost-50'
                            : 'text-frost-200'
                        }`}
                      >
                        <td className="px-3 py-2.5">
                          <span className="block">{row.labelTR}</span>
                          <span className="block text-sm font-normal text-frost-400">
                            {row.noteTR}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          {row.duration_min} dk
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          {row.departure_utc}
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          {row.energy_left}
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          {row.oxygen_left}
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          {row.batteries}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Mürettebat Aile Mesajları */}
            <section aria-label="Mürettebat Aile Mesajları">
              <h3 className="mb-2 flex items-center gap-1.5 text-base font-bold text-aurora-gold">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Noel Aile Mesajları
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {(state.crew ?? []).map((member) => (
                  <div
                    key={member.id}
                    className="rounded-lg border border-aurora-gold/50 bg-gradient-to-br from-aurora-gold/15 via-space-800 to-space-950 p-3 text-sm"
                  >
                    <p className="font-bold text-frost-50">{member.name}</p>
                    <p className="mt-1 italic text-amber-100">
                      &ldquo;{member.family_message}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Aksiyonlar */}
            <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-space-700 pt-4">
              <button
                type="button"
                onClick={() => setMinimizedMode(mode)}
                className="rounded-lg border border-space-700 bg-space-800 px-4 py-2 text-sm font-semibold text-frost-200 hover:border-frost-400"
              >
                3D Kalkışı İzle
              </button>
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-2 rounded-lg bg-aurora-gold px-5 py-2 text-sm font-bold text-space-950 hover:brightness-110"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Tekrar Oyna (Reset)
              </button>
            </footer>
          </div>
        ) : (
          /* Başarısızlık / Kilitlenme Ekranı */
          <div className="space-y-5">
            <header className="pr-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-status-critical bg-status-critical/20 px-3 py-1 text-sm font-bold text-red-200">
                <AlertOctagon className="h-4 w-4 text-status-critical" aria-hidden="true" />
                GÖREV KİLİTLENDİ · AYRILIŞ MÜMKÜN DEĞİL
              </div>
              <h2
                id="endscreen-title"
                className="mt-2 text-2xl font-extrabold text-frost-50"
              >
                Mevcut Planla Güvenli Kalkışa Ulaşılamıyor
              </h2>
            </header>

            <div
              role="alert"
              className="rounded-xl border-2 border-status-critical bg-status-critical/15 p-4 text-base text-frost-50"
            >
              <p className="font-bold text-red-200">Teşhis Edilen Neden:</p>
              <p className="mt-1">{missionAnalysis?.reasonTR}</p>
            </div>

            <div className="rounded-xl border border-space-700 bg-space-950/80 p-4 text-sm text-frost-200">
              <p className="font-bold text-aurora-gold">
                Strateji İpucu (Oksijen Tuzağı):
              </p>
              <p className="mt-1">
                Yaşam destek modülü (<code>life</code>) arızalıyken her görev
                dakikası <strong>2 birim oksijen</strong> tüketir. Yaşam desteğini
                güç onarımından hemen sonra yapmak tüketimi <strong>1/dk</strong>
                &rsquo;ya düşürür ve 60 birimlik asgari kalkış rezervini güvenceye
                alır. Ayrıca <code>comms_fix</code> ayrılış için zorunlu değildir.
              </p>
            </div>

            <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-space-700 pt-4">
              <button
                type="button"
                onClick={() => setMinimizedMode(mode)}
                className="rounded-lg border border-space-700 bg-space-800 px-4 py-2 text-sm font-semibold text-frost-200 hover:border-frost-400"
              >
                Durumu İncele
              </button>
              {canUndo && onUndo && (
                <button
                  type="button"
                  onClick={onUndo}
                  className="inline-flex items-center gap-2 rounded-lg border border-aurora-emerald/60 bg-aurora-emerald/15 px-4 py-2 text-sm font-bold text-aurora-emerald hover:bg-aurora-emerald/25"
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                  Son Karara Geri Dön
                </button>
              )}
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-2 rounded-lg bg-aurora-gold px-5 py-2 text-sm font-bold text-space-950 hover:brightness-110"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Planı Tekrar Dene (Reset)
              </button>
            </footer>
          </div>
        )}
      </div>
    </div>
  );
}
