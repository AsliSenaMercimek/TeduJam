/**
 * Aurora-26 3D Sahne Tema ve Konum Tanımları
 *
 * Mimari Kural: src/scene/* dosyaları simülasyon motorunu bilmez.
 * Kırmızı uyarı rengi kesinlikle kritik modül uyarıları için ayrılmıştır;
 * Noel dekorasyonu daha koyu ve düşük kontrastlı ayrı tonlar kullanır.
 */

export const STATUS_THEME = {
  critical: {
    id: 'critical',
    labelTR: 'KRİTİK',
    icon: '[!]',
    colorHex: 0xea580c,
    emissiveHex: 0xc2410c,
    ringHex: 0xea580c,
    cssColor: '#EA580C',
    badgeBg: 'rgba(249, 248, 244, 0.96)',
    badgeBorder: '#EA580C',
    badgeText: '#1E242B',
    pulseSpeed: 4.0,
    pulseIntensity: 0.95,
  },
  blocked: {
    id: 'blocked',
    labelTR: 'KİLİTLİ',
    icon: '[X]',
    colorHex: 0xea580c,
    emissiveHex: 0x9a3412,
    ringHex: 0xea580c,
    cssColor: '#EA580C',
    badgeBg: 'rgba(249, 248, 244, 0.96)',
    badgeBorder: '#1E242B',
    badgeText: '#1E242B',
    pulseSpeed: 2.0,
    pulseIntensity: 0.55,
  },
  degraded: {
    id: 'degraded',
    labelTR: 'ZAYIF',
    icon: '[~]',
    colorHex: 0xd97706,
    emissiveHex: 0x92400e,
    ringHex: 0xd97706,
    cssColor: '#B45309',
    badgeBg: 'rgba(249, 248, 244, 0.96)',
    badgeBorder: '#B45309',
    badgeText: '#1E242B',
    pulseSpeed: 1.5,
    pulseIntensity: 0.4,
  },
  nominal: {
    id: 'nominal',
    labelTR: 'NOMİNAL',
    icon: '[OK]',
    colorHex: 0x15803d,
    emissiveHex: 0x166534,
    ringHex: 0x15803d,
    cssColor: '#15803D',
    badgeBg: 'rgba(249, 248, 244, 0.96)',
    badgeBorder: '#15803D',
    badgeText: '#15803D',
    pulseSpeed: 0,
    pulseIntensity: 0,
  },
};

export const SCENE_PALETTE = {
  // Daylight NASA Technical Blueprint drafting paper backdrop
  background: 0xf4f2ec,
  fog: 0xf4f2ec,

  // Architectural ceramic & anodized aluminum CAD hull materials
  hullLight: 0xf9f8f4,
  hullMid: 0xd6d1c4,
  hullDark: 0x1e242b,
  hullFrame: 0x525866,
  corridorTube: 0xb8b2a4,
  corridorRing: 0x1e242b,
  solarPanel: 0x1d4ed8,
  solarGrid: 0x60a5fa,
  glassTint: 0x1d4ed8,

  // Blueprint cobalt selection & hover rings
  selectedRing: 0x1d4ed8,
  hoverRing: 0x1e242b,

  // Subtle Christmas-eve blueprint accents (pine green + safety orange + brass)
  festiveCrimson: 0xea580c,
  festivePine: 0x15803d,
  festiveGold: 0x1d4ed8,
  festiveWarmWhite: 0xfef3c7,
  auroraTeal: 0x1d4ed8,
  auroraViolet: 0x15803d,

  // Crisp daylight drafting studio lighting
  ambientLight: 0xffffff,
  hemiSky: 0xf9f8f4,
  hemiGround: 0xd6d1c4,
  keyLight: 0xfffdf8,
  rimLight: 0x93c5fd,
};

/**
 * 6 istasyon modülünün izometrik kamera açısından (16, 15, 16)
 * birbirini örtmeden okunaklı dizilimi.
 */
export const MODULE_LAYOUT = {
  hab: {
    id: 'hab',
    defaultName: 'Yaşam alanı',
    shortName: 'Merkez',
    position: [0, 0, 0],
    radius: 1.55,
    labelHeight: 2.05,
    labelOffsetX: 0,
    labelOffsetY: -6,
  },
  power: {
    id: 'power',
    defaultName: 'Güç dağıtımı',
    shortName: 'Güç',
    position: [-5.1, 0, -0.3],
    radius: 1.35,
    labelHeight: 2.1,
    labelOffsetX: -24,
    labelOffsetY: -6,
  },
  comms: {
    id: 'comms',
    defaultName: 'İletişim',
    shortName: 'İletişim',
    position: [-0.2, 0, -4.9],
    radius: 1.25,
    labelHeight: 2.55,
    labelOffsetX: 28,
    labelOffsetY: -6,
  },
  life: {
    id: 'life',
    defaultName: 'Yaşam destek',
    shortName: 'Yaşam',
    position: [4.9, 0, -0.8],
    radius: 1.35,
    labelHeight: 2.05,
    labelOffsetX: 32,
    labelOffsetY: -4,
  },
  attitude: {
    id: 'attitude',
    defaultName: 'Yönelim ve itki kontrolü',
    shortName: 'Yönelim',
    position: [-0.9, 0, 4.8],
    radius: 1.3,
    labelHeight: 2.05,
    labelOffsetX: -34,
    labelOffsetY: -4,
  },
  dock: {
    id: 'dock',
    defaultName: 'Kapsül ayrılış kilidi',
    shortName: 'Ayrılış Kilidi',
    position: [4.1, 0, 4.1],
    radius: 1.4,
    labelHeight: -0.15,
    labelOffsetX: 0,
    labelOffsetY: 36,
  },
};

export const CORRIDOR_LINKS = [
  ['hab', 'power'],
  ['hab', 'comms'],
  ['hab', 'life'],
  ['hab', 'attitude'],
  ['attitude', 'dock'],
  ['life', 'dock'],
];

export const WALKABLE_CONFIG = {
  moduleRadiusScale: 1.12,
  bridgeHalfWidth: 0.78,
  proximityPadding: 0.42,
};

/**
 * Bir (x, z) noktasının (ax, az)-(bx, bz) doğru parçasına en kısa mesafesini döndürür.
 */
function distancePointToSegmentXZ(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 1e-6) {
    return Math.hypot(px - ax, pz - az);
  }
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const projX = ax + t * vx;
  const projZ = az + t * vz;
  return Math.hypot(px - projX, pz - projZ);
}

/**
 * 2D/XZ sınır çarpışma kontrolü:
 * Nokta herhangi bir modül platformunun veya bağlantı köprüsünün içindeyse true döner.
 */
export function isWalkableXZ(x, z) {
  for (const cfg of Object.values(MODULE_LAYOUT)) {
    const dx = x - cfg.position[0];
    const dz = z - cfg.position[2];
    const maxR = cfg.radius * WALKABLE_CONFIG.moduleRadiusScale;
    if (dx * dx + dz * dz <= maxR * maxR) {
      return true;
    }
  }

  for (const [fromId, toId] of CORRIDOR_LINKS) {
    const a = MODULE_LAYOUT[fromId]?.position;
    const b = MODULE_LAYOUT[toId]?.position;
    if (!a || !b) continue;
    const d = distancePointToSegmentXZ(x, z, a[0], a[2], b[0], b[2]);
    if (d <= WALKABLE_CONFIG.bridgeHalfWidth) {
      return true;
    }
  }

  return false;
}

/**
 * Verilen (x, z) konumu bir modül platformunun içindeyse o modülün ID'sini döndürür,
 * yalnızca köprü üzerindeyse null döndürür.
 */
export function getModuleAtXZ(x, z) {
  let closestId = null;
  let closestDist = Infinity;

  for (const cfg of Object.values(MODULE_LAYOUT)) {
    const dist = Math.hypot(x - cfg.position[0], z - cfg.position[2]);
    const triggerR = cfg.radius + WALKABLE_CONFIG.proximityPadding;
    if (dist <= triggerR && dist < closestDist) {
      closestDist = dist;
      closestId = cfg.id;
    }
  }

  return closestId;
}

export function getStatusTheme(status) {
  return STATUS_THEME[status] || STATUS_THEME.nominal;
}

/**
 * state.modules dizi veya sözlük (map) formatında gelse de güvenli şekilde diziye çevirir.
 */
export function normalizeModules(modules) {
  if (!modules) return [];
  if (Array.isArray(modules)) return modules;
  if (typeof modules === 'object') {
    return Object.entries(modules).map(([id, mod]) => ({
      id,
      ...mod,
    }));
  }
  return [];
}
