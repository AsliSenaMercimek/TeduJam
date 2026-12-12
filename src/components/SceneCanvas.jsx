import React, { useEffect, useRef, useState } from 'react';
import { StationScene } from '../scene/StationScene.js';

function isWebGLAvailable() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

function getSystemReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * 3D İzometrik Aurora-26 Sahnesi için React köprü bileşeni.
 *
 * Props:
 * - state: güncel simülasyon durumu (modules, bots, mission vb.)
 * - selectedModuleId: seçili modül ID'si
 * - selectedBotId: aktif robot ID'si ('spark' | 'patch' | 'scout')
 * - lastEvent: son uygulanan komut olayı (robot hareketi / efekt için)
 * - proximityPrompt: aktif robotun üzerinde bulunduğu modülün [E] etkileşim bilgisi
 * - keyboardEnabled: WASD / ok tuşu kontrolü aktif mi (modal açıkken false)
 * - onModuleSelect: (moduleId) => void
 * - onProximityChange: (moduleId | null) => void
 * - onInteract: () => void
 * - onWebGLFallback / onFallback: WebGL desteklenmez veya context kaybolursa çağrılır
 * - fallback: opsiyonel ReactNode
 * - reducedMotion: opsiyonel boolean
 * - className: opsiyonel kapsayıcı sınıfı
 */
export default function SceneCanvas({
  state = null,
  selectedModuleId = null,
  selectedBotId = 'scout',
  lastEvent = null,
  proximityPrompt = null,
  keyboardEnabled = true,
  onModuleSelect,
  onProximityChange,
  onInteract,
  onWebGLFallback,
  onFallback,
  fallback = null,
  reducedMotion,
  className = '',
}) {
  const containerRef = useRef(null);
  const labelLayerRef = useRef(null);
  const sceneRef = useRef(null);

  const onModuleSelectRef = useRef(onModuleSelect);
  const onProximityChangeRef = useRef(onProximityChange);
  const onFallbackRef = useRef(onWebGLFallback || onFallback);

  const [webglFailed, setWebglFailed] = useState(() => !isWebGLAvailable());
  const [sysReducedMotion, setSysReducedMotion] = useState(getSystemReducedMotion);

  const effectiveReducedMotion =
    typeof reducedMotion === 'boolean' ? reducedMotion : sysReducedMotion;

  useEffect(() => {
    onModuleSelectRef.current = onModuleSelect;
  }, [onModuleSelect]);

  useEffect(() => {
    onProximityChangeRef.current = onProximityChange;
  }, [onProximityChange]);

  useEffect(() => {
    onFallbackRef.current = onWebGLFallback || onFallback;
  }, [onWebGLFallback, onFallback]);

  // Sistem prefers-reduced-motion değişikliklerini dinle
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (e) => setSysReducedMotion(e.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
    mq.addListener(handler);
    return () => mq.removeListener(handler);
  }, []);

  // WebGL baştan yoksa üst bileşene fallback bildir
  useEffect(() => {
    if (webglFailed && typeof onFallbackRef.current === 'function') {
      onFallbackRef.current('webgl_unavailable');
    }
  }, [webglFailed]);

  // Three.js sahnesini mount / unmount et
  useEffect(() => {
    if (webglFailed || !containerRef.current) return undefined;

    let instance = null;
    try {
      instance = new StationScene(containerRef.current, {
        labelLayer: labelLayerRef.current,
        reducedMotion: effectiveReducedMotion,
        keyboardEnabled,
        onModuleSelect: (moduleId) => {
          if (typeof onModuleSelectRef.current === 'function') {
            onModuleSelectRef.current(moduleId);
          }
        },
        onProximityChange: (moduleId) => {
          if (typeof onProximityChangeRef.current === 'function') {
            onProximityChangeRef.current(moduleId);
          }
        },
        onContextLost: () => {
          setWebglFailed(true);
          if (typeof onFallbackRef.current === 'function') {
            onFallbackRef.current('webgl_context_lost');
          }
        },
      });
      sceneRef.current = instance;
    } catch {
      setWebglFailed(true);
      if (typeof onFallbackRef.current === 'function') {
        onFallbackRef.current('webgl_init_error');
      }
      return undefined;
    }

    return () => {
      if (sceneRef.current === instance) {
        sceneRef.current = null;
      }
      instance.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglFailed]);

  // reducedMotion değişince sahneyi güncelle
  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setReducedMotion(effectiveReducedMotion);
    }
  }, [effectiveReducedMotion]);

  // Klavye kontrol iznini güncelle (modal açıkken kapalı)
  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setKeyboardEnabled(keyboardEnabled);
    }
  }, [keyboardEnabled]);

  // Simülasyon durumu, seçili modül, aktif robot veya son olay değişince sahneye yansıt
  useEffect(() => {
    if (sceneRef.current && state) {
      sceneRef.current.updateState(state, {
        selectedModuleId,
        selectedBotId,
        lastEvent,
      });
    }
  }, [state, selectedModuleId, selectedBotId, lastEvent]);

  // Seçili modül değişimini anında vurgula
  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setSelectedModule(selectedModuleId);
    }
  }, [selectedModuleId]);

  // Aktif robot seçimini anında sahneye bildir (1/2/3 veya robot kartları)
  useEffect(() => {
    if (sceneRef.current && selectedBotId) {
      sceneRef.current.setSelectedBot(selectedBotId);
    }
  }, [selectedBotId]);

  if (webglFailed) {
    if (fallback) {
      return <>{fallback}</>;
    }
    return (
      <div
        role="region"
        aria-label="Aurora-26 İstasyon Görünümü (2B Yedek Mod)"
        className={`flex flex-col items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 p-6 text-center text-slate-100 ${className}`}
      >
        <p className="text-base font-semibold text-amber-300">
          3D WebGL görünümü bu tarayıcıda kullanılamıyor.
        </p>
        <p className="mt-1 text-sm text-slate-300">
          Modül listesi üzerinden tüm görevleri eksiksiz yönetebilirsiniz.
        </p>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Aurora-26 3D İstasyon Haritası — 1-3 ile robot seçin, WASD veya ok tuşlarıyla yürüyün, E veya Space ile etkileşime geçin"
      className={`relative h-full min-h-[340px] w-full overflow-hidden rounded-xl border border-slate-700/80 bg-[#060c1d] select-none ${className}`}
    >
      {/* Three.js Canvas kapsayıcısı */}
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />

      {/* Kameraya dönük yüksek kontrastlı HTML modül etiket + robot ilerleme katmanı */}
      <div
        ref={labelLayerRef}
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-label="İstasyon modül etiketleri"
      />

      {/* Yakınlık Etkileşim Etiketi: [E] Görev Adı (Enerji / Süre) veya [E] Kapsülü Ayır */}
      {proximityPrompt && (
        <div className="pointer-events-none absolute top-3 left-3 z-30 flex max-w-[calc(100%-24px)] justify-start">
          <button
            type="button"
            onClick={() => onInteract?.()}
            className={`pointer-events-auto inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border-2 px-4 py-2 text-sm font-bold shadow-2xl backdrop-blur-md transition ${
              proximityPrompt.kind === 'launch'
                ? 'border-emerald-400 bg-emerald-950/95 text-white ring-2 ring-emerald-400/40 hover:bg-emerald-900'
                : proximityPrompt.ok
                  ? 'border-amber-400 bg-slate-950/95 text-white ring-2 ring-amber-400/35 hover:bg-slate-900'
                  : 'border-orange-400/90 bg-slate-950/95 text-slate-100 hover:bg-slate-900'
            }`}
          >
            <kbd className="rounded-md border border-white/30 bg-white/15 px-2 py-0.5 font-mono text-sm font-extrabold text-amber-300">
              E
            </kbd>
            <span className="truncate">{proximityPrompt.title}</span>
            {proximityPrompt.costText && (
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-sm font-semibold ${
                  proximityPrompt.kind === 'launch'
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : proximityPrompt.ok
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'bg-orange-500/20 text-orange-200'
                }`}
              >
                {proximityPrompt.costText}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Alt Sol: Durum renk + ikon açıklaması (salt renge bağlı kalmaz) */}
      <div
        className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-950/85 px-3 py-1.5 text-sm font-medium text-slate-100 backdrop-blur-sm"
        aria-hidden="true"
      >
        <span className="inline-flex items-center gap-1 text-red-400">
          <span>⛔</span> Kritik
        </span>
        <span className="text-slate-600">·</span>
        <span className="inline-flex items-center gap-1 text-orange-400">
          <span>🔒</span> Kilitli
        </span>
        <span className="text-slate-600">·</span>
        <span className="inline-flex items-center gap-1 text-yellow-300">
          <span>⚠️</span> Zayıf
        </span>
        <span className="text-slate-600">·</span>
        <span className="inline-flex items-center gap-1 text-emerald-400">
          <span>✓</span> Nominal
        </span>
      </div>

      {/* Alt Sağ: Klavye & Fare Kontrol İpucu */}
      <div
        className="pointer-events-none absolute right-3 bottom-3 z-20 hidden items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-950/85 px-3 py-1.5 text-sm font-medium text-slate-200 backdrop-blur-sm md:flex"
        aria-hidden="true"
      >
        <span>
          <kbd className="font-mono font-bold text-amber-300">1-3</kbd> Robot
        </span>
        <span className="text-slate-600">·</span>
        <span>
          <kbd className="font-mono font-bold text-amber-300">WASD/Sağ Tık</kbd> Yürü
        </span>
        <span className="text-slate-600">·</span>
        <span>
          <kbd className="font-mono font-bold text-amber-300">E/Space</kbd> Etkileşim
        </span>
      </div>
    </div>
  );
}
