import * as THREE from 'three';
import { CORRIDOR_LINKS, MODULE_LAYOUT, SCENE_PALETTE } from './theme.js';

/**
 * Uzay & Noel Ortamı:
 * - Yıldız alanı (120 yıldız)
 * - Uzaktaki Dünya + hafif kutup ışığı (aurora)
 * - Düşük kontrastlı kar tanesi parçacıkları (120 parçacık — toplam parçacık < 300)
 * - İstasyon dış kabuğunda yumuşak Noel ışık dizisi (garland)
 *
 * Kural: Dekorasyonlar kritik modül uyarılarının okunabilirliğini asla gölgelemez.
 * prefers-reduced-motion aktifse kar, aurora ve yanıp sönme animasyonları durdurulur.
 */
export function createSpaceEnvironment() {
  const root = new THREE.Group();
  root.name = 'AuroraSpaceEnvironment';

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

  // 1. Yıldız alanı (120 yıldız — sahne arkasında, düşük kontrast)
  const starCount = 120;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    // Deterministik dağılım (her yenilemede tutarlı estetik)
    const s1 = pseudoRand(i * 13.37 + 1.1);
    const s2 = pseudoRand(i * 29.71 + 2.3);
    const s3 = pseudoRand(i * 47.19 + 3.7);
    const r = 24 + s1 * 18;
    const theta = s2 * Math.PI * 2;
    const y = (s3 - 0.5) * 26;
    starPositions[i * 3] = Math.cos(theta) * r;
    starPositions[i * 3 + 1] = y;
    starPositions[i * 3 + 2] = Math.sin(theta) * r;
  }

  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.16,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  const stars = new THREE.Points(starGeo, starMat);
  root.add(stars);

  // 2. Uzaktaki Dünya + hafif Aurora kutup ışığı (izometrik arka-sağ üstte)
  const earthGroup = new THREE.Group();
  earthGroup.position.set(-4.5, -2.5, -22);
  root.add(earthGroup);

  const earthMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(4.4, 24, 18)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        emissive: 0x0c2461,
        emissiveIntensity: 0.4,
        roughness: 0.72,
        metalness: 0.1,
      })
    )
  );
  earthGroup.add(earthMesh);

  // Stilize kıta / kutup buz örtüsü
  const polarCap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(4.46, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.28)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.85,
        transparent: true,
        opacity: 0.72,
      })
    )
  );
  earthGroup.add(polarCap);

  // Atmosfer hale çemberi
  const atmoHalo = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(4.78, 20, 14)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.12,
        side: THREE.BackSide,
        depthWrite: false,
      })
    )
  );
  earthGroup.add(atmoHalo);

  // Aurora şeridi (kuzey kutbu üzerinde yumuşak zümrüt/mor kuşak)
  const auroraMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: SCENE_PALETTE.auroraTeal,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const auroraRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(3.2, 0.24, 8, 32)),
    auroraMat
  );
  auroraRing.position.y = 3.55;
  auroraRing.rotation.x = Math.PI / 2.2;
  earthGroup.add(auroraRing);

  // 3. Düşük kontrastlı kar tanesi parçacıkları (120 parçacık — toplam < 300)
  const snowCount = 120;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  const snowDrift = new Float32Array(snowCount);

  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (pseudoRand(i * 7.13 + 5) - 0.5) * 26;
    snowPositions[i * 3 + 1] = (pseudoRand(i * 19.31 + 8) - 0.35) * 14;
    snowPositions[i * 3 + 2] = (pseudoRand(i * 31.47 + 2) - 0.5) * 26;
    snowSpeeds[i] = 0.45 + pseudoRand(i * 11.7) * 0.55;
    snowDrift[i] = pseudoRand(i * 23.1) * Math.PI * 2;
  }

  const snowGeo = trackGeo(new THREE.BufferGeometry());
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 0.14,
      transparent: true,
      opacity: 0.32, // Düşük kontrast: kritik uyarıları asla bastırmaz
      depthWrite: false,
    })
  );
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  root.add(snowPoints);

  // 4. İstasyon dış kabuğunda hafif yanıp sönen Noel ışık dizisi (garland)
  const garlandGroup = new THREE.Group();
  garlandGroup.name = 'FestiveGarlandLights';
  root.add(garlandGroup);

  const garlandColors = [
    SCENE_PALETTE.festiveGold,
    SCENE_PALETTE.festivePine,
    SCENE_PALETTE.festiveWarmWhite,
    SCENE_PALETTE.festiveCrimson, // Uyarı kırmızısından ayrılmış koyu yılbaşı tonu
  ];

  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.06, 6, 6));
  const garlandBulbs = [];

  // Merkez hab çatısı çevresinde 8 küçük lamba
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const color = garlandColors[i % garlandColors.length];
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.65,
      })
    );
    const bulb = new THREE.Mesh(bulbGeo, mat);
    bulb.position.set(Math.cos(angle) * 1.38, 1.18, Math.sin(angle) * 1.38);
    garlandGroup.add(bulb);
    garlandBulbs.push({ mat, phase: i * 0.9 });
  }

  // Koridorların üst hattı boyunca narin ışık noktaları
  CORRIDOR_LINKS.forEach(([fromId, toId], linkIdx) => {
    const a = MODULE_LAYOUT[fromId]?.position;
    const b = MODULE_LAYOUT[toId]?.position;
    if (!a || !b) return;
    [0.35, 0.5, 0.65].forEach((t, stepIdx) => {
      const color = garlandColors[(linkIdx + stepIdx) % garlandColors.length];
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.58,
        })
      );
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.set(
        a[0] + (b[0] - a[0]) * t,
        0.72 + (stepIdx === 1 ? -0.05 : 0.02),
        a[2] + (b[2] - a[2]) * t
      );
      garlandGroup.add(bulb);
      garlandBulbs.push({ mat, phase: (linkIdx * 3 + stepIdx) * 0.7 });
    });
  });

  let repairedProgress = 0; // 0..1 (nominal olan kritik modül oranı)

  function updateState(state) {
    if (!state?.modules) return;
    const req = ['power', 'life', 'attitude', 'dock'];
    const fixed = req.filter(
      (id) => state.modules.find((m) => m.id === id)?.status === 'nominal'
    ).length;
    repairedProgress = fixed / req.length;
  }

  function update(elapsedSec, deltaSec, reducedMotion) {
    if (reducedMotion) {
      // Hareket azaltma açıksa kar donar, aurora ve ışıklar sabit kalır
      snowPoints.visible = false;
      auroraMat.opacity = 0.18 + repairedProgress * 0.1;
      garlandBulbs.forEach((b) => {
        b.mat.opacity = 0.38 + repairedProgress * 0.38;
      });
      return;
    }

    snowPoints.visible = true;

    // Dünya hafif dönüş + aurora salınımı
    earthMesh.rotation.y = elapsedSec * 0.03;
    auroraRing.rotation.z = elapsedSec * 0.12;
    auroraMat.opacity = 0.18 + repairedProgress * 0.12 + 0.08 * Math.sin(elapsedSec * 0.9);

    // Kar tanelerinin yumuşak inişi
    const posAttr = snowGeo.attributes.position;
    for (let i = 0; i < snowCount; i++) {
      let x = posAttr.getX(i);
      let y = posAttr.getY(i);
      const z = posAttr.getZ(i);

      y -= snowSpeeds[i] * deltaSec;
      x += Math.sin(elapsedSec * 0.6 + snowDrift[i]) * 0.15 * deltaSec;
      if (y < -4.5) {
        y = 9.5;
      }
      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;

    // Noel ışık dizisi onarım ilerledikçe daha sıcak parlar (uyarıların gerisinde kalır)
    const baseBoost = 0.24 + repairedProgress * 0.35;
    garlandBulbs.forEach((b) => {
      b.mat.opacity = baseBoost + 0.3 * (0.5 + 0.5 * Math.sin(elapsedSec * 2.1 + b.phase));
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

function pseudoRand(seed) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}
