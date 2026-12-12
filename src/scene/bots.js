import * as THREE from 'three';
import {
  MODULE_LAYOUT,
  SCENE_PALETTE,
  getModuleAtXZ,
  isWalkableXZ,
} from './theme.js';

const BOT_CONFIGS = {
  spark: {
    id: 'spark',
    name: 'SPARK',
    primaryColor: 0xf59e0b, // altın-kehribar (elektrik)
    accentColor: 0x38bdf8,
    homePos: [-1.05, 1.62, -0.55],
    orbitOffset: [-0.85, 1.62, 0.72],
  },
  patch: {
    id: 'patch',
    name: 'PATCH',
    primaryColor: 0x38bdf8, // endüstriyel mavi (mekanik)
    accentColor: 0xfbbf24,
    homePos: [1.05, 1.62, 0.35],
    orbitOffset: [0.85, 1.62, 0.72],
  },
  scout: {
    id: 'scout',
    name: 'SCOUT',
    primaryColor: 0xa78bfa, // mor-beyaz tarayıcı (teşhis/kalibrasyon)
    accentColor: 0x34d399,
    homePos: [-0.35, 1.62, 1.12],
    orbitOffset: [0.0, 1.62, -0.88],
  },
};

const MOVE_SPEED = 5.4;
const MODULE_ELEVATION = 1.62;
const BRIDGE_ELEVATION = 1.14;
const SLIDE_ANGLES = [0, 0.42, -0.42, 0.85, -0.85, 1.25, -1.25];
const ISO_SQRT2_INV = Math.SQRT1_2;

/**
 * 3 micro-bot (SPARK, PATCH, SCOUT):
 * - Aktif robot seçimi (1/2/3 veya kartlar) + altında belirgin hedef halkası
 * - WASD / ok tuşlarıyla modül platformları ve bağlantı köprüleri üzerinde 2D/XZ çarpışmalı hareket
 * - Görev tetiklendiğinde onarım/tarama parçacık efekti ve dolan ilerleme göstergesi
 */
export function createStationBots({ labelLayer = null } = {}) {
  const root = new THREE.Group();
  root.name = 'AuroraMicroBots';

  const botsMap = new Map();
  const disposableGeometries = [];
  const disposableMaterials = [];

  const trackGeo = (g) => {
    disposableGeometries.push(g);
    return g;
  };
  const trackMat = (m) => {
    disposableMaterials.push(m);
    return m;
  };

  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
      metalness: 0.6,
    })
  );

  // Aktif robot hedef halkası (belirgin çift çember + köşe işaretleri)
  const targetRingGroup = new THREE.Group();
  targetRingGroup.name = 'ActiveBotTargetRing';

  const targetOuterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: SCENE_PALETTE.festiveGold,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const targetOuter = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.46, 0.6, 32)),
    targetOuterMat
  );
  targetOuter.rotation.x = -Math.PI / 2;
  targetRingGroup.add(targetOuter);

  const targetInnerMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const targetInner = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.28, 0.36, 24)),
    targetInnerMat
  );
  targetInner.rotation.x = -Math.PI / 2;
  targetRingGroup.add(targetInner);

  // 4 yönlü hedef çentiği
  const tickGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.03, 0.07));
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const tick = new THREE.Mesh(tickGeo, targetOuterMat);
    tick.position.set(Math.cos(angle) * 0.66, 0.01, Math.sin(angle) * 0.66);
    tick.rotation.y = -angle;
    targetRingGroup.add(tick);
  }

  root.add(targetRingGroup);

  // Her robot için ayırt edilebilir prosedürel 3D model
  Object.values(BOT_CONFIGS).forEach((cfg, botIdx) => {
    const botGroup = new THREE.Group();
    botGroup.name = `Bot_${cfg.id}`;
    botGroup.position.set(...cfg.homePos);

    const bodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cfg.primaryColor,
        roughness: 0.35,
        metalness: 0.4,
      })
    );
    const visorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cfg.accentColor,
        emissive: cfg.accentColor,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      })
    );

    const modelGroup = new THREE.Group();
    botGroup.add(modelGroup);

    if (cfg.id === 'spark') {
      const torso = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.36, 8)),
        bodyMat
      );
      modelGroup.add(torso);

      const head = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.2, 0.28)),
        darkTrimMat
      );
      head.position.y = 0.26;
      modelGroup.add(head);

      const visor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 0.08, 0.06)),
        visorMat
      );
      visor.position.set(0, 0.26, 0.14);
      modelGroup.add(visor);

      const prongGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.03, 0.24, 6));
      [-0.09, 0.09].forEach((x) => {
        const prong = new THREE.Mesh(prongGeo, visorMat);
        prong.position.set(x, 0.45, 0);
        modelGroup.add(prong);
      });
    } else if (cfg.id === 'patch') {
      const chassis = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.42, 0.34, 0.38)),
        bodyMat
      );
      modelGroup.add(chassis);

      const cap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.34, 0.14, 0.3)),
        darkTrimMat
      );
      cap.position.y = 0.23;
      modelGroup.add(cap);

      const visor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.26, 0.09, 0.06)),
        visorMat
      );
      visor.position.set(0, 0.06, 0.19);
      modelGroup.add(visor);

      const armGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.1, 0.28));
      [-0.26, 0.26].forEach((x) => {
        const arm = new THREE.Mesh(armGeo, darkTrimMat);
        arm.position.set(x, -0.02, 0.12);
        modelGroup.add(arm);
      });
    } else {
      const sphere = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.25, 12, 10)),
        bodyMat
      );
      modelGroup.add(sphere);

      const ring = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.36, 0.035, 8, 20)),
        visorMat
      );
      ring.rotation.x = Math.PI / 2.2;
      modelGroup.add(ring);

      const lens = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 10)),
        visorMat
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 0, 0.22);
      modelGroup.add(lens);
    }

    // Zemin gölge / itki halkası
    const hoverRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: cfg.accentColor,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const hoverRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.18, 0.3, 16)),
      hoverRingMat
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.position.y = -0.32;
    botGroup.add(hoverRing);

    // Onarım / Tarama parçacık efekti: genişleyen enerji halkası + 8 kıvılcım küresi
    const fxGroup = new THREE.Group();
    fxGroup.visible = false;
    botGroup.add(fxGroup);

    const repairRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: cfg.accentColor,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const repairRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.34, 0.54, 24)),
      repairRingMat
    );
    repairRing.rotation.x = -Math.PI / 2;
    fxGroup.add(repairRing);

    const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.075, 0));
    const sparkMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: cfg.primaryColor,
        transparent: true,
        opacity: 0,
      })
    );
    const sparks = [];
    for (let i = 0; i < 8; i++) {
      const spark = new THREE.Mesh(sparkGeo, sparkMat);
      fxGroup.add(spark);
      sparks.push(spark);
    }

    // Robot üzerinde dolan ilerleme göstergesi (labelLayer içine yansıtılan yüksek kontrastlı bar)
    let progressEl = null;
    let progressFillEl = null;
    let progressTextEl = null;
    if (labelLayer) {
      progressEl = document.createElement('div');
      Object.assign(progressEl.style, {
        position: 'absolute',
        left: '0px',
        top: '0px',
        transform: 'translate(-50%, -100%)',
        display: 'none',
        flexDirection: 'column',
        gap: '4px',
        minWidth: '126px',
        padding: '5px 8px',
        borderRadius: '10px',
        backgroundColor: 'rgba(6, 11, 24, 0.94)',
        border: '1.5px solid #2dd4bf',
        boxShadow: '0 6px 18px rgba(0, 0, 0, 0.65)',
        pointerEvents: 'none',
        zIndex: '40',
      });

      progressTextEl = document.createElement('div');
      Object.assign(progressTextEl.style, {
        fontSize: '12px',
        fontWeight: '700',
        color: '#f1f5fb',
        whiteSpace: 'nowrap',
        textAlign: 'center',
      });
      progressTextEl.textContent = `${cfg.name} çalışıyor...`;

      const trackBar = document.createElement('div');
      Object.assign(trackBar.style, {
        width: '100%',
        height: '6px',
        borderRadius: '999px',
        backgroundColor: '#1e2f54',
        overflow: 'hidden',
      });

      progressFillEl = document.createElement('div');
      Object.assign(progressFillEl.style, {
        width: '0%',
        height: '100%',
        borderRadius: '999px',
        background: 'linear-gradient(90deg, #2dd4bf, #f5c542)',
      });

      trackBar.appendChild(progressFillEl);
      progressEl.appendChild(progressTextEl);
      progressEl.appendChild(trackBar);
      labelLayer.appendChild(progressEl);
    }

    root.add(botGroup);

    botsMap.set(cfg.id, {
      id: cfg.id,
      cfg,
      group: botGroup,
      modelGroup,
      visorMat,
      hoverRingMat,
      fxGroup,
      repairRing,
      repairRingMat,
      sparks,
      sparkMat,
      progressEl,
      progressFillEl,
      progressTextEl,
      battery: 60,
      startPos: new THREE.Vector3(...cfg.homePos),
      targetPos: new THREE.Vector3(...cfg.homePos),
      baseY: cfg.homePos[1],
      moveProgress: 1,
      moveDuration: 0.7,
      repairTimer: 0,
      repairDuration: 1.25,
      repairLabel: `${cfg.name} onarıyor...`,
      phaseOffset: botIdx * 2.1,
    });
  });

  let selectedBotId = 'scout';
  let lastCommandSignature = null;
  const projVec = new THREE.Vector3();

  function setSelectedBot(botId) {
    if (botId && botsMap.has(botId)) {
      selectedBotId = botId;
    }
  }

  function getActiveBotEntry() {
    return botsMap.get(selectedBotId) || botsMap.get('scout');
  }

  function getActiveBotWorldPosition(out = new THREE.Vector3()) {
    const active = getActiveBotEntry();
    if (!active) return out.set(0, 0, 0);
    return out.copy(active.group.position);
  }

  function getActiveBotModuleId() {
    const active = getActiveBotEntry();
    if (!active) return null;
    return getModuleAtXZ(active.group.position.x, active.group.position.z);
  }

  /**
   * Aktif robotu ekran yönüne göre (screenRight: -1..1, screenUp: -1..1) hareket ettirir.
   * Platform ve köprü sınırları dışına çıkmayı engelleyen 2D/XZ çarpışma + kayma uygular.
   */
  function moveActiveBot(screenRight, screenUp, deltaSec) {
    const active = getActiveBotEntry();
    if (!active) return false;
    if (screenRight === 0 && screenUp === 0) return false;

    // Manuel kontrol devraldığında otomatik uçuşu sonlandır
    active.moveProgress = 1;

    // Ekran girdisini izometrik dünya (X, Z) eksenlerine dönüştür
    let dirX = (screenRight - screenUp) * ISO_SQRT2_INV;
    let dirZ = (-screenRight - screenUp) * ISO_SQRT2_INV;
    const len = Math.hypot(dirX, dirZ);
    if (len < 1e-5) return false;
    dirX /= len;
    dirZ /= len;

    const step = MOVE_SPEED * deltaSec;
    const curX = active.group.position.x;
    const curZ = active.group.position.z;

    let moved = false;
    let nextX = curX;
    let nextZ = curZ;

    for (const angle of SLIDE_ANGLES) {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const scale = angle === 0 ? 1 : 0.72;
      const candX = curX + (dirX * cos - dirZ * sin) * step * scale;
      const candZ = curZ + (dirX * sin + dirZ * cos) * step * scale;
      if (isWalkableXZ(candX, candZ)) {
        nextX = candX;
        nextZ = candZ;
        moved = true;
        break;
      }
    }

    if (moved) {
      active.group.position.x = nextX;
      active.group.position.z = nextZ;
      active.targetPos.x = nextX;
      active.targetPos.z = nextZ;

      // Yürünen yöne yumuşak dönüş
      const heading = Math.atan2(nextX - curX, nextZ - curZ);
      active.modelGroup.rotation.y = heading;
    }

    return moved;
  }

  function sendBotToModule(botId, moduleId, actionName = '') {
    const entry = botsMap.get(botId);
    const modCfg = MODULE_LAYOUT[moduleId];
    if (!entry || !modCfg) return;

    entry.repairLabel = actionName
      ? `${entry.cfg.name}: ${actionName}`
      : `${entry.cfg.name} onarıyor...`;
    if (entry.progressTextEl) {
      entry.progressTextEl.textContent = entry.repairLabel;
    }

    // Robot zaten hedef modül platformunun içindeyse yerinde onarım efektini hemen başlat
    const currentMod = getModuleAtXZ(entry.group.position.x, entry.group.position.z);
    if (currentMod === moduleId) {
      entry.moveProgress = 1;
      entry.targetPos.copy(entry.group.position);
      entry.repairTimer = entry.repairDuration;
      const lookTarget = new THREE.Vector3(
        modCfg.position[0],
        entry.group.position.y,
        modCfg.position[2]
      );
      entry.modelGroup.lookAt(lookTarget);
      return;
    }

    // Başka yerdeyse hedef modüle uç ve varınca onarım efektini oynat
    entry.startPos.copy(entry.group.position);
    entry.targetPos.set(
      modCfg.position[0] + entry.cfg.orbitOffset[0],
      MODULE_ELEVATION,
      modCfg.position[2] + entry.cfg.orbitOffset[2]
    );
    entry.moveProgress = 0;
    entry.repairTimer = entry.repairDuration;

    const lookTarget = new THREE.Vector3(
      modCfg.position[0],
      entry.targetPos.y,
      modCfg.position[2]
    );
    entry.modelGroup.lookAt(lookTarget);
  }

  function resetBotsToHome() {
    lastCommandSignature = null;
    botsMap.forEach((entry) => {
      entry.startPos.set(...entry.cfg.homePos);
      entry.targetPos.set(...entry.cfg.homePos);
      entry.group.position.set(...entry.cfg.homePos);
      entry.baseY = entry.cfg.homePos[1];
      entry.moveProgress = 1;
      entry.repairTimer = 0;
      entry.fxGroup.visible = false;
      if (entry.progressEl) {
        entry.progressEl.style.display = 'none';
      }
    });
  }

  function updateState(state, { lastEvent = null, selectedBotId: nextBotId = null } = {}) {
    if (!state) return;

    if (nextBotId && botsMap.has(nextBotId)) {
      selectedBotId = nextBotId;
    }

    // Pil durumlarını güncelle
    if (Array.isArray(state.bots)) {
      state.bots.forEach((b) => {
        const entry = botsMap.get(b.id);
        if (!entry) return;
        entry.battery = b.battery_units;
        entry.visorMat.emissiveIntensity = b.battery_units <= 10 ? 0.35 : 0.95;
      });
    }

    // Görev sıfırlandıysa robotları başlangıç konumuna al
    const completedCount = state.completed_action_ids?.length ?? 0;
    if (state.mission?.elapsed_min === 0 && completedCount === 0 && !lastEvent?.action_id && lastEvent?.type !== 'command') {
      if (lastCommandSignature !== null) {
        resetBotsToHome();
      }
      return;
    }

    // lastEvent ({ type: 'command', log }) veya state.lastCommand üzerinden görev animasyonu tetikle
    const eventCmd =
      lastEvent?.type === 'command' && lastEvent.log
        ? lastEvent.log
        : lastEvent && lastEvent.ok !== false && lastEvent.bot_id && lastEvent.module_id
          ? lastEvent
          : null;
    const cmd = eventCmd || state.lastCommand;

    if (cmd && cmd.bot_id && cmd.module_id) {
      const sig = `${cmd.bot_id}:${cmd.action_id || ''}:${cmd.module_id}:${cmd.elapsed_min ?? cmd.at_elapsed_min ?? state.mission?.elapsed_min ?? ''}:${cmd.id ?? ''}`;
      if (sig !== lastCommandSignature) {
        lastCommandSignature = sig;
        sendBotToModule(cmd.bot_id, cmd.module_id, cmd.action_name || '');
      }
    }
  }

  function update(elapsedSec, deltaSec, reducedMotion) {
    botsMap.forEach((entry) => {
      const isSelected = entry.id === selectedBotId;

      // 1. Modüller arası yay hareketi veya uyarlamalı platform/köprü yüksekliği
      if (entry.moveProgress < 1) {
        if (reducedMotion) {
          entry.moveProgress = 1;
          entry.group.position.copy(entry.targetPos);
        } else {
          entry.moveProgress = Math.min(1, entry.moveProgress + deltaSec / entry.moveDuration);
          const t = easeInOutCubic(entry.moveProgress);
          entry.group.position.lerpVectors(entry.startPos, entry.targetPos, t);
          entry.group.position.y += Math.sin(t * Math.PI) * 1.1;
        }
      } else {
        const onModule = Boolean(getModuleAtXZ(entry.group.position.x, entry.group.position.z));
        const desiredBaseY = onModule ? MODULE_ELEVATION : BRIDGE_ELEVATION;
        entry.baseY += (desiredBaseY - entry.baseY) * Math.min(1, deltaSec * 10);
        const bob = reducedMotion
          ? 0
          : Math.sin(elapsedSec * 2.4 + entry.phaseOffset) * 0.06;
        entry.group.position.y = entry.baseY + bob;
      }

      // Seçili robot vurgusu
      entry.hoverRingMat.opacity = isSelected ? 0.78 : 0.32;

      // 2. Varış sonrası onarım/tarama parçacık efekti + dolan ilerleme göstergesi
      if (entry.moveProgress >= 1 && entry.repairTimer > 0) {
        entry.repairTimer = Math.max(0, entry.repairTimer - deltaSec);
        const progress = 1 - entry.repairTimer / entry.repairDuration;

        if (entry.progressFillEl) {
          entry.progressFillEl.style.width = `${Math.round(progress * 100)}%`;
        }

        if (reducedMotion) {
          entry.fxGroup.visible = entry.repairTimer > 0;
          entry.repairRing.scale.setScalar(1.35);
          entry.repairRingMat.opacity = 0.65;
          entry.sparkMat.opacity = 0;
        } else {
          entry.fxGroup.visible = true;
          const ringScale = 0.8 + progress * 1.95;
          entry.repairRing.scale.setScalar(ringScale);
          entry.repairRingMat.opacity = (1 - progress) * 0.9;

          entry.sparkMat.opacity = Math.sin(progress * Math.PI);
          entry.sparks.forEach((spark, idx) => {
            const angle = (idx / entry.sparks.length) * Math.PI * 2 + elapsedSec * 5.8;
            const r = 0.36 + progress * 0.62;
            spark.position.set(
              Math.cos(angle) * r,
              0.12 + Math.sin(progress * Math.PI + idx) * 0.38,
              Math.sin(angle) * r
            );
            spark.rotation.y = elapsedSec * 4.5;
          });
        }
      } else {
        entry.fxGroup.visible = false;
      }
    });

    // Aktif robot hedef halkasını konumlandır ve canlandır
    const active = getActiveBotEntry();
    if (active) {
      targetRingGroup.visible = true;
      targetRingGroup.position.set(
        active.group.position.x,
        active.group.position.y - 0.34,
        active.group.position.z
      );
      if (!reducedMotion) {
        targetRingGroup.rotation.y = elapsedSec * 1.1;
        const pulse = 1 + Math.sin(elapsedSec * 4.2) * 0.06;
        targetRingGroup.scale.setScalar(pulse);
      } else {
        targetRingGroup.scale.setScalar(1);
      }
    }
  }

  function updateOverlayPositions(camera, width, height) {
    if (!labelLayer || width <= 0 || height <= 0) return;
    botsMap.forEach((entry) => {
      if (!entry.progressEl) return;
      const isWorking = entry.moveProgress >= 1 && entry.repairTimer > 0;
      if (!isWorking) {
        entry.progressEl.style.display = 'none';
        return;
      }

      projVec.set(
        entry.group.position.x,
        entry.group.position.y + 0.82,
        entry.group.position.z
      );
      projVec.project(camera);

      if (projVec.z > 1) {
        entry.progressEl.style.display = 'none';
        return;
      }

      entry.progressEl.style.display = 'flex';
      const x = (projVec.x * 0.5 + 0.5) * width;
      const y = (-projVec.y * 0.5 + 0.5) * height;
      entry.progressEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
    });
  }

  function dispose() {
    botsMap.forEach((entry) => {
      if (entry.progressEl && entry.progressEl.parentNode) {
        entry.progressEl.parentNode.removeChild(entry.progressEl);
      }
    });
    botsMap.clear();
    disposableGeometries.forEach((g) => g.dispose());
    disposableMaterials.forEach((m) => m.dispose());
  }

  return {
    root,
    setSelectedBot,
    moveActiveBot,
    getActiveBotWorldPosition,
    getActiveBotModuleId,
    updateState,
    update,
    updateOverlayPositions,
    dispose,
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
