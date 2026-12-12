import { formatSimTimeUTC } from './simulationEngine.js';

/**
 * Kalkış sonrası şeffaf 1-3 yıldız derecelendirmesi (§4.7).
 * Hız tek başına kazanç değildir; güvenlik marjı ve gereksiz harcama da ölçülür.
 */
export function evaluateMissionScore(state, { invalidAttempts = 0 } = {}) {
  const completed = state.completed_action_ids ?? [];
  const departed = Boolean(state.mission?.departed);
  const energy = state.resources.energy_units;
  const oxygen = state.resources.oxygen_units;
  const usedCommsFix = completed.includes('comms_fix');
  const lifeStrategy = completed.includes('life_fast')
    ? 'life_fast'
    : completed.includes('life_eco')
      ? 'life_eco'
      : 'none';

  const hasSafetyMargin = oxygen >= 150 || energy >= 80;
  const noUnnecessaryAction = !usedCommsFix;
  const noInvalidCommands = invalidAttempts === 0;

  let stars = 0;
  if (departed) {
    stars = 1;
    if (hasSafetyMargin) {
      stars = 2;
      if (noUnnecessaryAction && noInvalidCommands) {
        stars = 3;
      }
    }
  }

  const criteria = [
    {
      id: 'departed',
      starLevel: 1,
      labelTR: 'Kapsül zamanında ve güvenle ayrıldı',
      passed: departed,
      detailTR: departed
        ? `Ayrılış: ${formatSimTimeUTC(state)} (${state.mission.elapsed_min} dk).`
        : 'Kapsül henüz ayrılmadı.',
    },
    {
      id: 'safety_margin',
      starLevel: 2,
      labelTR: 'Güvenlik marjı korundu (Oksijen ≥ 150 veya Enerji ≥ 80)',
      passed: hasSafetyMargin,
      detailTR: `Kalan Oksijen: ${oxygen} · Kalan Enerji: ${energy}.`,
    },
    {
      id: 'no_comms_trap',
      starLevel: 3,
      labelTR: 'Gereksiz görev (comms_fix) ile kaynak israfı yapılmadı',
      passed: noUnnecessaryAction,
      detailTR: noUnnecessaryAction
        ? 'İletişim onarımı tuzağından kaçınıldı.'
        : 'comms_fix ayrılış için zorunlu değildi; ek pil, süre ve enerji harcandı.',
    },
    {
      id: 'zero_invalid',
      starLevel: 3,
      labelTR: 'Hiç geçersiz komut denenmedi',
      passed: noInvalidCommands,
      detailTR: noInvalidCommands
        ? 'Tüm komutlar kurallara uygun verildi.'
        : `${invalidAttempts} geçersiz komut denemesi kaydedildi.`,
    },
  ];

  const strategyLabelTR =
    lifeStrategy === 'life_fast'
      ? 'Hızlı Yaşam Destek Stratejisi (Oksijen Odaklı)'
      : lifeStrategy === 'life_eco'
        ? 'Ekonomik Yaşam Destek Stratejisi (Enerji Odaklı)'
        : 'Tamamlanmamış Plan';

  const summaryTR =
    stars === 3
      ? 'Kusursuz Görev Komutası! Kaynak marjı korundu, tuzaklardan kaçınıldı ve sıfır hatayla kalkış sağlandı.'
      : stars === 2
        ? 'Başarılı ve Güvenli Kalkış! Mürettebat güvenle Dünya yolunda; daha yüksek puan için gereksiz görevlerden ve geçersiz komutlardan kaçının.'
        : stars === 1
          ? 'Kalkış Sağlandı! Ancak güvenlik marjı dar kaldı; yaşam desteğini daha erken onarmayı deneyin.'
          : 'Görev henüz tamamlanmadı.';

  return {
    stars,
    summaryTR,
    strategyLabelTR,
    criteria,
    metrics: {
      elapsed_min: state.mission.elapsed_min,
      departure_utc: formatSimTimeUTC(state),
      energy_units: energy,
      oxygen_units: oxygen,
      used_comms_fix: usedCommsFix,
      life_strategy: lifeStrategy,
      invalid_attempts: invalidAttempts,
    },
  };
}

/**
 * Jüri ve oyuncu için "Hızlı vs Ekonomik vs Senin Planın" karşılaştırma tablosu (§3, §4.7).
 */
export function getStrategyComparison(state) {
  const sparkBat = state.bots.find((b) => b.id === 'spark')?.battery_units ?? 0;
  const patchBat = state.bots.find((b) => b.id === 'patch')?.battery_units ?? 0;
  const scoutBat = state.bots.find((b) => b.id === 'scout')?.battery_units ?? 0;

  return [
    {
      id: 'reference_fast',
      labelTR: 'Referans: Hızlı (life_fast)',
      duration_min: 190,
      departure_utc: '01:10 UTC',
      energy_left: 70,
      oxygen_left: 190,
      batteries: '15 / 27 / 17',
      noteTR: 'En yüksek oksijen marjı ve en erken ayrılış.',
      isCurrent: false,
    },
    {
      id: 'reference_eco',
      labelTR: 'Referans: Ekonomik (life_eco)',
      duration_min: 215,
      departure_utc: '01:35 UTC',
      energy_left: 87,
      oxygen_left: 140,
      batteries: '15 / 20 / 17',
      noteTR: 'En yüksek enerji rezervi; oksijen hâlâ güvenli.',
      isCurrent: false,
    },
    {
      id: 'player_plan',
      labelTR: 'Senin Planın',
      duration_min: state.mission.elapsed_min,
      departure_utc: formatSimTimeUTC(state),
      energy_left: state.resources.energy_units,
      oxygen_left: state.resources.oxygen_units,
      batteries: `${sparkBat} / ${patchBat} / ${scoutBat}`,
      noteTR: state.mission.departed
        ? state.completed_action_ids.includes('comms_fix')
          ? 'Kalkış başarılı (opsiyonel comms_fix dahil).'
          : 'Kalkış başarılı.'
        : 'Devam eden plan.',
      isCurrent: true,
    },
  ];
}
