/**
 * Aurora-26 — Saf, Deterministik Simülasyon Motoru
 * UI ve Three.js sahnesinden tamamen bağımsızdır.
 * Tüm fonksiyonlar immutability korur (girdi state'i asla mutasyona uğratmaz).
 */

const SKILL_LABELS_TR = {
  electrical: 'elektronik',
  mechanical: 'mekanik',
  diagnostic: 'teşhis/tarama',
  calibration: 'kalibrasyon',
};

function formatSkillsTR(skills) {
  return skills.map((s) => SKILL_LABELS_TR[s] || s).join(', ');
}

export function createInitialState(rawData) {
  const state = structuredClone(rawData);
  state.completed_action_ids = [
    ...(rawData.initial_state?.completed_action_ids ?? []),
  ];
  state.mission_logs = [];
  state.lastCommand = null;
  return state;
}

export function getSimulationTimestampMs(state) {
  return Date.parse(state.meta.as_of) + state.mission.elapsed_min * 60000;
}

export function getSimulationTimeISO(state) {
  return new Date(getSimulationTimestampMs(state)).toISOString();
}

export function formatSimTimeUTC(state) {
  return `${getSimulationTimeISO(state).slice(11, 16)} UTC`;
}

export function getRemainingDepartureMin(state) {
  return state.mission.departure_deadline_min - state.mission.elapsed_min;
}

export function getCurrentOxygenRate(state) {
  const lifeMod = state.modules.find((m) => m.id === 'life');
  if (lifeMod && lifeMod.status === 'nominal') {
    return state.resources.oxygen_rate_restored_per_min;
  }
  return state.resources.oxygen_rate_faulted_per_min;
}

function getModuleById(state, moduleId) {
  return state.modules.find((m) => m.id === moduleId);
}

function getActionById(state, actionId) {
  return state.repair_actions.find((a) => a.id === actionId);
}

function getBotById(state, botId) {
  return state.bots.find((b) => b.id === botId);
}

/**
 * Komutu veri seti kurallarına göre (sıralı 11 kontrol) doğrular.
 * Geçersizse ilk hatayı insan dilinde Türkçe mesajla döndürür; 0 kaynak tüketir.
 */
export function validateCommand(state, botId, actionId) {
  if (state.mission.departed) {
    return {
      ok: false,
      code: 'ALREADY_DEPARTED',
      messageTR: 'Kapsül zaten ayrıldı. Yeni görev başlatmak için Reset Mission kullanın.',
    };
  }

  // 1. Robot ve görev ID'si mevcut mu?
  const bot = getBotById(state, botId);
  if (!bot) {
    return {
      ok: false,
      code: 'INVALID_BOT',
      messageTR: `Geçersiz robot kimliği: "${botId}".`,
    };
  }

  const action = getActionById(state, actionId);
  if (!action) {
    return {
      ok: false,
      code: 'INVALID_ACTION',
      messageTR: `Geçersiz görev kimliği: "${actionId}".`,
    };
  }

  const completed = state.completed_action_ids ?? [];

  // 2. Görev zaten tamamlanmış mı? (tekrar yasak)
  if (completed.includes(action.id)) {
    return {
      ok: false,
      code: 'ALREADY_COMPLETED',
      messageTR: `"${action.name}" görevi zaten tamamlandı; aynı görev tekrar uygulanamaz.`,
    };
  }

  // 3. exclusive_with (çift yönlü kontrol: life_fast <-> life_eco)
  const exclusiveList = action.exclusive_with ?? [];
  const conflictingId = completed.find((doneId) => {
    if (exclusiveList.includes(doneId)) return true;
    const doneAction = getActionById(state, doneId);
    return doneAction?.exclusive_with?.includes(action.id);
  });
  if (conflictingId) {
    const conflictingAction = getActionById(state, conflictingId);
    return {
      ok: false,
      code: 'EXCLUSIVE_CONFLICT',
      messageTR: `"${action.name}" uygulanamaz: alternatif görev "${conflictingAction?.name ?? conflictingId}" zaten tamamlandı.`,
    };
  }

  // 4. depends_on tamamlanmış mı?
  const missingDeps = (action.depends_on ?? []).filter(
    (depId) => !completed.includes(depId)
  );
  if (missingDeps.length > 0) {
    const depNames = missingDeps
      .map((id) => getActionById(state, id)?.name ?? id)
      .join(', ');
    return {
      ok: false,
      code: 'MISSING_DEPENDENCY',
      messageTR: `"${action.name}" için önce şu görev tamamlanmalı: ${depNames}.`,
    };
  }

  // 5. required_nominal_modules hepsi nominal mi?
  const nonNominalMods = (action.required_nominal_modules ?? []).filter(
    (modId) => getModuleById(state, modId)?.status !== 'nominal'
  );
  if (nonNominalMods.length > 0) {
    const modNames = nonNominalMods
      .map((id) => getModuleById(state, id)?.name ?? id)
      .join(', ');
    return {
      ok: false,
      code: 'REQUIRED_MODULE_NOT_NOMINAL',
      messageTR: `"${action.name}" için şu modüllerin nominal olması gerekiyor: ${modNames}.`,
    };
  }

  // 6. Robot yeteneği required_skill içeriyor mu?
  if (!bot.skills.includes(action.required_skill)) {
    const reqLabel = SKILL_LABELS_TR[action.required_skill] || action.required_skill;
    return {
      ok: false,
      code: 'SKILL_MISMATCH',
      messageTR: `${bot.name} bu görevi yapamaz: ${formatSkillsTR(bot.skills)} yeteneği var ama bu görev ${reqLabel} gerektiriyor.`,
    };
  }

  // 7. Robot pili yeterli mi?
  if (bot.battery_units < action.battery_cost) {
    return {
      ok: false,
      code: 'INSUFFICIENT_BATTERY',
      messageTR: `${bot.name} pili yetersiz: ${action.battery_cost} birim gerekli, mevcut ${bot.battery_units} birim.`,
    };
  }

  // 8. İstasyon enerjisi yeterli mi?
  if (state.resources.energy_units < action.energy_cost) {
    return {
      ok: false,
      code: 'INSUFFICIENT_ENERGY',
      messageTR: `İstasyon enerjisi yetersiz: ${action.energy_cost} birim gerekli, mevcut ${state.resources.energy_units} birim.`,
    };
  }

  // 9. Parça stoğu yeterli mi?
  const partsReq = action.parts_required ?? {};
  for (const [partId, qty] of Object.entries(partsReq)) {
    const item = state.inventory.find((p) => p.id === partId);
    if (!item || item.quantity < qty) {
      return {
        ok: false,
        code: 'INSUFFICIENT_PARTS',
        messageTR: `Yedek parça yetersiz: "${item?.name ?? partId}" stokta yok.`,
      };
    }
  }

  // 10. 360 dk ayrılış penceresi aşılıyor mu?
  if (
    state.mission.elapsed_min + action.duration_min >
    state.mission.departure_deadline_min
  ) {
    const remaining = getRemainingDepartureMin(state);
    return {
      ok: false,
      code: 'DEADLINE_EXCEEDED',
      messageTR: `Süre sınırı aşılıyor: görev ${action.duration_min} dk sürüyor ama ayrılış penceresinde yalnızca ${remaining} dk kaldı.`,
    };
  }

  // 11. Oksijen sıfırın altına düşer mi?
  const oxygenRate = getCurrentOxygenRate(state);
  const oxygenCost = action.duration_min * oxygenRate;
  if (state.resources.oxygen_units - oxygenCost < 0) {
    return {
      ok: false,
      code: 'INSUFFICIENT_OXYGEN',
      messageTR: `Oksijen yetersiz: bu görev ${oxygenCost} birim oksijen tüketir, mevcut ${state.resources.oxygen_units} birim.`,
    };
  }

  return {
    ok: true,
    bot,
    action,
    oxygenRate,
    oxygenCost,
  };
}

/**
 * Geçerli bir komutu uygular ve yeni state döndürür.
 * Geçersiz komutta state değişmez (0 kaynak, 0 süre).
 */
export function executeCommand(state, botId, actionId) {
  const validation = validateCommand(state, botId, actionId);
  if (!validation.ok) {
    return {
      ok: false,
      state,
      error: validation,
    };
  }

  const { action, oxygenRate, oxygenCost } = validation;
  const next = structuredClone(state);
  const nextBot = getBotById(next, botId);

  // Süre ve kaynak güncellemeleri (eski oksijen hızı uygulanır)
  next.mission.elapsed_min += action.duration_min;
  next.resources.energy_units -= action.energy_cost;
  next.resources.oxygen_units -= oxygenCost;
  nextBot.battery_units -= action.battery_cost;

  // Parça stoklarını düş
  const partsUsed = {};
  for (const [partId, qty] of Object.entries(action.parts_required ?? {})) {
    const item = next.inventory.find((p) => p.id === partId);
    if (item) {
      item.quantity -= qty;
      partsUsed[partId] = qty;
    }
  }

  // Modül güncellemeleri (boşsa hiçbir modül değişmez, ör. attitude_fix)
  const moduleUpdates = action.module_updates ?? {};
  for (const [modId, newStatus] of Object.entries(moduleUpdates)) {
    const mod = getModuleById(next, modId);
    if (!mod) continue;
    mod.status = newStatus;
    if (newStatus === 'nominal') {
      mod.health_percent = 100;
      mod.reading = mod.nominal_reading;
    }
  }

  // Tamamlananlara ekle
  next.completed_action_ids.push(action.id);

  const deltas = {
    duration_min: action.duration_min,
    energy: -action.energy_cost,
    oxygen: -oxygenCost,
    oxygen_rate_used: oxygenRate,
    battery: -action.battery_cost,
    parts: partsUsed,
  };

  const logEntry = {
    id: `cmd_${next.mission_logs.length + 1}`,
    sim_time: getSimulationTimeISO(next),
    sim_clock_utc: formatSimTimeUTC(next),
    elapsed_min: next.mission.elapsed_min,
    bot_id: nextBot.id,
    bot_name: nextBot.name,
    action_id: action.id,
    action_name: action.name,
    module_id: action.module_id,
    deltas,
    module_updates: { ...moduleUpdates },
  };

  next.mission_logs.push(logEntry);
  next.lastCommand = {
    bot_id: nextBot.id,
    action_id: action.id,
    module_id: action.module_id,
    at_elapsed_min: next.mission.elapsed_min,
  };

  return {
    ok: true,
    state: next,
    log: logEntry,
    deltas,
  };
}

/**
 * Tek bir komutu state'e dokunmadan önizler.
 */
export function previewCommand(state, botId, actionId) {
  const result = executeCommand(state, botId, actionId);
  if (!result.ok) {
    return {
      ok: false,
      error: result.error,
    };
  }
  return {
    ok: true,
    deltas: result.deltas,
    moduleUpdates: result.log.module_updates,
    nextState: result.state,
  };
}

/**
 * Bir komut kuyruğunu ([{ bot_id, action_id }, ...]) state'e dokunmadan simüle eder.
 */
export function previewPlan(state, commands) {
  let current = state;
  const steps = [];
  let firstErrorIndex = -1;
  let firstError = null;

  for (let i = 0; i < commands.length; i += 1) {
    const { bot_id, action_id } = commands[i];
    const res = executeCommand(current, bot_id, action_id);
    if (!res.ok) {
      firstErrorIndex = i;
      firstError = res.error;
      steps.push({
        index: i,
        bot_id,
        action_id,
        ok: false,
        error: res.error,
      });
      break;
    }
    current = res.state;
    steps.push({
      index: i,
      bot_id,
      action_id,
      ok: true,
      deltas: res.deltas,
      moduleUpdates: res.log.module_updates,
      elapsed_min: current.mission.elapsed_min,
      resources: { ...current.resources },
    });
  }

  const totalDeltas = {
    duration_min: current.mission.elapsed_min - state.mission.elapsed_min,
    energy: current.resources.energy_units - state.resources.energy_units,
    oxygen: current.resources.oxygen_units - state.resources.oxygen_units,
  };

  return {
    ok: firstErrorIndex === -1,
    steps,
    finalState: current,
    firstErrorIndex,
    firstError,
    totalDeltas,
    launchReadiness: checkLaunchReadiness(current),
  };
}

/**
 * Kapsül ayrılış ön koşullarını tek tek doğrular.
 */
export function checkLaunchReadiness(state) {
  const req = state.launch_requirements;
  const maxTotalMin =
    state.mission.departure_deadline_min + state.mission.return_duration_min;

  const capsuleReady =
    state.mission.capsule_status === 'ready' && state.mission.departed === false;

  const missingModules = req.required_module_ids.filter(
    (id) => getModuleById(state, id)?.status !== 'nominal'
  );
  const modulesReady = missingModules.length === 0;

  const missingActions = req.required_completed_action_ids.filter(
    (id) => !(state.completed_action_ids ?? []).includes(id)
  );
  const actionsReady = missingActions.length === 0;

  const unsafeCrew = state.crew.filter((c) => c.status !== req.crew_status);
  const crewReady = unsafeCrew.length === 0;

  const energyReady =
    state.resources.energy_units >= state.resources.minimum_energy_at_departure;
  const oxygenReady =
    state.resources.oxygen_units >= state.resources.minimum_oxygen_at_departure;

  const totalArrivalMin =
    state.mission.elapsed_min + state.mission.return_duration_min;
  const timeReady = totalArrivalMin <= maxTotalMin;

  const checks = [
    {
      id: 'capsule_ready',
      labelTR: 'Kapsül ayrılışa hazır',
      ok: capsuleReady,
      detailTR: capsuleReady
        ? 'Kapsül hazır durumda.'
        : state.mission.departed
          ? 'Kapsül zaten ayrıldı.'
          : `Kapsül durumu: ${state.mission.capsule_status}.`,
    },
    {
      id: 'required_modules',
      labelTR: 'Kritik modüller nominal (güç, yaşam, yönelim, kilit)',
      ok: modulesReady,
      detailTR: modulesReady
        ? 'Tüm gerekli modüller nominal.'
        : `Eksik modüller: ${missingModules
            .map((id) => getModuleById(state, id)?.name ?? id)
            .join(', ')}.`,
    },
    {
      id: 'required_actions',
      labelTR: 'Dönüş kontrol listesi doğrulandı (verify)',
      ok: actionsReady,
      detailTR: actionsReady
        ? 'Doğrulama tamamlandı.'
        : 'SCOUT ile "Dönüş kontrol listesini doğrula" görevi yapılmalı.',
    },
    {
      id: 'crew_safe',
      labelTR: 'Tüm mürettebat güvenli',
      ok: crewReady,
      detailTR: crewReady
        ? `${state.crew.length}/4 astronot güvenli.`
        : `Güvende olmayan mürettebat: ${unsafeCrew.map((c) => c.name).join(', ')}.`,
    },
    {
      id: 'min_energy',
      labelTR: `Asgari enerji (≥ ${state.resources.minimum_energy_at_departure})`,
      ok: energyReady,
      detailTR: `Mevcut: ${state.resources.energy_units} / Min: ${state.resources.minimum_energy_at_departure}.`,
    },
    {
      id: 'min_oxygen',
      labelTR: `Asgari oksijen (≥ ${state.resources.minimum_oxygen_at_departure})`,
      ok: oxygenReady,
      detailTR: `Mevcut: ${state.resources.oxygen_units} / Min: ${state.resources.minimum_oxygen_at_departure}.`,
    },
    {
      id: 'time_window',
      labelTR: `Varış penceresi (≤ ${maxTotalMin} dk / 06:00 UTC)`,
      ok: timeReady,
      detailTR: `Tahmini varış: ${totalArrivalMin} dk (limit ${maxTotalMin} dk).`,
    },
  ];

  return {
    ready: checks.every((c) => c.ok),
    checks,
  };
}

/**
 * Tüm koşullar tamamsa kapsülü ayırır ve varış saatini hesaplar.
 */
export function launchCapsule(state) {
  const readiness = checkLaunchReadiness(state);
  if (!readiness.ready) {
    const failedLabels = readiness.checks
      .filter((c) => !c.ok)
      .map((c) => c.labelTR)
      .join('; ');
    return {
      ok: false,
      state,
      readiness,
      messageTR: `Kapsül ayrılamıyor. Eksik koşullar: ${failedLabels}.`,
    };
  }

  const next = structuredClone(state);
  const departureMs = getSimulationTimestampMs(next);
  const arrivalMs = departureMs + next.mission.return_duration_min * 60000;

  next.mission.departed = true;
  next.mission.departure_time = new Date(departureMs).toISOString();
  next.mission.arrival_time = new Date(arrivalMs).toISOString();

  return {
    ok: true,
    state: next,
    readiness,
    departureTime: next.mission.departure_time,
    arrivalTime: next.mission.arrival_time,
  };
}

/**
 * Verilen görev için uygun botları döndürür.
 */
export function getEligibleBotsForAction(state, actionId) {
  const action = getActionById(state, actionId);
  if (!action) return [];
  return state.bots.filter((b) => b.skills.includes(action.required_skill));
}

/**
 * Oyun kilitlenmesi (soft-lock) analizi.
 * Kalan görevlerle ayrılışa ulaşmanın mümkün bir yolu var mı (DFS + memoization)?
 */
export function analyzeMissionStatus(state) {
  if (state.mission.departed) {
    return {
      status: 'departed',
      reasonTR: 'Kapsül ayrıldı ve Dünya yolunda.',
      bestNextCommand: null,
      bestPath: [],
      oxygenWarning: false,
    };
  }

  if (checkLaunchReadiness(state).ready) {
    return {
      status: 'ready_to_launch',
      reasonTR: 'Tüm sistemler hazır! Kapsülü ayırabilirsiniz.',
      bestNextCommand: null,
      bestPath: [],
      oxygenWarning: false,
    };
  }

  // Hızlı memoized arama: durum anahtarı = tamamlanan görev bitmask'i + kalan oksijen/enerji/süre
  let bestWinning = null;
  const visited = new Map();

  function stateKey(s) {
    const done = [...s.completed_action_ids].sort().join(',');
    const bots = s.bots.map((b) => b.battery_units).join(',');
    return `${done}|${s.resources.oxygen_units}|${s.resources.energy_units}|${s.mission.elapsed_min}|${bots}`;
  }

  function scoreWinningState(s, path) {
    const hasComms = s.completed_action_ids.includes('comms_fix') ? 1 : 0;
    // Gereksiz comms_fix içermeyen, oksijeni yüksek ve enerjisi dengeli yolu tercih et
    return (1 - hasComms) * 100000 + s.resources.oxygen_units * 100 + s.resources.energy_units - path.length;
  }

  function dfs(current, path) {
    if (checkLaunchReadiness(current).ready) {
      const score = scoreWinningState(current, path);
      if (!bestWinning || score > bestWinning.score) {
        bestWinning = {
          score,
          path: [...path],
          finalResources: { ...current.resources },
          finalElapsedMin: current.mission.elapsed_min,
        };
      }
      return;
    }

    const key = stateKey(current);
    if (visited.has(key)) return;
    visited.set(key, true);

    // Opsiyonel comms_fix'i en sona bırakarak budamayı hızlandır
    const actions = current.repair_actions;
    for (const action of actions) {
      if (current.completed_action_ids.includes(action.id)) continue;
      for (const bot of current.bots) {
        if (!bot.skills.includes(action.required_skill)) continue;
        const v = validateCommand(current, bot.id, action.id);
        if (!v.ok) continue;
        const res = executeCommand(current, bot.id, action.id);
        if (!res.ok) continue;
        path.push({ bot_id: bot.id, action_id: action.id });
        dfs(res.state, path);
        path.pop();
      }
    }
  }

  dfs(state, []);

  if (bestWinning) {
    const lifeNominal = getModuleById(state, 'life')?.status === 'nominal';
    const oxygenWarning =
      !lifeNominal &&
      (bestWinning.finalResources.oxygen_units <=
        state.resources.minimum_oxygen_at_departure + 45 ||
        state.resources.oxygen_units <= 260);

    return {
      status: 'winnable',
      reasonTR: oxygenWarning
        ? 'Görev hâlâ kurtarılabilir ancak oksijen marjı daralıyor; yaşam desteğini geciktirmeyin.'
        : 'Ayrılış için geçerli bir onarım yolu mevcut.',
      bestNextCommand: bestWinning.path[0] ?? null,
      bestPath: bestWinning.path,
      bestFinalResources: bestWinning.finalResources,
      bestFinalElapsedMin: bestWinning.finalElapsedMin,
      oxygenWarning,
    };
  }

  // Kilitlenme (unwinnable) nedenini teşhis et
  const bottleneck = diagnoseUnwinnableReason(state);
  return {
    status: 'unwinnable',
    reasonTR: bottleneck.reasonTR,
    bottleneck: bottleneck.code,
    bestNextCommand: null,
    bestPath: [],
    oxygenWarning: true,
  };
}

function diagnoseUnwinnableReason(state) {
  // Kalan minimum oksijen, enerji, süre veya pil maliyetini hesapla
  const done = new Set(state.completed_action_ids ?? []);
  const lifeDone = done.has('life_fast') || done.has('life_eco');
  const requiredBase = ['scan', 'power_fix', 'attitude_fix', 'calibrate', 'dock_fix', 'verify'].filter(
    (id) => !done.has(id)
  );

  const lifeOptions = lifeDone ? [null] : ['life_fast', 'life_eco'];
  let bestMaxOxygen = -Infinity;
  let bestMinTime = Infinity;
  let bestMaxEnergy = -Infinity;
  let batteryBlockedBot = null;

  for (const lifeOpt of lifeOptions) {
    const needed = lifeOpt ? [...requiredBase, lifeOpt] : [...requiredBase];
    let dur = 0;
    let en = 0;
    const batBySkill = { electrical: 0, mechanical: 0, diagnostic: 0, calibration: 0 };

    for (const id of needed) {
      const a = getActionById(state, id);
      if (!a) continue;
      dur += a.duration_min;
      en += a.energy_cost;
      batBySkill[a.required_skill] = (batBySkill[a.required_skill] || 0) + a.battery_cost;
    }

    // Pil kontrolü
    const spark = getBotById(state, 'spark');
    const patch = getBotById(state, 'patch');
    const scout = getBotById(state, 'scout');
    if (spark && spark.battery_units < batBySkill.electrical) batteryBlockedBot = 'SPARK';
    if (patch && patch.battery_units < batBySkill.mechanical) batteryBlockedBot = 'PATCH';
    if (scout && scout.battery_units < batBySkill.diagnostic + batBySkill.calibration) {
      batteryBlockedBot = 'SCOUT';
    }

    // En iyimser oksijen: yaşam destek kalan görevler içinde en erken uygulanırsa
    const rateNow = getCurrentOxygenRate(state);
    let minOxyCost = 0;
    if (lifeDone) {
      minOxyCost = dur * state.resources.oxygen_rate_restored_per_min;
    } else {
      const preLifeDur = ['scan', 'power_fix']
        .filter((id) => !done.has(id))
        .reduce((sum, id) => sum + (getActionById(state, id)?.duration_min ?? 0), 0);
      const lifeDur = getActionById(state, lifeOpt)?.duration_min ?? 0;
      const postLifeDur = dur - preLifeDur - lifeDur;
      minOxyCost =
        (preLifeDur + lifeDur) * rateNow +
        postLifeDur * state.resources.oxygen_rate_restored_per_min;
    }

    const projectedOxy = state.resources.oxygen_units - minOxyCost;
    const projectedEn = state.resources.energy_units - en;
    const projectedTime = state.mission.elapsed_min + dur;

    if (projectedOxy > bestMaxOxygen) bestMaxOxygen = projectedOxy;
    if (projectedEn > bestMaxEnergy) bestMaxEnergy = projectedEn;
    if (projectedTime < bestMinTime) bestMinTime = projectedTime;
  }

  if (bestMaxOxygen < state.resources.minimum_oxygen_at_departure) {
    return {
      code: 'OXYGEN_LOCK',
      reasonTR: `Oksijen yetersiz: kalan zorunlu görevlerden sonra en fazla ${Math.max(0, bestMaxOxygen)} birim oksijen kalır, kalkış için en az ${state.resources.minimum_oxygen_at_departure} birim gerekli.`,
    };
  }
  if (bestMinTime > state.mission.departure_deadline_min) {
    return {
      code: 'TIME_LOCK',
      reasonTR: `Zaman yetersiz: kalan zorunlu görevler ${bestMinTime} dk'ya ulaşıyor, son kalkış sınırı ${state.mission.departure_deadline_min} dk.`,
    };
  }
  if (bestMaxEnergy < state.resources.minimum_energy_at_departure) {
    return {
      code: 'ENERGY_LOCK',
      reasonTR: `Enerji yetersiz: kalan zorunlu görevlerden sonra en fazla ${Math.max(0, bestMaxEnergy)} birim enerji kalır, en az ${state.resources.minimum_energy_at_departure} birim gerekli.`,
    };
  }
  if (batteryBlockedBot) {
    return {
      code: 'BATTERY_LOCK',
      reasonTR: `${batteryBlockedBot} bataryası kalan zorunlu görevleri tamamlamaya yetmiyor.`,
    };
  }

  return {
    code: 'UNWINNABLE',
    reasonTR: 'Mevcut kaynak ve zaman durumuyla kapsül ayrılışına ulaşmak mümkün değil.',
  };
}
