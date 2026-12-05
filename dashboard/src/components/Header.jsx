import { Menu } from 'lucide-react';

const SERVICE_INDICATORS = [
  { id: 'proxy', label: 'Proxy :3000', status: 'Disconnected' },
  { id: 'telemetry', label: 'Telemetry :3001', status: 'Telemetry disconnected' },
];

function Header({ title, description, onOpenMenu }) {
  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200/80">
      <div className="px-4 sm:px-6 lg:px-8 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start sm:items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            className="p-2 -ml-1 rounded-lg text-gr-header hover:bg-gr-bg lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div>
            <h1 className="text-xl font-bold text-gr-header tracking-tight">{title}</h1>
            <p className="text-sm text-gr-secondary">{description}</p>
          </div>
        </div>

        {/* Service status indicator placeholders (live checks added in a later milestone) */}
        <div className="flex flex-wrap items-center gap-2">
          {SERVICE_INDICATORS.map((service) => (
            <div
              key={service.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gr-bg border border-slate-200 text-xs font-medium text-slate-700"
              title="Backend integration will connect this status indicator in a later milestone"
            >
              <span
                className="w-2 h-2 rounded-full bg-gr-removed"
                aria-hidden="true"
              />
              <span className="text-gr-header font-semibold">{service.label}</span>
              <span className="text-slate-500">• {service.status}</span>
            </div>
          ))}
        </div>
      </div>
    </header>
  );
}

export default Header;
