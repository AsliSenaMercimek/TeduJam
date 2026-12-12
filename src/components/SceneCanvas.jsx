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

const RADAR_NODES = {
  hab: { x: 44, y: 44, code: 'HAB' },
  power: { x: 18, y: 38, code: 'PWR' },
  comms: { x: 38, y: 18, code: 'COM' },
  life: { x: 70, y: 38, code: 'LIF' },
  attitude: { x: 38, y: 70, code: 'ATT' },
  dock: { x: 66, y: 66, code: 'DCK' },
};

function statusDotColor(status) {
  if (status === 'critical' || status === 'blocked') return '#EA580C';
  if (status === 'degraded') return '#B45309';
  return '#15803D';
}

/**
 * Daylight NASA Technical Blueprint 3D İstasyon Viewport'u.
 * Tüm 3D oynanış (1-3, WASD/Ok, E/Space, lazer, mürettebat tahliyesi) aynen korunur.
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

  useEffect(() => {
    if (webglFailed && typeof onFallbackRef.current === 'function') {
      onFallbackRef.current('webgl_unavailable');
    }
  }, [webglFailed]);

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

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setReducedMotion(effectiveReducedMotion);
    }
  }, [effectiveReducedMotion]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setKeyboardEnabled(keyboardEnabled);
    }
  }, [keyboardEnabled]);

  useEffect(() => {
    if (sceneRef.current && state) {
      sceneRef.current.updateState(state, {
        selectedModuleId,
        selectedBotId,
        lastEvent,
      });
    }
  }, [state, selectedModuleId, selectedBotId, lastEvent]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setSelectedModule(selectedModuleId);
    }
  }, [selectedModuleId]);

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
        className={`flex flex-col items-center justify-center border border-[#1E242B] bg-[#F9F8F4] p-6 text-center font-mono text-[#1E242B] ${className}`}
      >
        <p className="text-sm font-bold text-[#EA580C]">
          [ WEBGL UNAVAILABLE // SCHEMATIC FALLBACK ACTIVE ]
        </p>
        <p className="mt-1 text-xs text-[#525866]">
          Modül listesi üzerinden tüm görevleri eksiksiz yönetebilirsiniz.
        </p>
      </div>
    );
  }

  const modules = state?.modules ?? [];

  return (
    <div
      role="region"
      aria-label="Aurora-26 3D İstasyon Haritası — 1-3 ile robot seçin, WASD veya ok tuşlarıyla yürüyün, E veya Space ile etkileşime geçin"
      className={`bp-grid-bg relative min-h-[380px] w-full overflow-hidden border border-[#1E242B] select-none ${className}`}
    >
      {/* Three.js CAD Canvas */}
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />

      {/* Kameraya dönük Blueprint HTML modül etiket + robot ilerleme katmanı */}
      <div
        ref={labelLayerRef}
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-label="İstasyon modül etiketleri"
      />

      {/* Üst Sol: Aktif Hedef Waypoint / Yakınlık Etkileşim Etiketi */}
      {proximityPrompt && (
        <div className="pointer-events-none absolute top-3 left-3 z-30 flex max-w-[calc(100%-24px)] justify-start">
          <button
            type="button"
            onClick={() => onInteract?.()}
            className={`pointer-events-auto inline-flex max-w-full flex-wrap items-center gap-2 border px-3.5 py-2 font-mono text-xs font-bold tracking-wider shadow-sm transition ${
              proximityPrompt.kind === 'launch'
                ? 'border-[#15803D] bg-[#15803D] text-[#F9F8F4] hover:opacity-95'
                : proximityPrompt.ok
                  ? 'border-[#1D4ED8] bg-[#F9F8F4]/95 text-[#1E242B] hover:bg-[#1D4ED8] hover:text-[#F9F8F4]'
                  : 'border-[#EA580C] bg-[#F9F8F4]/95 text-[#1E242B] hover:bg-[#EA580C]/10'
            }`}
          >
            <span className="border border-current px-1.5 py-0.5 text-[11px]">
              [E]
            </span>
            <span className="truncate uppercase">
              TARGET: {proximityPrompt.title}
            </span>
            {proximityPrompt.costText && (
              <span className="border-l border-current/30 pl-2 opacity-85">
                {proximityPrompt.costText}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Üst Sağ: Blueprint CAD Ölçek & Ünite Etiketi */}
      <div
        className="pointer-events-none absolute top-3 right-3 z-20 hidden border border-[#1E242B] bg-[#F9F8F4]/95 px-2.5 py-1 font-mono text-[11px] tracking-wider text-[#525866] sm:block"
        aria-hidden="true"
      >
        ACTIVE UNIT:{' '}
        <strong className="text-[#1D4ED8]">{selectedBotId.toUpperCase()}</strong>{' '}
        // SCALE 1:250 ISO
      </div>

      {/* Alt Sol: Klavye Kontrol Lejand Kutusu */}
      <div
        className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-col gap-1 border border-[#1E242B] bg-[#F9F8F4]/95 px-3 py-2 font-mono text-[11px] leading-snug text-[#1E242B]"
        aria-hidden="true"
      >
        <div className="flex items-center gap-2 border-b border-[#1E242B]/15 pb-1 text-[10px] font-bold tracking-widest text-[#525866]">
          <span>PILOT CONTROLS</span>
          <span>|</span>
          <span className="text-[#EA580C]">[CRIT]</span>
          <span className="text-[#15803D]">[NOM]</span>
        </div>
        <div>
          <span className="font-bold text-[#1D4ED8]">[ WASD / ARROWS ]</span>{' '}
          <span className="text-[#525866]">-&gt;</span> PILOT MICRO-BOT
        </div>
        <div>
          <span className="font-bold text-[#1D4ED8]">[ SPACE / E ]</span>{' '}
          <span className="text-[#525866]">-&gt;</span> DOCK &amp; REPAIR
        </div>
        <div>
          <span className="font-bold text-[#1D4ED8]">[ 1 - 2 - 3 ]</span>{' '}
          <span className="text-[#525866]">-&gt;</span> SWITCH UNIT
        </div>
      </div>

      {/* Alt Sağ: Blueprint Radar Şematik Minimap */}
      <div
        className="pointer-events-none absolute right-3 bottom-3 z-20 hidden flex-col items-center border border-[#1E242B] bg-[#F9F8F4]/95 p-1.5 sm:flex"
        aria-hidden="true"
      >
        <svg viewBox="0 0 88 88" className="h-[80px] w-[80px]">
          <circle cx="44" cy="44" r="39" fill="#F4F2EC" stroke="#1E242B" strokeWidth="1" />
          <circle cx="44" cy="44" r="26" fill="none" stroke="#1E242B" strokeWidth="0.6" strokeDasharray="2 2" opacity="0.35" />
          <circle cx="44" cy="44" r="13" fill="none" stroke="#1E242B" strokeWidth="0.6" opacity="0.35" />
          <line x1="44" y1="5" x2="44" y2="83" stroke="#1E242B" strokeWidth="0.5" opacity="0.25" />
          <line x1="5" y1="44" x2="83" y2="44" stroke="#1E242B" strokeWidth="0.5" opacity="0.25" />

          <g className="bp-radar-sweep">
            <path
              d="M 44 44 L 44 5 A 39 39 0 0 1 74 20 Z"
              fill="#1D4ED8"
              fillOpacity="0.12"
            />
            <line x1="44" y1="44" x2="44" y2="5" stroke="#1D4ED8" strokeWidth="1.2" />
          </g>

          {modules.map((mod) => {
            const node = RADAR_NODES[mod.id];
            if (!node) return null;
            const color = statusDotColor(mod.status);
            const isSel = selectedModuleId === mod.id;
            return (
              <g key={mod.id}>
                {isSel && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="6"
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="1.2"
                  />
                )}
                <circle cx={node.x} cy={node.y} r="3" fill={color} />
              </g>
            );
          })}
        </svg>
        <span className="mt-0.5 font-mono text-[9px] font-bold tracking-widest text-[#525866]">
          SCHEMATIC // 6
        </span>
      </div>
    </div>
  );
}
