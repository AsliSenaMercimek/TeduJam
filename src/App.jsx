import { useEffect, useState } from 'react';
import { Rocket, RotateCcw, AlertTriangle } from 'lucide-react';

/**
 * Aurora-26 — Operation Homecoming
 * Ortak Bileşen Sözleşmesi (Contract):
 * - Engine (src/engine/*): Saf, deterministik state fonksiyonları.
 * - 3D Scene (src/scene/* + SceneCanvas.jsx): Sadece { state, selectedModuleId, lastEvent, onModuleSelect, onWebGLFallback } alır.
 * - Panels (src/components/*): State ve callback'leri props olarak alır.
 */
export default function App() {
  const [rawDataset, setRawDataset] = useState(null);
  const [state, setState] = useState(null);
  const [selectedModuleId, setSelectedModuleId] = useState('power');
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    fetch('./space_station.json')
      .then((res) => {
        if (!res.ok) throw new Error('Veri seti yüklenemedi');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setRawDataset(data);
        setState(structuredClone(data));
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleReset = () => {
    if (!rawDataset) return;
    setState(structuredClone(rawDataset));
    setSelectedModuleId('power');
  };

  if (error) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-status-critical/50 bg-space-900 p-6 text-center">
          <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-status-critical" />
          <h1 className="text-lg font-semibold">Görev Verisi Yüklenemedi</h1>
          <p className="mt-2 text-sm text-frost-200">{error}</p>
        </div>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <p className="text-frost-200">Aurora-26 telemetri bağlantısı kuruluyor...</p>
      </main>
    );
  }

  const simDate = new Date(
    Date.parse(state.meta.as_of) + state.mission.elapsed_min * 60000
  );
  const simClockUTC = simDate.toISOString().slice(11, 16) + ' UTC';

  return (
    <div className="min-h-dvh bg-space-950 text-frost-50">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-space-700 bg-space-900/90 px-5 py-3">
        <div className="flex items-center gap-3">
          <Rocket className="h-6 w-6 text-aurora-gold" aria-hidden="true" />
          <div>
            <h1 className="text-base font-bold tracking-wide">
              AURORA-26 · OPERATION HOMECOMING
            </h1>
            <p className="text-xs text-frost-400">
              Simülasyon Saati: <span className="font-mono text-frost-50">{simClockUTC}</span> ·
              Kalan Pencere: <span className="font-mono text-aurora-gold">
                {state.mission.departure_deadline_min - state.mission.elapsed_min} dk
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-sm">
          <span>
            Enerji: <strong className="font-mono">{state.resources.energy_units}</strong>
          </span>
          <span>
            Oksijen: <strong className="font-mono">{state.resources.oxygen_units}</strong>
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-space-700 bg-space-800 px-3 py-1.5 text-sm font-medium text-frost-50 transition hover:border-aurora-gold/60 hover:bg-space-700"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset Mission
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-4 p-4 lg:grid-cols-12">
        <section className="rounded-xl border border-space-700 bg-space-900 p-4 lg:col-span-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-frost-400">
            İstasyon Modülleri (3D Sahne &amp; Fallback Alanı)
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {state.modules.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => setSelectedModuleId(mod.id)}
                className={`rounded-lg border p-3 text-left transition ${
                  selectedModuleId === mod.id
                    ? 'border-aurora-gold bg-space-800'
                    : 'border-space-700 bg-space-950/60 hover:border-frost-400/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{mod.name}</span>
                  <span className="rounded px-1.5 py-0.5 text-xs font-mono uppercase bg-space-700">
                    {mod.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-frost-400">
                  Sağlık: %{mod.health_percent} · {mod.reading} {mod.unit}
                </p>
              </button>
            ))}
          </div>
        </section>

        <aside className="rounded-xl border border-space-700 bg-space-900 p-4 lg:col-span-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-frost-400">
            Seçili Modül: {selectedModuleId}
          </h2>
          <p className="text-sm text-frost-200">
            İskelet kuruldu. Motor (#2, #4), 3D sahne (#3, #5) ve paneller (#6, #7, #8) bu
            sözleşme üzerinden paralel geliştirilebilir.
          </p>
        </aside>
      </main>
    </div>
  );
}
