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
  if (status === 'critical') return '#EF4444';
  if (status === 'blocked' || status === 'degraded') return '#F5A623';
  return '#10B981';
}

/**
 * 3D İzometrik Aurora-26 Sahnesi için Taktiksel React köprü bileşeni.
 * Merve'nin tüm 3D pilotluk (1-3, WASD/Ok, E/Space, lazer, mürettebat tahliyesi)
 * mekaniklerini korur; yüksek işçilikli uzay-havacılık HUD katmanı ekler.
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
        className={`flex flex-col items-center justify-center border border-[#262B34] bg-[#0A0C0F] p-6 text-center font-mono text-[#E2E8F0] ${className}`}
      >
        <p className="text-sm font-bold text-[#F5A623]">
          [ WEBGL UNAVAILABLE // FALLBACK PROTOCOL ACTIVE ]
        </p>
        <p className="mt-1 text-xs text-[#94A3B8]">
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
      className={`relative h-full min-h-[380px] w-full overflow-hidden border border-[#262B34] bg-[#0A0C0F] select-none ${className}`}
    >
      {/* Three.js Canvas */}
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />

      {/* Kameraya dönük HTML modül etiket + robot ilerleme katmanı */}
      <div
        ref={labelLayerRef}
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-label="İstasyon modül etiketleri"
      />

      {/* Üst Sol: Aktif Hedef Waypoint / Yakınlık Etkileşim HUD */}
      {proximityPrompt && (
        <div className="pointer-events-none absolute top-3 left-3 z-30 flex max-w-[calc(100%-24px)] justify-start">
          <button
            type="button"
            onClick={() => onInteract?.()}
            className={`pointer-events-auto inline-flex max-w-full flex-wrap items-center gap-2 border px-3.5 py-2 font-mono text-xs font-bold tracking-wider shadow-2xl backdrop-blur-md transition ${
              proximityPrompt.kind === 'launch'
                ? 'border-[#10B981] bg-[#0A0C0F]/95 text-[#10B981] hover:bg-[#10B981]/15'
                : proximityPrompt.ok
                  ? 'border-[#F5A623] bg-[#0A0C0F]/95 text-[#E2E8F0] hover:bg-[#F5A623]/15'
                  : 'border-[#EF4444]/80 bg-[#0A0C0F]/95 text-[#E2E8F0] hover:bg-[#EF4444]/15'
            }`}
          >
            <span className="border border-[#F5A623]/60 bg-[#F5A623]/15 px-1.5 py-0.5 text-[#F5A623]">
              [E]
            </span>
            <span className="truncate uppercase">
              TARGET: {proximityPrompt.title}
            </span>
            {proximityPrompt.costText && (
              <span className="border-l border-[#262B34] pl-2 text-[#94A3B8]">
                {proximityPrompt.costText}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Üst Sağ: Aktif Ünite Telemetri Rozeti */}
      <div
        className="pointer-events-none absolute top-3 right-3 z-20 hidden border border-[#262B34] bg-[#0A0C0F]/85 px-2.5 py-1 font-mono text-[11px] tracking-wider text-[#94A3B8] backdrop-blur-sm sm:block"
        aria-hidden="true"
      >
        UNIT:{' '}
        <strong className="text-[#0D9488]">{selectedBotId.toUpperCase()}</strong>{' '}
        // CAM: ISO-ORTHO
      </div>

      {/* Alt Sol: Retro-Taktiksel Klavye Kontrol Kutusu + Durum Lejandı */}
      <div
        className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-col gap-1 border border-[#262B34] bg-[#0A0C0F]/90 px-3 py-2 font-mono text-[11px] leading-snug text-[#CBD5E1] backdrop-blur-sm"
        aria-hidden="true"
      >
        <div className="flex items-center gap-2 text-[10px] tracking-widest text-[#64748B]">
          <span>FLIGHT CONTROLS</span>
          <span className="text-[#262B34]">|</span>
          <span className="text-[#EF4444]">[CRIT]</span>
          <span className="text-[#F5A623]">[LOCK]</span>
          <span className="text-[#10B981]">[NOM]</span>
        </div>
        <div>
          <span className="font-bold text-[#F5A623]">[ W A S D / ARROWS ]</span>{' '}
          <span className="text-[#64748B]">-&gt;</span> PILOT MICRO-BOT
        </div>
        <div>
          <span className="font-bold text-[#F5A623]">[ SPACE / E ]</span>{' '}
          <span className="text-[#64748B]">-&gt;</span> DOCK &amp; REPAIR
        </div>
        <div>
          <span className="font-bold text-[#F5A623]">[ 1 - 2 - 3 ]</span>{' '}
          <span className="text-[#64748B]">-&gt;</span> SWITCH UNIT
        </div>
      </div>

      {/* Alt Sağ: Canlı Radar Sweep Minimap */}
      <div
        className="pointer-events-none absolute right-3 bottom-3 z-20 hidden flex-col items-center border border-[#262B34] bg-[#0A0C0F]/90 p-1.5 backdrop-blur-sm sm:flex"
        aria-hidden="true"
      >
        <svg viewBox="0 0 88 88" className="h-[84px] w-[84px]">
          <circle cx="44" cy="44" r="39" fill="#0A0C0F" stroke="#262B34" strokeWidth="1" />
          <circle cx="44" cy="44" r="26" fill="none" stroke="#262B34" strokeWidth="0.75" strokeDasharray="2 2" />
          <circle cx="44" cy="44" r="13" fill="none" stroke="#262B34" strokeWidth="0.75" />
          <line x1="44" y1="5" x2="44" y2="83" stroke="#262B34" strokeWidth="0.6" />
          <line x1="5" y1="44" x2="83" y2="44" stroke="#262B34" strokeWidth="0.6" />

          {/* Radar sweep wedge */}
          <g className="tac-radar-sweep">
            <path
              d="M 44 44 L 44 5 A 39 39 0 0 1 74 20 Z"
              fill="#0D9488"
              fillOpacity="0.16"
            />
            <line x1="44" y1="44" x2="44" y2="5" stroke="#0D9488" strokeWidth="1.2" />
          </g>

          {/* Module blips */}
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
                    stroke="#F5A623"
                    strokeWidth="1"
                  />
                )}
                <circle cx={node.x} cy={node.y} r="3" fill={color} />
              </g>
            );
          })}
        </svg>
        <span className="mt-0.5 font-mono text-[9px] tracking-widest text-[#64748B]">
          RADAR // 6 NODES
        </span>
      </div>
    </div>
  );
}
