import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  Terminal,
} from 'lucide-react';
import { getNovaBriefing } from '../engine/novaHints.js';

/**
 * Yerel NOVA Yapay Zekâ Çekirdeği Paneli (API anahtarsız, açıklanabilir).
 * Hiçbir komutu otomatik uygulamaz; "Kuyruğa Ekle" butonu kullanıcı onayıdır.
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
      className="tac-panel p-4 text-[#E2E8F0]"
    >
      {/* Üst Başlık */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262B34] pb-2.5">
        <div>
          <span className="block font-mono text-[10px] tracking-widest text-[#64748B]">
            [NVA-04] // LOCAL ADVISORY CORE
          </span>
          <h2 className="flex items-center gap-1.5 font-mono text-xs font-bold tracking-wider text-[#E2E8F0]">
            <Terminal className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
            NOVA // TACTICAL ADVISORY TERMINAL
          </h2>
        </div>

        <span
          className={`border px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider ${
            status === 'unwinnable'
              ? 'border-[#EF4444] bg-[#EF4444]/15 text-[#EF4444]'
              : status === 'ready_to_launch' || status === 'departed'
                ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                : oxygenWarning
                  ? 'border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]'
                  : 'border-[#0D9488] bg-[#0D9488]/15 text-[#0D9488]'
          }`}
        >
          {status === 'unwinnable'
            ? 'LOCKOUT'
            : status === 'ready_to_launch'
              ? 'LAUNCH RDY'
              : status === 'departed'
                ? 'COMPLETE'
                : oxygenWarning
                  ? 'O2 WARNING'
                  : 'ADVISORY'}
        </span>
      </div>

      {/* Oksijen / Kilitlenme Uyarısı */}
      {alertTR && (
        <div
          role="alert"
          className={`mt-3 flex items-start gap-2 border p-2.5 font-mono text-xs ${
            status === 'unwinnable'
              ? 'border-[#EF4444] bg-[#EF4444]/15 text-[#E2E8F0]'
              : 'border-[#F5A623] bg-[#F5A623]/15 text-[#E2E8F0]'
          }`}
        >
          <AlertTriangle
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              status === 'unwinnable' ? 'text-[#EF4444]' : 'text-[#F5A623]'
            }`}
            aria-hidden="true"
          />
          <span>{alertTR}</span>
        </div>
      )}

      {/* 3 Kademeli Öneri */}
      <div className="mt-3 space-y-2">
        <div className="border border-[#262B34] bg-[#0A0C0F] p-3">
          <span className="font-mono text-[10px] font-bold tracking-widest text-[#F5A623]">
            TIER 01 // HINT
          </span>
          <p className="mt-1 text-sm text-[#E2E8F0]">{tiers?.hint}</p>
        </div>

        <div className="border border-[#262B34] bg-[#0A0C0F]">
          <button
            type="button"
            onClick={() => setShowReason((prev) => !prev)}
            aria-expanded={showReason}
            className="flex w-full items-center justify-between px-3 py-2 text-left font-mono text-[11px] font-semibold tracking-wider text-[#94A3B8] hover:text-[#E2E8F0]"
          >
            <span>TIER 02 // RATIONALE</span>
            {showReason ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          {showReason && (
            <p className="border-t border-[#262B34] px-3 py-2 text-xs leading-relaxed text-[#CBD5E1]">
              {tiers?.reason}
            </p>
          )}
        </div>

        {rec && (
          <div className="border border-[#0D9488]/60 bg-[#0A0C0F]">
            <button
              type="button"
              onClick={() => setShowCommand((prev) => !prev)}
              aria-expanded={showCommand}
              className="flex w-full items-center justify-between px-3 py-2 text-left font-mono text-[11px] font-bold tracking-wider text-[#0D9488]"
            >
              <span>TIER 03 // RECOMMENDED VECTOR</span>
              {showCommand ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            {showCommand && (
              <div className="border-t border-[#262B34] p-3 font-mono text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="border border-[#F5A623]/60 bg-[#F5A623]/10 px-1.5 py-0.5 font-bold text-[#F5A623]">
                      {rec.bot_name}
                    </span>
                    <span className="font-bold text-[#E2E8F0]">{rec.action_name}</span>
                  </div>
                  {onSelectModule && (
                    <button
                      type="button"
                      onClick={() => onSelectModule(rec.module_id)}
                      className="text-[11px] text-[#0D9488] underline-offset-2 hover:underline"
                    >
                      [ INSPECT:{rec.module_id.toUpperCase()} ]
                    </button>
                  )}
                </div>

                <p className="mt-2 text-[11px] text-[#94A3B8]">
                  +{rec.duration_min}m | -{rec.energy_cost}E | -{rec.oxygen_cost}O2 | -{rec.battery_cost}B
                </p>

                <button
                  type="button"
                  onClick={() => onAddToQueue?.(rec.bot_id, rec.action_id)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 border border-[#10B981] bg-[#10B981]/15 px-3 py-2 font-mono text-xs font-bold tracking-wider text-[#10B981] transition hover:bg-[#10B981] hover:text-[#0A0C0F]"
                >
                  <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  [ + APPROVE &amp; ADD TO QUEUE ]
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Hazır NOVA Mesajları */}
      {contextualMessages && contextualMessages.length > 0 && (
        <div className="mt-3 border-t border-[#262B34] pt-3">
          <h3 className="mb-2 font-mono text-[10px] font-bold tracking-widest text-[#64748B]">
            STATION BULLETINS (NOVA_01..03)
          </h3>
          <ul className="divide-y divide-[#262B34] border border-[#262B34] bg-[#0A0C0F] text-xs">
            {contextualMessages.map((msg) => (
              <li
                key={msg.id}
                className={`px-3 py-2 ${
                  msg.active ? 'bg-[#F5A623]/10 text-[#E2E8F0]' : 'text-[#64748B]'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="font-bold uppercase">{msg.id}</span>
                  {msg.active && <span className="text-[#F5A623]">[ ACTIVE ]</span>}
                </div>
                <p className="mt-0.5 leading-snug">{msg.message}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
