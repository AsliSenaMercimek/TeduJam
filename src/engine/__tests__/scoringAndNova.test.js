import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  createInitialState,
  executeCommand,
  launchCapsule,
  validateCommand,
} from '../simulationEngine.js';
import { evaluateMissionScore, getStrategyComparison } from '../scoring.js';
import { getNovaBriefing } from '../novaHints.js';

const rawDataset = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/space_station.json'), 'utf-8')
);

function runPlan(commands) {
  let state = createInitialState(rawDataset);
  for (const [botId, actionId] of commands) {
    state = executeCommand(state, botId, actionId).state;
  }
  return state;
}

describe('Puanlama (scoring.js) ve Yerel NOVA (novaHints.js)', () => {
  it('Hızlı temiz planda 3 yıldız, comms_fix eklenince 2 yıldız verir', () => {
    const cleanFast = launchCapsule(
      runPlan([
        ['scout', 'scan'],
        ['spark', 'power_fix'],
        ['patch', 'life_fast'],
        ['spark', 'attitude_fix'],
        ['scout', 'calibrate'],
        ['patch', 'dock_fix'],
        ['scout', 'verify'],
      ])
    ).state;

    const score3 = evaluateMissionScore(cleanFast, { invalidAttempts: 0 });
    expect(score3.stars).toBe(3);
    expect(score3.criteria.every((c) => c.passed)).toBe(true);

    const scoreWithInvalid = evaluateMissionScore(cleanFast, { invalidAttempts: 1 });
    expect(scoreWithInvalid.stars).toBe(2);

    const withComms = launchCapsule(
      runPlan([
        ['scout', 'scan'],
        ['spark', 'power_fix'],
        ['patch', 'life_fast'],
        ['spark', 'comms_fix'],
        ['spark', 'attitude_fix'],
        ['scout', 'calibrate'],
        ['patch', 'dock_fix'],
        ['scout', 'verify'],
      ])
    ).state;
    const scoreComms = evaluateMissionScore(withComms, { invalidAttempts: 0 });
    expect(scoreComms.stars).toBe(2);

    const rows = getStrategyComparison(cleanFast);
    expect(rows).toHaveLength(3);
    expect(rows[2].isCurrent).toBe(true);
    expect(rows[2].oxygen_left).toBe(190);
  });

  it('NOVA başlangıçta nova_01 ve geçerli ilk komut (scout/scan) önerir', () => {
    const s0 = createInitialState(rawDataset);
    const briefing = getNovaBriefing(s0);

    expect(briefing.status).toBe('winnable');
    expect(briefing.contextualMessages.find((m) => m.id === 'nova_01').active).toBe(true);
    expect(briefing.tiers.recommendedCommand.bot_id).toBe('scout');
    expect(briefing.tiers.recommendedCommand.action_id).toBe('scan');

    const check = validateCommand(
      s0,
      briefing.tiers.recommendedCommand.bot_id,
      briefing.tiers.recommendedCommand.action_id
    );
    expect(check.ok).toBe(true);
  });

  it('NOVA kilitlenme (unwinnable) durumunda uyarı ve null öneri döndürür', () => {
    const doomed = runPlan([
      ['scout', 'scan'],
      ['spark', 'power_fix'],
      ['spark', 'attitude_fix'],
      ['scout', 'calibrate'],
      ['patch', 'dock_fix'],
      ['patch', 'life_eco'],
    ]);
    const briefing = getNovaBriefing(doomed);
    expect(briefing.status).toBe('unwinnable');
    expect(briefing.oxygenWarning).toBe(true);
    expect(briefing.alertTR).toContain('Oksijen');
    expect(briefing.tiers.recommendedCommand).toBeNull();
  });
});
