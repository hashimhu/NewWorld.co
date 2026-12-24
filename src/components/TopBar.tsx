import { MessageSquareText } from 'lucide-react';

export type AppView = 'world' | 'nation' | 'market' | 'sports' | 'leaderboard';

interface TopBarProps {
  view: AppView;
  onChangeView: (view: AppView) => void;
  openRequestsCount: number;
  commsOpen: boolean;
  onToggleComms: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'world', label: 'World Map' },
  { id: 'nation', label: 'Nation' },
  { id: 'market', label: 'Arms Trade' },
  { id: 'sports', label: 'Sports' },
  { id: 'leaderboard', label: 'Rankings' },
];

export function TopBar({
  view,
  onChangeView,
  openRequestsCount,
  commsOpen,
  onToggleComms,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-[#0E1722]/95 backdrop-blur-sm border-b border-white/10 px-4 sm:px-6 flex items-center justify-between gap-8">
      {/* Zone 1: Single-element brand wordmark */}
      <button
        onClick={() => onChangeView('world')}
        className="font-display text-2xl font-bold tracking-tight text-[#F1F5F9] whitespace-nowrap shrink-0 cursor-pointer"
      >
        NewWorld.co
      </button>

      {/* Zone 2: 5 concise single-line nav links */}
      <nav className="flex items-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar">
        {NAV_ITEMS.map((item) => {
          const active = view === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChangeView(item.id)}
              className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'text-[#E2B155]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              {item.label}
              {active && (
                <span className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-[#E2B155]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="shrink-0">
        <button
          onClick={onToggleComms}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
            commsOpen
              ? 'bg-[#E2B155] text-[#0E1722]'
              : 'bg-[#192737] text-[#F1F5F9] border border-white/12 hover:border-[#E2B155]/60'
          }`}
        >
          <MessageSquareText className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">
            Chat{openRequestsCount > 0 ? ` (${openRequestsCount})` : ''}
          </span>
        </button>
      </div>
    </header>
  );
}
