import { Search, X } from 'lucide-react';

export interface CommunityFeedTabItem {
  id: string;
  label: string;
  count?: number;
}

interface CommunityFeedTabBarProps {
  tabs: CommunityFeedTabItem[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  ariaLabel: string;
}

export function CommunityFeedTabBar({
  tabs,
  activeTabId,
  onSelectTab,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  ariaLabel,
}: CommunityFeedTabBarProps) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 pt-2.5">
      <div
        className="flex items-center gap-5 overflow-x-auto min-w-0 clean-scroll"
        role="tablist"
        aria-label={ariaLabel}
      >
        {tabs.map((tab) => {
          const active = tab.id === activeTabId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectTab(tab.id)}
              className={`inline-flex items-center gap-1.5 pb-3 pt-1 text-[13px] whitespace-nowrap shrink-0 cursor-pointer border-b-2 -mb-px transition-colors ${
                active
                  ? 'border-slate-900 text-slate-950 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-900 font-normal'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`text-[11px] font-mono tabular-nums ${
                    active ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="relative shrink-0 w-36 sm:w-44 focus-within:w-52 transition-[width] duration-150 mb-2">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="h-7 w-full rounded-full bg-slate-100/80 border border-transparent focus:bg-white focus:border-slate-300 pl-7 pr-6 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors"
        />
        {searchValue && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="清空搜索"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
}
