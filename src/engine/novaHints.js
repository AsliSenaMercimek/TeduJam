import {
  analyzeMissionStatus,
  validateCommand,
} from './simulationEngine.js';

const ACTION_EXPLANATIONS_TR = {
  scan: {
    hint: 'Önce arızanın kök nedenini teşhis edin: 21:40 kayıtları güç hattını işaret ediyor.',
    reason: 'Güç sigortasını değiştirmeden önce SCOUT ile güç hattı taranmalıdır (bağımlılık).',
  },
  power_fix: {
    hint: 'Güç dağıtımını nominal duruma getirmek diğer tüm onarımların kilidini açar.',
    reason: 'Yaşam destek, yönelim ve iletişim görevlerinin tamamı power_fix tamamlanmasına bağlıdır.',
  },
  life_fast: {
    hint: 'Oksijen hızını 2/dk → 1/dk seviyesine düşürmek için yaşam desteğini erkenden onarın.',
    reason: 'Hızlı filtre değişimi (life_fast) 30 dk sürer; enerji harcar ama en yüksek oksijen marjını (190) korur. Alternatif olarak enerji korumak için life_eco (55 dk) seçilebilir.',
  },
  life_eco: {
    hint: 'Yaşam desteğini onararak oksijen kaybını yarıya indirin.',
    reason: 'Ekonomik filtre değişimi (life_eco) 18 enerji harcar; ancak 55 dk boyunca 2/dk oksijen tükettiği için geciktirilmemelidir.',
  },
  attitude_fix: {
    hint: 'Yönelim kontrol kartını değiştirin — dikkat: bu adım tek başına modülü nominal yapmaz.',
    reason: 'Kontrol kartı değişimi sonrası SCOUT ile kalibrasyon yapılmalıdır; bu yüzden attitude modülü kalibrasyona kadar kritik kalır.',
  },
  calibrate: {
    hint: 'Yeni kontrol kartını kalibre ederek yönelim modülünü nominal duruma getirin.',
    reason: 'Kapsül ayrılış kilidi (dock_fix) kalibrasyon tamamlanmadan açılamaz.',
  },
  dock_fix: {
    hint: 'Ayrılış kilidini açılmaya hazırlayın.',
    reason: 'PATCH ile valf contası takılarak dock modülü nominal yapılır; bu adım son doğrulama için zorunludur.',
  },
  verify: {
    hint: 'Tüm kritik modüller nominal! Son dönüş kontrol listesini doğrulayın.',
    reason: 'SCOUT ile verify tamamlandığında kapsül ayrılış izni aktif olur.',
  },
};

/**
 * Yerel, API anahtarsız ve açıklanabilir NOVA öneri motoru.
 * Hiçbir komutu otomatik uygulamaz; yalnızca 3 kademeli öneri + bağlamsal mesajlar döner.
 */
export function getNovaBriefing(state) {
  const completed = state.completed_action_ids ?? [];
  const analysis = analyzeMissionStatus(state);

  const lifeFixed = completed.includes('life_fast') || completed.includes('life_eco');
  const powerFixed = completed.includes('power_fix');

  // Hazır veri seti mesajlarını (nova_01..03) bağlama göre aktifleştir
  const contextualMessages = (state.nova_messages ?? []).map((msg) => {
    let active = false;
    if (msg.id === 'nova_01') {
      active = !powerFixed;
    } else if (msg.id === 'nova_02') {
      active = powerFixed && !lifeFixed;
    } else if (msg.id === 'nova_03') {
      active = powerFixed && !completed.includes('comms_fix');
    }
    return {
      ...msg,
      active,
    };
  });

  // Durum: Ayrıldı veya kalkışa hazır
  if (analysis.status === 'departed') {
    return {
      status: 'departed',
      oxygenWarning: false,
      alertTR: null,
      contextualMessages,
      tiers: {
        hint: 'Kapsül başarıyla ayrıldı. Mürettebat Noel sabahı Dünya’da olacak!',
        reason: 'Tüm kritik sistemler doğrulandı ve güvenlik rezervleri korundu.',
        recommendedCommand: null,
      },
      bestPath: [],
    };
  }

  if (analysis.status === 'ready_to_launch') {
    return {
      status: 'ready_to_launch',
      oxygenWarning: false,
      alertTR: null,
      contextualMessages,
      tiers: {
        hint: 'Tüm kalkış ön koşulları sağlandı — Kapsülü Ayır butonunu kullanabilirsiniz.',
        reason: 'Kritik modüller nominal, doğrulama tamam ve enerji/oksijen rezervleri sınırların üzerinde.',
        recommendedCommand: null,
      },
      bestPath: [],
    };
  }

  if (analysis.status === 'unwinnable') {
    return {
      status: 'unwinnable',
      oxygenWarning: true,
      alertTR: analysis.reasonTR,
      contextualMessages,
      tiers: {
        hint: 'Mevcut planla güvenli ayrılışa ulaşılamıyor. Görevi sıfırlayıp yaşam desteğini daha erken onarın.',
        reason: analysis.reasonTR,
        recommendedCommand: null,
      },
      bestPath: [],
    };
  }

  // Winnable: en iyi sonraki komutu doğrula ve 3 kademeli açıklama oluştur
  const best = analysis.bestNextCommand;
  let recommendedCommand = null;
  let hint = 'Sıradaki kritik onarım adımına geçin.';
  let reason = analysis.reasonTR;

  if (best) {
    const validation = validateCommand(state, best.bot_id, best.action_id);
    if (validation.ok) {
      recommendedCommand = {
        bot_id: validation.bot.id,
        bot_name: validation.bot.name,
        action_id: validation.action.id,
        action_name: validation.action.name,
        module_id: validation.action.module_id,
        duration_min: validation.action.duration_min,
        energy_cost: validation.action.energy_cost,
        battery_cost: validation.action.battery_cost,
        oxygen_cost: validation.oxygenCost,
      };
      const exp = ACTION_EXPLANATIONS_TR[validation.action.id];
      if (exp) {
        hint = exp.hint;
        reason = exp.reason;
      }
    }
  }

  return {
    status: 'winnable',
    oxygenWarning: analysis.oxygenWarning,
    alertTR: analysis.oxygenWarning
      ? 'Oksijen uyarısı: Yaşam destek onarımını daha fazla geciktirmek kalkışı imkânsız hale getirebilir!'
      : null,
    contextualMessages,
    tiers: {
      hint,
      reason,
      recommendedCommand,
    },
    bestPath: analysis.bestPath ?? [],
  };
}
