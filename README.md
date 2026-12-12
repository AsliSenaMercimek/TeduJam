# Aurora-26 — Operation Homecoming (Jingle Web Jam 2026)

Three.js + React ile geliştirilen 3D izometrik, sıra tabanlı uzay görev kontrol strateji oyunu.

## Kurulum ve Çalıştırma

```bash
npm install
npm run dev
```

## Komutlar

- `npm run dev` — Geliştirme sunucusu
- `npm run test` — Simülasyon motoru birim testleri (Vitest)
- `npm run build` — Üretim derlemesi (`dist/`)

## Klasör Yapısı

- `public/space_station.json` — Sabit başlangıç veri seti
- `public/_redirects` — Netlify / Cloudflare Pages SPA yönlendirmesi
- `src/engine/` — Saf, deterministik simülasyon motoru, puanlama, NOVA önerileri ve testler (`@AsliSenaMercimek`)
- `src/scene/` — Three.js 3D izometrik istasyon sahnesi (`@merve-gunes`)
- `src/components/` — React HUD ve teşhis/hikâye panelleri
