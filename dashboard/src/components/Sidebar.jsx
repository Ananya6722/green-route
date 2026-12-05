import { Leaf, LayoutDashboard, Activity, FileJson2, Info, X } from 'lucide-react';

export const NAV_ITEMS = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'System summary, demo controls, and payload savings snapshot',
    icon: LayoutDashboard,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    description: 'Live telemetry stream, data comparison, and energy distribution',
    icon: Activity,
  },
  {
    id: 'inspector',
    label: 'JSON Inspector',
    description: 'Side-by-side comparison of raw vs. pruned JSON payloads',
    icon: FileJson2,
  },
  {
    id: 'about',
    label: 'About',
    description: 'Green-Route architecture and sustainability methodology',
    icon: Info,
  },
];

function Sidebar({ activeSection, onSelectSection, isOpen, onClose }) {
  return (
    <>
      {/* Mobile backdrop overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-gr-header text-white flex flex-col transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand header */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-white/15">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gr-highlight/20 border border-gr-highlight/40 flex items-center justify-center text-gr-highlight">
              <Leaf className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-white">
                Green-Route
              </span>
              <span className="block text-xs text-gr-highlight/90">
                Eco Reverse Proxy
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 px-3 py-5 space-y-1.5" aria-label="Dashboard navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onClose();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-gr-accent text-white shadow-sm'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-gr-highlight' : 'text-white/75'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer note */}
        <div className="px-5 py-4 border-t border-white/15 text-xs text-white/70">
          <p className="font-medium text-white/90">Member 4 Dashboard</p>
          <p className="mt-0.5">UI Layout Shell</p>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
