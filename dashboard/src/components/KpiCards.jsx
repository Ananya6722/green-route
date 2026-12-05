import { HardDrive, Timer, TrendingDown, Leaf } from 'lucide-react';
import KpiCard from './KpiCard.jsx';

function KpiCards({ metrics = null }) {
  const payload = metrics?.payload;
  const loadTime = metrics?.loadTime;
  const reductionPct = metrics?.reductionPct;
  const co2SavedG = metrics?.co2SavedG;

  return (
    <section aria-label="Key sustainability metrics">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <KpiCard
          title="Payload Size"
          icon={HardDrive}
          value={payload?.value ?? null}
          unit={payload?.unit ?? 'KB / MB'}
          accentColorClass="bg-gr-accent/12 text-gr-accent"
          subMetrics={[
            {
              label: 'Original',
              value: payload?.original ?? '— KB',
              valueClass: 'text-gr-removed',
            },
            {
              label: 'Optimized',
              value: payload?.optimized ?? '— KB',
              valueClass: 'text-gr-kept',
            },
          ]}
          helperText={
            payload?.optimized
              ? 'Measured from X-GreenRoute-Bytes headers'
              : 'Awaiting live proxy measurement'
          }
        />

        <KpiCard
          title="Load Time"
          icon={Timer}
          value={loadTime?.primary ?? null}
          unit="ms"
          accentColorClass="bg-gr-highlight/20 text-gr-header"
          subMetrics={[
            {
              label: 'Raw (?gr=off)',
              value: loadTime?.raw ? `${loadTime.raw} ms` : '— ms',
              valueClass: 'text-slate-700',
            },
            {
              label: 'Green-Route',
              value: loadTime?.optimized ? `${loadTime.optimized} ms` : '— ms',
              valueClass: 'text-gr-kept',
            },
          ]}
          helperText="Measured client-side with performance.now()"
        />

        <KpiCard
          title="Data Reduction"
          icon={TrendingDown}
          value={reductionPct ?? null}
          unit="%"
          accentColorClass="bg-gr-kept/15 text-gr-kept"
          subMetrics={[
            {
              label: 'Bytes Saved',
              value: metrics?.bytesSaved ?? '— KB',
              valueClass: 'text-gr-kept',
            },
          ]}
          helperText="Percentage of transferred payload eliminated"
        />

        <KpiCard
          title="Estimated CO₂ Saved"
          badge="Estimated"
          icon={Leaf}
          value={co2SavedG ?? null}
          unit="g CO₂"
          accentColorClass="bg-gr-kept/15 text-gr-kept"
          subMetrics={[
            {
              label: 'Estimated Energy',
              value: metrics?.energySavedKwh ?? '— kWh',
              valueClass: 'text-gr-secondary',
            },
          ]}
          helperText="Estimated from telemetry energy & carbon model"
        />
      </div>
    </section>
  );
}

export default KpiCards;
