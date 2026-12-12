import * as THREE from 'three';
import { MODULE_LAYOUT, SCENE_PALETTE } from './theme.js';

const CREW_VISUALS = [
  {
    id: 'crew_01',
    accent: 0xf5c542, // Deniz (altın komutan)
    route: ['hab', 'life', 'dock'],
    habOffset: [0.55, 0.25],
    dockOffset: [-0.35, -0.2],
  },
  {
    id: 'crew_02',
    accent: 0x38bdf8, // Ece (buz mavisi)
    route: ['hab', 'life', 'dock'],
    habOffset: [0.35, -0.58],
    dockOffset: [0.25, -0.35],
  },
  {
    id: 'crew_03',
    accent: 0x34d399, // Mert (zümrüt)
    route: ['hab', 'attitude', 'dock'],
    habOffset: [-0.55, 0.45],
    dockOffset: [-0.25, 0.32],
  },
  {
    id: 'crew_04',
    accent: 0xf472b6, // Selin (kuzey pembesi)
    route: ['hab', 'attitude', 'dock'],
    habOffset: [-0.42, -0.45],
    dockOffset: [0.32, 0.22],
  },
];

const REQUIRED_NOMINAL = ['power', 'life', 'attitude', 'dock'];

/**
 * 4 astronotun (Deniz, Ece, Mert, Selin) fiziksel 3D figürleri:
 * - Görev boyunca Merkez (hab) güvertesinde güvende beklerler.
 * - 4 kritik modül nominal olup verify tamamlandığında köprülerden yürüyerek
 *   Ayrılış Kilidi (dock) kapsülüne tahliye olurlar.
 * - Kapsül ayrılınca (departed) gemiye binmiş sayılırlar.
 */
export function createCrewFigures() {
  const root = new THREE.Group();
  root.name = 'AuroraCrewFigures';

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

  const suitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5fb,
      roughness: 0.4,
      metalness: 0.15,
    })
  );
  const visorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.festiveGold,
      emissive: 0xb45309,
      emissiveIntensity: 0.45,
      roughness: 0.18,
      metalness: 0.75,
    })
  );

  const bodyGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.28, 8));
  const headGeo = trackGeo(new THREE.SphereGeometry(0.11, 10, 8));
  const visorGeo = trackGeo(new THREE.SphereGeometry(0.085, 8, 6));
  const packGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.18, 0.08));
  const scarfGeo = trackGeo(new THREE.TorusGeometry(0.1, 0.025, 6, 12));

  const members = CREW_VISUALS.map((cfg, idx) => {
    const group = new THREE.Group();
    group.name = `Astronaut_${cfg.id}`;

    const accentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cfg.accent,
        emissive: cfg.accent,
        emissiveIntensity: 0.35,
        roughness: 0.35,
      })
    );

    const torso = new THREE.Mesh(bodyGeo, suitMat);
    torso.position.y = 0.16;
    group.add(torso);

    const head = new THREE.Mesh(headGeo, suitMat);
    head.position.y = 0.36;
    group.add(head);

    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 0.36, 0.05);
    group.add(visor);

    // Renkli yaşam destek sırt çantası + Noel atkı halkası
    const pack = new THREE.Mesh(packGeo, accentMat);
    pack.position.set(0, 0.18, -0.11);
    group.add(pack);

    const scarf = new THREE.Mesh(scarfGeo, accentMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.27;
    group.add(scarf);

    // Rota noktalarını oluştur
    const waypoints = cfg.route.map((modId, stepIdx) => {
      const p = MODULE_LAYOUT[modId].position;
      if (stepIdx === 0) {
        return new THREE.Vector3(p[0] + cfg.habOffset[0], 1.15, p[2] + cfg.habOffset[1]);
      }
      if (stepIdx === cfg.route.length - 1) {
        return new THREE.Vector3(p[0] + cfg.dockOffset[0], 1.15, p[2] + cfg.dockOffset[1]);
      }
      return new THREE.Vector3(p[0], 0.92, p[2]);
    });

    group.position.copy(waypoints[0]);
    root.add(group);

    return {
      cfg,
      group,
      waypoints,
      progress: 0, // 0 = hab, 1 = dock
      delay: idx * 0.35,
      phase: idx * 1.6,
    };
  });

  let boardingActive = false;
  let boardingElapsed = 0;
  let departed = false;

  function sampleRoute(waypoints, t, out = new THREE.Vector3()) {
    const clamped = Math.max(0, Math.min(1, t));
    const segCount = waypoints.length - 1;
    const scaled = clamped * segCount;
    const segIdx = Math.min(segCount - 1, Math.floor(scaled));
    const localT = scaled - segIdx;
    return out.lerpVectors(waypoints[segIdx], waypoints[segIdx + 1], localT);
  }

  function updateState(state) {
    if (!state) return;
    departed = Boolean(state.mission?.departed);

    const completed = state.completed_action_ids ?? [];
    const mods = state.modules ?? [];
    const allCriticalNominal = REQUIRED_NOMINAL.every(
      (id) => mods.find((m) => m.id === id)?.status === 'nominal'
    );
    const shouldBoard = allCriticalNominal && completed.includes('verify') && !departed;

    // Reset olduysa astronotları Merkez'e döndür
    if (state.mission?.elapsed_min === 0 && completed.length === 0) {
      boardingActive = false;
      boardingElapsed = 0;
      members.forEach((m) => {
        m.progress = 0;
        m.group.visible = true;
        m.group.position.copy(m.waypoints[0]);
      });
      return;
    }

    if (departed) {
      members.forEach((m) => {
        m.group.visible = false;
      });
      return;
    }

    if (shouldBoard && !boardingActive) {
      boardingActive = true;
      boardingElapsed = 0;
    } else if (!shouldBoard && boardingActive) {
      // Undo ile verify geri alındıysa geri al
      boardingActive = false;
      boardingElapsed = 0;
      members.forEach((m) => {
        m.progress = 0;
        m.group.visible = true;
        m.group.position.copy(m.waypoints[0]);
      });
    }
  }

  const tmpPos = new THREE.Vector3();
  const nextPos = new THREE.Vector3();

  function update(elapsedSec, deltaSec, reducedMotion) {
    if (departed) return;

    if (boardingActive) {
      boardingElapsed += deltaSec;
    }

    members.forEach((m) => {
      m.group.visible = true;

      if (boardingActive) {
        if (reducedMotion) {
          m.progress = 1;
        } else {
          const activeTime = Math.max(0, boardingElapsed - m.delay);
          m.progress = Math.min(1, activeTime / 3.4);
        }

        sampleRoute(m.waypoints, m.progress, tmpPos);
        sampleRoute(m.waypoints, Math.min(1, m.progress + 0.04), nextPos);

        const walkBounce =
          !reducedMotion && m.progress > 0 && m.progress < 1
            ? Math.abs(Math.sin(elapsedSec * 12 + m.phase)) * 0.09
            : 0;

        m.group.position.set(tmpPos.x, tmpPos.y + walkBounce, tmpPos.z);
        if (m.progress < 0.99) {
          m.group.lookAt(nextPos.x, tmpPos.y, nextPos.z);
        }
      } else {
        // Merkez güvertesinde hafif canlı bekleme
        const idleHop = reducedMotion
          ? 0
          : Math.sin(elapsedSec * 2.1 + m.phase) * 0.03;
        m.group.position.set(
          m.waypoints[0].x,
          m.waypoints[0].y + idleHop,
          m.waypoints[0].z
        );
      }
    });
  }

  function dispose() {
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
