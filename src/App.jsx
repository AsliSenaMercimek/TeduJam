import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Box,
  CheckCircle2,
  HelpCircle,
  Info,
  List,
  Maximize2,
  Minimize2,
  Sparkles,
  Square,
  Terminal,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  playBotSelectSound,
  playErrorSound,
  playLaunchSound,
  playNominalChime,
  playRepairSound,
  setSoundMuted,
} from './utils/soundFx.js';
import {
  createInitialState,
  executeCommand,
  previewCommand,
  launchCapsule,
  analyzeMissionStatus,
  checkLaunchReadiness,
  validateCommand,
} from './engine/simulationEngine.js';
import { getNovaBriefing } from './engine/novaHints.js';
import TopBar from './components/TopBar.jsx';
import SceneCanvas from './components/SceneCanvas.jsx';
import ModuleListFallback from './components/ModuleListFallback.jsx';
import CommandDeck from './components/CommandDeck.jsx';
import LaunchChecklist from './components/LaunchChecklist.jsx';
import ModulePanel from './components/ModulePanel.jsx';
import NovaPanel from './components/NovaPanel.jsx';
import CrewPanel from './components/CrewPanel.jsx';
import EndScreens from './components/EndScreens.jsx';
import Tutorial from './components/Tutorial.jsx';

const initialControllerState = {
  rawDataset: null,
  sim: null,
  history: [],
  queue: [],
  selectedBotId: 'scout',
  selectedModuleId: 'power',
  invalidAttempts: 0,
  lastEvent: null,
  toast: null,
  shakeActionId: null,
};

function reducer(ctrl, action) {
  switch (action.type) {
    case 'INIT_DATA': {
      return {
        ...initialControllerState,
        rawDataset: action.payload,
        sim: createInitialState(action.payload),
      };
    }

    case 'RESET': {
      if (!ctrl.rawDataset) return ctrl;
      return {
        ...initialControllerState,
        rawDataset: ctrl.rawDataset,
        sim: createInitialState(ctrl.rawDataset),
        toast: {
          kind: 'info',
          messageTR: 'Görev başlangıç durumuna sıfırlandı (22:00 UTC).',
        },
      };
    }

    case 'UNDO': {
      if (ctrl.history.length === 0) return ctrl;
      const previousSim = ctrl.history[ctrl.history.length - 1];
      return {
        ...ctrl,
        sim: previousSim,
        history: ctrl.history.slice(0, -1),
        lastEvent: { type: 'undo', timestamp: Date.now() },
        toast: {
          kind: 'info',
          messageTR: 'Son komut geri alındı.',
        },
      };
    }

    case 'SELECT_BOT':
      return { ...ctrl, selectedBotId: action.botId };

    case 'SELECT_MODULE':
      return { ...ctrl, selectedModuleId: action.moduleId };

    case 'ADD_TO_QUEUE':
      return {
        ...ctrl,
        queue: [...ctrl.queue, { bot_id: action.botId, action_id: action.actionId }],
        toast: {
          kind: 'info',
          messageTR: `Kuyruğa eklendi: ${action.botId.toUpperCase()} → ${action.actionId}`,
        },
      };

    case 'REMOVE_FROM_QUEUE':
      return {
        ...ctrl,
        queue: ctrl.queue.filter((_, idx) => idx !== action.index),
      };

    case 'CLEAR_QUEUE':
      return { ...ctrl, queue: [] };

    case 'EXECUTE_SINGLE': {
      if (!ctrl.sim) return ctrl;
      const res = executeCommand(ctrl.sim, action.botId, action.actionId);
      if (!res.ok) {
        return {
          ...ctrl,
          invalidAttempts: ctrl.invalidAttempts + 1,
          shakeActionId: action.actionId,
          toast: {
            kind: 'error',
            messageTR: res.error.messageTR,
          },
        };
      }
      return {
        ...ctrl,
        history: [...ctrl.history, ctrl.sim],
        sim: res.state,
        selectedBotId: action.botId,
        selectedModuleId: res.log.module_id,
        shakeActionId: null,
        lastEvent: { type: 'command', log: res.log },
        toast: {
          kind: 'success',
          messageTR: `${res.log.bot_name}: "${res.log.action_name}" tamamlandı (+${res.deltas.duration_min} dk, ${res.deltas.energy}E, ${res.deltas.oxygen}O₂).`,
        },
      };
    }

    case 'EXECUTE_NEXT_QUEUE': {
      if (!ctrl.sim || ctrl.queue.length === 0) return ctrl;
      const [first, ...rest] = ctrl.queue;
      const res = executeCommand(ctrl.sim, first.bot_id, first.action_id);
      if (!res.ok) {
        return {
          ...ctrl,
          invalidAttempts: ctrl.invalidAttempts + 1,
          shakeActionId: first.action_id,
          toast: {
            kind: 'error',
            messageTR: `Kuyruk adımı reddedildi: ${res.error.messageTR}`,
          },
        };
      }
      return {
        ...ctrl,
        history: [...ctrl.history, ctrl.sim],
        sim: res.state,
        queue: rest,
        selectedBotId: first.bot_id,
        selectedModuleId: res.log.module_id,
        shakeActionId: null,
        lastEvent: { type: 'command', log: res.log },
        toast: {
          kind: 'success',
          messageTR: `${res.log.bot_name}: "${res.log.action_name}" uygulandı.`,
        },
      };
    }

    case 'EXECUTE_ALL_QUEUE': {
      if (!ctrl.sim || ctrl.queue.length === 0) return ctrl;
      let current = ctrl.sim;
      const newHistory = [...ctrl.history];
      let executedCount = 0;
      let lastLog = null;

      for (let i = 0; i < ctrl.queue.length; i += 1) {
        const cmd = ctrl.queue[i];
        const res = executeCommand(current, cmd.bot_id, cmd.action_id);
        if (!res.ok) {
          return {
            ...ctrl,
            history: newHistory,
            sim: current,
            queue: ctrl.queue.slice(i),
            invalidAttempts: ctrl.invalidAttempts + 1,
            shakeActionId: cmd.action_id,
            lastEvent: lastLog ? { type: 'command', log: lastLog } : ctrl.lastEvent,
            toast: {
              kind: 'error',
              messageTR: `${executedCount} adım uygulandı, sonra durduruldu: ${res.error.messageTR}`,
            },
          };
        }
        newHistory.push(current);
        current = res.state;
        lastLog = res.log;
        executedCount += 1;
      }

      return {
        ...ctrl,
        history: newHistory,
        sim: current,
        queue: [],
        selectedModuleId: lastLog?.module_id ?? ctrl.selectedModuleId,
        shakeActionId: null,
        lastEvent: lastLog ? { type: 'command', log: lastLog } : ctrl.lastEvent,
        toast: {
          kind: 'success',
          messageTR: `Plan kuyruğundaki ${executedCount} adım başarıyla tamamlandı.`,
        },
      };
    }

    case 'LAUNCH': {
      if (!ctrl.sim) return ctrl;
      const res = launchCapsule(ctrl.sim);
      if (!res.ok) {
        return {
          ...ctrl,
          toast: {
            kind: 'error',
            messageTR: res.messageTR,
          },
        };
      }
      return {
        ...ctrl,
        history: [...ctrl.history, ctrl.sim],
        sim: res.state,
        queue: [],
        lastEvent: { type: 'launch', arrivalTime: res.arrivalTime },
        toast: {
          kind: 'success',
          messageTR: 'Kapsül ayrıldı! Mürettebat Noel sabahı Dünya’ya ulaşıyor!',
        },
      };
    }

    case 'SHOW_TOAST':
      return { ...ctrl, toast: action.toast };

    case 'CLEAR_TOAST':
      return { ...ctrl, toast: null, shakeActionId: null };

    default:
      return ctrl;
  }
}

export default function App() {
  const [ctrl, dispatch] = useReducer(reducer, initialControllerState);
  const [loadError, setLoadError] = useState(null);
  const [hoveredCommand, setHoveredCommand] = useState(null);
  const [viewMode, setViewMode] = useState('3d');
  const [webglFallbackReason, setWebglFallbackReason] = useState(null);
  const [activeSideTab, setActiveSideTab] = useState('crew');
  const [proximityModuleId, setProximityModuleId] = useState('hab');
  const [wideScene, setWideScene] = useState(false);
  const [soundMuted, setSoundMutedState] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(() => {
    try {
      return !window.sessionStorage.getItem('aurora26_tutorial_seen_v1');
    } catch {
      return true;
    }
  });
  const [demoRunning, setDemoRunning] = useState(false);
  const latestSimRef = useRef(null);
  latestSimRef.current = ctrl.sim;

  useEffect(() => {
    let active = true;
    fetch('./space_station.json')
      .then((res) => {
        if (!res.ok) throw new Error('Veri seti yüklenemedi');
        return res.json();
      })
      .then((data) => {
        if (active) dispatch({ type: 'INIT_DATA', payload: data });
      })
      .catch((err) => {
        if (active) setLoadError(err.message);
      });

    return () => {
      active = false;
    };
  }, []);

  // Prosedürel Web Audio ses geri bildirimleri (saf yan etki; sessiz moda saygılı)
  const toggleSound = () => {
    setSoundMutedState((prev) => {
      const next = !prev;
      setSoundMuted(next);
      return next;
    });
  };

  const botSoundInitRef = useRef(false);
  useEffect(() => {
    if (!botSoundInitRef.current) {
      botSoundInitRef.current = true;
      return;
    }
    playBotSelectSound();
  }, [ctrl.selectedBotId]);

  useEffect(() => {
    if (!ctrl.lastEvent) return;
    if (ctrl.lastEvent.type === 'command') {
      playRepairSound();
      const becameNominal = Object.values(
        ctrl.lastEvent.log?.module_updates || {}
      ).includes('nominal');
      if (becameNominal) {
        setTimeout(() => playNominalChime(), 220);
      }
    } else if (ctrl.lastEvent.type === 'launch') {
      playLaunchSound();
    }
  }, [ctrl.lastEvent]);

  useEffect(() => {
    if (ctrl.toast?.kind === 'error') {
      playErrorSound();
    }
  }, [ctrl.toast]);

  // Kısa titreşim/toast otomatik temizleme
  useEffect(() => {
    if (!ctrl.toast && !ctrl.shakeActionId) return;
    const id = setTimeout(() => {
      dispatch({ type: 'CLEAR_TOAST' });
    }, 4500);
    return () => clearTimeout(id);
  }, [ctrl.toast, ctrl.shakeActionId]);

  const previewDeltas = useMemo(() => {
    if (!ctrl.sim || !hoveredCommand) return null;
    const p = previewCommand(ctrl.sim, hoveredCommand.bot_id, hoveredCommand.action_id);
    return p.ok ? p.deltas : null;
  }, [ctrl.sim, hoveredCommand]);

  const missionAnalysis = useMemo(() => {
    if (!ctrl.sim) return null;
    return analyzeMissionStatus(ctrl.sim);
  }, [ctrl.sim]);

  const novaBriefing = useMemo(() => {
    if (!ctrl.sim) return null;
    return getNovaBriefing(ctrl.sim);
  }, [ctrl.sim]);

  const modalBlockingControls =
    tutorialOpen ||
    Boolean(ctrl.sim?.mission?.departed) ||
    missionAnalysis?.status === 'unwinnable';

  // Aktif robotun üzerinde bulunduğu modül için yakınlık etkileşimini (görev veya kapsül kalkışı) hesapla
  const proximityPrompt = useMemo(() => {
    const sim = ctrl.sim;
    if (!sim || !proximityModuleId || sim.mission.departed) return null;

    // 1) Tüm kalkış koşulları tamamsa ve robot dock üzerindeyse: [E] Kapsülü Ayır
    if (proximityModuleId === 'dock' && checkLaunchReadiness(sim).ready) {
      return {
        kind: 'launch',
        moduleId: 'dock',
        ok: true,
        title: 'Kapsülü Ayır',
        costText: 'Kalkışa Hazır · 06:00 UTC öncesi',
      };
    }

    // 2) Modüle ait kalan görevleri (alternatifle kapanmamış olanlar) tara
    const completed = sim.completed_action_ids ?? [];
    const activeBot = sim.bots.find((b) => b.id === ctrl.selectedBotId);
    const candidates = (sim.repair_actions ?? []).filter((action) => {
      if (action.module_id !== proximityModuleId) return false;
      if (completed.includes(action.id)) return false;
      const blockedByExclusive = (action.exclusive_with ?? []).some((exId) =>
        completed.includes(exId)
      );
      return !blockedByExclusive;
    });

    if (candidates.length === 0) return null;

    const evaluated = candidates.map((action) => ({
      action,
      validation: validateCommand(sim, ctrl.selectedBotId, action.id),
      skillMatches: Boolean(activeBot?.skills.includes(action.required_skill)),
    }));

    const picked =
      evaluated.find((item) => item.validation.ok) ||
      evaluated.find((item) => item.skillMatches) ||
      evaluated[0];

    if (!picked) return null;

    const { action, validation } = picked;
    const costBase = `${action.energy_cost}E / ${action.duration_min} dk`;
    return {
      kind: 'action',
      moduleId: proximityModuleId,
      botId: ctrl.selectedBotId,
      actionId: action.id,
      ok: validation.ok,
      title: action.name,
      costText: validation.ok ? costBase : `${costBase} · Kilitli`,
    };
  }, [ctrl.sim, ctrl.selectedBotId, proximityModuleId]);

  const proximityPromptRef = useRef(null);
  proximityPromptRef.current = proximityPrompt;

  const handleProximityInteract = () => {
    const prompt = proximityPromptRef.current;
    if (!prompt) return;
    if (prompt.kind === 'launch') {
      dispatch({ type: 'LAUNCH' });
      return;
    }
    if (prompt.kind === 'action') {
      dispatch({
        type: 'EXECUTE_SINGLE',
        botId: prompt.botId,
        actionId: prompt.actionId,
      });
    }
  };

  // Klavye kısayolları:
  // - 1, 2, 3: Aktif robot seçimi (SPARK, PATCH, SCOUT)
  // - E / Space: Yakınlık etkileşimi (görev uygula veya kapsülü ayır)
  // - Shift+P / Alt+D: Jüri sunumu için Demo Hızlandırıcı (WASD 'D' ile çakışmaz)
  useEffect(() => {
    const BOT_KEY_MAP = {
      Digit1: 'spark',
      Numpad1: 'spark',
      Digit2: 'patch',
      Numpad2: 'patch',
      Digit3: 'scout',
      Numpad3: 'scout',
    };

    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      // Demo Hızlandırıcı: Alt+D veya Shift+P (D tuşu artık WASD hareketine ayrılmıştır)
      if (
        (e.altKey && (e.key === 'd' || e.key === 'D')) ||
        (e.shiftKey && !e.ctrlKey && !e.metaKey && (e.key === 'P' || e.key === 'p'))
      ) {
        e.preventDefault();
        setTutorialOpen(false);
        setDemoRunning((prev) => {
          const next = !prev;
          dispatch({
            type: 'SHOW_TOAST',
            toast: {
              kind: 'info',
              messageTR: next
                ? 'Demo Hızlandırıcı aktif (Shift+P): NOVA planı adım adım oynatılıyor...'
                : 'Demo Hızlandırıcı durduruldu.',
            },
          });
          return next;
        });
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey || modalBlockingControls) return;

      // 1, 2, 3 -> Robot seçimi
      const mappedBot = BOT_KEY_MAP[e.code];
      if (mappedBot) {
        e.preventDefault();
        dispatch({ type: 'SELECT_BOT', botId: mappedBot });
        return;
      }

      // E veya Space -> Yakınlık etkileşimi
      if (e.code === 'KeyE' || (e.code === 'Space' && proximityPromptRef.current)) {
        e.preventDefault();
        if (e.repeat) return;
        handleProximityInteract();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalBlockingControls]);

  useEffect(() => {
    if (!demoRunning || !ctrl.sim) return undefined;

    if (ctrl.sim.mission.departed || missionAnalysis?.status === 'unwinnable') {
      setDemoRunning(false);
      return undefined;
    }

    const timer = setTimeout(() => {
      const current = latestSimRef.current;
      if (!current) return;
      const briefing = getNovaBriefing(current);
      if (briefing.status === 'ready_to_launch') {
        dispatch({ type: 'LAUNCH' });
        setDemoRunning(false);
        return;
      }
      const nextCmd = briefing.tiers?.recommendedCommand;
      if (nextCmd) {
        dispatch({
          type: 'EXECUTE_SINGLE',
          botId: nextCmd.bot_id,
          actionId: nextCmd.action_id,
        });
      } else {
        setDemoRunning(false);
      }
    }, 1050);

    return () => clearTimeout(timer);
  }, [demoRunning, ctrl.sim, missionAnalysis?.status]);

  const hasProximityInitRef = useRef(false);
  const handleProximityChange = (moduleId) => {
    setProximityModuleId(moduleId);
    if (!hasProximityInitRef.current) {
      hasProximityInitRef.current = true;
      return;
    }
    if (moduleId) {
      dispatch({ type: 'SELECT_MODULE', moduleId });
    }
  };

  const handleSelectModule = (moduleId) => {
    dispatch({ type: 'SELECT_MODULE', moduleId });
    setActiveSideTab('module');
  };

  const handleReset = () => {
    setDemoRunning(false);
    dispatch({ type: 'RESET' });
  };

  if (loadError) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-status-critical/50 bg-space-900 p-6 text-center">
          <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-status-critical" />
          <h1 className="text-lg font-semibold">Görev Verisi Yüklenemedi</h1>
          <p className="mt-2 text-sm text-frost-200">{loadError}</p>
        </div>
      </main>
    );
  }

  if (!ctrl.sim) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <p className="text-frost-200">Aurora-26 telemetri bağlantısı kuruluyor...</p>
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-space-950 text-frost-50">
      <TopBar
        state={ctrl.sim}
        previewDeltas={previewDeltas}
        canUndo={ctrl.history.length > 0 && !ctrl.sim.mission.departed}
        onUndo={() => dispatch({ type: 'UNDO' })}
        onReset={handleReset}
      />

      {/* Açılış Turu (Login yok, tek tık veya Esc ile atlanabilir) */}
      <Tutorial open={tutorialOpen} onClose={() => setTutorialOpen(false)} />

      {/* Görev Sonu Ekranları (Zafer 1–3★ + Strateji Tablosu / Kilitlenme Teşhisi) */}
      <EndScreens
        state={ctrl.sim}
        missionAnalysis={missionAnalysis}
        invalidAttempts={ctrl.invalidAttempts}
        canUndo={ctrl.history.length > 0 && !ctrl.sim.mission.departed}
        onUndo={() => dispatch({ type: 'UNDO' })}
        onReset={handleReset}
      />

      {/* Yüzen Blueprint Toast Bildirimi */}
      {ctrl.toast && (
        <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex justify-end sm:left-auto">
          <div
            role={ctrl.toast.kind === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex max-w-md items-start justify-between gap-3 border px-4 py-3 font-mono text-xs font-semibold shadow-lg ${
              ctrl.toast.kind === 'error'
                ? 'border-[#EA580C] bg-[#F9F8F4] text-[#1E242B]'
                : ctrl.toast.kind === 'success'
                  ? 'border-[#15803D] bg-[#F9F8F4] text-[#1E242B]'
                  : 'border-[#1D4ED8] bg-[#F9F8F4] text-[#1E242B]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {ctrl.toast.kind === 'error' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" strokeWidth={1.5} />
              ) : ctrl.toast.kind === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" strokeWidth={1.5} />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" strokeWidth={1.5} />
              )}
              <span>{ctrl.toast.messageTR}</span>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'CLEAR_TOAST' })}
              aria-label="Bildirimi kapat"
              className="text-[#525866] hover:text-[#1E242B]"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}

      {/* Ana Daylight Blueprint Komuta Izgarası */}
      <main className="mx-auto grid max-w-[1480px] gap-4 p-4 lg:grid-cols-12">
        {/* Merkez Simülatör (Normalde 8 sütun, Geniş Sahne modunda 12 sütun) */}
        <section
          aria-label="Aurora-26 İstasyon Sahnesi"
          className={`space-y-3 ${wideScene ? 'lg:col-span-12' : 'lg:col-span-8'}`}
        >
          {/* Simülatör Üst Şeridi + Alt Sekmeler */}
          <div className="bp-panel p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E242B] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="border border-[#1E242B] bg-[#F9F8F4] px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-widest text-[#1E242B]">
                  [SIM-02]
                </span>
                <span className="font-display text-sm font-bold tracking-tight text-[#1E242B]">
                  STATION MODULE SIMULATOR // LIVE CAD VIEWPORT
                </span>
                {demoRunning && (
                  <button
                    type="button"
                    onClick={() => setDemoRunning(false)}
                    className="inline-flex items-center gap-1.5 border border-[#15803D] bg-[#15803D] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#F9F8F4] hover:opacity-90"
                  >
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    AUTO-DEMO (SHIFT+P STOP)
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-pressed={!soundMuted}
                  className="inline-flex items-center gap-1 border border-[#1E242B] bg-[#F9F8F4] px-2.5 py-1 font-bold text-[#1E242B] transition hover:bg-[#1D4ED8] hover:border-[#1D4ED8] hover:text-[#F9F8F4]"
                  title={soundMuted ? 'Ses efektlerini aç' : 'Ses efektlerini kapat'}
                >
                  {soundMuted ? (
                    <VolumeX className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-[#15803D]" strokeWidth={1.5} aria-hidden="true" />
                  )}
                  <span>{soundMuted ? 'SFX:OFF' : 'SFX:ON'}</span>
                </button>

                {viewMode === '3d' && !webglFallbackReason && (
                  <button
                    type="button"
                    onClick={() => setWideScene((prev) => !prev)}
                    aria-pressed={wideScene}
                    className={`inline-flex items-center gap-1 border px-2.5 py-1 font-bold transition ${
                      wideScene
                        ? 'border-[#1D4ED8] bg-[#1D4ED8] text-[#F9F8F4]'
                        : 'border-[#1E242B] bg-[#F9F8F4] text-[#1E242B] hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                    }`}
                    title="3D oyun sahnesini genişlet / normale al"
                  >
                    {wideScene ? (
                      <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    )}
                    <span>{wideScene ? 'STD' : 'WIDE'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setTutorialOpen(true)}
                  className="inline-flex items-center gap-1 border border-[#1E242B] bg-[#F9F8F4] px-2.5 py-1 font-bold text-[#1E242B] transition hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                  title="Kısa görev turunu aç"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-[#1D4ED8]" strokeWidth={1.5} aria-hidden="true" />
                  BRIEFING
                </button>
              </div>
            </div>

            {/* Simülatör Alt Sekmeleri */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                disabled={Boolean(webglFallbackReason)}
                className={`inline-flex items-center gap-1.5 border px-3 py-1 font-bold tracking-wider transition ${
                  viewMode === '3d' && !webglFallbackReason
                    ? 'border-[#1D4ED8] bg-[#1D4ED8] text-[#F9F8F4]'
                    : 'border-[#1E242B] bg-[#F9F8F4] text-[#1E242B] hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:opacity-40'
                }`}
              >
                <Box className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                [ 3D TACTICAL MAP ]
              </button>

              <button
                type="button"
                onClick={() => setViewMode('orbital')}
                className={`inline-flex items-center gap-1.5 border px-3 py-1 font-bold tracking-wider transition ${
                  viewMode === 'orbital'
                    ? 'border-[#1D4ED8] bg-[#1D4ED8] text-[#F9F8F4]'
                    : 'border-[#1E242B] bg-[#F9F8F4] text-[#1E242B] hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                }`}
              >
                <Activity className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                [ ORBITAL FLIGHT PATH ]
              </button>

              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 border px-3 py-1 font-bold tracking-wider transition ${
                  viewMode === 'list' || Boolean(webglFallbackReason)
                    ? 'border-[#1D4ED8] bg-[#1D4ED8] text-[#F9F8F4]'
                    : 'border-[#1E242B] bg-[#F9F8F4] text-[#1E242B] hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                }`}
              >
                <List className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                [ SYSTEM TELEMETRY ]
              </button>
            </div>
          </div>

          {viewMode === '3d' && !webglFallbackReason ? (
            <SceneCanvas
              state={ctrl.sim}
              selectedModuleId={ctrl.selectedModuleId}
              selectedBotId={ctrl.selectedBotId}
              lastEvent={ctrl.lastEvent}
              proximityPrompt={proximityPrompt}
              keyboardEnabled={!modalBlockingControls}
              onModuleSelect={handleSelectModule}
              onProximityChange={handleProximityChange}
              onInteract={handleProximityInteract}
              onWebGLFallback={(reason) =>
                setWebglFallbackReason(`WebGL kullanılamıyor (${reason})`)
              }
              className={wideScene ? 'h-[min(68dvh,600px)]' : 'h-[440px]'}
              fallback={
                <ModuleListFallback
                  modules={ctrl.sim.modules}
                  selectedModuleId={ctrl.selectedModuleId}
                  onModuleSelect={handleSelectModule}
                  fallbackReason="WebGL desteklenmediği için 2B erişilebilir moda geçildi"
                />
              }
            />
          ) : viewMode === 'orbital' ? (
            <div className="bp-panel flex h-[440px] flex-col justify-between p-5 font-mono">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E242B] pb-2 text-xs">
                <span className="font-bold text-[#1D4ED8]">
                  [ ORBITAL TRANSFER VECTOR // LEO 408 KM -&gt; EARTH RE-ENTRY ]
                </span>
                <span className="text-[#525866]">
                  TRANSIT: 120 MIN // TARGET: 25 DEC 06:00 UTC
                </span>
              </div>

              <svg
                viewBox="0 0 720 240"
                className="my-2 h-60 w-full border border-[#1E242B] bg-[#F9F8F4]"
                role="img"
                aria-label="Aurora-26 Dünya dönüş yörünge haritası"
              >
                {[60, 120, 180].map((y) => (
                  <line key={y} x1="0" y1={y} x2="720" y2={y} stroke="#1E242B" strokeOpacity="0.08" strokeWidth="1" />
                ))}
                {[120, 240, 360, 480, 600].map((x) => (
                  <line key={x} x1={x} y1="0" x2={x} y2="240" stroke="#1E242B" strokeOpacity="0.08" strokeWidth="1" />
                ))}

                {/* Celestial reference marker */}
                <g stroke="#1D4ED8" strokeWidth="1" opacity="0.8">
                  <line x1="360" y1="22" x2="360" y2="38" />
                  <line x1="352" y1="30" x2="368" y2="30" />
                  <circle cx="360" cy="30" r="3" fill="#1D4ED8" />
                </g>
                <text x="376" y="34" fill="#1D4ED8" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                  POLARIS-25 // CHRISTMAS EVE REF
                </text>

                {/* Cobalt Blueprint transfer orbit arc */}
                <path
                  d="M 90 170 Q 360 35 630 165"
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth="2.2"
                  strokeDasharray="6 4"
                />

                {/* Aurora-26 marker */}
                <rect x="80" y="160" width="20" height="20" fill="#F9F8F4" stroke="#1E242B" strokeWidth="2" />
                <text x="48" y="202" fill="#1E242B" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                  AURORA-26
                </text>
                <text x="48" y="216" fill="#525866" fontSize="9" fontFamily="JetBrains Mono, monospace">
                  ELAPSED: {ctrl.sim.mission.elapsed_min}m / 360m
                </text>

                {/* Earth arrival marker */}
                <circle cx="630" cy="165" r="24" fill="#15803D" fillOpacity="0.12" stroke="#15803D" strokeWidth="2" />
                <circle cx="630" cy="165" r="9" fill="#15803D" fillOpacity="0.35" />
                <text x="556" y="206" fill="#15803D" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                  EARTH ARRIVAL
                </text>
                <text x="556" y="220" fill="#525866" fontSize="9" fontFamily="JetBrains Mono, monospace">
                  25 DEC 06:00 UTC
                </text>
              </svg>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="border border-[#1E242B] bg-[#F9F8F4] p-2.5">
                  <span className="block text-[10px] text-[#525866]">DEPARTURE DEADLINE</span>
                  <strong className="text-[#EA580C]">04:00 UTC (360 MIN)</strong>
                </div>
                <div className="border border-[#1E242B] bg-[#F9F8F4] p-2.5">
                  <span className="block text-[10px] text-[#525866]">RE-ENTRY CORRIDOR</span>
                  <strong className="text-[#1D4ED8]">120 MIN NOMINAL</strong>
                </div>
                <div className="border border-[#1E242B] bg-[#F9F8F4] p-2.5">
                  <span className="block text-[10px] text-[#525866]">CAPSULE STATUS</span>
                  <strong className="text-[#15803D]">
                    {ctrl.sim.mission.departed ? 'IN TRANSIT' : 'DOCKED // READY'}
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <ModuleListFallback
              modules={ctrl.sim.modules}
              selectedModuleId={ctrl.selectedModuleId}
              onModuleSelect={handleSelectModule}
              fallbackReason={webglFallbackReason ?? 'KEYBOARD & ACCESSIBLE MATRIX ACTIVE'}
            />
          )}

          {!wideScene && (
            <div className="pt-1">
              <CommandDeck
                state={ctrl.sim}
                missionAnalysis={missionAnalysis}
                selectedBotId={ctrl.selectedBotId}
                onSelectBot={(botId) => dispatch({ type: 'SELECT_BOT', botId })}
                queue={ctrl.queue}
                onAddToQueue={(botId, actionId) =>
                  dispatch({ type: 'ADD_TO_QUEUE', botId, actionId })
                }
                onRemoveFromQueue={(index) =>
                  dispatch({ type: 'REMOVE_FROM_QUEUE', index })
                }
                onClearQueue={() => dispatch({ type: 'CLEAR_QUEUE' })}
                onExecuteSingle={(botId, actionId) =>
                  dispatch({ type: 'EXECUTE_SINGLE', botId, actionId })
                }
                onExecuteNextInQueue={() => dispatch({ type: 'EXECUTE_NEXT_QUEUE' })}
                onExecuteAllQueue={() => dispatch({ type: 'EXECUTE_ALL_QUEUE' })}
                hoveredCommand={hoveredCommand}
                onHoverCommand={setHoveredCommand}
                shakeActionId={ctrl.shakeActionId}
                canUndo={ctrl.history.length > 0 && !ctrl.sim.mission.departed}
                onUndo={() => dispatch({ type: 'UNDO' })}
                onReset={handleReset}
              />
            </div>
          )}
        </section>

        {wideScene && (
          <div className="lg:col-span-8">
            <CommandDeck
              state={ctrl.sim}
              missionAnalysis={missionAnalysis}
              selectedBotId={ctrl.selectedBotId}
              onSelectBot={(botId) => dispatch({ type: 'SELECT_BOT', botId })}
              queue={ctrl.queue}
              onAddToQueue={(botId, actionId) =>
                dispatch({ type: 'ADD_TO_QUEUE', botId, actionId })
              }
              onRemoveFromQueue={(index) =>
                dispatch({ type: 'REMOVE_FROM_QUEUE', index })
              }
              onClearQueue={() => dispatch({ type: 'CLEAR_QUEUE' })}
              onExecuteSingle={(botId, actionId) =>
                dispatch({ type: 'EXECUTE_SINGLE', botId, actionId })
              }
              onExecuteNextInQueue={() => dispatch({ type: 'EXECUTE_NEXT_QUEUE' })}
              onExecuteAllQueue={() => dispatch({ type: 'EXECUTE_ALL_QUEUE' })}
              hoveredCommand={hoveredCommand}
              onHoverCommand={setHoveredCommand}
              shakeActionId={ctrl.shakeActionId}
              canUndo={ctrl.history.length > 0 && !ctrl.sim.mission.departed}
              onUndo={() => dispatch({ type: 'UNDO' })}
              onReset={handleReset}
            />
          </div>
        )}

        {/* Sağ 4 Sütun: Pre-Flight Return Checklist + Sekmeli Teşhis / NOVA / Ekip / Günlük */}
        <aside className="space-y-4 lg:col-span-4">
          <LaunchChecklist
            state={ctrl.sim}
            onLaunch={() => dispatch({ type: 'LAUNCH' })}
          />

          {/* Blueprint Sekme Şeridi */}
          <div
            role="tablist"
            aria-label="Görev Bilgi Panelleri"
            className="grid grid-cols-4 border border-[#1E242B] bg-[#F9F8F4] font-mono text-xs"
          >
            {[
              { id: 'crew', label: 'CREW', icon: Users },
              { id: 'module', label: 'DIAG', icon: Activity },
              {
                id: 'nova',
                label: 'NOVA',
                icon: Sparkles,
                alert: Boolean(novaBriefing?.oxygenWarning),
              },
              {
                id: 'logs',
                label: 'LOGS',
                icon: Terminal,
              },
            ].map((tab) => {
              const TabIcon = tab.icon;
              const active = activeSideTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveSideTab(tab.id)}
                  className={`relative flex items-center justify-center gap-1 border-r border-[#1E242B] px-2 py-2.5 font-bold tracking-wider transition last:border-r-0 ${
                    active
                      ? 'bg-[#1D4ED8] text-[#F9F8F4]'
                      : 'text-[#1E242B] hover:bg-[#EAE6DC]'
                  }`}
                >
                  <TabIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                  {tab.alert && !active && (
                    <span
                      className="absolute right-1.5 top-1.5 h-2 w-2 bg-[#EA580C]"
                      aria-label="Oksijen uyarısı"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div role="tabpanel" aria-label="Seçili görev bilgi paneli">
            {activeSideTab === 'module' && (
              <ModulePanel
                state={ctrl.sim}
                selectedModuleId={ctrl.selectedModuleId}
                onSelectModule={handleSelectModule}
              />
            )}

            {activeSideTab === 'nova' && (
              <NovaPanel
                state={ctrl.sim}
                briefing={novaBriefing}
                onAddToQueue={(botId, actionId) =>
                  dispatch({ type: 'ADD_TO_QUEUE', botId, actionId })
                }
                onSelectModule={handleSelectModule}
              />
            )}

            {activeSideTab === 'crew' && <CrewPanel state={ctrl.sim} />}

            {activeSideTab === 'logs' && (
              <section
                aria-label="Görev Komut Kayıtları"
                className="bp-panel p-4"
              >
                <div className="mb-2 border-b border-[#1E242B] pb-2">
                  <span className="block font-mono text-[10px] font-bold tracking-widest text-[#525866]">
                    [LOG-06] // MISSION DISPATCH STREAM
                  </span>
                  <h2 className="flex items-center gap-1.5 font-display text-sm font-bold tracking-tight text-[#1E242B]">
                    <Terminal className="h-3.5 w-3.5 text-[#1D4ED8]" strokeWidth={1.5} aria-hidden="true" />
                    COMMAND LOGS ({ctrl.sim.mission_logs.length})
                  </h2>
                </div>
                {ctrl.sim.mission_logs.length === 0 ? (
                  <p className="font-mono text-xs text-[#525866]">
                    // NO COMMANDS EXECUTED — SCOUT ile &ldquo;Güç hattını tara&rdquo; görevini başlatın.
                  </p>
                ) : (
                  <ul className="max-h-96 divide-y divide-[#1E242B]/20 overflow-y-auto border border-[#1E242B] bg-[#F9F8F4] font-mono text-xs">
                    {[...ctrl.sim.mission_logs].reverse().map((entry) => (
                      <li key={entry.id} className="px-3 py-2">
                        <div className="flex items-center justify-between text-[10px] text-[#525866]">
                          <span>{entry.sim_clock_utc}</span>
                          <span>
                            +{entry.deltas.duration_min}m | {entry.deltas.energy}E |{' '}
                            {entry.deltas.oxygen}O2
                          </span>
                        </div>
                        <p className="mt-0.5 text-[#1E242B]">
                          <strong className="text-[#1D4ED8]">{entry.bot_name}</strong> //{' '}
                          {entry.action_name}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
