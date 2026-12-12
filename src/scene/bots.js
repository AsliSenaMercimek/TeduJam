import * as THREE from 'three';
import {
  CORRIDOR_LINKS,
  MODULE_LAYOUT,
  SCENE_PALETTE,
  getModuleAtXZ,
  isWalkableXZ,
} from './theme.js';

const BOT_CONFIGS = {
  spark: {
    id: 'spark',
    name: 'SPARK',
    badgeIcon: '⚡',
    primaryColor: 0xf59e0b, // altın-kehribar (elektrik)
    accentColor: 0x38bdf8,
    homePos: [-1.05, 1.65, -0.55],
    orbitOffset: [-0.85, 1.65, 0.72],
  },
  patch: {
    id: 'patch',
    name: 'PATCH',
    badgeIcon: '🔧',
    primaryColor: 0x38bdf8, // endüstriyel mavi (mekanik)
    accentColor: 0xfbbf24,
    homePos: [1.05, 1.65, 0.35],
    orbitOffset: [0.85, 1.65, 0.72],
  },
  scout: {
    id: 'scout',
    name: 'SCOUT',
    badgeIcon: '📡',
    primaryColor: 0xa78bfa, // mor-beyaz tarayıcı (teşhis/kalibrasyon)
    accentColor: 0x34d399,
    homePos: [-0.35, 1.65, 1.12],
    orbitOffset: [0.0, 1.65, -0.88],
  },
};

const BOT_SCALE = 1.45;
const MOVE_SPEED = 5.6;
const MODULE_ELEVATION = 1.65;
const BRIDGE_ELEVATION = 1.16;
const SLIDE_ANGLES = [0, 0.42, -0.42, 0.85, -0.85, 1.25, -1.25];
const ISO_SQRT2_INV = Math.SQRT1_2;

/**
 * CORRIDOR_LINKS grafı üzerinde iki modül arası en kısa köprü rotasını bulur (sağ-tık yürüme için).
 */
function findModulePath(startId, endId) {
  if (!startId || !endId || startId === endId) return endId ? [endId] : [];
  const adj = new Map();
  CORRIDOR_LINKS.forEach(([a, b]) => {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a).push(b);
    adj.get(b).push(a);
  });

  const queue = [[startId]];
  const visited = new Set([startId]);
  while (queue.length > 0) {
    const path = queue.shift();
    const last = path[path.length - 1];
    for (const next of adj.get(last) || []) {
      if (next === endId) return [...path, next];
      if (!visited.has(next)) {
        visited.add(next);
        queue.push([...path, next]);
      }
    }
  }
  return [endId];
}

function getNearestModuleId(x, z) {
  let bestId = 'hab';
  let bestDist = Infinity;
  for (const cfg of Object.values(MODULE_LAYOUT)) {
    const d = Math.hypot(x - cfg.position[0], z - cfg.position[2]);
    if (d < bestDist) {
      bestDist = d;
      bestId = cfg.id;
    }
  }
  return bestId;
}

/**
 * 3 micro-bot (SPARK, PATCH, SCOUT):
 * - 1.45× belirgin kahraman ölçeği + aktif robot isim rozeti + çift hedef halkası
 * - WASD / ok tuşları (ve sağ-tık köprü rotası) ile 2D/XZ çarpışmalı, eğilmeli + itki izli hareket
 * - Görev tetiklendiğinde onarım ışını, yedek parça transferi, kıvılcım, dolan ilerleme çubuğu
 *   ve odadan yükselen yüzen kaynak (-E / -O₂ / +dk) metinleri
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

  // 1. Aktif robot hedef halkası (belirgin çift çember + 4 köşe çentiği)
  const targetRingGroup = new THREE.Group();
  targetRingGroup.name = 'ActiveBotTargetRing';

  const targetOuterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: SCENE_PALETTE.festiveGold,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const targetOuter = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.56, 0.72, 32)),
    targetOuterMat
  );
  targetOuter.rotation.x = -Math.PI / 2;
  targetRingGroup.add(targetOuter);

  const targetInnerMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const targetInner = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.36, 0.46, 24)),
    targetInnerMat
  );
  targetInner.rotation.x = -Math.PI / 2;
  targetRingGroup.add(targetInner);

  const tickGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.035, 0.08));
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const tick = new THREE.Mesh(tickGeo, targetOuterMat);
    tick.position.set(Math.cos(angle) * 0.8, 0.01, Math.sin(angle) * 0.8);
    tick.rotation.y = -angle;
    targetRingGroup.add(tick);
  }
  root.add(targetRingGroup);

  // 2. Hareket itki izi havuzu (16 düşük maliyetli küre)
  const trailGeo = trackGeo(new THREE.SphereGeometry(0.095, 6, 6));
  const trailPool = [];
  for (let i = 0; i < 16; i++) {
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Mesh(trailGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    trailPool.push({ mesh, mat, life: 0, maxLife: 0.42 });
  }
  let trailCursor = 0;
  let trailSpawnCooldown = 0;

  function spawnTrailParticle(x, y, z, colorHex) {
    const slot = trailPool[trailCursor];
    trailCursor = (trailCursor + 1) % trailPool.length;
    slot.mesh.position.set(x, y - 0.16, z);
    slot.mesh.scale.setScalar(1);
    slot.mesh.visible = true;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.72;
    slot.life = slot.maxLife;
  }

  // 3. Onarım / Tarama lazer ışını + yedek parça transfer küpü (aktif görev sırasında)
  const beamGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.095, 1, 8));
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const repairBeam = new THREE.Mesh(beamGeo, beamMat);
  repairBeam.visible = false;
  root.add(repairBeam);

  const partOrbGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
  const partOrbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.festiveGold,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.5,
    })
  );
  const partOrb = new THREE.Mesh(partOrbGeo, partOrbMat);
  partOrb.visible = false;
  root.add(partOrb);

  // 4. Aktif robot isim rozeti (labelLayer içinde)
  let activeNameplateEl = null;
  if (labelLayer) {
    activeNameplateEl = document.createElement('div');
    Object.assign(activeNameplateEl.style, {
      position: 'absolute',
      left: '0px',
      top: '0px',
      transform: 'translate(-50%, -100%)',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '4px',
      padding: '2px 8px',
      borderRadius: '999px',
      fontSize: '12px',
      fontWeight: '800',
      letterSpacing: '0.04em',
      color: '#060b18',
      backgroundColor: '#f5c542',
      border: '1.5px solid #fef3c7',
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.6)',
      pointerEvents: 'none',
      whiteSpace: 'nowrap',
      zIndex: '32',
    });
    labelLayer.appendChild(activeNameplateEl);
  }

  // 5. Yüzen kaynak metinleri (-25E · -70O₂ · +35dk)
  const floatingPopups = [];
  function spawnFloatingPopup(moduleId, deltas, moduleUpdates) {
    if (!labelLayer || !deltas) return;
    const modCfg = MODULE_LAYOUT[moduleId];
    if (!modCfg) return;

    const el = document.createElement('div');
    const becameNominal = Object.values(moduleUpdates || {}).includes('nominal');
    Object.assign(el.style, {
      position: 'absolute',
      left: '0px',
      top: '0px',
      transform: 'translate(-50%, -100%)',
      padding: '4px 10px',
      borderRadius: '10px',
      fontSize: '13px',
      fontWeight: '800',
      fontFamily: 'ui-monospace, SFMono-Regular, monospace',
      whiteSpace: 'nowrap',
      pointerEvents: 'none',
      color: becameNominal ? '#ecfdf5' : '#fef3c7',
      backgroundColor: becameNominal
        ? 'rgba(6, 78, 59, 0.94)'
        : 'rgba(12, 20, 40, 0.94)',
      border: becameNominal ? '1.5px solid #34d399' : '1.5px solid #f5c542',
      boxShadow: '0 6px 18px rgba(0,0,0,0.65)',
      zIndex: '45',
    });

    const parts = [
      `+${deltas.duration_min}dk`,
      `${deltas.energy}E`,
      `${deltas.oxygen}O₂`,
    ];
    el.textContent = becameNominal
      ? `✓ NOMİNAL · ${parts.join(' · ')}`
      : parts.join(' · ');
    labelLayer.appendChild(el);

    floatingPopups.push({
      el,
      worldPos: new THREE.Vector3(modCfg.position[0], 2.35, modCfg.position[2]),
      age: 0,
      duration: 1.9,
    });
  }

  // 6. Her robot için 1.45× ölçekli ayırt edilebilir prosedürel 3D model
  Object.values(BOT_CONFIGS).forEach((cfg, botIdx) => {
    const botGroup = new THREE.Group();
    botGroup.name = `Bot_${cfg.id}`;
    botGroup.position.set(...cfg.homePos);

    const bodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cfg.primaryColor,
        roughness: 0.32,
        metalness: 0.42,
      })
    );
    const visorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cfg.accentColor,
        emissive: cfg.accentColor,
        emissiveIntensity: 1.05,
        roughness: 0.18,
      })
    );

    const modelGroup = new THREE.Group();
    modelGroup.scale.setScalar(BOT_SCALE);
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

      const prongGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.26, 6));
      [-0.09, 0.09].forEach((x) => {
        const prong = new THREE.Mesh(prongGeo, visorMat);
        prong.position.set(x, 0.46, 0);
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
        trackGeo(new THREE.TorusGeometry(0.36, 0.038, 8, 20)),
        visorMat
      );
      ring.rotation.x = Math.PI / 2.2;
      modelGroup.add(ring);

      const lens = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.12, 10)),
        visorMat
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 0, 0.22);
      modelGroup.add(lens);
    }

    // Zemin itki halkası
    const hoverRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: cfg.accentColor,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const hoverRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.24, 0.38, 16)),
      hoverRingMat
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.position.y = -0.38;
    botGroup.add(hoverRing);

    // Onarım parçacıkları + genişleyen enerji halkası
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
      trackGeo(new THREE.RingGeometry(0.42, 0.64, 24)),
      repairRingMat
    );
    repairRing.rotation.x = -Math.PI / 2;
    fxGroup.add(repairRing);

    const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.085, 0));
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

    // Robot üzerinde dolan ilerleme göstergesi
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
        minWidth: '132px',
        padding: '5px 8px',
        borderRadius: '10px',
        backgroundColor: 'rgba(6, 11, 24, 0.95)',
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
      moveDuration: 0.68,
      walkWaypoints: [],
      isMovingThisFrame: false,
      leanTilt: 0,
      repairTimer: 0,
      repairDuration: 1.3,
      repairTargetModId: null,
      repairUsedPart: false,
      repairLabel: `${cfg.name} onarıyor...`,
      phaseOffset: botIdx * 2.1,
    });
  });

  let selectedBotId = 'scout';
  let lastCommandSignature = null;
  const projVec = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const beamStart = new THREE.Vector3();
  const beamEnd = new THREE.Vector3();
  const beamDiff = new THREE.Vector3();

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
   * Sağ-tık ile aktif robotu köprüler üzerinden hedef modüle yürütür.
   */
  function walkActiveBotToModule(targetModuleId) {
    const active = getActiveBotEntry();
    if (!active || !MODULE_LAYOUT[targetModuleId]) return;
    active.moveProgress = 1;
    const startMod =
      getModuleAtXZ(active.group.position.x, active.group.position.z) ||
      getNearestModuleId(active.group.position.x, active.group.position.z);
    const modPath = findModulePath(startMod, targetModuleId);
    active.walkWaypoints = modPath.map((id, idx) => {
      const p = MODULE_LAYOUT[id].position;
      if (idx === modPath.length - 1) {
        return new THREE.Vector3(
          p[0] + active.cfg.orbitOffset[0] * 0.5,
          MODULE_ELEVATION,
          p[2] + active.cfg.orbitOffset[2] * 0.5
        );
      }
      return new THREE.Vector3(p[0], MODULE_ELEVATION, p[2]);
    });
  }

  /**
   * Aktif robotu ekran yönüne göre hareket ettirir (2D/XZ çarpışma + kayma + eğilme).
   */
  function moveActiveBot(screenRight, screenUp, deltaSec) {
    const active = getActiveBotEntry();
    if (!active) return false;
    if (screenRight === 0 && screenUp === 0) return false;

    // Manuel kontrol devraldığında otomatik uçuş ve sağ-tık rotasını iptal et
    active.moveProgress = 1;
    active.walkWaypoints = [];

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
      active.isMovingThisFrame = true;

      const heading = Math.atan2(nextX - curX, nextZ - curZ);
      active.modelGroup.rotation.y = heading;
    }

    return moved;
  }

  function sendBotToModule(botId, moduleId, actionName = '', usedPart = false) {
    const entry = botsMap.get(botId);
    const modCfg = MODULE_LAYOUT[moduleId];
    if (!entry || !modCfg) return;

    entry.walkWaypoints = [];
    entry.repairTargetModId = moduleId;
    entry.repairUsedPart = Boolean(usedPart);
    entry.repairLabel = actionName
      ? `${entry.cfg.name}: ${actionName}`
      : `${entry.cfg.name} onarıyor...`;
    if (entry.progressTextEl) {
      entry.progressTextEl.textContent = entry.repairLabel;
    }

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
    repairBeam.visible = false;
    partOrb.visible = false;
    botsMap.forEach((entry) => {
      entry.startPos.set(...entry.cfg.homePos);
      entry.targetPos.set(...entry.cfg.homePos);
      entry.group.position.set(...entry.cfg.homePos);
      entry.baseY = entry.cfg.homePos[1];
      entry.moveProgress = 1;
      entry.walkWaypoints = [];
      entry.repairTimer = 0;
      entry.repairTargetModId = null;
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

    if (Array.isArray(state.bots)) {
      state.bots.forEach((b) => {
        const entry = botsMap.get(b.id);
        if (!entry) return;
        entry.battery = b.battery_units;
        entry.visorMat.emissiveIntensity = b.battery_units <= 10 ? 0.35 : 1.05;
      });
    }

    const completedCount = state.completed_action_ids?.length ?? 0;
    if (
      state.mission?.elapsed_min === 0 &&
      completedCount === 0 &&
      !lastEvent?.action_id &&
      lastEvent?.type !== 'command'
    ) {
      if (lastCommandSignature !== null) {
        resetBotsToHome();
      }
      return;
    }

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
        const usedPart = Boolean(cmd.deltas?.parts && Object.keys(cmd.deltas.parts).length > 0);
        sendBotToModule(cmd.bot_id, cmd.module_id, cmd.action_name || '', usedPart);
        if (cmd.deltas) {
          spawnFloatingPopup(cmd.module_id, cmd.deltas, cmd.module_updates);
        }
      }
    }
  }

  function update(elapsedSec, deltaSec, reducedMotion) {
    let activeBeamBot = null;
    trailSpawnCooldown = Math.max(0, trailSpawnCooldown - deltaSec);

    botsMap.forEach((entry) => {
      const isSelected = entry.id === selectedBotId;

      // Sağ-tık köprü rotası yürüyüşü
      if (entry.moveProgress >= 1 && entry.walkWaypoints.length > 0) {
        const wp = entry.walkWaypoints[0];
        const dx = wp.x - entry.group.position.x;
        const dz = wp.z - entry.group.position.z;
        const dist = Math.hypot(dx, dz);
        const step = MOVE_SPEED * deltaSec;
        if (dist <= step + 0.08) {
          entry.group.position.x = wp.x;
          entry.group.position.z = wp.z;
          entry.walkWaypoints.shift();
        } else {
          const nx = entry.group.position.x + (dx / dist) * step;
          const nz = entry.group.position.z + (dz / dist) * step;
          if (isWalkableXZ(nx, nz)) {
            entry.group.position.x = nx;
            entry.group.position.z = nz;
            entry.modelGroup.rotation.y = Math.atan2(dx, dz);
            entry.isMovingThisFrame = true;
          } else {
            entry.walkWaypoints = [];
          }
        }
      }

      // 1. Modüller arası yay hareketi veya uyarlamalı platform/köprü yüksekliği
      if (entry.moveProgress < 1) {
        entry.isMovingThisFrame = true;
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

      // Fiziksel öne eğilme (lean) + itki izi parçacıkları
      const targetLean = entry.isMovingThisFrame && !reducedMotion ? 0.24 : 0;
      entry.leanTilt += (targetLean - entry.leanTilt) * Math.min(1, deltaSec * 12);
      entry.modelGroup.rotation.x = entry.leanTilt;

      if (entry.isMovingThisFrame && !reducedMotion && trailSpawnCooldown <= 0) {
        spawnTrailParticle(
          entry.group.position.x,
          entry.group.position.y,
          entry.group.position.z,
          entry.cfg.accentColor
        );
        trailSpawnCooldown = 0.045;
      }
      entry.isMovingThisFrame = false;

      entry.hoverRingMat.opacity = isSelected ? 0.8 : 0.34;

      // 2. Varış sonrası onarım/tarama parçacık efekti + ışın + ilerleme çubuğu
      if (entry.moveProgress >= 1 && entry.repairTimer > 0) {
        entry.repairTimer = Math.max(0, entry.repairTimer - deltaSec);
        const progress = 1 - entry.repairTimer / entry.repairDuration;
        activeBeamBot = { entry, progress };

        if (entry.progressFillEl) {
          entry.progressFillEl.style.width = `${Math.round(progress * 100)}%`;
        }

        if (reducedMotion) {
          entry.fxGroup.visible = entry.repairTimer > 0;
          entry.repairRing.scale.setScalar(1.4);
          entry.repairRingMat.opacity = 0.65;
          entry.sparkMat.opacity = 0;
        } else {
          entry.fxGroup.visible = true;
          const ringScale = 0.85 + progress * 2.05;
          entry.repairRing.scale.setScalar(ringScale);
          entry.repairRingMat.opacity = (1 - progress) * 0.92;

          entry.sparkMat.opacity = Math.sin(progress * Math.PI);
          entry.sparks.forEach((spark, idx) => {
            const angle = (idx / entry.sparks.length) * Math.PI * 2 + elapsedSec * 6.0;
            const r = 0.44 + progress * 0.66;
            spark.position.set(
              Math.cos(angle) * r,
              0.12 + Math.sin(progress * Math.PI + idx) * 0.4,
              Math.sin(angle) * r
            );
            spark.rotation.y = elapsedSec * 4.5;
          });
        }
      } else {
        entry.fxGroup.visible = false;
      }
    });

    // Onarım lazer ışını + yedek parça transfer küresi güncellemesi
    if (activeBeamBot && activeBeamBot.entry.repairTargetModId && !reducedMotion) {
      const { entry, progress } = activeBeamBot;
      const modPos = MODULE_LAYOUT[entry.repairTargetModId]?.position;
      if (modPos) {
        beamStart.copy(entry.group.position);
        beamEnd.set(modPos[0], 0.95, modPos[2]);
        beamDiff.subVectors(beamEnd, beamStart);
        const beamLen = Math.max(0.1, beamDiff.length());

        repairBeam.visible = true;
        repairBeam.position.copy(beamStart).add(beamEnd).multiplyScalar(0.5);
        repairBeam.scale.set(1, beamLen, 1);
        repairBeam.quaternion.setFromUnitVectors(upAxis, beamDiff.normalize());
        beamMat.color.setHex(entry.cfg.accentColor);
        beamMat.opacity = 0.45 + 0.35 * Math.sin(elapsedSec * 24);

        if (entry.repairUsedPart) {
          partOrb.visible = true;
          partOrb.position.lerpVectors(beamStart, beamEnd, easeInOutCubic(progress));
          partOrb.position.y += Math.sin(progress * Math.PI) * 0.55;
          partOrb.rotation.y = elapsedSec * 6;
          partOrb.rotation.x = elapsedSec * 4;
        } else {
          partOrb.visible = false;
        }
      }
    } else {
      repairBeam.visible = false;
      partOrb.visible = false;
    }

    // İtki izi parçacıklarını yaşlandır ve söndür
    trailPool.forEach((slot) => {
      if (slot.life <= 0) return;
      slot.life = Math.max(0, slot.life - deltaSec);
      const ratio = slot.life / slot.maxLife;
      slot.mat.opacity = ratio * 0.65;
      slot.mesh.scale.setScalar(Math.max(0.1, ratio));
      if (slot.life <= 0) {
        slot.mesh.visible = false;
      }
    });

    // Yüzen kaynak metinlerini yaşlandır
    for (let i = floatingPopups.length - 1; i >= 0; i--) {
      const p = floatingPopups[i];
      p.age += deltaSec;
      if (p.age >= p.duration) {
        if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
        floatingPopups.splice(i, 1);
      }
    }

    // Aktif robot hedef halkasını konumlandır ve canlandır
    const active = getActiveBotEntry();
    if (active) {
      targetRingGroup.visible = true;
      targetRingGroup.position.set(
        active.group.position.x,
        active.group.position.y - 0.4,
        active.group.position.z
      );
      if (!reducedMotion) {
        targetRingGroup.rotation.y = elapsedSec * 1.15;
        const pulse = 1 + Math.sin(elapsedSec * 4.2) * 0.06;
        targetRingGroup.scale.setScalar(pulse);
      } else {
        targetRingGroup.scale.setScalar(1);
      }
    }
  }

  function updateOverlayPositions(camera, width, height, reducedMotion = false) {
    if (!labelLayer || width <= 0 || height <= 0) return;

    const active = getActiveBotEntry();

    // 1. Robot ilerleme çubukları
    botsMap.forEach((entry) => {
      if (!entry.progressEl) return;
      const isWorking = entry.moveProgress >= 1 && entry.repairTimer > 0;
      if (!isWorking) {
        entry.progressEl.style.display = 'none';
        return;
      }

      projVec.set(
        entry.group.position.x,
        entry.group.position.y + 1.05,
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

    // 2. Aktif robot isim rozeti (çalışma çubuğu açık değilken görünür)
    if (activeNameplateEl && active) {
      const isWorking = active.moveProgress >= 1 && active.repairTimer > 0;
      if (isWorking) {
        activeNameplateEl.style.display = 'none';
      } else {
        projVec.set(
          active.group.position.x,
          active.group.position.y + 0.96,
          active.group.position.z
        );
        projVec.project(camera);
        if (projVec.z > 1) {
          activeNameplateEl.style.display = 'none';
        } else {
          activeNameplateEl.style.display = 'inline-flex';
          activeNameplateEl.textContent = `${active.cfg.badgeIcon} ${active.cfg.name}`;
          const x = (projVec.x * 0.5 + 0.5) * width;
          const y = (-projVec.y * 0.5 + 0.5) * height;
          activeNameplateEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
        }
      }
    }

    // 3. Yüzen kaynak metinleri (-E / -O₂ / +dk)
    floatingPopups.forEach((p) => {
      const t = Math.min(1, p.age / p.duration);
      projVec.copy(p.worldPos);
      projVec.project(camera);
      if (projVec.z > 1) {
        p.el.style.display = 'none';
        return;
      }
      p.el.style.display = 'block';
      const x = (projVec.x * 0.5 + 0.5) * width;
      const liftY = reducedMotion ? 0 : t * 44;
      const y = (-projVec.y * 0.5 + 0.5) * height - liftY;
      p.el.style.opacity = t > 0.7 ? String(Math.max(0, (1 - t) / 0.3)) : '1';
      p.el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
    });
  }

  function dispose() {
    if (activeNameplateEl && activeNameplateEl.parentNode) {
      activeNameplateEl.parentNode.removeChild(activeNameplateEl);
    }
    floatingPopups.forEach((p) => {
      if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
    });
    floatingPopups.length = 0;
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
    walkActiveBotToModule,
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
