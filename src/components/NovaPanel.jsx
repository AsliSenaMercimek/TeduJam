import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  Terminal,
} from 'lucide-react';
import { getNovaBriefing } from '../engine/novaHints.js';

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
      className="bp-panel p-4 text-[#1E242B]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E242B] pb-2.5">
        <div>
          <span className="block font-mono text-[10px] font-bold tracking-widest text-[#525866]">
            [NVA-04] // LOCAL ADVISORY CORE
          </span>
          <h2 className="flex items-center gap-1.5 font-display text-sm font-bold tracking-tight text-[#1E242B]">
            <Terminal className="h-3.5 w-3.5 text-[#1D4ED8]" strokeWidth={1.5} aria-hidden="true" />
            NOVA // TACTICAL ADVISORY
          </h2>
        </div>

        <span
          className={`border px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider ${
            status === 'unwinnable' || oxygenWarning
              ? 'border-[#EA580C] bg-[#EA580C]/15 text-[#EA580C]'
              : status === 'ready_to_launch' || status === 'departed'
                ? 'border-[#15803D] bg-[#15803D] text-[#F9F8F4]'
                : 'border-[#1D4ED8] bg-[#F9F8F4] text-[#1D4ED8]'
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

      {alertTR && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 border border-[#EA580C] bg-[#EA580C]/10 p-2.5 font-mono text-xs text-[#1E242B]"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>{alertTR}</span>
        </div>
      )}

      <div className="mt-3 space-y-2">
        <div className="border border-[#1E242B] bg-[#F9F8F4] p-3">
          <span className="font-mono text-[10px] font-bold tracking-widest text-[#1D4ED8]">
            TIER 01 // HINT
          </span>
          <p className="mt-1 text-sm text-[#1E242B]">{tiers?.hint}</p>
        </div>

        <div className="border border-[#1E242B] bg-[#F9F8F4]">
          <button
            type="button"
            onClick={() => setShowReason((prev) => !prev)}
            aria-expanded={showReason}
            className="flex w-full items-center justify-between px-3 py-2 text-left font-mono text-[11px] font-bold tracking-wider text-[#525866] hover:text-[#1E242B]"
          >
            <span>TIER 02 // RATIONALE</span>
            {showReason ? (
              <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
          {showReason && (
            <p className="border-t border-[#1E242B]/20 px-3 py-2 text-xs leading-relaxed text-[#334155]">
              {tiers?.reason}
            </p>
          )}
        </div>

        {rec && (
          <div className="border border-[#1D4ED8] bg-[#F9F8F4]">
            <button
              type="button"
              onClick={() => setShowCommand((prev) => !prev)}
              aria-expanded={showCommand}
              className="flex w-full items-center justify-between px-3 py-2 text-left font-mono text-[11px] font-bold tracking-wider text-[#1D4ED8]"
            >
              <span>TIER 03 // RECOMMENDED VECTOR</span>
              {showCommand ? (
                <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>

            {showCommand && (
              <div className="border-t border-[#1E242B]/20 p-3 font-mono text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="border border-[#1E242B] bg-[#EAE6DC] px-1.5 py-0.5 font-bold text-[#1E242B]">
                      {rec.bot_name}
                    </span>
                    <span className="font-sans font-bold text-[#1E242B]">
                      {rec.action_name}
                    </span>
                  </div>
                  {onSelectModule && (
                    <button
                      type="button"
                      onClick={() => onSelectModule(rec.module_id)}
                      className="text-[11px] font-bold text-[#1D4ED8] underline-offset-2 hover:underline"
                    >
                      [ INSPECT:{rec.module_id.toUpperCase()} ]
                    </button>
                  )}
                </div>

                <p className="mt-2 text-[11px] text-[#525866]">
                  +{rec.duration_min}m | -{rec.energy_cost}E | -{rec.oxygen_cost}O2 | -{rec.battery_cost}B
                </p>

                <button
                  type="button"
                  onClick={() => onAddToQueue?.(rec.bot_id, rec.action_id)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 border border-[#15803D] bg-[#15803D] px-3 py-2 font-mono text-xs font-bold tracking-wider text-[#F9F8F4] transition hover:opacity-95"
                >
                  <PlusCircle className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  [ + APPROVE &amp; ADD TO QUEUE ]
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {contextualMessages && contextualMessages.length > 0 && (
        <div className="mt-3 border-t border-[#1E242B]/20 pt-3">
          <h3 className="mb-2 font-mono text-[10px] font-bold tracking-widest text-[#525866]">
            STATION BULLETINS (NOVA_01..03)
          </h3>
          <ul className="divide-y divide-[#1E242B]/20 border border-[#1E242B] bg-[#F9F8F4] text-xs">
            {contextualMessages.map((msg) => (
              <li
                key={msg.id}
                className={`px-3 py-2 ${
                  msg.active ? 'bg-[#1D4ED8]/8 text-[#1E242B]' : 'text-[#525866]'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="font-bold uppercase">{msg.id}</span>
                  {msg.active && <span className="font-bold text-[#1D4ED8]">[ ACTIVE ]</span>}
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
