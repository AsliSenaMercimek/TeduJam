import * as THREE from 'three';
import { MODULE_LAYOUT, SCENE_PALETTE } from './theme.js';

/**
 * dock modülüne bağlı dönüş kapsülü + departed === true olunca
 * kilitten kopma, Dünya'ya doğru süzülme ve şenlik (havai fişek / parıltı) sekansı.
 */
export function createReturnCapsule() {
  const root = new THREE.Group();
  root.name = 'AuroraReturnCapsule';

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

  const dockPos = MODULE_LAYOUT.dock.position;
  // Kapsül kenetlenme konumu: dock hava kilidinin dış ağzı
  const dockedPosition = new THREE.Vector3(
    dockPos[0] + 1.38,
    dockPos[1] + 0.64,
    dockPos[2] + 1.38
  );
  // Uçuş hedefi (uzaktaki Dünya yönü)
  const targetEarthVector = new THREE.Vector3(-4, 7.5, -18);

  const capsuleGroup = new THREE.Group();
  capsuleGroup.position.copy(dockedPosition);
  // Koni burnu dışarı (+X, +Z) bakacak şekilde hizala
  capsuleGroup.rotation.order = 'YXZ';
  capsuleGroup.rotation.y = Math.PI / 4;
  root.add(capsuleGroup);

  const hullMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.35,
      metalness: 0.3,
    })
  );
  const heatshieldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.5,
    })
  );
  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: SCENE_PALETTE.festiveGold,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.6,
    })
  );
  const windowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
    })
  );

  // Kapsül alt ısı kalkanı
  const baseShield = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.46, 0.52, 0.2, 12)),
    heatshieldMat
  );
  baseShield.rotation.x = Math.PI / 2;
  baseShield.position.z = -0.32;
  capsuleGroup.add(baseShield);

  // Ana konik kapsül gövdesi
  const bodyCone = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.22, 0.48, 0.78, 12)),
    hullMat
  );
  bodyCone.rotation.x = Math.PI / 2;
  bodyCone.position.z = 0.14;
  capsuleGroup.add(bodyCone);

  // Altın şerit (Noel/Homecoming vurgusu)
  const trimRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.42, 0.035, 8, 18)),
    goldTrimMat
  );
  trimRing.position.z = -0.08;
  capsuleGroup.add(trimRing);

  // Burun kubbesi
  const nose = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.22, 10, 8)),
    hullMat
  );
  nose.position.z = 0.52;
  capsuleGroup.add(nose);

  // Kabin lombozları
  const portGeo = trackGeo(new THREE.SphereGeometry(0.065, 8, 6));
  [-0.24, 0.24].forEach((x) => {
    const port = new THREE.Mesh(portGeo, windowMat);
    port.position.set(x, 0.14, 0.14);
    capsuleGroup.add(port);
  });

  // İtki alevi (yalnızca ayrılış sırasında görünür)
  const plumeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
    })
  );
  const plume = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.26, 1.15, 10)),
    plumeMat
  );
  plume.rotation.x = -Math.PI / 2;
  plume.position.z = -0.95;
  plume.visible = false;
  capsuleGroup.add(plume);

  // Şenlik parıltı / havai fişek parçacıkları (düşük sayı: 42 parçacık)
  const burstCount = 42;
  const burstPositions = new Float32Array(burstCount * 3);
  const burstColors = new Float32Array(burstCount * 3);
  const burstDirs = [];
  const paletteChoices = [
    new THREE.Color(SCENE_PALETTE.festiveGold),
    new THREE.Color(SCENE_PALETTE.auroraTeal),
    new THREE.Color(0xfef3c7),
  ];

  for (let i = 0; i < burstCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const speed = 1.4 + Math.random() * 2.4;
    burstDirs.push(
      new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed,
        Math.sin(phi) * Math.sin(theta) * speed
      )
    );
    const col = paletteChoices[i % paletteChoices.length];
    burstColors[i * 3] = col.r;
    burstColors[i * 3 + 1] = col.g;
    burstColors[i * 3 + 2] = col.b;
  }

  const burstGeo = trackGeo(new THREE.BufferGeometry());
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3));
  burstGeo.setAttribute('color', new THREE.BufferAttribute(burstColors, 3));

  const burstMat = trackMat(
    new THREE.PointsMaterial({
      size: 0.26,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const burstPoints = new THREE.Points(burstGeo, burstMat);
  burstPoints.visible = false;
  root.add(burstPoints);

  let departed = false;
  let launchElapsed = 0;
  const burstOrigin = dockedPosition.clone().add(new THREE.Vector3(1.5, 2.2, 1.5));

  function resetCapsule() {
    departed = false;
    launchElapsed = 0;
    capsuleGroup.position.copy(dockedPosition);
    capsuleGroup.rotation.set(0, Math.PI / 4, 0);
    capsuleGroup.scale.setScalar(1);
    plume.visible = false;
    plumeMat.opacity = 0;
    burstPoints.visible = false;
    burstMat.opacity = 0;
  }

  function updateState(state) {
    if (!state?.mission) return;
    const isDeparted = Boolean(state.mission.departed);
    if (isDeparted && !departed) {
      departed = true;
      launchElapsed = 0;
    } else if (!isDeparted && departed) {
      resetCapsule();
    }
  }

  function update(elapsedSec, deltaSec, reducedMotion) {
    if (!departed) {
      // Kenetliyken çok hafif boşta varlık hissi
      capsuleGroup.position.y =
        dockedPosition.y + (reducedMotion ? 0 : Math.sin(elapsedSec * 1.4) * 0.025);
      return;
    }

    launchElapsed += deltaSec;

    if (reducedMotion) {
      // Hareket azaltma açıksa sabit ayrılmış konum + sade altın parıltı
      capsuleGroup.position.lerpVectors(dockedPosition, targetEarthVector, 0.28);
      capsuleGroup.lookAt(targetEarthVector);
      plume.visible = true;
      plumeMat.opacity = 0.65;
      burstPoints.visible = false;
      return;
    }

    // Faz 1 (0 - 0.8s): Kilitten ayrılma ve itki ateşlemesi
    // Faz 2 (0.8 - 6.5s): Dünya'ya doğru kavisli yükseliş
    plume.visible = true;
    plumeMat.opacity = 0.72 + 0.25 * Math.sin(elapsedSec * 28);
    plume.scale.y = 0.9 + 0.25 * Math.sin(elapsedSec * 32);

    if (launchElapsed < 0.85) {
      const p = launchElapsed / 0.85;
      capsuleGroup.position.set(
        dockedPosition.x + p * 1.15,
        dockedPosition.y + p * 0.55,
        dockedPosition.z + p * 1.15
      );
    } else {
      const flyT = Math.min(1, (launchElapsed - 0.85) / 5.5);
      const eased = flyT * flyT * (3 - 2 * flyT);
      const startFly = dockedPosition.clone().add(new THREE.Vector3(1.15, 0.55, 1.15));
      capsuleGroup.position.lerpVectors(startFly, targetEarthVector, eased);
      capsuleGroup.position.y += Math.sin(flyT * Math.PI) * 3.2;
      capsuleGroup.lookAt(targetEarthVector);
      capsuleGroup.scale.setScalar(Math.max(0.35, 1 - eased * 0.55));
    }

    // Şenlik parıltıları (1.1s sonrası döngüsel yumuşak patlama)
    if (launchElapsed > 1.0) {
      burstPoints.visible = true;
      const cycle = ((launchElapsed - 1.0) % 2.4) / 2.4;
      const posAttr = burstGeo.attributes.position;
      for (let i = 0; i < burstCount; i++) {
        const dir = burstDirs[i];
        posAttr.setXYZ(
          i,
          burstOrigin.x + dir.x * cycle,
          burstOrigin.y + dir.y * cycle - cycle * cycle * 0.6,
          burstOrigin.z + dir.z * cycle
        );
      }
      posAttr.needsUpdate = true;
      burstMat.opacity = Math.sin(cycle * Math.PI) * 0.82;
    }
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
