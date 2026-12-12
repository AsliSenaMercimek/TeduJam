import * as THREE from 'three';
import {
  CORRIDOR_LINKS,
  MODULE_LAYOUT,
  SCENE_PALETTE,
  getStatusTheme,
  normalizeModules,
} from './theme.js';

/**
 * 6 istasyon modülü, bağlantı koridorları, durum halkaları ve
 * kameraya dönük yüksek kontrastlı etiket yöneticisi.
 *
 * Tamamen prosedürel geometri kullanır; dış doku/model bağımlılığı yoktur.
 */
export function createStationModules({ labelLayer = null, onLabelClick = null } = {}) {
  const root = new THREE.Group();
  root.name = 'AuroraStationModules';

  const moduleEntries = new Map();
  const interactiveMeshes = [];
  const disposableGeometries = [];
  const disposableMaterials = [];

  const trackGeo = (geo) => {
    disposableGeometries.push(geo);
    return geo;
  };
  const trackMat = (mat) => {
    disposableMaterials.push(mat);
    return mat;
  };

  // Paylaşılan düşük poligonlu yapı malzemeleri
  const hullLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.hullLight,
      roughness: 0.48,
      metalness: 0.25,
    })
  );
  const hullMidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.hullMid,
      roughness: 0.55,
      metalness: 0.35,
    })
  );
  const hullDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.hullDark,
      roughness: 0.65,
      metalness: 0.45,
    })
  );
  const frameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.hullFrame,
      roughness: 0.5,
      metalness: 0.5,
    })
  );
  const solarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.solarPanel,
      emissive: 0x1e3a8a,
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.6,
    })
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.glassTint,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.2,
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
    })
  );
  const warmWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.festiveWarmWhite,
      emissive: SCENE_PALETTE.festiveGold,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    })
  );
  const corridorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.corridorTube,
      roughness: 0.55,
      metalness: 0.45,
    })
  );
  const corridorRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.corridorRing,
      roughness: 0.4,
      metalness: 0.55,
    })
  );

  // Koridorları inşa et (+ güç nominal olunca canlanan enerji akış hatları)
  const corridorGroup = new THREE.Group();
  corridorGroup.name = 'StationCorridors';
  const ringGeoShared = trackGeo(new THREE.TorusGeometry(0.32, 0.055, 8, 16));
  const conduitMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.55,
    })
  );
  const energyPulseMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
    })
  );
  const energyPulseGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
  const corridorConduits = [];

  CORRIDOR_LINKS.forEach(([fromId, toId], linkIdx) => {
    const fromCfg = MODULE_LAYOUT[fromId];
    const toCfg = MODULE_LAYOUT[toId];
    if (!fromCfg || !toCfg) return;

    const start = new THREE.Vector3(...fromCfg.position).add(new THREE.Vector3(0, 0.42, 0));
    const end = new THREE.Vector3(...toCfg.position).add(new THREE.Vector3(0, 0.42, 0));
    const diff = new THREE.Vector3().subVectors(end, start);
    const length = diff.length();

    const tubeGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.26, length, 10));
    const tubeMesh = new THREE.Mesh(tubeGeo, corridorMat);
    tubeMesh.position.copy(start).add(end).multiplyScalar(0.5);
    tubeMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.clone().normalize());
    corridorGroup.add(tubeMesh);

    // Yürüyüş köprüsü güvertesi (robotların geçiş hattını görsel olarak vurgular)
    const deckGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.06, length));
    const deckMesh = new THREE.Mesh(deckGeo, frameMat);
    deckMesh.position.copy(start).add(end).multiplyScalar(0.5);
    deckMesh.position.y = 0.68;
    deckMesh.lookAt(end.x, 0.68, end.z);
    corridorGroup.add(deckMesh);

    // Merkez enerji iletim şeridi + akan enerji nabzı
    const railGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.03, length * 0.92));
    const railMesh = new THREE.Mesh(railGeo, conduitMat);
    railMesh.position.copy(start).add(end).multiplyScalar(0.5);
    railMesh.position.y = 0.725;
    railMesh.lookAt(end.x, 0.725, end.z);
    corridorGroup.add(railMesh);

    const pulseOrb = new THREE.Mesh(energyPulseGeo, energyPulseMat);
    pulseOrb.visible = false;
    corridorGroup.add(pulseOrb);
    corridorConduits.push({
      start: new THREE.Vector3(start.x, 0.78, start.z),
      end: new THREE.Vector3(end.x, 0.78, end.z),
      orb: pulseOrb,
      phase: linkIdx * 0.27,
    });

    // Koridor boyunca 2 basınç halkası
    [0.32, 0.68].forEach((t) => {
      const ring = new THREE.Mesh(ringGeoShared, corridorRingMat);
      ring.position.lerpVectors(start, end, t);
      ring.lookAt(end);
      corridorGroup.add(ring);
    });
  });
  root.add(corridorGroup);

  // Kritik odalardan çıkan küçük fiziksel arıza kıvılcımları için paylaşılan geometri
  const faultSparkGeo = trackGeo(new THREE.OctahedronGeometry(0.065, 0));
  const faultSparkMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff6b35,
      transparent: true,
      opacity: 0.9,
    })
  );

  // Her modüle özgü prosedürel mimari parçalar
  function buildModuleArchitecture(id, group, statusMat) {
    const animatedParts = {};

    // Ortak taban platformu
    const baseRadius = MODULE_LAYOUT[id].radius;
    const baseGeo = trackGeo(new THREE.CylinderGeometry(baseRadius * 0.96, baseRadius * 1.04, 0.28, 8));
    const baseMesh = new THREE.Mesh(baseGeo, hullDarkMat);
    baseMesh.position.y = 0.14;
    group.add(baseMesh);

    // Durum şeridi (odanın çevresinde yüksek görünürlüklü bant)
    const bandGeo = trackGeo(new THREE.CylinderGeometry(baseRadius * 0.86, baseRadius * 0.86, 0.14, 8));
    const bandMesh = new THREE.Mesh(bandGeo, statusMat);
    bandMesh.position.y = 0.95;
    group.add(bandMesh);

    if (id === 'hab') {
      // Merkez sekizgen yaşam alanı + sıcak pencereler + kubbe
      const bodyGeo = trackGeo(new THREE.CylinderGeometry(1.26, 1.32, 0.86, 8));
      const bodyMesh = new THREE.Mesh(bodyGeo, hullLightMat);
      bodyMesh.position.y = 0.7;
      group.add(bodyMesh);

      const domeGeo = trackGeo(new THREE.SphereGeometry(0.92, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5));
      const domeMesh = new THREE.Mesh(domeGeo, hullMidMat);
      domeMesh.position.y = 1.12;
      group.add(domeMesh);

      // 4 sıcak pencere (Noel atmosferi — düşük parıltı)
      const winGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.22, 0.08));
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2 + Math.PI / 4;
        const win = new THREE.Mesh(winGeo, warmWindowMat);
        win.position.set(Math.cos(angle) * 1.24, 0.68, Math.sin(angle) * 1.24);
        win.rotation.y = -angle + Math.PI / 2;
        group.add(win);
      }
    } else if (id === 'power') {
      // Reaktör gövdesi + çift güneş paneli kanadı + kapasitör kuleleri
      const coreGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.05, 0.92, 8));
      const coreMesh = new THREE.Mesh(coreGeo, hullLightMat);
      coreMesh.position.y = 0.72;
      group.add(coreMesh);

      const coilGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 0.55, 10));
      const coilMesh = new THREE.Mesh(coilGeo, statusMat);
      coilMesh.position.y = 1.38;
      group.add(coilMesh);

      // Güneş paneli kanatları
      const wingGeo = trackGeo(new THREE.BoxGeometry(2.15, 0.06, 0.72));
      const wingLeft = new THREE.Mesh(wingGeo, solarMat);
      wingLeft.position.set(-1.75, 0.88, 0);
      wingLeft.rotation.x = 0.22;
      group.add(wingLeft);

      const wingStrutGeo = trackGeo(new THREE.BoxGeometry(0.6, 0.1, 0.12));
      const strut = new THREE.Mesh(wingStrutGeo, frameMat);
      strut.position.set(-0.95, 0.88, 0);
      group.add(strut);
    } else if (id === 'life') {
      // Yaşam destek: CO₂ scrubber ikiz tankları + cam bio-kubbe
      const bodyGeo = trackGeo(new THREE.CylinderGeometry(1.06, 1.12, 0.76, 8));
      const bodyMesh = new THREE.Mesh(bodyGeo, hullLightMat);
      bodyMesh.position.y = 0.65;
      group.add(bodyMesh);

      const bioDomeGeo = trackGeo(new THREE.SphereGeometry(0.76, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5));
      const bioDome = new THREE.Mesh(bioDomeGeo, glassMat);
      bioDome.position.y = 1.02;
      group.add(bioDome);

      const tankGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.85, 10));
      [-0.78, 0.78].forEach((offsetZ) => {
        const tank = new THREE.Mesh(tankGeo, hullMidMat);
        tank.position.set(0.65, 0.72, offsetZ);
        group.add(tank);
      });
    } else if (id === 'attitude') {
      // Yönelim ve itki: jiroskop halkası + 4 yönlü itici nozul
      const bodyGeo = trackGeo(new THREE.CylinderGeometry(0.94, 1.02, 0.84, 8));
      const bodyMesh = new THREE.Mesh(bodyGeo, hullLightMat);
      bodyMesh.position.y = 0.68;
      group.add(bodyMesh);

      const gyroGeo = trackGeo(new THREE.TorusGeometry(0.68, 0.08, 8, 20));
      const gyroMesh = new THREE.Mesh(gyroGeo, statusMat);
      gyroMesh.position.y = 1.38;
      gyroMesh.rotation.x = Math.PI / 2.6;
      group.add(gyroMesh);
      animatedParts.gyro = gyroMesh;

      const nozzleGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.36, 8));
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        const nozzle = new THREE.Mesh(nozzleGeo, frameMat);
        nozzle.position.set(Math.cos(angle) * 1.12, 0.56, Math.sin(angle) * 1.12);
        nozzle.rotation.z = -Math.cos(angle) * (Math.PI / 2);
        nozzle.rotation.x = Math.sin(angle) * (Math.PI / 2);
        group.add(nozzle);
      }
    } else if (id === 'dock') {
      // Kapsül ayrılış kilidi: hava kilidi yakası + kelepçe halkası + iniş plakası
      const bodyGeo = trackGeo(new THREE.CylinderGeometry(1.1, 1.18, 0.72, 8));
      const bodyMesh = new THREE.Mesh(bodyGeo, hullLightMat);
      bodyMesh.position.y = 0.64;
      group.add(bodyMesh);

      const collarGeo = trackGeo(new THREE.TorusGeometry(0.82, 0.12, 8, 16));
      const collarMesh = new THREE.Mesh(collarGeo, frameMat);
      collarMesh.position.y = 1.08;
      collarMesh.rotation.x = Math.PI / 2;
      group.add(collarMesh);

      // Dışa bakan kenetlenme portu (capsule.js buraya bağlanır)
      const portGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.44, 0.52, 10));
      const portMesh = new THREE.Mesh(portGeo, hullMidMat);
      portMesh.position.set(0.86, 0.64, 0.86);
      portMesh.rotation.z = -Math.PI / 2;
      portMesh.rotation.y = -Math.PI / 4;
      group.add(portMesh);
    } else if (id === 'comms') {
      // İletişim kulesi + parabolik anten çanağı
      const bodyGeo = trackGeo(new THREE.CylinderGeometry(0.92, 1.0, 0.78, 8));
      const bodyMesh = new THREE.Mesh(bodyGeo, hullLightMat);
      bodyMesh.position.y = 0.66;
      group.add(bodyMesh);

      const mastGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.16, 0.95, 8));
      const mastMesh = new THREE.Mesh(mastGeo, frameMat);
      mastMesh.position.y = 1.45;
      group.add(mastMesh);

      const dishPivot = new THREE.Group();
      dishPivot.position.y = 1.88;
      const dishGeo = trackGeo(new THREE.SphereGeometry(0.54, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45));
      const dishMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: SCENE_PALETTE.hullLight,
          roughness: 0.35,
          metalness: 0.4,
          side: THREE.DoubleSide,
        })
      );
      const dishMesh = new THREE.Mesh(dishGeo, dishMat);
      dishMesh.rotation.x = Math.PI * 0.68;
      dishPivot.add(dishMesh);

      const tipGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 8));
      const tipMesh = new THREE.Mesh(tipGeo, statusMat);
      tipMesh.position.set(0, 0.14, 0.28);
      dishPivot.add(tipMesh);

      group.add(dishPivot);
      animatedParts.dishPivot = dishPivot;
    }

    // Üst durum feneri (beacon)
    const beaconGeo = trackGeo(new THREE.SphereGeometry(0.16, 10, 8));
    const beaconMesh = new THREE.Mesh(beaconGeo, statusMat);
    beaconMesh.position.y = id === 'comms' ? 2.25 : 1.56;
    group.add(beaconMesh);

    return animatedParts;
  }

  // 6 modülü oluştur
  Object.values(MODULE_LAYOUT).forEach((cfg) => {
    const group = new THREE.Group();
    group.name = `Module_${cfg.id}`;
    group.position.set(...cfg.position);

    const initTheme = getStatusTheme('nominal');
    const statusMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: initTheme.colorHex,
        emissive: initTheme.emissiveHex,
        emissiveIntensity: 0.75,
        roughness: 0.3,
        metalness: 0.2,
      })
    );

    const animatedParts = buildModuleArchitecture(cfg.id, group, statusMat);

    // Kritik/Uyarı nabız halkası (zemin çevresi)
    const alertRingGeo = trackGeo(new THREE.RingGeometry(cfg.radius + 0.14, cfg.radius + 0.34, 32));
    const alertRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: initTheme.ringHex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const alertRing = new THREE.Mesh(alertRingGeo, alertRingMat);
    alertRing.rotation.x = -Math.PI / 2;
    alertRing.position.y = 0.04;
    group.add(alertRing);

    // Dış nabız dalgası (sadece critical modüllerde belirgin genişleyen halka)
    const pulseWaveGeo = trackGeo(new THREE.RingGeometry(cfg.radius + 0.2, cfg.radius + 0.3, 32));
    const pulseWaveMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: STATUS_THEME_CRITICAL_HEX(),
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const pulseWave = new THREE.Mesh(pulseWaveGeo, pulseWaveMat);
    pulseWave.rotation.x = -Math.PI / 2;
    pulseWave.position.y = 0.03;
    group.add(pulseWave);

    // Seçim / Hover halkası
    const selectRingGeo = trackGeo(new THREE.RingGeometry(cfg.radius + 0.38, cfg.radius + 0.5, 32));
    const selectRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: SCENE_PALETTE.selectedRing,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const selectRing = new THREE.Mesh(selectRingGeo, selectRingMat);
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.position.y = 0.05;
    group.add(selectRing);

    // Raycaster için cömert tıklama silindiri (görünmez hitbox)
    const hitGeo = trackGeo(new THREE.CylinderGeometry(cfg.radius * 1.15, cfg.radius * 1.15, 2.1, 12));
    const hitMat = trackMat(
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = 1.05;
    hitMesh.userData.moduleId = cfg.id;
    group.add(hitMesh);

    // Tüm görünür alt mesh'lere de moduleId ata
    group.traverse((child) => {
      if (child.isMesh) {
        child.userData.moduleId = cfg.id;
      }
    });
    interactiveMeshes.push(hitMesh);

    // Opsiyonel yüksek kontrastlı HTML etiket oluştur
    let labelEl = null;
    if (labelLayer) {
      labelEl = document.createElement('button');
      labelEl.type = 'button';
      labelEl.dataset.moduleId = cfg.id;
      labelEl.className = 'aurora-scene-label';
      Object.assign(labelEl.style, {
        position: 'absolute',
        left: '0px',
        top: '0px',
        transform: 'translate(-50%, -100%)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 10px',
        borderRadius: '999px',
        fontSize: '14px',
        fontWeight: '700',
        lineHeight: '1.2',
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        pointerEvents: 'auto',
        border: `2px solid ${initTheme.badgeBorder}`,
        backgroundColor: initTheme.badgeBg,
        color: initTheme.badgeText,
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.55)',
        transition: 'box-shadow 150ms ease, border-color 150ms ease',
        zIndex: '10',
      });
      labelEl.setAttribute('aria-label', `${cfg.defaultName} — ${initTheme.labelTR}`);
      labelEl.innerHTML = `<span aria-hidden="true">${initTheme.icon}</span><span>${cfg.defaultName}</span><span style="opacity:0.9;font-size:12px;letter-spacing:0.03em">${initTheme.labelTR}</span>`;
      if (onLabelClick) {
        labelEl.addEventListener('click', (e) => {
          e.stopPropagation();
          onLabelClick(cfg.id);
        });
      }
      labelLayer.appendChild(labelEl);
    }

    // Kritik durum kıvılcımları (yalnızca status === 'critical' iken görünür)
    const faultSparks = [];
    for (let s = 0; s < 3; s++) {
      const sp = new THREE.Mesh(faultSparkGeo, faultSparkMat);
      sp.visible = false;
      group.add(sp);
      faultSparks.push({
        mesh: sp,
        angleOffset: (s / 3) * Math.PI * 2,
        speed: 0.9 + s * 0.25,
      });
    }

    root.add(group);
    moduleEntries.set(cfg.id, {
      id: cfg.id,
      name: cfg.defaultName,
      shortName: cfg.shortName || cfg.defaultName,
      status: 'nominal',
      healthPercent: 100,
      group,
      baseY: cfg.position[1],
      labelHeight: cfg.labelHeight,
      labelOffsetX: cfg.labelOffsetX || 0,
      labelOffsetY: cfg.labelOffsetY || 0,
      statusMat,
      alertRing,
      alertRingMat,
      pulseWave,
      pulseWaveMat,
      selectRing,
      selectRingMat,
      animatedParts,
      faultSparks,
      labelEl,
      nominalFlashTimer: 0,
    });
  });

  let selectedId = null;
  let hoveredId = null;
  const projVec = new THREE.Vector3();

  function refreshLabel(entry) {
    if (!entry.labelEl) return;
    const theme = getStatusTheme(entry.status);
    const isSelected = entry.id === selectedId;
    const isHovered = entry.id === hoveredId;

    entry.labelEl.style.backgroundColor = theme.badgeBg;
    entry.labelEl.style.color = theme.badgeText;
    entry.labelEl.style.borderColor = isSelected ? '#38bdf8' : theme.badgeBorder;
    entry.labelEl.style.boxShadow = isSelected
      ? '0 0 0 3px rgba(56, 189, 248, 0.55), 0 6px 18px rgba(0, 0, 0, 0.65)'
      : isHovered
        ? '0 0 0 2px rgba(226, 232, 240, 0.65), 0 6px 16px rgba(0, 0, 0, 0.6)'
        : '0 4px 14px rgba(0, 0, 0, 0.55)';
    entry.labelEl.style.zIndex =
      isSelected ? '30' : entry.status === 'critical' ? '25' : isHovered ? '20' : '10';

    entry.labelEl.setAttribute(
      'aria-label',
      `${entry.name} — ${theme.labelTR} (%${entry.healthPercent})`
    );
    entry.labelEl.setAttribute('title', `${entry.name} · ${theme.labelTR} (%${entry.healthPercent})`);
    entry.labelEl.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    entry.labelEl.innerHTML =
      `<span aria-hidden="true">${theme.icon}</span>` +
      `<span>${entry.shortName}</span>` +
      `<span style="opacity:0.95;font-size:12px;letter-spacing:0.04em;padding-left:2px">${theme.labelTR}</span>`;
  }

  function updateModules(rawModules) {
    const list = normalizeModules(rawModules);
    list.forEach((mod) => {
      const entry = moduleEntries.get(mod.id);
      if (!entry) return;
      const prevStatus = entry.status;
      const nextStatus = mod.status || 'nominal';
      const theme = getStatusTheme(nextStatus);
      entry.status = nextStatus;
      entry.name = mod.name || entry.name;
      entry.healthPercent = typeof mod.health_percent === 'number' ? mod.health_percent : entry.healthPercent;

      // Arızalı/kilitli durumdan nominal duruma yeni geçtiyse yeşil onay dalgası tetikle
      if (prevStatus && prevStatus !== 'nominal' && nextStatus === 'nominal') {
        entry.nominalFlashTimer = 1.25;
      }

      entry.statusMat.color.setHex(theme.colorHex);
      entry.statusMat.emissive.setHex(theme.emissiveHex);
      entry.alertRingMat.color.setHex(theme.ringHex);
      entry.pulseWaveMat.color.setHex(theme.ringHex);

      refreshLabel(entry);
    });
  }

  function setSelected(id) {
    if (selectedId === id) return;
    const prev = selectedId ? moduleEntries.get(selectedId) : null;
    selectedId = id;
    const next = selectedId ? moduleEntries.get(selectedId) : null;
    if (prev) refreshLabel(prev);
    if (next) refreshLabel(next);
  }

  function setHovered(id) {
    if (hoveredId === id) return;
    const prev = hoveredId ? moduleEntries.get(hoveredId) : null;
    hoveredId = id;
    const next = hoveredId ? moduleEntries.get(hoveredId) : null;
    if (prev) refreshLabel(prev);
    if (next) refreshLabel(next);
  }

  function getModuleWorldPosition(moduleId) {
    const cfg = MODULE_LAYOUT[moduleId];
    if (!cfg) return new THREE.Vector3(0, 0, 0);
    return new THREE.Vector3(...cfg.position);
  }

  function update(elapsedSec, reducedMotion, deltaSec = 0.016) {
    const powerNominal = moduleEntries.get('power')?.status === 'nominal';

    // Koridor enerji akışı (Güç nominal olunca kablolar aydınlanır ve enerji nabzı akar)
    if (powerNominal) {
      conduitMat.color.setHex(0x2dd4bf);
      conduitMat.opacity = 0.85;
      energyPulseMat.opacity = reducedMotion ? 0 : 0.9;
      corridorConduits.forEach((c) => {
        if (reducedMotion) {
          c.orb.visible = false;
        } else {
          c.orb.visible = true;
          const t = (elapsedSec * 0.55 + c.phase) % 1;
          c.orb.position.lerpVectors(c.start, c.end, t);
        }
      });
    } else {
      conduitMat.color.setHex(0x1e293b);
      conduitMat.opacity = 0.45;
      energyPulseMat.opacity = 0;
      corridorConduits.forEach((c) => {
        c.orb.visible = false;
      });
    }

    moduleEntries.forEach((entry) => {
      const theme = getStatusTheme(entry.status);
      const isSelected = entry.id === selectedId;
      const isHovered = entry.id === hoveredId;

      if (entry.nominalFlashTimer > 0) {
        entry.nominalFlashTimer = Math.max(0, entry.nominalFlashTimer - deltaSec);
      }

      // Kritik modüllerden yükselen arıza kıvılcımları
      if (entry.status === 'critical' && !reducedMotion) {
        entry.faultSparks.forEach((sp, idx) => {
          sp.mesh.visible = true;
          const cycle = (elapsedSec * sp.speed + idx * 0.33) % 1;
          const ang = sp.angleOffset + elapsedSec * 1.4;
          const r = 0.35 + cycle * 0.48;
          sp.mesh.position.set(
            Math.cos(ang) * r,
            1.15 + cycle * 0.95,
            Math.sin(ang) * r
          );
          sp.mesh.scale.setScalar(Math.max(0.1, 1 - cycle));
        });
      } else {
        entry.faultSparks.forEach((sp) => {
          sp.mesh.visible = false;
        });
      }

      // Durum ışığı & nabız halkası
      if (entry.status === 'nominal') {
        if (entry.nominalFlashTimer > 0) {
          const p = 1 - entry.nominalFlashTimer / 1.25;
          entry.statusMat.emissiveIntensity = 1.45 - p * 0.85;
          entry.alertRingMat.opacity = (1 - p) * 0.75;
          if (!reducedMotion) {
            entry.pulseWave.scale.setScalar(1 + p * 0.55);
            entry.pulseWaveMat.opacity = (1 - p) * 0.85;
          } else {
            entry.pulseWaveMat.opacity = 0;
          }
        } else {
          entry.statusMat.emissiveIntensity = isSelected || isHovered ? 0.8 : 0.45;
          entry.alertRingMat.opacity = 0;
          entry.pulseWaveMat.opacity = 0;
        }
      } else if (reducedMotion) {
        // Hareket azaltma açıksa sabit, yüksek okunaklı uyarı halkası
        entry.statusMat.emissiveIntensity = entry.status === 'critical' ? 1.15 : 0.75;
        entry.alertRingMat.opacity = entry.status === 'critical' ? 0.88 : 0.58;
        entry.pulseWaveMat.opacity = 0;
        entry.pulseWave.scale.setScalar(1);
      } else {
        const wave = 0.5 + 0.5 * Math.sin(elapsedSec * theme.pulseSpeed);
        entry.statusMat.emissiveIntensity = 0.55 + wave * 0.9 * theme.pulseIntensity;
        entry.alertRingMat.opacity = 0.35 + wave * 0.55 * theme.pulseIntensity;

        if (entry.status === 'critical') {
          const cycle = (elapsedSec * 0.85) % 1;
          entry.pulseWave.scale.setScalar(1 + cycle * 0.45);
          entry.pulseWaveMat.opacity = (1 - cycle) * 0.72;
        } else {
          entry.pulseWaveMat.opacity = 0;
        }
      }

      // Seçim & Hover halkası
      if (isSelected) {
        entry.selectRingMat.color.setHex(SCENE_PALETTE.selectedRing);
        entry.selectRingMat.opacity = 0.92;
      } else if (isHovered) {
        entry.selectRingMat.color.setHex(SCENE_PALETTE.hoverRing);
        entry.selectRingMat.opacity = 0.65;
      } else {
        entry.selectRingMat.opacity = 0;
      }

      // Yumuşak hover yükselmesi
      const targetY = entry.baseY + (isHovered && !reducedMotion ? 0.1 : 0);
      entry.group.position.y += (targetY - entry.group.position.y) * 0.18;

      // İnce mekanik oda detay animasyonları
      if (!reducedMotion) {
        if (entry.animatedParts.gyro) {
          entry.animatedParts.gyro.rotation.z =
            elapsedSec * (entry.status === 'nominal' ? 0.9 : 0.15);
        }
        if (entry.animatedParts.dishPivot) {
          entry.animatedParts.dishPivot.rotation.y =
            Math.sin(elapsedSec * (entry.status === 'nominal' ? 0.8 : 0.2)) * 0.65;
        }
      }
    });
  }

  function updateLabelPositions(camera, width, height) {
    if (!labelLayer || width <= 0 || height <= 0) return;
    moduleEntries.forEach((entry) => {
      if (!entry.labelEl) return;
      projVec.set(
        entry.group.position.x,
        entry.group.position.y + entry.labelHeight,
        entry.group.position.z
      );
      projVec.project(camera);

      // Görüş dışındaysa gizle
      if (projVec.z > 1) {
        entry.labelEl.style.display = 'none';
        return;
      }
      entry.labelEl.style.display = 'inline-flex';
      const x = (projVec.x * 0.5 + 0.5) * width + entry.labelOffsetX;
      const y = (-projVec.y * 0.5 + 0.5) * height + entry.labelOffsetY;
      entry.labelEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
    });
  }

  function dispose() {
    moduleEntries.forEach((entry) => {
      if (entry.labelEl && entry.labelEl.parentNode) {
        entry.labelEl.parentNode.removeChild(entry.labelEl);
      }
    });
    moduleEntries.clear();
    disposableGeometries.forEach((g) => g.dispose());
    disposableMaterials.forEach((m) => m.dispose());
  }

  return {
    root,
    interactiveMeshes,
    updateModules,
    setSelected,
    setHovered,
    getModuleWorldPosition,
    update,
    updateLabelPositions,
    dispose,
  };
}

function STATUS_THEME_CRITICAL_HEX() {
  return getStatusTheme('critical').ringHex;
}
