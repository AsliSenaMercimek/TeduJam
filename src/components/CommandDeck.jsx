import {
  Play,
  FastForward,
  Plus,
  Trash2,
  AlertTriangle,
  RotateCcw,
  Undo2,
  Package,
} from 'lucide-react';
import {
  validateCommand,
  previewPlan,
  getCurrentOxygenRate,
} from '../engine/simulationEngine.js';

const SKILL_LABELS = {
  electrical: 'ELECTRONICS',
  mechanical: 'MECHANICAL',
  diagnostic: 'DIAGNOSTIC',
  calibration: 'CALIBRATION',
};

const MAX_BOT_BATTERY = {
  spark: 60,
  patch: 60,
  scout: 50,
};

const BOT_UNIT_CODE = {
  spark: 'UNIT-01',
  patch: 'UNIT-02',
  scout: 'UNIT-03',
};

const BOT_ROLE_SUB = {
  spark: 'Electronics & Power',
  patch: 'Mechanical & Life',
  scout: 'Diagnostic & Calib',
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
      className="bp-panel space-y-4 p-4"
    >
      {/* Kilitlenme (Unwinnable) veya Oksijen Uyarısı */}
      {missionAnalysis?.status === 'unwinnable' && (
        <div
          role="alert"
          className="border border-[#EA580C] bg-[#F9F8F4] p-3.5 font-mono text-xs text-[#1E242B]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div>
                <h3 className="font-bold tracking-wider text-[#EA580C]">
                  [ MISSION LOCKOUT // LAUNCH UNREACHABLE ]
                </h3>
                <p className="mt-1 font-sans text-sm text-[#1E242B]">
                  {missionAnalysis.reasonTR}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {canUndo && (
                <button
                  type="button"
                  onClick={onUndo}
                  className="inline-flex items-center gap-1.5 border border-[#1E242B] bg-[#EAE6DC] px-3 py-1.5 font-mono text-xs font-bold hover:bg-[#1E242B] hover:text-[#F9F8F4]"
                >
                  <Undo2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  [ UNDO ]
                </button>
              )}
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 border border-[#EA580C] bg-[#EA580C] px-3 py-1.5 font-mono text-xs font-bold text-[#F9F8F4] hover:opacity-90"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                [ RESET ]
              </button>
            </div>
          </div>
        </div>
      )}

      {missionAnalysis?.status === 'winnable' && missionAnalysis.oxygenWarning && (
        <div
          role="status"
          className="flex items-center gap-2.5 border border-[#EA580C] bg-[#F9F8F4] px-3.5 py-2 font-mono text-xs text-[#1E242B]"
        >
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-[#EA580C]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>
            <strong className="text-[#EA580C]">[O2 MARGIN]</strong> {missionAnalysis.reasonTR}
          </span>
        </div>
      )}

      {/* 1. MICRO-BOT DISPATCH (UNIT-01..03) */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#1E242B] pb-2">
          <div>
            <span className="block font-mono text-[10px] font-bold tracking-widest text-[#525866]">
              [BOT-05] // MICRO-BOT DISPATCH
            </span>
            <h2 className="font-display text-sm font-bold tracking-tight text-[#1E242B]">
              ACTIVE MICRO-BOT UNITS [ 1 - 2 - 3 ]
            </h2>
          </div>
          <span className="font-mono text-[11px] text-[#525866]">
            NO RECHARGE // SKILL LOCK ACTIVE
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {state.bots.map((bot) => {
            const isSelected = selectedBotId === bot.id;
            const maxBat = MAX_BOT_BATTERY[bot.id] ?? 60;
            const totalSegs = 10;
            const filledSegs = Math.round((bot.battery_units / maxBat) * totalSegs);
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
                className={`border p-3 text-left font-mono transition ${
                  isSelected
                    ? 'border-2 border-[#1D4ED8] bg-[#F9F8F4]'
                    : 'border-[#1E242B] bg-[#F9F8F4]/75 hover:bg-[#F9F8F4]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1E242B]">
                    <span className="text-[#1D4ED8]">{BOT_UNIT_CODE[bot.id]}:</span>{' '}
                    {bot.name}
                  </span>
                  <span
                    className={`border px-1.5 py-0.5 text-[10px] font-bold tracking-wider ${
                      isSelected
                        ? 'border-[#1D4ED8] bg-[#1D4ED8] text-[#F9F8F4]'
                        : 'border-[#1E242B]/30 bg-[#EAE6DC] text-[#525866]'
                    }`}
                  >
                    {isSelected ? 'PILOTING' : 'STANDBY'}
                  </span>
                </div>

                <p className="mt-1 font-sans text-xs text-[#525866]">
                  {BOT_ROLE_SUB[bot.id]}
                </p>

                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="text-[#525866]">BATTERY:</span>
                  <span className="font-bold text-[#1E242B]">
                    {bot.battery_units}/{maxBat} U
                    {hoveredCost > 0 && (
                      <span className="ml-1 text-[#EA580C]">(-{hoveredCost})</span>
                    )}
                  </span>
                </div>

                {/* Segmented 10-bar blueprint battery gauge */}
                <div className="mt-1 grid grid-cols-10 gap-0.5" aria-hidden="true">
                  {Array.from({ length: totalSegs }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-2 border border-[#1E242B]/40 ${
                        idx < filledSegs
                          ? bot.battery_units <= 15
                            ? 'bg-[#EA580C]'
                            : isSelected
                              ? 'bg-[#1D4ED8]'
                              : 'bg-[#15803D]'
                          : 'bg-[#EAE6DC]'
                      }`}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Spare Parts Manifest */}
      <div className="flex flex-wrap items-center gap-2 border border-[#1E242B] bg-[#F9F8F4] px-3 py-2 font-mono text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#1D4ED8]">
          <Package className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          PARTS MANIFEST:
        </span>
        {state.inventory.map((part) => (
          <span
            key={part.id}
            className={`border px-2 py-0.5 ${
              part.quantity > 0
                ? 'border-[#1E242B]/40 bg-[#EAE6DC] text-[#1E242B]'
                : 'border-[#1E242B]/20 bg-[#F4F2EC] text-[#525866] line-through'
            }`}
          >
            {part.name}: <strong>{part.quantity}</strong>
          </span>
        ))}
      </div>

      {/* 3. 3x3 MISSION REPAIR PROTOCOLS */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#1E242B] pb-2">
          <h2 className="font-display text-sm font-bold tracking-tight text-[#1E242B]">
            MISSION REPAIR PROTOCOLS ({completed.length}/{state.repair_actions.length} COMPLETED)
          </h2>
          <span className="font-mono text-[11px] text-[#525866]">
            ACTIVE UNIT: <strong className="text-[#1D4ED8]">{selectedBotId.toUpperCase()}</strong>
          </span>
        </div>

        <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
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
                className={`flex flex-col justify-between border p-3 transition ${
                  isShaking ? 'animate-pulse border-2 border-[#EA580C]' : ''
                } ${
                  isDone
                    ? 'border-[#15803D]/50 bg-[#F9F8F4]/60 opacity-80'
                    : validation.ok
                      ? 'border-[#1E242B] bg-[#F9F8F4] hover:border-[#1D4ED8]'
                      : 'border-[#1E242B]/40 bg-[#F4F2EC]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block font-mono text-[10px] font-bold tracking-wider text-[#525866]">
                        {action.module_id.toUpperCase()} // {SKILL_LABELS[action.required_skill] ?? action.required_skill}
                      </span>
                      <h3 className="mt-0.5 font-display text-sm font-bold text-[#1E242B]">
                        {action.name}
                      </h3>
                    </div>

                    {isDone ? (
                      <span className="shrink-0 border border-[#15803D] bg-[#15803D] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F9F8F4]">
                        [DONE]
                      </span>
                    ) : validation.ok ? (
                      <span className="shrink-0 border border-[#1D4ED8] bg-[#F9F8F4] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1D4ED8]">
                        [RDY]
                      </span>
                    ) : (
                      <span className="shrink-0 border border-[#1E242B]/30 bg-[#EAE6DC] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#525866]">
                        [LOCK]
                      </span>
                    )}
                  </div>

                  {/* Cost Strip */}
                  <div className="mt-2 flex flex-wrap items-center gap-1 font-mono text-[11px] text-[#1E242B]">
                    <span className="border border-[#1E242B]/30 bg-[#EAE6DC] px-1.5 py-0.5 font-semibold">
                      {action.duration_min}m
                    </span>
                    <span className="border border-[#1E242B]/30 bg-[#EAE6DC] px-1.5 py-0.5 font-semibold text-[#1D4ED8]">
                      -{action.energy_cost}E
                    </span>
                    <span className="border border-[#1E242B]/30 bg-[#EAE6DC] px-1.5 py-0.5 font-semibold text-[#15803D]">
                      -{action.battery_cost}B
                    </span>
                    <span className="border border-[#1E242B]/30 bg-[#EAE6DC] px-1.5 py-0.5 text-[#525866]">
                      -{oxyCost}O2
                    </span>
                    {action.id === 'comms_fix' && (
                      <span className="border border-[#B45309] px-1.5 py-0.5 text-[10px] font-bold text-[#B45309]">
                        OPT
                      </span>
                    )}
                    {action.exclusive_with?.length > 0 && (
                      <span className="border border-[#1D4ED8] px-1.5 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                        ALT
                      </span>
                    )}
                  </div>

                  {partEntries.length > 0 && (
                    <p className="mt-1.5 font-mono text-[10px] text-[#525866]">
                      PART: {partEntries.map(([pId]) => getPartName(pId)).join(', ')} ·{' '}
                      {getModuleName(action.module_id)}
                    </p>
                  )}

                  {!isDone && !validation.ok && (
                    <p className="mt-1.5 font-sans text-xs font-medium text-[#EA580C]">
                      {validation.messageTR}
                    </p>
                  )}
                </div>

                {!isDone && (
                  <div className="mt-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onExecuteSingle(selectedBotId, action.id)}
                      className={`inline-flex flex-1 items-center justify-center gap-1 border px-2.5 py-1.5 font-mono text-[11px] font-bold tracking-wider transition ${
                        validation.ok
                          ? 'border-[#15803D] bg-[#15803D] text-[#F9F8F4] hover:opacity-95'
                          : 'border-[#1E242B]/40 bg-[#EAE6DC] text-[#525866] hover:border-[#EA580C] hover:text-[#EA580C]'
                      }`}
                    >
                      <Play className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      EXEC
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddToQueue(selectedBotId, action.id)}
                      className="inline-flex items-center justify-center gap-1 border border-[#1E242B] bg-[#F9F8F4] px-2.5 py-1.5 font-mono text-[11px] font-bold text-[#1E242B] transition hover:bg-[#1D4ED8] hover:border-[#1D4ED8] hover:text-[#F9F8F4]"
                      title="Plan kuyruğuna ekle"
                    >
                      <Plus className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      QUEUE
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Plan Queue & Live Preview */}
      <div className="border border-[#1E242B] bg-[#F9F8F4] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-mono text-xs font-bold tracking-wider text-[#1E242B]">
            [ EXECUTION QUEUE // {queue.length} STEPS ]
          </h3>
          {queue.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={onExecuteNextInQueue}
                className="inline-flex items-center gap-1 border border-[#1D4ED8] bg-[#1D4ED8] px-2.5 py-1 font-bold text-[#F9F8F4] hover:opacity-95"
              >
                <Play className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                STEP NEXT
              </button>
              <button
                type="button"
                onClick={onExecuteAllQueue}
                className="inline-flex items-center gap-1 border border-[#15803D] bg-[#15803D] px-2.5 py-1 font-bold text-[#F9F8F4] hover:opacity-95"
              >
                <FastForward className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                RUN ALL
              </button>
              <button
                type="button"
                onClick={onClearQueue}
                className="inline-flex items-center gap-1 border border-[#1E242B] bg-[#EAE6DC] px-2 py-1 font-bold text-[#1E242B] hover:border-[#EA580C] hover:text-[#EA580C]"
              >
                <Trash2 className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                CLR
              </button>
            </div>
          )}
        </div>

        {queue.length === 0 ? (
          <p className="mt-2 font-mono text-xs text-[#525866]">
            // QUEUE EMPTY — Görev kartlarından [ + QUEUE ] veya NOVA panelinden adım ekleyerek çok adımlı planı önceden simüle edin.
          </p>
        ) : (
          <div className="mt-2.5 space-y-2">
            {queuePreview && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 border px-3 py-2 font-mono text-xs ${
                  queuePreview.ok
                    ? 'border-[#15803D] bg-[#15803D]/10 text-[#1E242B]'
                    : 'border-[#EA580C] bg-[#EA580C]/10 text-[#1E242B]'
                }`}
              >
                <span className="font-bold">
                  {queuePreview.ok
                    ? '[PLAN VALID]'
                    : `[STEP #${queuePreview.firstErrorIndex + 1} FAULT] ${queuePreview.firstError?.messageTR}`}
                </span>
                <span>
                  +{queuePreview.totalDeltas.duration_min}m | {queuePreview.totalDeltas.energy}E |{' '}
                  {queuePreview.totalDeltas.oxygen}O2
                </span>
              </div>
            )}

            <ol className="divide-y divide-[#1E242B]/20 border border-[#1E242B]">
              {queue.map((cmd, idx) => {
                const step = queuePreview?.steps[idx];
                const act = state.repair_actions.find((a) => a.id === cmd.action_id);
                const isInvalidStep = step && !step.ok;

                return (
                  <li
                    key={`${cmd.bot_id}-${cmd.action_id}-${idx}`}
                    className={`flex items-center justify-between gap-2 px-3 py-2 font-mono text-xs ${
                      isInvalidStep ? 'bg-[#EA580C]/10' : 'bg-[#EAE6DC]/50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[#525866]">0{idx + 1}</span>
                      <span className="border border-[#1E242B] bg-[#F9F8F4] px-1.5 py-0.5 font-bold text-[#1D4ED8]">
                        {cmd.bot_id.toUpperCase()}
                      </span>
                      <span className="font-sans text-xs font-semibold text-[#1E242B]">
                        {act?.name ?? cmd.action_id}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveFromQueue(idx)}
                      aria-label={`Adım ${idx + 1} kaldır`}
                      className="text-[#525866] hover:text-[#EA580C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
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
