import React from 'react';
import { Radio, ShieldCheck, Sparkles, Users } from 'lucide-react';

const REQUIRED_MODULE_IDS = ['power', 'life', 'attitude', 'dock'];

const ROLE_TR = {
  Commander: 'Görev Komutanı',
  'Systems Engineer': 'Sistem Mühendisi',
  'Flight Engineer': 'Uçuş Mühendisi',
  'Research Specialist': 'Araştırma Uzmanı',
};

/**
 * Parazitli (bozuk sinyal) görünümü için metnin okunaklı ama kesintili sürümünü üretir.
 */
function glitchFamilyMessage(text, seed = 0) {
  return text
    .split(' ')
    .map((word, idx) =>
      (idx + seed) % 2 === 1 ? '▓'.repeat(Math.min(word.length, 6)) : word
    )
    .join(' ');
}

/**
 * 4 astronot ve Noel aile mesajları paneli.
 * Kritik modüller nominal oldukça aile mesajları parazitli sinyalden
 * net altın Noel kartlarına dönüşür.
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

  // Kaç mesajın tamamen netleştiği: her kritik onarım 1 aile mesajını netleştirir
  // (comms onarılırsa veya kapsül ayrılırsa hepsi netleşir)
  const unlockedCount = departed || commsNominal ? crew.length : repairedCount;

  return (
    <section
      aria-label="Mürettebat ve Noel Aile Mesajları"
      className="rounded-xl border border-space-700 bg-space-900 p-4 text-frost-50"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-space-700/80 pb-3">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-aurora-gold" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-frost-50">
              Mürettebat ({crew.length} Astronot)
            </h2>
            <p className="text-sm text-frost-400">
              Aile mesajı netliği: {unlockedCount}/{crew.length}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-status-nominal/50 bg-status-nominal/15 px-2.5 py-0.5 text-sm font-semibold text-status-nominal">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Tümü Güvende
        </span>
      </div>

      <p className="mt-2.5 text-sm text-frost-200">
        {unlockedCount === crew.length
          ? '✨ Tüm aile mesajları netleşti! Noel sabahı buluşma zamanı.'
          : 'Kritik modüller onarıldıkça Dünya’dan gelen Noel aile mesajları parazitten kurtulur.'}
      </p>

      <ul className="mt-3 space-y-2.5">
        {crew.map((member, index) => {
          const isClear = index < unlockedCount;
          const roleLabel = ROLE_TR[member.role] ?? member.role;
          const isSafe = member.status === 'safe';

          return (
            <li
              key={member.id}
              className={`rounded-lg border p-3 transition-colors ${
                isClear
                  ? 'border-aurora-gold/70 bg-gradient-to-br from-aurora-gold/15 via-space-800 to-space-900'
                  : 'border-space-700 bg-space-950/75'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-frost-50">
                    {member.name}
                  </h3>
                  <p className="text-sm text-frost-400">{roleLabel}</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${
                    isSafe
                      ? 'bg-status-nominal/20 text-status-nominal'
                      : 'bg-status-critical/20 text-status-critical'
                  }`}
                >
                  {isSafe ? '✓ Güvende' : '⛔ Risk'}
                </span>
              </div>

              {isClear ? (
                <div className="mt-2 flex items-start gap-2 rounded-md border border-aurora-gold/40 bg-space-950/70 px-3 py-2">
                  <Sparkles
                    className="mt-0.5 h-4 w-4 shrink-0 text-aurora-gold"
                    aria-hidden="true"
                  />
                  <p className="text-sm italic text-amber-100">
                    &ldquo;{member.family_message}&rdquo;
                  </p>
                </div>
              ) : (
                <div className="mt-2 flex items-start gap-2 rounded-md border border-dashed border-space-700 bg-space-950/90 px-3 py-2">
                  <Radio
                    className="mt-0.5 h-4 w-4 shrink-0 text-frost-400"
                    aria-hidden="true"
                  />
                  <div className="text-sm">
                    <span className="block font-mono text-frost-400">
                      [PARAZİTLİ SİNYAL] {glitchFamilyMessage(member.family_message, index)}
                    </span>
                    <span className="mt-0.5 block text-frost-400">
                      Netleştirmek için kritik modül onarımına devam edin.
                    </span>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
