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
    icon: '⛔',
    colorHex: 0xff3b3b,
    emissiveHex: 0xdc2626,
    ringHex: 0xff4d4d,
    cssColor: '#ff4d4d',
    badgeBg: 'rgba(127, 29, 29, 0.94)',
    badgeBorder: '#ff4d4d',
    badgeText: '#ffffff',
    pulseSpeed: 4.2,
    pulseIntensity: 1.0,
  },
  blocked: {
    id: 'blocked',
    labelTR: 'KİLİTLİ',
    icon: '🔒',
    colorHex: 0xf97316,
    emissiveHex: 0xc2410c,
    ringHex: 0xfb923c,
    cssColor: '#fb923c',
    badgeBg: 'rgba(124, 45, 18, 0.94)',
    badgeBorder: '#fb923c',
    badgeText: '#ffffff',
    pulseSpeed: 2.2,
    pulseIntensity: 0.65,
  },
  degraded: {
    id: 'degraded',
    labelTR: 'ZAYIF',
    icon: '⚠️',
    colorHex: 0xfacc15,
    emissiveHex: 0xa16207,
    ringHex: 0xfde047,
    cssColor: '#fde047',
    badgeBg: 'rgba(113, 63, 18, 0.94)',
    badgeBorder: '#fde047',
    badgeText: '#fef9c3',
    pulseSpeed: 1.5,
    pulseIntensity: 0.4,
  },
  nominal: {
    id: 'nominal',
    labelTR: 'NOMİNAL',
    icon: '✓',
    colorHex: 0x22c55e,
    emissiveHex: 0x15803d,
    ringHex: 0x4ade80,
    cssColor: '#4ade80',
    badgeBg: 'rgba(20, 83, 45, 0.92)',
    badgeBorder: '#4ade80',
    badgeText: '#ffffff',
    pulseSpeed: 0,
    pulseIntensity: 0,
  },
};

export const SCENE_PALETTE = {
  // Derin uzay arka planı
  background: 0x060c1d,
  fog: 0x060c1d,

  // İstasyon gövde malzemeleri
  hullLight: 0xdbe6f3,
  hullMid: 0x94a3b8,
  hullDark: 0x1e293b,
  hullFrame: 0x334155,
  corridorTube: 0x475569,
  corridorRing: 0x64748b,
  solarPanel: 0x172554,
  solarGrid: 0x3b82f6,
  glassTint: 0x38bdf8,

  // Seçim ve hover vurguları
  selectedRing: 0x38bdf8,
  hoverRing: 0xe2e8f0,

  // Noel atmosferi (uyarı kırmızısından bilinçli olarak ayrılmış, yumuşak tonlar)
  festiveCrimson: 0x8f242c,
  festivePine: 0x1e5631,
  festiveGold: 0xeab308,
  festiveWarmWhite: 0xfef3c7,
  auroraTeal: 0x2dd4bf,
  auroraViolet: 0x818cf8,

  // Sahne ışıklandırması
  ambientLight: 0xbcd4f5,
  hemiSky: 0xdbeafe,
  hemiGround: 0x0f172a,
  keyLight: 0xfff8eb,
  rimLight: 0x60a5fa,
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
