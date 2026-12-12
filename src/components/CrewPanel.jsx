import React from 'react';
import { Radio } from 'lucide-react';

const REQUIRED_MODULE_IDS = ['power', 'life', 'attitude', 'dock'];

const ROLE_CODE = {
  Commander: 'CDR',
  'Systems Engineer': 'SYS-ENG',
  'Flight Engineer': 'FLT-ENG',
  'Research Specialist': 'RES-SPC',
};

function glitchFamilyMessage(text, seed = 0) {
  return text
    .split(' ')
    .map((word, idx) =>
      (idx + seed) % 2 === 1 ? '█'.repeat(Math.min(word.length, 6)) : word
    )
    .join(' ');
}

const WAVE_BARS = [24, 52, 38, 76, 44, 90, 62, 34, 80, 48, 66, 30, 72, 40, 56, 28, 64, 42, 82, 36];

/**
 * 4 astronot ve derin-uzay Noel aile mesajları paneli.
 * Kritik modüller nominal oldukça parazitli sinyal net altın bağlantıya dönüşür.
 */
export default function CrewPanel({ state }) {
  const crew = state?.crew ?? [];
  const modules = state?.modules ?? [];
  const departed = Boolean(state?.mission?.departed);

  const repairedCount = REQUIRED_MODULE_IDS.filter(
    (id) => modules.find((m) => m.id === id)?.status === 'nominal'
  ).length;
  const commsNominal =
    modules.find((m) => m.id === 'comms')?.status === 'nominal';
  const commsReading = modules.find((m) => m.id === 'comms')?.reading ?? 45;

  const unlockedCount = departed || commsNominal ? crew.length : repairedCount;
  const signalPct = departed || commsNominal ? 98 : Math.min(95, commsReading + repairedCount * 10);

  return (
    <section
      aria-label="Mürettebat ve Noel Aile Mesajları"
      className="tac-panel p-4 text-[#E2E8F0]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#262B34] pb-2.5">
        <div>
          <span className="block font-mono text-[10px] tracking-widest text-[#64748B]">
            [COM-04] // CREW AUDIO // DEEP-SPACE LINK
          </span>
          <h2 className="font-mono text-xs font-bold tracking-wider text-[#E2E8F0]">
            MÜRETTEBAT TRANSMİSYONLARI ({unlockedCount}/{crew.length} NET)
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 border border-[#0D9488]/60 bg-[#0D9488]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0D9488]">
          <Radio className="h-3.5 w-3.5" aria-hidden="true" />
          SIG {signalPct}%
        </span>
      </div>

      {/* Audio Wave Visualizer */}
      <div
        className="mt-3 flex h-10 items-end justify-between gap-1 border border-[#262B34] bg-[#0A0C0F] px-3 py-1.5"
        aria-hidden="true"
      >
        {WAVE_BARS.map((h, i) => {
          const activeColor =
            unlockedCount === crew.length
              ? '#10B981'
              : i % 3 === 0
                ? '#F5A623'
                : '#0D9488';
          return (
            <span
              key={i}
              className="w-full transition-all duration-300"
              style={{
                height: `${Math.max(18, Math.round((h * signalPct) / 100))}%`,
                backgroundColor: activeColor,
                opacity: 0.78,
              }}
            />
          );
        })}
      </div>

      <div className="mt-3 divide-y divide-[#262B34] border border-[#262B34] bg-[#0A0C0F]/80">
        {crew.map((member, index) => {
          const isUnlocked = index < unlockedCount;
          const isSafe = member.status === 'safe';
          const interference = Math.max(12, 48 - repairedCount * 9 + index * 5);

          return (
            <article key={member.id} className="px-3 py-2.5 font-mono text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#E2E8F0]">
                  CREW 0{index + 1} ({member.name.toUpperCase()})
                  <span className="ml-1.5 text-[10px] font-normal text-[#64748B]">
                    [{ROLE_CODE[member.role] ?? member.role}]
                  </span>
                </span>
                <span
                  className={`text-[11px] font-bold ${
                    isSafe ? 'text-[#10B981]' : 'text-[#EF4444]'
                  }`}
                >
                  {isSafe ? '[ SAFE ]' : '[ ALERT ]'}
                </span>
              </div>

              <p
                className={`mt-1.5 leading-relaxed ${
                  isUnlocked ? 'text-[#F5A623]' : 'text-[#64748B]'
                }`}
              >
                &ldquo;
                {isUnlocked
                  ? member.family_message
                  : glitchFamilyMessage(member.family_message, index)}
                &rdquo;
              </p>

              <div className="mt-1 text-[10px] tracking-wider">
                {isUnlocked ? (
                  <span className="text-[#10B981]">
                    // SIGNAL: CLEAR (NOEL BAĞLANTISI AKTİF)
                  </span>
                ) : (
                  <span className="text-[#64748B]">
                    // STATIC INTERFERENCE {interference}% (MODÜL ONARIMI BEKLİYOR)
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
