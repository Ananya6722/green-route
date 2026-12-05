import { Layers, Activity, FileJson2, Leaf } from 'lucide-react';
import KpiCards from './KpiCards.jsx';
import DemoControlPanel from './DemoControlPanel.jsx';

function PlaceholderCard({ title, subtitle, badge }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-between min-h-36">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-gr-header">{title}</h2>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">{subtitle}</p>
        </div>
        {badge && (
          <span className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium bg-gr-bg text-gr-secondary border border-gr-secondary/20">
            {badge}
          </span>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-dashed border-slate-200 text-xs text-slate-400">
        Ready for upcoming milestone module
      </div>
    </div>
  );
}

function MainContent({
  activeSection,
  metrics = null,
  proxyConnected = false,
  optimizedResult = null,
  rawResult = null,
  onFetchOptimized,
  onFetchRaw,
}) {
  if (activeSection === 'analytics') {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-sm font-medium text-gr-secondary">
          <Activity className="w-4 h-4" />
          <span>Analytics Workspace</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PlaceholderCard
            title="Data Comparison Chart Slot"
            subtitle="Will compare Original, Gzip, and Optimized payload bytes using Recharts."
            badge="Planned"
          />
          <PlaceholderCard
            title="Estimated Energy Split Slot"
            subtitle="Will display estimated energy distribution across data centers, networks, and devices."
            badge="Planned"
          />
        </div>

        <PlaceholderCard
          title="Live Telemetry Event Stream Slot"
          subtitle="Will display real-time WebSocket request metrics and running sustainability totals."
          badge="Planned"
        />
      </div>
    );
  }

  if (activeSection === 'inspector') {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-sm font-medium text-gr-secondary">
          <FileJson2 className="w-4 h-4" />
          <span>JSON Diff Inspector Workspace</span>
        </div>

        <PlaceholderCard
          title="Keep-Fields Filter & Controls Slot"
          subtitle="Will allow entering custom fields via X-Green-Route-Keep and refreshing /__diff."
          badge="Planned"
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PlaceholderCard
            title="Original / Raw JSON Panel"
            subtitle="Will highlight pruned/removed paths in #E63946."
            badge="Removed: #E63946"
          />
          <PlaceholderCard
            title="Pruned / Optimized JSON Panel"
            subtitle="Will highlight retained fields in #2A9D8F."
            badge="Kept: #2A9D8F"
          />
        </div>
      </div>
    );
  }

  if (activeSection === 'about') {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-xl bg-gr-bg flex items-center justify-center text-gr-kept">
              <Leaf className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gr-header">About Green-Route</h2>
              <p className="text-xs text-gr-secondary">
                Sustainability-focused reverse proxy architecture
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            Green-Route sits between clients and upstream APIs to prune empty or unnecessary JSON
            fields, compress responses, and optimize media payloads—reducing network transfer,
            latency, energy usage, and estimated carbon emissions.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <PlaceholderCard
            title="Proxy Service (:3000)"
            subtitle="Handles optimized and raw (?gr=off) requests, pruning, and compression."
            badge="Member 1"
          />
          <PlaceholderCard
            title="Telemetry Service (:3001)"
            subtitle="Tracks request history and computes estimated energy and CO₂ savings."
            badge="Member 2"
          />
          <PlaceholderCard
            title="Mock API & Media (:4002 / :3002)"
            subtitle="Generates synthetic payloads and optimizes media assets."
            badge="Member 3"
          />
        </div>
      </div>
    );
  }

  // Default: Overview
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm font-medium text-gr-secondary">
        <Layers className="w-4 h-4" />
        <span>Overview Workspace</span>
      </div>

      {/* Four KPI Cards */}
      <KpiCards metrics={metrics} />

      {/* Demo Controls & Summary Slot */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <DemoControlPanel
            isBackendConnected={proxyConnected}
            optimizedResult={optimizedResult}
            rawResult={rawResult}
            onFetchOptimized={onFetchOptimized}
            onFetchRaw={onFetchRaw}
          />
        </div>
        <div className="lg:col-span-2">
          <PlaceholderCard
            title="Primary Comparison & Telemetry Summary Slot"
            subtitle="Will display live payload comparisons and recent request activity once charts and backend integration are added."
            badge="Planned"
          />
        </div>
      </div>
    </div>
  );
}

export default MainContent;
