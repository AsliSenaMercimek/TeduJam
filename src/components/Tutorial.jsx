import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  ChevronLeft,
  ChevronRight,
  Rocket,
  X,
} from 'lucide-react';

const TUTORIAL_STORAGE_KEY = 'aurora26_tutorial_seen_v1';

const STEPS = [
  {
    id: 'diagnose',
    badge: 'Adım 1 / 3 · Teşhis',
    title: 'Arızanın Kök Nedenini Veriden Bulun',
    icon: Activity,
    body: '3D Aurora-26 istasyonundaki odalara (veya klavye listesine) tıklayarak sensör grafiklerini ve sistem olay kayıtlarını inceleyin. 21:40 UTC güç hattı kaydı diğer arızaların başlangıcını işaret eder.',
    tip: 'Durumlar her zaman etiket + metinle gösterilir ([CRITICAL], [LOCKED], [DEGRADED], [NOMINAL]).',
  },
  {
    id: 'command',
    badge: 'Adım 2 / 3 · Robot Komutası',
    title: '3 Micro-Bot ile Görev Kuyruğu Kurun',
    icon: Bot,
    body: 'SPARK (elektronik), PATCH (mekanik) ve SCOUT (teşhis/kalibrasyon) robotlarına sırayla görev verin. Görev kartlarının üzerine gelerek enerji, oksijen, pil ve süre etkisini önceden görün.',
    tip: 'Robotlar şarj edilemez; geçersiz komutlar hiçbir kaynak tüketmeden nedenini açıklar.',
  },
  {
    id: 'oxygen_launch',
    badge: 'Adım 3 / 3 · Oksijen Yarışı & Kalkış',
    title: '360 Dakikada 4 Astronotu Eve Ulaştırın',
    icon: Rocket,
    body: 'Yaşam destek onarılana kadar oksijen 2/dk azalır; onarıldığında 1/dk’ya düşer! Güç, yaşam destek, yönelim ve ayrılış kilidini nominal yapıp verify sonrası kapsülü ayırın.',
    tip: 'NOVA yerel öneriler sunar ancak hiçbir komutu sizin onayınız olmadan uygulamaz.',
  },
];

/**
 * Görev ekranının üzerinde açılan 30 sn'lik atlanabilir açılış turu.
 * Login/kayıt kesinlikle yoktur; tek tıkla veya Esc tuşu ile kapatılabilir.
 */
export default function Tutorial({ open: controlledOpen, onClose }) {
  const [internalOpen, setInternalOpen] = useState(() => {
    if (typeof controlledOpen === 'boolean') return controlledOpen;
    try {
      return !window.sessionStorage.getItem(TUTORIAL_STORAGE_KEY);
    } catch {
      return true;
    }
  });
  const [stepIndex, setStepIndex] = useState(0);

  const isOpen =
    typeof controlledOpen === 'boolean' ? controlledOpen : internalOpen;

  const handleClose = () => {
    try {
      window.sessionStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
    } catch {
      // sessionStorage erişimi kapalıysa yoksay
    }
    setInternalOpen(false);
    setStepIndex(0);
    onClose?.();
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      } else if (e.key === 'ArrowRight') {
        setStepIndex((i) => Math.min(STEPS.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const step = STEPS[stepIndex];
  const StepIcon = step.icon;
  const isLast = stepIndex === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-space-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-title"
    >
      <div className="relative w-full max-w-lg rounded-2xl border-2 border-aurora-gold/60 bg-space-900 p-5 text-frost-50 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-aurora-gold/50 bg-aurora-gold/15 px-3 py-1 text-sm font-bold text-aurora-gold">
            <StepIcon className="h-4 w-4" aria-hidden="true" />
            {step.badge}
          </span>

          <button
            type="button"
            onClick={handleClose}
            className="inline-flex items-center gap-1 rounded-lg border border-space-700 bg-space-800 px-3 py-1 text-sm font-semibold text-frost-200 hover:border-aurora-gold hover:text-frost-50"
          >
            <span>Turu Atla</span>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h2
          id="tutorial-title"
          className="mt-4 text-xl font-extrabold text-frost-50"
        >
          {step.title}
        </h2>
        <p className="mt-2 text-base leading-relaxed text-frost-200">
          {step.body}
        </p>

        <div className="mt-4 rounded-lg border border-aurora-emerald/40 bg-space-950/80 px-3.5 py-2.5 text-sm text-frost-200">
          <strong className="text-aurora-emerald">İpucu: </strong>
          {step.tip}
        </div>

        {/* İlerleme göstergesi */}
        <div
          className="mt-5 flex items-center justify-center gap-2"
          aria-hidden="true"
        >
          {STEPS.map((s, idx) => (
            <span
              key={s.id}
              className={`h-2 rounded-full transition-all ${
                idx === stepIndex
                  ? 'w-8 bg-aurora-gold'
                  : 'w-2.5 bg-space-700'
              }`}
            />
          ))}
        </div>

        {/* Alt gezinme */}
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-space-700 pt-4">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-space-700 bg-space-800 px-3.5 py-2 text-sm font-semibold text-frost-200 enabled:hover:border-frost-400 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Geri
          </button>

          <span className="text-sm text-frost-400">Esc ile kapat</span>

          {isLast ? (
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center gap-1.5 rounded-lg bg-aurora-gold px-5 py-2 text-sm font-bold text-space-950 hover:brightness-110"
            >
              Göreve Başla
              <Rocket className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))}
              className="inline-flex items-center gap-1 rounded-lg bg-aurora-gold px-4 py-2 text-sm font-bold text-space-950 hover:brightness-110"
            >
              İleri
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
