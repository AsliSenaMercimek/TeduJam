import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  PlusCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getNovaBriefing } from '../engine/novaHints.js';

/**
 * Yerel NOVA Yapay Zekâ Çekirdeği Paneli (API anahtarsız, açıklanabilir).
 *
 * - Hazır nova_01..03 mesajlarını bağlamsal olarak gösterir.
 * - 3 kademeli öneri sunar: (1) İpucu → (2) Neden → (3) Önerilen Komut.
 * - Oksijen tehlikesi / kilitlenme uyarısını yüksek okunabilirlikle vurgular.
 * - Hiçbir komutu otomatik uygulamaz; "Kuyruğa Ekle" butonu kullanıcı onayıdır.
 */
export default function NovaPanel({
  state,
  briefing: briefingProp = null,
  onAddToQueue,
  onSelectModule,
}) {
  const [showReason, setShowReason] = useState(true);
  const [showCommand, setShowCommand] = useState(true);

  const briefing = useMemo(() => {
    if (briefingProp) return briefingProp;
    if (!state) return null;
    return getNovaBriefing(state);
  }, [state, briefingProp]);

  if (!briefing) return null;

  const { status, oxygenWarning, alertTR, contextualMessages, tiers } = briefing;
  const rec = tiers?.recommendedCommand ?? null;

  return (
    <section
      aria-label="NOVA Yerel AI Asistan Paneli"
      className="rounded-xl border border-space-700 bg-space-900 p-4 text-frost-50"
    >
      {/* Üst Başlık */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-space-700/80 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-aurora-emerald/50 bg-aurora-emerald/15 text-aurora-emerald">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-frost-50">
              NOVA · Görev Danışmanı
            </h2>
            <p className="text-sm text-frost-400">
              Yerel kurallı analiz · Karar tamamen sizde
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-aurora-emerald/40 bg-space-950 px-2.5 py-0.5 text-sm font-medium text-aurora-emerald">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Onaylı Mod
        </span>
      </div>

      {/* Oksijen Tehlikesi / Kilitlenme Uyarısı (Her zaman yüksek okunabilirlik) */}
      {(oxygenWarning || status === 'unwinnable') && alertTR && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2.5 rounded-lg border-2 border-status-critical bg-status-critical/20 p-3 text-sm font-semibold text-white"
        >
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-status-critical"
            aria-hidden="true"
          />
          <div>
            <p className="font-bold uppercase tracking-wide text-red-200">
              {status === 'unwinnable'
                ? '⛔ Görev Kilitlenme Uyarısı'
                : '⚠️ Oksijen Marjı Uyarısı'}
            </p>
            <p className="mt-0.5 font-normal text-frost-50">{alertTR}</p>
          </div>
        </div>
      )}

      {/* 3 Kademeli Açıklanabilir Öneri */}
      <div className="mt-3 space-y-2.5">
        {/* Kademe 1: İpucu */}
        <div className="rounded-lg border border-space-700 bg-space-950/75 p-3">
          <p className="flex items-center gap-1.5 text-sm font-bold text-aurora-gold">
            <Lightbulb className="h-4 w-4" aria-hidden="true" />
            1. İpucu
          </p>
          <p className="mt-1 text-sm text-frost-50">{tiers.hint}</p>
        </div>

        {/* Kademe 2: Neden? */}
        <div className="rounded-lg border border-space-700 bg-space-950/75">
          <button
            type="button"
            onClick={() => setShowReason((prev) => !prev)}
            aria-expanded={showReason}
            className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-bold text-frost-200 hover:text-frost-50"
          >
            <span>2. Neden Bu Öncelik?</span>
            {showReason ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          {showReason && (
            <p className="border-t border-space-800 px-3 py-2.5 text-sm text-frost-200">
              {tiers.reason}
            </p>
          )}
        </div>

        {/* Kademe 3: Önerilen Komut (Kullanıcı Onaylı Kuyruğa Ekle) */}
        {rec && (
          <div className="rounded-lg border border-aurora-emerald/50 bg-space-950/90">
            <button
              type="button"
              onClick={() => setShowCommand((prev) => !prev)}
              aria-expanded={showCommand}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-bold text-aurora-emerald"
            >
              <span className="flex items-center gap-1.5">
                <Bot className="h-4 w-4" aria-hidden="true" />
                3. Önerilen Komut
              </span>
              {showCommand ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {showCommand && (
              <div className="border-t border-space-800 px-3 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="inline-block rounded bg-aurora-gold/20 px-2 py-0.5 font-mono text-sm font-bold text-aurora-gold">
                      {rec.bot_name}
                    </span>
                    <span className="ml-2 text-sm font-semibold text-frost-50">
                      {rec.action_name}
                    </span>
                  </div>
                  {onSelectModule && (
                    <button
                      type="button"
                      onClick={() => onSelectModule(rec.module_id)}
                      className="text-sm font-medium text-aurora-emerald underline-offset-2 hover:underline"
                    >
                      Modülü gör ({rec.module_id})
                    </button>
                  )}
                </div>

                <p className="mt-2 font-mono text-sm text-frost-200">
                  +{rec.duration_min} dk · −{rec.energy_cost} Enerji · −
                  {rec.oxygen_cost} O₂ · −{rec.battery_cost} Pil
                </p>

                <button
                  type="button"
                  onClick={() => onAddToQueue?.(rec.bot_id, rec.action_id)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-aurora-emerald px-3.5 py-2 text-sm font-bold text-space-950 transition hover:brightness-110"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  Kuyruğa Ekle (Onaylıyorum)
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bağlamsal Hazır NOVA Mesajları (nova_01..03) */}
      {contextualMessages && contextualMessages.length > 0 && (
        <div className="mt-4 border-t border-space-700/80 pt-3">
          <h3 className="mb-2 text-sm font-semibold text-frost-400">
            İstasyon Bültenleri (NOVA Çekirdeği)
          </h3>
          <ul className="space-y-2 text-sm">
            {contextualMessages.map((msg) => (
              <li
                key={msg.id}
                className={`rounded-lg border px-3 py-2 ${
                  msg.active
                    ? 'border-aurora-gold/60 bg-aurora-gold/10 text-frost-50'
                    : 'border-space-800 bg-space-950/50 text-frost-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold uppercase">
                    {msg.id}
                  </span>
                  {msg.active && (
                    <span className="rounded bg-aurora-gold/25 px-2 py-0.5 text-sm font-bold text-aurora-gold">
                      Güncel
                    </span>
                  )}
                </div>
                <p className="mt-1">{msg.message}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
