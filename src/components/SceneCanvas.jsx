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
 * - lastEvent: son uygulanan komut olayı (robot hareketi / efekt için)
 * - onModuleSelect: (moduleId) => void
 * - onWebGLFallback / onFallback: WebGL desteklenmez veya context kaybolursa çağrılır
 * - fallback: opsiyonel ReactNode (WebGL kapalıyken doğrudan gösterilecek bileşen)
 * - reducedMotion: opsiyonel boolean (verilmezse sistem tercihini dinler)
 * - className: opsiyonel kapsayıcı sınıfı
 */
export default function SceneCanvas({
  state = null,
  selectedModuleId = null,
  lastEvent = null,
  onModuleSelect,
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
  const onFallbackRef = useRef(onWebGLFallback || onFallback);

  const [webglFailed, setWebglFailed] = useState(() => !isWebGLAvailable());
  const [sysReducedMotion, setSysReducedMotion] = useState(getSystemReducedMotion);

  const effectiveReducedMotion =
    typeof reducedMotion === 'boolean' ? reducedMotion : sysReducedMotion;

  useEffect(() => {
    onModuleSelectRef.current = onModuleSelect;
  }, [onModuleSelect]);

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
        onModuleSelect: (moduleId) => {
          if (typeof onModuleSelectRef.current === 'function') {
            onModuleSelectRef.current(moduleId);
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

  // Simülasyon durumu, seçili modül veya son olay değişince sahneye yansıt
  useEffect(() => {
    if (sceneRef.current && state) {
      sceneRef.current.updateState(state, { selectedModuleId, lastEvent });
    }
  }, [state, selectedModuleId, lastEvent]);

  // Seçim state'den bağımsız değiştiyse anında vurgula
  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setSelectedModule(selectedModuleId);
    }
  }, [selectedModuleId]);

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
      aria-label="Aurora-26 3D İstasyon Haritası — Bir modüle tıklayarak teşhis panelini açın"
      className={`relative h-full min-h-[340px] w-full overflow-hidden rounded-xl border border-slate-700/80 bg-[#060c1d] select-none ${className}`}
    >
      {/* Three.js Canvas kapsayıcısı */}
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />

      {/* Kameraya dönük yüksek kontrastlı HTML modül etiket katmanı */}
      <div
        ref={labelLayerRef}
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-label="İstasyon modül etiketleri"
      />

      {/* Durum renk + ikon açıklaması (salt renge bağlı kalmaz) */}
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
    </div>
  );
}
