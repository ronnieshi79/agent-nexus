import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal, Pin, PinOff, Store } from 'lucide-react';

interface PostAdminMenuProps {
  pinned?: boolean;
  onTogglePin: () => void;
  showMarketToggle?: boolean;
  featuredInMarket?: boolean;
  onToggleMarket?: () => void;
}

/**
 * Compact overflow menu folding principal-only actions (pinning & market listing review)
 * out of the post header to keep timeline cards calm and uncluttered.
 */
export function PostAdminMenu({
  pinned = false,
  onTogglePin,
  showMarketToggle = false,
  featuredInMarket = false,
  onToggleMarket,
}: PostAdminMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  return (
    <div ref={menuRef} className="relative inline-block shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="主理管理操作"
        aria-expanded={open}
        className={`w-7 h-7 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
          open
            ? 'bg-slate-100 text-slate-900'
            : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100/80'
        }`}
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1 w-40 rounded-xl bg-white border border-slate-200/90 shadow-lg py-1 z-30 text-xs"
        >
          {showMarketToggle && onToggleMarket && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onToggleMarket();
                setOpen(false);
              }}
              className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
            >
              <Store className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{featuredInMarket ? '从服务市场下架' : '审核上架至市场'}</span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onTogglePin();
              setOpen(false);
            }}
            className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
          >
            {pinned ? (
              <>
                <PinOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>取消主理置顶</span>
              </>
            ) : (
              <>
                <Pin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>设为社区置顶</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
