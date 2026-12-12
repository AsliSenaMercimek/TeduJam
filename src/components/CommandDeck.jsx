import {
  Bot,
  Battery,
  Package,
  Play,
  FastForward,
  Plus,
  Trash2,
  CheckCircle2,
  Lock,
  AlertTriangle,
  Clock,
  Zap,
  Wind,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import {
  validateCommand,
  previewPlan,
  getCurrentOxygenRate,
} from '../engine/simulationEngine.js';

const SKILL_LABELS_TR = {
  electrical: 'Elektronik',
  mechanical: 'Mekanik',
  diagnostic: 'Teşhis',
  calibration: 'Kalibrasyon',
};

const MAX_BOT_BATTERY = {
  spark: 60,
  patch: 60,
  scout: 50,
};

export default function CommandDeck({
  state,
  missionAnalysis,
  selectedBotId,
  onSelectBot,
  queue,
  onAddToQueue,
  onRemoveFromQueue,
  onClearQueue,
  onExecuteSingle,
  onExecuteNextInQueue,
  onExecuteAllQueue,
  hoveredCommand,
  onHoverCommand,
  shakeActionId,
  canUndo,
  onUndo,
  onReset,
}) {
  const oxyRate = getCurrentOxygenRate(state);
  const queuePreview = queue.length > 0 ? previewPlan(state, queue) : null;
  const completed = state.completed_action_ids ?? [];

  const getPartName = (partId) =>
    state.inventory.find((p) => p.id === partId)?.name ?? partId;

  const getModuleName = (modId) =>
    state.modules.find((m) => m.id === modId)?.name ?? modId;

  return (
    <section
      aria-label="Robot Komuta Güvertesi ve Plan Kuyruğu"
      className="space-y-4 rounded-xl border border-space-700 bg-space-900 p-4"
    >
      {/* Kilitlenme (Unwinnable) veya Oksijen Uyarısı */}
      {missionAnalysis?.status === 'unwinnable' && (
        <div
          role="alert"
          className="rounded-xl border border-status-critical bg-status-critical/15 p-4 text-frost-50"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-status-critical"
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-bold text-status-critical">
                  Görev Kilitlendi — Güvenli Ayrılışa Ulaşılamıyor
                </h3>
                <p className="mt-1 text-sm text-frost-50">
                  {missionAnalysis.reasonTR}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {canUndo && (
                <button
                  type="button"
                  onClick={onUndo}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-frost-200/40 bg-space-900 px-3 py-1.5 text-xs font-semibold hover:bg-space-800"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Son Karara Dön
                </button>
              )}
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 rounded-lg bg-status-critical px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Mission
              </button>
            </div>
          </div>
        </div>
      )}

      {missionAnalysis?.status === 'winnable' && missionAnalysis.oxygenWarning && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-status-blocked/60 bg-status-blocked/15 px-3.5 py-2.5 text-sm text-frost-50"
        >
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-status-blocked"
            aria-hidden="true"
          />
          <span>{missionAnalysis.reasonTR}</span>
        </div>
      )}

      {/* 1. Robot Seçimi */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-frost-200">
            <Bot className="h-4 w-4 text-aurora-gold" aria-hidden="true" />
            1. Micro-Bot Seç
          </h2>
          <span className="text-xs text-frost-400">
            Şarj edilemez · Yetenek eşleşmesi zorunlu
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {state.bots.map((bot) => {
            const isSelected = selectedBotId === bot.id;
            const maxBat = MAX_BOT_BATTERY[bot.id] ?? 60;
            const batPct = Math.max(0, Math.min(100, (bot.battery_units / maxBat) * 100));
            const hoveredCost =
              hoveredCommand?.bot_id === bot.id
                ? state.repair_actions.find((a) => a.id === hoveredCommand.action_id)
                    ?.battery_cost ?? 0
                : 0;

            return (
              <button
                key={bot.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectBot(bot.id)}
                className={`rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? 'border-aurora-gold bg-space-800 ring-2 ring-aurora-gold/30'
                    : 'border-space-700 bg-space-950/60 hover:border-frost-400/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-frost-50">{bot.name}</span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-frost-200">
                    <Battery className="h-3.5 w-3.5 text-aurora-emerald" aria-hidden="true" />
                    {bot.battery_units}
                    {hoveredCost > 0 && (
                      <span className="text-status-blocked">-{hoveredCost}</span>
                    )}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {bot.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded bg-space-700/80 px-1.5 py-0.5 text-xs text-frost-200"
                    >
                      {SKILL_LABELS_TR[skill] ?? skill}
                    </span>
                  ))}
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-space-900">
                  <div
                    className={`h-full transition-all duration-300 ${
                      bot.battery_units <= 15 ? 'bg-status-critical' : 'bg-aurora-emerald'
                    }`}
                    style={{ width: `${batPct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Yedek Parça Envanteri */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-space-700/80 bg-space-950/60 px-3 py-2 text-xs">
        <span className="inline-flex items-center gap-1 font-semibold text-frost-200">
          <Package className="h-3.5 w-3.5 text-aurora-gold" aria-hidden="true" />
          Stok:
        </span>
        {state.inventory.map((part) => (
          <span
            key={part.id}
            className={`rounded-md border px-2 py-0.5 ${
              part.quantity > 0
                ? 'border-space-700 bg-space-800 text-frost-200'
                : 'border-space-800 bg-space-950 text-frost-400 line-through'
            }`}
          >
            {part.name}: <strong className="font-mono">{part.quantity}</strong>
          </span>
        ))}
      </div>

      {/* 3. Görev Kartları */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-frost-200">
            2. Onarım Görevleri ({completed.length}/{state.repair_actions.length})
          </h2>
          <span className="text-xs text-frost-400">
            Aktif robot: <strong className="text-aurora-gold">{selectedBotId.toUpperCase()}</strong> ·
            Geçersiz komuta tıklamak 0 kaynak harcar ve nedenini gösterir
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {state.repair_actions.map((action) => {
            const isDone = completed.includes(action.id);
            const validation = validateCommand(state, selectedBotId, action.id);
            const oxyCost = action.duration_min * oxyRate;
            const partEntries = Object.entries(action.parts_required ?? {});
            const isShaking = shakeActionId === action.id;

            return (
              <div
                key={action.id}
                onMouseEnter={() =>
                  onHoverCommand(
                    validation.ok ? { bot_id: selectedBotId, action_id: action.id } : null
                  )
                }
                onMouseLeave={() => onHoverCommand(null)}
                className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                  isShaking ? 'animate-pulse border-status-critical ring-2 ring-status-critical/50' : ''
                } ${
                  isDone
                    ? 'border-status-nominal/40 bg-status-nominal/10 opacity-80'
                    : validation.ok
                      ? 'border-space-700 bg-space-950/80 hover:border-aurora-gold/70'
                      : 'border-space-800 bg-space-950/40'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-frost-50">
                        {action.name}
                      </h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-frost-400">
                        <span>{getModuleName(action.module_id)}</span>
                        <span>·</span>
                        <span className="text-frost-200">
                          {SKILL_LABELS_TR[action.required_skill] ?? action.required_skill}
                        </span>
                        {action.id === 'comms_fix' && (
                          <span className="rounded bg-status-degraded/20 px-1.5 py-0.2 text-[11px] font-semibold text-status-degraded">
                            Opsiyonel
                          </span>
                        )}
                        {action.exclusive_with?.length > 0 && (
                          <span className="rounded bg-aurora-gold/15 px-1.5 py-0.2 text-[11px] font-semibold text-aurora-gold">
                            Alternatifli
                          </span>
                        )}
                      </div>
                    </div>

                    {isDone ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-status-nominal/20 px-2 py-0.5 text-xs font-bold text-status-nominal">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Tamamlandı
                      </span>
                    ) : !validation.ok ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-space-800 px-2 py-0.5 text-xs font-medium text-frost-400">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Kilitli
                      </span>
                    ) : null}
                  </div>

                  {/* Maliyet Rozetleri */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 font-mono text-xs text-frost-200">
                    <span className="inline-flex items-center gap-1 rounded bg-space-800 px-1.5 py-0.5">
                      <Clock className="h-3 w-3 text-aurora-gold" aria-hidden="true" />
                      {action.duration_min}dk
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-space-800 px-1.5 py-0.5">
                      <Zap className="h-3 w-3 text-aurora-gold" aria-hidden="true" />
                      -{action.energy_cost}E
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-space-800 px-1.5 py-0.5">
                      <Wind className="h-3 w-3 text-aurora-emerald" aria-hidden="true" />
                      -{oxyCost}O₂
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-space-800 px-1.5 py-0.5">
                      <Battery className="h-3 w-3 text-aurora-emerald" aria-hidden="true" />
                      -{action.battery_cost}P
                    </span>
                    {partEntries.map(([partId]) => (
                      <span
                        key={partId}
                        className="rounded bg-space-800 px-1.5 py-0.5 font-sans text-frost-200"
                      >
                        1× {getPartName(partId)}
                      </span>
                    ))}
                  </div>

                  {/* Kilit Nedeni */}
                  {!isDone && !validation.ok && (
                    <p className="mt-2 text-xs text-status-blocked">
                      {validation.messageTR}
                    </p>
                  )}
                </div>

                {/* Aksiyon Butonları */}
                {!isDone && (
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onExecuteSingle(selectedBotId, action.id)}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        validation.ok
                          ? 'bg-aurora-emerald text-space-950 hover:opacity-90'
                          : 'border border-space-700 bg-space-800/80 text-frost-200 hover:border-status-critical/60'
                      }`}
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Uygula
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddToQueue(selectedBotId, action.id)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-space-700 bg-space-800 px-2.5 py-1.5 text-xs font-medium text-frost-200 transition hover:border-aurora-gold/60 hover:text-frost-50"
                      title="Plan kuyruğuna ekle"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Kuyruğa Ekle
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Plan Kuyruğu ve Canlı Önizleme */}
      <div className="rounded-xl border border-space-700 bg-space-950/70 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-frost-50">
            Plan Kuyruğu ({queue.length} adım)
          </h3>
          {queue.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onExecuteNextInQueue}
                className="inline-flex items-center gap-1 rounded-lg bg-aurora-gold px-3 py-1.5 text-xs font-bold text-space-950 hover:opacity-90"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Sıradakini Uygula
              </button>
              <button
                type="button"
                onClick={onExecuteAllQueue}
                className="inline-flex items-center gap-1 rounded-lg bg-aurora-emerald px-3 py-1.5 text-xs font-bold text-space-950 hover:opacity-90"
              >
                <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                Tüm Planı Çalıştır
              </button>
              <button
                type="button"
                onClick={onClearQueue}
                className="inline-flex items-center gap-1 rounded-lg border border-space-700 bg-space-800 px-2.5 py-1.5 text-xs text-frost-200 hover:border-status-critical/60"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Temizle
              </button>
            </div>
          )}
        </div>

        {queue.length === 0 ? (
          <p className="mt-2 text-xs text-frost-400">
            Henüz kuyrukta görev yok. Görev kartlarından &ldquo;Kuyruğa Ekle&rdquo; diyerek
            çok adımlı planı önceden simüle edebilirsiniz.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {queuePreview && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                  queuePreview.ok
                    ? 'border-status-nominal/40 bg-status-nominal/10 text-frost-50'
                    : 'border-status-critical/50 bg-status-critical/15 text-frost-50'
                }`}
              >
                <span className="font-medium">
                  {queuePreview.ok
                    ? 'Plan geçerli:'
                    : `Adım #${queuePreview.firstErrorIndex + 1} geçersiz: ${queuePreview.firstError?.messageTR}`}
                </span>
                <span className="font-mono">
                  +{queuePreview.totalDeltas.duration_min} dk ·{' '}
                  {queuePreview.totalDeltas.energy}E ·{' '}
                  {queuePreview.totalDeltas.oxygen}O₂
                </span>
              </div>
            )}

            <ol className="space-y-1.5">
              {queue.map((cmd, idx) => {
                const step = queuePreview?.steps[idx];
                const act = state.repair_actions.find((a) => a.id === cmd.action_id);
                const isInvalidStep = step && !step.ok;

                return (
                  <li
                    key={`${cmd.bot_id}-${cmd.action_id}-${idx}`}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                      isInvalidStep
                        ? 'border-status-critical/60 bg-status-critical/10'
                        : 'border-space-800 bg-space-900'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-frost-400">#{idx + 1}</span>
                      <span className="rounded bg-space-800 px-1.5 py-0.5 font-mono font-semibold text-aurora-gold">
                        {cmd.bot_id.toUpperCase()}
                      </span>
                      <span className="font-medium text-frost-50">
                        {act?.name ?? cmd.action_id}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveFromQueue(idx)}
                      aria-label={`Adım ${idx + 1} kaldır`}
                      className="text-frost-400 hover:text-status-critical"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}
