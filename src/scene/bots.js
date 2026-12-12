import * as THREE from 'three';
import { MODULE_LAYOUT } from './theme.js';

const BOT_CONFIGS = {
  spark: {
    id: 'spark',
    name: 'SPARK',
    primaryColor: 0xf59e0b, // altın-kehribar (elektrik)
    accentColor: 0x38bdf8,
    homePos: [-1.45, 0.45, -1.25],
    orbitOffset: [-0.95, 0.55, 0.85],
  },
  patch: {
    id: 'patch',
    name: 'PATCH',
    primaryColor: 0x38bdf8, // endüstriyel mavi (mekanik)
    accentColor: 0xfbbf24,
    homePos: [1.55, 0.45, 1.15],
    orbitOffset: [0.95, 0.55, 0.85],
  },
  scout: {
    id: 'scout',
    name: 'SCOUT',
    primaryColor: 0xa78bfa, // mor-beyaz tarayıcı (teşhis/kalibrasyon)
    accentColor: 0x34d399,
    homePos: [-1.25, 0.55, 1.55],
    orbitOffset: [0.0, 0.72, -1.05],
  },
};

/**
 * 3 micro-bot (SPARK, PATCH, SCOUT), modüller arası uçuş/hareket
 * ve görev tamamlandığında kısa prosedürel onarım efekti.
 */
export function createStationBots() {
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

  // Her robot için ayırt edilebilir prosedürel 3D model
  Object.values(BOT_CONFIGS).forEach((cfg) => {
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
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );

    const modelGroup = new THREE.Group();
    botGroup.add(modelGroup);

    if (cfg.id === 'spark') {
      // SPARK: kompakt silindirik elektrik botu + çift kıvılcım anteni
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
      // PATCH: sağlam kübik mekanik bot + ikiz tamir kolları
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
      // SCOUT: küresel tarama dronu + dönen kalibrasyon halkası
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
    hoverRing.position.y = -0.3;
    botGroup.add(hoverRing);

    // Onarım efekti: genişleyen enerji halkası + 6 küçük kıvılcım küresi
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
      trackGeo(new THREE.RingGeometry(0.32, 0.48, 24)),
      repairRingMat
    );
    repairRing.rotation.x = -Math.PI / 2;
    fxGroup.add(repairRing);

    const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.065, 0));
    const sparkMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: cfg.primaryColor,
        transparent: true,
        opacity: 0,
      })
    );
    const sparks = [];
    for (let i = 0; i < 6; i++) {
      const spark = new THREE.Mesh(sparkGeo, sparkMat);
      fxGroup.add(spark);
      sparks.push(spark);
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
      battery: 60,
      startPos: new THREE.Vector3(...cfg.homePos),
      targetPos: new THREE.Vector3(...cfg.homePos),
      moveProgress: 1,
      moveDuration: 0.75,
      repairTimer: 0,
      repairDuration: 1.35,
      phaseOffset: Object.keys(BOT_CONFIGS).indexOf(cfg.id) * 2.1,
    });
  });

  let lastCommandSignature = null;

  function sendBotToModule(botId, moduleId) {
    const entry = botsMap.get(botId);
    const modCfg = MODULE_LAYOUT[moduleId];
    if (!entry || !modCfg) return;

    entry.startPos.copy(entry.group.position);
    entry.targetPos.set(
      modCfg.position[0] + entry.cfg.orbitOffset[0],
      modCfg.position[1] + entry.cfg.orbitOffset[1],
      modCfg.position[2] + entry.cfg.orbitOffset[2]
    );
    entry.moveProgress = 0;
    entry.repairTimer = entry.repairDuration;

    // Hedef modüle doğru dön
    const lookTarget = new THREE.Vector3(modCfg.position[0], entry.targetPos.y, modCfg.position[2]);
    entry.modelGroup.lookAt(lookTarget);
  }

  function resetBotsToHome() {
    lastCommandSignature = null;
    botsMap.forEach((entry) => {
      entry.startPos.set(...entry.cfg.homePos);
      entry.targetPos.set(...entry.cfg.homePos);
      entry.group.position.set(...entry.cfg.homePos);
      entry.moveProgress = 1;
      entry.repairTimer = 0;
      entry.fxGroup.visible = false;
    });
  }

  function updateState(state, { lastEvent = null } = {}) {
    if (!state) return;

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
    if (state.mission?.elapsed_min === 0 && completedCount === 0 && !lastEvent?.action_id) {
      if (lastCommandSignature !== null) {
        resetBotsToHome();
      }
      return;
    }

    // lastEvent ({ type: 'command', log }) veya state.lastCommand üzerinden yeni görev animasyonu tetikle
    const eventCmd =
      lastEvent?.type === 'command' && lastEvent.log
        ? lastEvent.log
        : lastEvent && lastEvent.ok !== false && lastEvent.bot_id && lastEvent.module_id
          ? lastEvent
          : null;
    const cmd = eventCmd || state.lastCommand;

    if (cmd && cmd.bot_id && cmd.module_id) {
      const sig = `${cmd.bot_id}:${cmd.action_id || ''}:${cmd.module_id}:${cmd.at_elapsed_min ?? state.mission?.elapsed_min ?? ''}:${cmd.timestamp ?? ''}`;
      if (sig !== lastCommandSignature) {
        lastCommandSignature = sig;
        sendBotToModule(cmd.bot_id, cmd.module_id);
      }
    }
  }

  function update(elapsedSec, deltaSec, reducedMotion) {
    botsMap.forEach((entry) => {
      // 1. Modüller arası yay hareketi
      if (entry.moveProgress < 1) {
        if (reducedMotion) {
          entry.moveProgress = 1;
          entry.group.position.copy(entry.targetPos);
        } else {
          entry.moveProgress = Math.min(1, entry.moveProgress + deltaSec / entry.moveDuration);
          const t = easeInOutCubic(entry.moveProgress);
          entry.group.position.lerpVectors(entry.startPos, entry.targetPos, t);
          entry.group.position.y += Math.sin(t * Math.PI) * 1.15;
        }
      } else if (!reducedMotion) {
        // Hafif boşta süzülme
        entry.group.position.y =
          entry.targetPos.y + Math.sin(elapsedSec * 2.4 + entry.phaseOffset) * 0.08;
      }

      // 2. Varış sonrası onarım efekti (kıvılcım + enerji halkası)
      if (entry.moveProgress >= 1 && entry.repairTimer > 0) {
        entry.repairTimer = Math.max(0, entry.repairTimer - deltaSec);
        const progress = 1 - entry.repairTimer / entry.repairDuration;

        if (reducedMotion) {
          entry.fxGroup.visible = entry.repairTimer > 0;
          entry.repairRing.scale.setScalar(1.3);
          entry.repairRingMat.opacity = 0.65;
          entry.sparkMat.opacity = 0;
        } else {
          entry.fxGroup.visible = true;
          const ringScale = 0.8 + progress * 1.8;
          entry.repairRing.scale.setScalar(ringScale);
          entry.repairRingMat.opacity = (1 - progress) * 0.85;

          entry.sparkMat.opacity = Math.sin(progress * Math.PI);
          entry.sparks.forEach((spark, idx) => {
            const angle = (idx / entry.sparks.length) * Math.PI * 2 + elapsedSec * 5.2;
            const r = 0.35 + progress * 0.55;
            spark.position.set(
              Math.cos(angle) * r,
              0.1 + Math.sin(progress * Math.PI + idx) * 0.35,
              Math.sin(angle) * r
            );
            spark.rotation.y = elapsedSec * 4;
          });
        }
      } else {
        entry.fxGroup.visible = false;
      }
    });
  }

  function dispose() {
    botsMap.clear();
    disposableGeometries.forEach((g) => g.dispose());
    disposableMaterials.forEach((m) => m.dispose());
  }

  return {
    root,
    updateState,
    update,
    dispose,
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
