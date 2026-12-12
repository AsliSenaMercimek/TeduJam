import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  createInitialState,
  validateCommand,
  executeCommand,
  previewCommand,
  previewPlan,
  checkLaunchReadiness,
  launchCapsule,
  analyzeMissionStatus,
  formatSimTimeUTC,
} from '../simulationEngine.js';

const rawDataset = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/space_station.json'), 'utf-8')
);

function runSequence(commands) {
  let state = createInitialState(rawDataset);
  for (const [botId, actionId] of commands) {
    const res = executeCommand(state, botId, actionId);
    expect(res.ok, `Beklenmeyen hata (${botId}/${actionId}): ${res.error?.messageTR}`).toBe(true);
    state = res.state;
  }
  return state;
}

describe('Aurora-26 Simülasyon Motoru — Zorunlu Birim Testleri (§9)', () => {
  it('1. Resmi örnek: scout/scan → E212, O430, SCOUT 42, t15', () => {
    const initial = createInitialState(rawDataset);
    const res = executeCommand(initial, 'scout', 'scan');

    expect(res.ok).toBe(true);
    expect(res.state.resources.energy_units).toBe(212);
    expect(res.state.resources.oxygen_units).toBe(430);
    expect(res.state.bots.find((b) => b.id === 'scout').battery_units).toBe(42);
    expect(res.state.mission.elapsed_min).toBe(15);
    expect(formatSimTimeUTC(res.state)).toBe('22:15 UTC');
  });

  it('2. Hızlı plan (life_fast): t190, 01:10 UTC, E70, O190, piller 15/27/17 → launch ✅', () => {
    const state = runSequence([
      ['scout', 'scan'],
      ['spark', 'power_fix'],
      ['patch', 'life_fast'],
      ['spark', 'attitude_fix'],
      ['scout', 'calibrate'],
      ['patch', 'dock_fix'],
      ['scout', 'verify'],
    ]);

    expect(state.mission.elapsed_min).toBe(190);
    expect(formatSimTimeUTC(state)).toBe('01:10 UTC');
    expect(state.resources.energy_units).toBe(70);
    expect(state.resources.oxygen_units).toBe(190);
    expect(state.bots.find((b) => b.id === 'spark').battery_units).toBe(15);
    expect(state.bots.find((b) => b.id === 'patch').battery_units).toBe(27);
    expect(state.bots.find((b) => b.id === 'scout').battery_units).toBe(17);

    const readiness = checkLaunchReadiness(state);
    expect(readiness.ready).toBe(true);

    const launch = launchCapsule(state);
    expect(launch.ok).toBe(true);
    expect(launch.state.mission.departed).toBe(true);
    expect(launch.arrivalTime).toBe('2026-12-25T03:10:00.000Z');
  });

  it('3. Ekonomik plan (life_eco): t215, 01:35 UTC, E87, O140, piller 15/20/17 → launch ✅', () => {
    const state = runSequence([
      ['scout', 'scan'],
      ['spark', 'power_fix'],
      ['patch', 'life_eco'],
      ['spark', 'attitude_fix'],
      ['scout', 'calibrate'],
      ['patch', 'dock_fix'],
      ['scout', 'verify'],
    ]);

    expect(state.mission.elapsed_min).toBe(215);
    expect(formatSimTimeUTC(state)).toBe('01:35 UTC');
    expect(state.resources.energy_units).toBe(87);
    expect(state.resources.oxygen_units).toBe(140);
    expect(state.bots.find((b) => b.id === 'spark').battery_units).toBe(15);
    expect(state.bots.find((b) => b.id === 'patch').battery_units).toBe(20);
    expect(state.bots.find((b) => b.id === 'scout').battery_units).toBe(17);

    const launch = launchCapsule(state);
    expect(launch.ok).toBe(true);
    expect(launch.state.mission.departed).toBe(true);
  });

  it('4. life_eco sırasında oksijen hızı 2/dk, sonraki görevden itibaren 1/dk', () => {
    const afterPower = runSequence([
      ['scout', 'scan'],
      ['spark', 'power_fix'],
    ]);
    // 50 dk * 2 = 100 tüketildi → 360 kaldı
    expect(afterPower.resources.oxygen_units).toBe(360);

    const lifeRes = executeCommand(afterPower, 'patch', 'life_eco');
    expect(lifeRes.ok).toBe(true);
    // life_eco 55 dk * 2 = 110 oksijen tüketmeli (eski hız!) → 250
    expect(lifeRes.deltas.oxygen).toBe(-110);
    expect(lifeRes.deltas.oxygen_rate_used).toBe(2);
    expect(lifeRes.state.resources.oxygen_units).toBe(250);
    expect(lifeRes.state.modules.find((m) => m.id === 'life').status).toBe('nominal');

    // Sonraki görev (attitude_fix, 45 dk) artık 1/dk hızla 45 tüketmeli → 205
    const attRes = executeCommand(lifeRes.state, 'spark', 'attitude_fix');
    expect(attRes.ok).toBe(true);
    expect(attRes.deltas.oxygen).toBe(-45);
    expect(attRes.deltas.oxygen_rate_used).toBe(1);
    expect(attRes.state.resources.oxygen_units).toBe(205);
  });

  it('5. Geç yaşam desteği (life_eco dock_fix sonrası) → analyzeMissionStatus = unwinnable (O < 60)', () => {
    const lateLife = runSequence([
      ['scout', 'scan'],
      ['spark', 'power_fix'],
      ['spark', 'attitude_fix'],
      ['scout', 'calibrate'],
      ['patch', 'dock_fix'],
      ['patch', 'life_eco'],
    ]);

    // 200 dk * 2 = 400 tüketildi → 60 kaldı; verify sonrası 45 kalır (< 60)
    expect(lateLife.resources.oxygen_units).toBe(60);

    const status = analyzeMissionStatus(lateLife);
    expect(status.status).toBe('unwinnable');
    expect(status.bottleneck).toBe('OXYGEN_LOCK');
    expect(status.reasonTR).toContain('Oksijen');

    const afterVerify = executeCommand(lateLife, 'scout', 'verify');
    expect(afterVerify.ok).toBe(true);
    expect(afterVerify.state.resources.oxygen_units).toBe(45);
    expect(checkLaunchReadiness(afterVerify.state).ready).toBe(false);
  });

  it('6. Reddetme testleri: geçersiz komutlarda kaynak/süre değişmez', () => {
    const s0 = createInitialState(rawDataset);
    const snapshot = structuredClone(s0);

    // Yanlış robot yeteneği
    const wrongBot = executeCommand(s0, 'spark', 'scan');
    expect(wrongBot.ok).toBe(false);
    expect(wrongBot.error.code).toBe('SKILL_MISMATCH');
    expect(wrongBot.state).toEqual(snapshot);

    // Bağımlılık eksik
    const missingDep = executeCommand(s0, 'spark', 'power_fix');
    expect(missingDep.ok).toBe(false);
    expect(missingDep.error.code).toBe('MISSING_DEPENDENCY');
    expect(missingDep.state).toEqual(snapshot);

    // Tekrar görev yasak
    const afterScan = executeCommand(s0, 'scout', 'scan').state;
    const repeat = executeCommand(afterScan, 'scout', 'scan');
    expect(repeat.ok).toBe(false);
    expect(repeat.error.code).toBe('ALREADY_COMPLETED');
    expect(repeat.state).toEqual(afterScan);

    // life_eco sonrası life_fast (exclusive_with)
    const afterLifeEco = runSequence([
      ['scout', 'scan'],
      ['spark', 'power_fix'],
      ['patch', 'life_eco'],
    ]);
    const excl = executeCommand(afterLifeEco, 'patch', 'life_fast');
    expect(excl.ok).toBe(false);
    expect(excl.error.code).toBe('EXCLUSIVE_CONFLICT');
    expect(excl.state).toEqual(afterLifeEco);

    // verify: modüller nominal değilken (life henüz onarılmadı)
    const beforeLifeVerify = runSequence([
      ['scout', 'scan'],
      ['spark', 'power_fix'],
      ['spark', 'attitude_fix'],
      ['scout', 'calibrate'],
      ['patch', 'dock_fix'],
    ]);
    const verifyFail = executeCommand(beforeLifeVerify, 'scout', 'verify');
    expect(verifyFail.ok).toBe(false);
    expect(verifyFail.error.code).toBe('REQUIRED_MODULE_NOT_NOMINAL');

    // Pil yetersiz
    const lowBat = structuredClone(s0);
    lowBat.bots.find((b) => b.id === 'scout').battery_units = 5;
    const batFail = executeCommand(lowBat, 'scout', 'scan');
    expect(batFail.ok).toBe(false);
    expect(batFail.error.code).toBe('INSUFFICIENT_BATTERY');

    // 360 dk aşımı
    const lateClock = structuredClone(s0);
    lateClock.mission.elapsed_min = 350;
    const timeFail = executeCommand(lateClock, 'scout', 'scan');
    expect(timeFail.ok).toBe(false);
    expect(timeFail.error.code).toBe('DEADLINE_EXCEEDED');
  });

  it('7. attitude_fix sonrası attitude hâlâ critical; calibrate sonrası nominal', () => {
    const afterAttFix = runSequence([
      ['scout', 'scan'],
      ['spark', 'power_fix'],
      ['spark', 'attitude_fix'],
    ]);
    const attModBefore = afterAttFix.modules.find((m) => m.id === 'attitude');
    expect(attModBefore.status).toBe('critical');
    expect(attModBefore.health_percent).toBe(25);
    expect(attModBefore.reading).toBe(12);

    const afterCal = executeCommand(afterAttFix, 'scout', 'calibrate').state;
    const attModAfter = afterCal.modules.find((m) => m.id === 'attitude');
    expect(attModAfter.status).toBe('nominal');
    expect(attModAfter.health_percent).toBe(100);
    expect(attModAfter.reading).toBe(1);
  });

  it('8. Reset sonrası state başlangıçla birebir eşit; orijinal JSON mutasyona uğramamış', () => {
    const rawSnapshot = structuredClone(rawDataset);
    const s1 = runSequence([
      ['scout', 'scan'],
      ['spark', 'power_fix'],
      ['patch', 'life_fast'],
    ]);
    expect(s1.mission.elapsed_min).toBe(80);
    expect(rawDataset).toEqual(rawSnapshot);

    const resetState = createInitialState(rawDataset);
    expect(resetState.mission.elapsed_min).toBe(0);
    expect(resetState.resources.energy_units).toBe(220);
    expect(resetState.resources.oxygen_units).toBe(460);
    expect(resetState.completed_action_ids).toEqual([]);
    expect(resetState.telemetry).toEqual(rawSnapshot.telemetry);
    expect(resetState.event_logs).toEqual(rawSnapshot.event_logs);
  });

  it('9. Launch öncesi her kontrol maddesi tek tek false iken kalkış reddedilir', () => {
    const readyState = runSequence([
      ['scout', 'scan'],
      ['spark', 'power_fix'],
      ['patch', 'life_fast'],
      ['spark', 'attitude_fix'],
      ['scout', 'calibrate'],
      ['patch', 'dock_fix'],
      ['scout', 'verify'],
    ]);
    expect(checkLaunchReadiness(readyState).ready).toBe(true);

    const mutations = [
      (s) => { s.mission.capsule_status = 'locked'; },
      (s) => { s.mission.departed = true; },
      (s) => { s.modules.find((m) => m.id === 'dock').status = 'blocked'; },
      (s) => { s.completed_action_ids = s.completed_action_ids.filter((id) => id !== 'verify'); },
      (s) => { s.crew[0].status = 'injured'; },
      (s) => { s.resources.energy_units = 29; },
      (s) => { s.resources.oxygen_units = 59; },
      (s) => { s.mission.elapsed_min = 361; },
    ];

    for (const mutate of mutations) {
      const broken = structuredClone(readyState);
      mutate(broken);
      const readiness = checkLaunchReadiness(broken);
      expect(readiness.ready).toBe(false);
      const launch = launchCapsule(broken);
      expect(launch.ok).toBe(false);
    }
  });

  it('previewCommand ve previewPlan gerçek state üzerinde mutasyon yapmaz', () => {
    const s0 = createInitialState(rawDataset);
    const snap = structuredClone(s0);

    const p1 = previewCommand(s0, 'scout', 'scan');
    expect(p1.ok).toBe(true);
    expect(p1.deltas.energy).toBe(-8);
    expect(p1.deltas.oxygen).toBe(-30);
    expect(s0).toEqual(snap);

    const plan = previewPlan(s0, [
      { bot_id: 'scout', action_id: 'scan' },
      { bot_id: 'spark', action_id: 'power_fix' },
      { bot_id: 'patch', action_id: 'life_fast' },
    ]);
    expect(plan.ok).toBe(true);
    expect(plan.totalDeltas.duration_min).toBe(80);
    expect(plan.finalState.resources.oxygen_units).toBe(300);
    expect(s0).toEqual(snap);
  });
});
