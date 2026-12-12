import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Box,
  CheckCircle2,
  HelpCircle,
  Info,
  List,
  Sparkles,
  Square,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import {
  createInitialState,
  executeCommand,
  previewCommand,
  launchCapsule,
  analyzeMissionStatus,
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

  // Jüri sunumu için gizli 'D' kısayolu: Demo Hızlandırıcı (NOVA planını adım adım oynatır)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setTutorialOpen(false);
        setDemoRunning((prev) => {
          const next = !prev;
          dispatch({
            type: 'SHOW_TOAST',
            toast: {
              kind: 'info',
              messageTR: next
                ? 'Demo Hızlandırıcı aktif (D): NOVA planı adım adım oynatılıyor...'
                : 'Demo Hızlandırıcı durduruldu.',
            },
          });
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

      {/* Yüzen Toast Bildirimi (Aşağı kaydırıldığında da görünür) */}
      {ctrl.toast && (
        <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex justify-end sm:left-auto">
          <div
            role={ctrl.toast.kind === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex max-w-md items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-md ${
              ctrl.toast.kind === 'error'
                ? 'border-status-critical bg-space-950/95 text-frost-50 ring-1 ring-status-critical/40'
                : ctrl.toast.kind === 'success'
                  ? 'border-status-nominal/70 bg-space-950/95 text-frost-50 ring-1 ring-status-nominal/30'
                  : 'border-aurora-gold/50 bg-space-950/95 text-frost-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {ctrl.toast.kind === 'error' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-critical" />
              ) : ctrl.toast.kind === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-nominal" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-aurora-gold" />
              )}
              <span>{ctrl.toast.messageTR}</span>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'CLEAR_TOAST' })}
              aria-label="Bildirimi kapat"
              className="text-frost-400 hover:text-frost-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Ana Görev Kontrol Izgarası */}
      <main className="mx-auto grid max-w-[1440px] gap-4 p-4 lg:grid-cols-12">
        {/* Sol 8 Sütun: 3D İstasyon Sahnesi / Erişilebilir Liste + Komuta Güvertesi */}
        <div className="space-y-4 lg:col-span-8">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold uppercase tracking-wider text-frost-200">
                  Aurora-26 İstasyon Görünümü
                </span>
                {demoRunning && (
                  <button
                    type="button"
                    onClick={() => setDemoRunning(false)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-aurora-emerald bg-aurora-emerald/15 px-3 py-0.5 text-sm font-semibold text-aurora-emerald hover:bg-aurora-emerald/25"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    Demo Oynatılıyor (D ile durdur)
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTutorialOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-space-700 bg-space-900 px-2.5 py-1 text-sm font-medium text-frost-200 transition hover:border-aurora-gold hover:text-frost-50"
                  title="Kısa görev turunu aç"
                >
                  <HelpCircle className="h-4 w-4 text-aurora-gold" aria-hidden="true" />
                  Görev Turu
                </button>

                <div className="inline-flex rounded-lg border border-space-700 bg-space-900 p-0.5 text-sm">
                  <button
                    type="button"
                    onClick={() => setViewMode('3d')}
                    disabled={Boolean(webglFallbackReason)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                      viewMode === '3d' && !webglFallbackReason
                        ? 'bg-aurora-gold text-space-950'
                        : 'text-frost-200 hover:text-frost-50 disabled:opacity-40'
                    }`}
                  >
                    <Box className="h-4 w-4" aria-hidden="true" />
                    3D Sahne
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                      viewMode === 'list' || Boolean(webglFallbackReason)
                        ? 'bg-aurora-gold text-space-950'
                        : 'text-frost-200 hover:text-frost-50'
                    }`}
                  >
                    <List className="h-4 w-4" aria-hidden="true" />
                    Liste Modu
                  </button>
                </div>
              </div>
            </div>

            {viewMode === '3d' && !webglFallbackReason ? (
              <SceneCanvas
                state={ctrl.sim}
                selectedModuleId={ctrl.selectedModuleId}
                lastEvent={ctrl.lastEvent}
                onModuleSelect={handleSelectModule}
                onWebGLFallback={(reason) =>
                  setWebglFallbackReason(`WebGL kullanılamıyor (${reason})`)
                }
                className="h-[420px]"
                fallback={
                  <ModuleListFallback
                    modules={ctrl.sim.modules}
                    selectedModuleId={ctrl.selectedModuleId}
                    onModuleSelect={handleSelectModule}
                    fallbackReason="WebGL desteklenmediği için 2B erişilebilir moda geçildi"
                  />
                }
              />
            ) : (
              <ModuleListFallback
                modules={ctrl.sim.modules}
                selectedModuleId={ctrl.selectedModuleId}
                onModuleSelect={handleSelectModule}
                fallbackReason={webglFallbackReason ?? 'Klavye & erişilebilir liste modu aktif'}
              />
            )}
          </div>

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

        {/* Sağ 4 Sütun: Kalkış Kontrolü + Sekmeli Teşhis / NOVA / Mürettebat / Günlük */}
        <aside className="space-y-4 lg:col-span-4">
          <LaunchChecklist
            state={ctrl.sim}
            onLaunch={() => dispatch({ type: 'LAUNCH' })}
          />

          {/* Sekme Seçici */}
          <div
            role="tablist"
            aria-label="Görev Bilgi Panelleri"
            className="grid grid-cols-4 gap-1 rounded-xl border border-space-700 bg-space-900 p-1 text-sm"
          >
            {[
              { id: 'module', label: 'Teşhis', icon: Activity },
              {
                id: 'nova',
                label: 'NOVA',
                icon: Sparkles,
                alert: Boolean(novaBriefing?.oxygenWarning),
              },
              { id: 'crew', label: 'Ekip', icon: Users },
              {
                id: 'logs',
                label: 'Günlük',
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
                  className={`relative flex items-center justify-center gap-1 rounded-lg px-2 py-2 font-semibold transition ${
                    active
                      ? 'bg-aurora-gold text-space-950'
                      : 'text-frost-200 hover:bg-space-800 hover:text-frost-50'
                  }`}
                >
                  <TabIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                  {tab.alert && !active && (
                    <span
                      className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-status-critical"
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
                className="rounded-xl border border-space-700 bg-space-900 p-4"
              >
                <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-frost-200">
                  <Terminal className="h-4 w-4 text-aurora-emerald" aria-hidden="true" />
                  Komut Günlüğü ({ctrl.sim.mission_logs.length})
                </h2>
                {ctrl.sim.mission_logs.length === 0 ? (
                  <p className="text-sm text-frost-400">
                    Henüz komut uygulanmadı. Başlamak için SCOUT ile &ldquo;Güç hattını tara&rdquo;
                    görevini deneyebilirsiniz.
                  </p>
                ) : (
                  <ul className="max-h-96 space-y-2 overflow-y-auto pr-1 text-sm">
                    {[...ctrl.sim.mission_logs].reverse().map((entry) => (
                      <li
                        key={entry.id}
                        className="rounded-lg border border-space-800 bg-space-950/70 px-3 py-2"
                      >
                        <div className="flex items-center justify-between font-mono text-frost-400">
                          <span>{entry.sim_clock_utc}</span>
                          <span>
                            +{entry.deltas.duration_min}dk · {entry.deltas.energy}E ·{' '}
                            {entry.deltas.oxygen}O₂
                          </span>
                        </div>
                        <p className="mt-0.5 text-frost-50">
                          <strong className="text-aurora-gold">{entry.bot_name}</strong>:{' '}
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
