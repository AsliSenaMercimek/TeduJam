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
  const [activeSideTab, setActiveSideTab] = useState('module');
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

      {/* Yüzen Taktiksel Toast Bildirimi */}
      {ctrl.toast && (
        <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex justify-end sm:left-auto">
          <div
            role={ctrl.toast.kind === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex max-w-md items-start justify-between gap-3 border px-4 py-3 font-mono text-xs font-medium shadow-2xl backdrop-blur-md ${
              ctrl.toast.kind === 'error'
                ? 'border-[#EF4444] bg-[#0A0C0F]/95 text-[#E2E8F0]'
                : ctrl.toast.kind === 'success'
                  ? 'border-[#10B981] bg-[#0A0C0F]/95 text-[#E2E8F0]'
                  : 'border-[#F5A623] bg-[#0A0C0F]/95 text-[#CBD5E1]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {ctrl.toast.kind === 'error' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
              ) : ctrl.toast.kind === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F5A623]" />
              )}
              <span>{ctrl.toast.messageTR}</span>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'CLEAR_TOAST' })}
              aria-label="Bildirimi kapat"
              className="text-[#64748B] hover:text-[#E2E8F0]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Ana Taktiksel Komuta Izgarası */}
      <main className="mx-auto grid max-w-[1480px] gap-4 p-4 lg:grid-cols-12">
        {/* Merkez Simülatör (Normalde 8 sütun, Geniş Sahne modunda 12 sütun) */}
        <section
          aria-label="Aurora-26 İstasyon Sahnesi"
          className={`space-y-3 ${wideScene ? 'lg:col-span-12' : 'lg:col-span-8'}`}
        >
          {/* Simülatör Üst Şeridi + Alt Sekmeler */}
          <div className="tac-panel p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262B34] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] tracking-widest text-[#64748B]">
                  [SIM-02]
                </span>
                <span className="font-mono text-xs font-bold tracking-wider text-[#E2E8F0]">
                  [ STATION MODULE SIMULATOR // LIVE TACTICAL VIEW ]
                </span>
                {demoRunning && (
                  <button
                    type="button"
                    onClick={() => setDemoRunning(false)}
                    className="inline-flex items-center gap-1.5 border border-[#10B981] bg-[#10B981]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#10B981] hover:bg-[#10B981]/25"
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
                  className="inline-flex items-center gap-1 border border-[#262B34] bg-[#0A0C0F] px-2.5 py-1 text-[#CBD5E1] transition hover:border-[#F5A623] hover:text-[#E2E8F0]"
                  title={soundMuted ? 'Ses efektlerini aç' : 'Ses efektlerini kapat'}
                >
                  {soundMuted ? (
                    <VolumeX className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
                  )}
                  <span>{soundMuted ? 'SFX:OFF' : 'SFX:ON'}</span>
                </button>

                {viewMode === '3d' && !webglFallbackReason && (
                  <button
                    type="button"
                    onClick={() => setWideScene((prev) => !prev)}
                    aria-pressed={wideScene}
                    className={`inline-flex items-center gap-1 border px-2.5 py-1 transition ${
                      wideScene
                        ? 'border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]'
                        : 'border-[#262B34] bg-[#0A0C0F] text-[#CBD5E1] hover:border-[#F5A623]'
                    }`}
                    title="3D oyun sahnesini genişlet / normale al"
                  >
                    {wideScene ? (
                      <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{wideScene ? 'STD' : 'WIDE'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setTutorialOpen(true)}
                  className="inline-flex items-center gap-1 border border-[#262B34] bg-[#0A0C0F] px-2.5 py-1 text-[#CBD5E1] transition hover:border-[#F5A623] hover:text-[#F5A623]"
                  title="Kısa görev turunu aç"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-[#F5A623]" aria-hidden="true" />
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
                    ? 'border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]'
                    : 'border-[#262B34] bg-[#0A0C0F] text-[#94A3B8] hover:border-[#64748B] hover:text-[#E2E8F0] disabled:opacity-40'
                }`}
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                [ 3D TACTICAL MAP ]
              </button>

              <button
                type="button"
                onClick={() => setViewMode('orbital')}
                className={`inline-flex items-center gap-1.5 border px-3 py-1 font-bold tracking-wider transition ${
                  viewMode === 'orbital'
                    ? 'border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]'
                    : 'border-[#262B34] bg-[#0A0C0F] text-[#94A3B8] hover:border-[#64748B] hover:text-[#E2E8F0]'
                }`}
              >
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                [ ORBITAL FLIGHT PATH ]
              </button>

              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 border px-3 py-1 font-bold tracking-wider transition ${
                  viewMode === 'list' || Boolean(webglFallbackReason)
                    ? 'border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]'
                    : 'border-[#262B34] bg-[#0A0C0F] text-[#94A3B8] hover:border-[#64748B] hover:text-[#E2E8F0]'
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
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
            <div className="tac-panel flex h-[440px] flex-col justify-between p-5 font-mono">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262B34] pb-2 text-xs">
                <span className="font-bold text-[#F5A623]">
                  [ ORBITAL TRANSFER VECTOR // LEO 408 KM -&gt; EARTH RE-ENTRY ]
                </span>
                <span className="text-[#64748B]">
                  TRANSIT: 120 MIN // TARGET: 25 DEC 06:00 UTC
                </span>
              </div>

              <svg
                viewBox="0 0 720 240"
                className="my-2 h-60 w-full border border-[#262B34] bg-[#0A0C0F]"
                role="img"
                aria-label="Aurora-26 Dünya dönüş yörünge haritası"
              >
                {/* Technical grid */}
                {[60, 120, 180].map((y) => (
                  <line key={y} x1="0" y1={y} x2="720" y2={y} stroke="#262B34" strokeWidth="0.6" />
                ))}
                {[120, 240, 360, 480, 600].map((x) => (
                  <line key={x} x1={x} y1="0" x2={x} y2="240" stroke="#262B34" strokeWidth="0.6" />
                ))}

                {/* Christmas-eve celestial star markers */}
                <g stroke="#F5A623" strokeWidth="0.9" opacity="0.65">
                  <line x1="360" y1="22" x2="360" y2="38" />
                  <line x1="352" y1="30" x2="368" y2="30" />
                  <circle cx="360" cy="30" r="3" fill="#F5A623" />
                </g>
                <text x="376" y="34" fill="#F5A623" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  POLARIS-25 // CHRISTMAS EVE REF
                </text>

                {/* Transfer orbit arc */}
                <path
                  d="M 90 170 Q 360 35 630 165"
                  fill="none"
                  stroke="#F5A623"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />

                {/* Aurora-26 station marker */}
                <rect x="80" y="160" width="20" height="20" fill="#12151B" stroke="#0D9488" strokeWidth="2" />
                <text x="48" y="202" fill="#E2E8F0" fontSize="11" fontFamily="JetBrains Mono, monospace">
                  AURORA-26
                </text>
                <text x="48" y="216" fill="#64748B" fontSize="9" fontFamily="JetBrains Mono, monospace">
                  ELAPSED: {ctrl.sim.mission.elapsed_min}m / 360m
                </text>

                {/* Earth arrival marker */}
                <circle cx="630" cy="165" r="24" fill="#0D9488" fillOpacity="0.18" stroke="#10B981" strokeWidth="2" />
                <circle cx="630" cy="165" r="10" fill="#10B981" fillOpacity="0.4" />
                <text x="562" y="206" fill="#10B981" fontSize="11" fontFamily="JetBrains Mono, monospace">
                  EARTH ARRIVAL
                </text>
                <text x="562" y="220" fill="#64748B" fontSize="9" fontFamily="JetBrains Mono, monospace">
                  25 DEC 06:00 UTC
                </text>
              </svg>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="border border-[#262B34] bg-[#0A0C0F] p-2.5">
                  <span className="block text-[10px] text-[#64748B]">DEPARTURE DEADLINE</span>
                  <strong className="text-[#F5A623]">04:00 UTC (360 MIN)</strong>
                </div>
                <div className="border border-[#262B34] bg-[#0A0C0F] p-2.5">
                  <span className="block text-[10px] text-[#64748B]">RE-ENTRY CORRIDOR</span>
                  <strong className="text-[#0D9488]">120 MIN NOMINAL</strong>
                </div>
                <div className="border border-[#262B34] bg-[#0A0C0F] p-2.5">
                  <span className="block text-[10px] text-[#64748B]">CAPSULE STATUS</span>
                  <strong className="text-[#10B981]">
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

        {/* Sağ 4 Sütun: Launch Clearance Matrix + Sekmeli Teşhis / NOVA / Ekip / Günlük */}
        <aside className="space-y-4 lg:col-span-4">
          <LaunchChecklist
            state={ctrl.sim}
            onLaunch={() => dispatch({ type: 'LAUNCH' })}
          />

          {/* Taktiksel Sekme Şeridi */}
          <div
            role="tablist"
            aria-label="Görev Bilgi Panelleri"
            className="grid grid-cols-4 border border-[#262B34] bg-[#12151B] font-mono text-xs"
          >
            {[
              { id: 'module', label: 'DIAG', icon: Activity },
              {
                id: 'nova',
                label: 'NOVA',
                icon: Sparkles,
                alert: Boolean(novaBriefing?.oxygenWarning),
              },
              { id: 'crew', label: 'CREW', icon: Users },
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
                  className={`relative flex items-center justify-center gap-1 border-r border-[#262B34] px-2 py-2.5 font-bold tracking-wider transition last:border-r-0 ${
                    active
                      ? 'bg-[#F5A623] text-[#0A0C0F]'
                      : 'text-[#94A3B8] hover:bg-[#181C24] hover:text-[#E2E8F0]'
                  }`}
                >
                  <TabIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                  {tab.alert && !active && (
                    <span
                      className="absolute right-1.5 top-1.5 h-2 w-2 bg-[#EF4444]"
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
                className="tac-panel p-4"
              >
                <div className="mb-2 border-b border-[#262B34] pb-2">
                  <span className="block font-mono text-[10px] tracking-widest text-[#64748B]">
                    [LOG-06] // MISSION DISPATCH STREAM
                  </span>
                  <h2 className="flex items-center gap-1.5 font-mono text-xs font-bold tracking-wider text-[#E2E8F0]">
                    <Terminal className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
                    COMMAND LOGS ({ctrl.sim.mission_logs.length})
                  </h2>
                </div>
                {ctrl.sim.mission_logs.length === 0 ? (
                  <p className="font-mono text-xs text-[#64748B]">
                    // NO COMMANDS EXECUTED — SCOUT ile &ldquo;Güç hattını tara&rdquo; görevini başlatın.
                  </p>
                ) : (
                  <ul className="max-h-96 divide-y divide-[#262B34] overflow-y-auto border border-[#262B34] bg-[#0A0C0F] font-mono text-xs">
                    {[...ctrl.sim.mission_logs].reverse().map((entry) => (
                      <li key={entry.id} className="px-3 py-2">
                        <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                          <span>{entry.sim_clock_utc}</span>
                          <span>
                            +{entry.deltas.duration_min}m | {entry.deltas.energy}E |{' '}
                            {entry.deltas.oxygen}O2
                          </span>
                        </div>
                        <p className="mt-0.5 text-[#E2E8F0]">
                          <strong className="text-[#F5A623]">{entry.bot_name}</strong> //{' '}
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
