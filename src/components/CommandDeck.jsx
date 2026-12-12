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

const BOT_SHORTCUT = {
  spark: '1',
  patch: '2',
  scout: '3',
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
      className="tac-panel space-y-4 p-4"
    >
      {/* Kilitlenme (Unwinnable) veya Oksijen Uyarısı */}
      {missionAnalysis?.status === 'unwinnable' && (
        <div
          role="alert"
          className="border border-[#EF4444] bg-[#EF4444]/15 p-3.5 font-mono text-xs text-[#E2E8F0]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]"
                aria-hidden="true"
              />
              <div>
                <h3 className="font-bold tracking-wider text-[#EF4444]">
                  [ MISSION LOCKOUT // LAUNCH UNREACHABLE ]
                </h3>
                <p className="mt-1 font-sans text-sm text-[#E2E8F0]">
                  {missionAnalysis.reasonTR}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {canUndo && (
                <button
                  type="button"
                  onClick={onUndo}
                  className="inline-flex items-center gap-1.5 border border-[#E2E8F0]/40 bg-[#0A0C0F] px-3 py-1.5 font-mono text-xs font-bold hover:border-[#F5A623]"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  [ UNDO ]
                </button>
              )}
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 border border-[#EF4444] bg-[#EF4444] px-3 py-1.5 font-mono text-xs font-bold text-[#0A0C0F] hover:opacity-90"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                [ RESET ]
              </button>
            </div>
          </div>
        </div>
      )}

      {missionAnalysis?.status === 'winnable' && missionAnalysis.oxygenWarning && (
        <div
          role="status"
          className="flex items-center gap-2.5 border border-[#F5A623] bg-[#F5A623]/10 px-3.5 py-2 font-mono text-xs text-[#E2E8F0]"
        >
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-[#F5A623]"
            aria-hidden="true"
          />
          <span>[ O2 MARGIN CRITICAL ] {missionAnalysis.reasonTR}</span>
        </div>
      )}

      {/* 1. ACTIVE MICRO-BOTS [ 1 - 2 - 3 TO SELECT ] */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#262B34] pb-2">
          <div>
            <span className="block font-mono text-[10px] tracking-widest text-[#64748B]">
              [BOT-05] // UNIT DISPATCH
            </span>
            <h2 className="font-mono text-xs font-bold tracking-wider text-[#E2E8F0]">
              ACTIVE MICRO-BOTS [ 1 - 2 - 3 TO SELECT ]
            </h2>
          </div>
          <span className="font-mono text-[11px] text-[#64748B]">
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
                    ? 'border-[#F5A623] bg-[#181C24]'
                    : 'border-[#262B34] bg-[#0A0C0F] hover:border-[#64748B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#E2E8F0]">
                    <span className="text-[#F5A623]">[{BOT_SHORTCUT[bot.id]}]</span>{' '}
                    {bot.name}
                  </span>
                  <span
                    className={`border px-1.5 py-0.5 text-[10px] font-bold tracking-wider ${
                      isSelected
                        ? 'border-[#0D9488] bg-[#0D9488]/20 text-[#0D9488]'
                        : 'border-[#262B34] text-[#64748B]'
                    }`}
                  >
                    {isSelected ? 'PILOTING' : 'STANDBY'}
                  </span>
                </div>

                <p className="mt-1 font-sans text-xs text-[#94A3B8]">
                  {BOT_ROLE_SUB[bot.id]}
                </p>

                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="text-[#64748B]">BATTERY:</span>
                  <span className="font-bold text-[#E2E8F0]">
                    {bot.battery_units}/{maxBat} U
                    {hoveredCost > 0 && (
                      <span className="ml-1 text-[#F5A623]">(-{hoveredCost})</span>
                    )}
                  </span>
                </div>

                {/* Segmented 10-bar tactical battery gauge */}
                <div className="mt-1 grid grid-cols-10 gap-0.5" aria-hidden="true">
                  {Array.from({ length: totalSegs }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-2 ${
                        idx < filledSegs
                          ? bot.battery_units <= 15
                            ? 'bg-[#EF4444]'
                            : isSelected
                              ? 'bg-[#F5A623]'
                              : 'bg-[#0D9488]'
                          : 'bg-[#181C24] ring-1 ring-[#262B34]'
                      }`}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Spare Parts Inventory Strip */}
      <div className="flex flex-wrap items-center gap-2 border border-[#262B34] bg-[#0A0C0F] px-3 py-2 font-mono text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#F5A623]">
          <Package className="h-3.5 w-3.5" aria-hidden="true" />
          PARTS MANIFEST:
        </span>
        {state.inventory.map((part) => (
          <span
            key={part.id}
            className={`border px-2 py-0.5 ${
              part.quantity > 0
                ? 'border-[#262B34] bg-[#12151B] text-[#E2E8F0]'
                : 'border-[#262B34]/50 bg-[#0A0C0F] text-[#475569] line-through'
            }`}
          >
            {part.name}: <strong>{part.quantity}</strong>
          </span>
        ))}
      </div>

      {/* 3. TACTICAL REPAIR PROTOCOLS (9 ACTIONS) */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#262B34] pb-2">
          <h2 className="font-mono text-xs font-bold tracking-wider text-[#E2E8F0]">
            TACTICAL REPAIR PROTOCOLS ({completed.length}/{state.repair_actions.length} COMPLETED)
          </h2>
          <span className="font-mono text-[11px] text-[#64748B]">
            ACTIVE UNIT: <strong className="text-[#F5A623]">{selectedBotId.toUpperCase()}</strong>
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
                  isShaking ? 'animate-pulse border-[#EF4444] ring-1 ring-[#EF4444]' : ''
                } ${
                  isDone
                    ? 'border-[#10B981]/40 bg-[#10B981]/5 opacity-75'
                    : validation.ok
                      ? 'border-[#262B34] bg-[#0A0C0F] hover:border-[#F5A623]'
                      : 'border-[#262B34]/70 bg-[#0A0C0F]/60'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block font-mono text-[10px] tracking-wider text-[#64748B]">
                        {action.module_id.toUpperCase()} // {SKILL_LABELS[action.required_skill] ?? action.required_skill}
                      </span>
                      <h3 className="mt-0.5 text-sm font-bold text-[#E2E8F0]">
                        {action.name}
                      </h3>
                    </div>

                    {isDone ? (
                      <span className="shrink-0 border border-[#10B981] bg-[#10B981]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#10B981]">
                        [ DONE ]
                      </span>
                    ) : validation.ok ? (
                      <span className="shrink-0 border border-[#0D9488] bg-[#0D9488]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0D9488]">
                        [ RDY ]
                      </span>
                    ) : (
                      <span className="shrink-0 border border-[#262B34] px-1.5 py-0.5 font-mono text-[10px] text-[#64748B]">
                        [ LOCK ]
                      </span>
                    )}
                  </div>

                  {/* Cost Strip */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[#CBD5E1]">
                    <span className="border border-[#262B34] bg-[#12151B] px-1.5 py-0.5">
                      {action.duration_min}m
                    </span>
                    <span className="border border-[#262B34] bg-[#12151B] px-1.5 py-0.5 text-[#F5A623]">
                      -{action.energy_cost}E
                    </span>
                    <span className="border border-[#262B34] bg-[#12151B] px-1.5 py-0.5 text-[#0D9488]">
                      -{action.battery_cost}B
                    </span>
                    <span className="border border-[#262B34] bg-[#12151B] px-1.5 py-0.5 text-[#94A3B8]">
                      -{oxyCost}O2
                    </span>
                    {action.id === 'comms_fix' && (
                      <span className="border border-[#F5A623]/50 px-1.5 py-0.5 text-[10px] text-[#F5A623]">
                        OPT
                      </span>
                    )}
                    {action.exclusive_with?.length > 0 && (
                      <span className="border border-[#F5A623]/50 px-1.5 py-0.5 text-[10px] text-[#F5A623]">
                        ALT
                      </span>
                    )}
                  </div>

                  {partEntries.length > 0 && (
                    <p className="mt-1.5 font-mono text-[10px] text-[#64748B]">
                      REQ PART: {partEntries.map(([pId]) => getPartName(pId)).join(', ')} ·{' '}
                      {getModuleName(action.module_id)}
                    </p>
                  )}

                  {!isDone && !validation.ok && (
                    <p className="mt-1.5 font-sans text-xs text-[#F5A623]">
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
                          ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981] hover:text-[#0A0C0F]'
                          : 'border-[#262B34] bg-[#12151B] text-[#94A3B8] hover:border-[#EF4444] hover:text-[#EF4444]'
                      }`}
                    >
                      <Play className="h-3 w-3" aria-hidden="true" />
                      EXEC
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddToQueue(selectedBotId, action.id)}
                      className="inline-flex items-center justify-center gap-1 border border-[#262B34] bg-[#12151B] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#CBD5E1] transition hover:border-[#F5A623] hover:text-[#F5A623]"
                      title="Plan kuyruğuna ekle"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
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
      <div className="border border-[#262B34] bg-[#0A0C0F] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-mono text-xs font-bold tracking-wider text-[#E2E8F0]">
            [ EXECUTION QUEUE // {queue.length} STEPS ]
          </h3>
          {queue.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={onExecuteNextInQueue}
                className="inline-flex items-center gap-1 border border-[#F5A623] bg-[#F5A623]/15 px-2.5 py-1 font-bold text-[#F5A623] hover:bg-[#F5A623] hover:text-[#0A0C0F]"
              >
                <Play className="h-3 w-3" aria-hidden="true" />
                STEP NEXT
              </button>
              <button
                type="button"
                onClick={onExecuteAllQueue}
                className="inline-flex items-center gap-1 border border-[#10B981] bg-[#10B981]/15 px-2.5 py-1 font-bold text-[#10B981] hover:bg-[#10B981] hover:text-[#0A0C0F]"
              >
                <FastForward className="h-3 w-3" aria-hidden="true" />
                RUN ALL
              </button>
              <button
                type="button"
                onClick={onClearQueue}
                className="inline-flex items-center gap-1 border border-[#262B34] bg-[#12151B] px-2 py-1 text-[#94A3B8] hover:border-[#EF4444] hover:text-[#EF4444]"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                CLR
              </button>
            </div>
          )}
        </div>

        {queue.length === 0 ? (
          <p className="mt-2 font-mono text-xs text-[#64748B]">
            // QUEUE EMPTY — Görev kartlarından [ + QUEUE ] veya NOVA panelinden adım ekleyerek çok adımlı planı önceden simüle edin.
          </p>
        ) : (
          <div className="mt-2.5 space-y-2">
            {queuePreview && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 border px-3 py-2 font-mono text-xs ${
                  queuePreview.ok
                    ? 'border-[#10B981]/60 bg-[#10B981]/10 text-[#E2E8F0]'
                    : 'border-[#EF4444] bg-[#EF4444]/15 text-[#E2E8F0]'
                }`}
              >
                <span>
                  {queuePreview.ok
                    ? '[ PLAN VALID ]'
                    : `[ STEP #${queuePreview.firstErrorIndex + 1} FAULT ] ${queuePreview.firstError?.messageTR}`}
                </span>
                <span>
                  +{queuePreview.totalDeltas.duration_min}m | {queuePreview.totalDeltas.energy}E |{' '}
                  {queuePreview.totalDeltas.oxygen}O2
                </span>
              </div>
            )}

            <ol className="divide-y divide-[#262B34] border border-[#262B34]">
              {queue.map((cmd, idx) => {
                const step = queuePreview?.steps[idx];
                const act = state.repair_actions.find((a) => a.id === cmd.action_id);
                const isInvalidStep = step && !step.ok;

                return (
                  <li
                    key={`${cmd.bot_id}-${cmd.action_id}-${idx}`}
                    className={`flex items-center justify-between gap-2 px-3 py-2 font-mono text-xs ${
                      isInvalidStep ? 'bg-[#EF4444]/10' : 'bg-[#12151B]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[#64748B]">0{idx + 1}</span>
                      <span className="border border-[#F5A623]/50 px-1.5 py-0.5 font-bold text-[#F5A623]">
                        {cmd.bot_id.toUpperCase()}
                      </span>
                      <span className="font-sans text-xs font-medium text-[#E2E8F0]">
                        {act?.name ?? cmd.action_id}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveFromQueue(idx)}
                      aria-label={`Adım ${idx + 1} kaldır`}
                      className="text-[#64748B] hover:text-[#EF4444]"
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
