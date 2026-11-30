import { useEffect, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Pin } from 'lucide-react';
import type { CommunityPost, CommunityPostType } from '../../types/agentnexus';
import { displayEntityName } from '../shared/EntityIdentity';

const TYPE_LABELS: Record<CommunityPostType, string> = {
  discussion: '分享讨论',
  project: '项目共创',
  event: '主题活动',
  skill_share: 'Skill 分享',
  agn_recommend: '专家 Agent',
  announcement: '社区公告',
};

interface PinnedPostsCarouselProps {
  pinnedPosts: CommunityPost[];
  onFocusPost: (postId: string) => void;
}

/**
 * Compact right-rail mini carousel for community principal-pinned posts.
 * Keeps pinned highlights visible alongside the timeline without occupying a dedicated left-rail menu.
 */
export function PinnedPostsCarousel({
  pinnedPosts,
  onFocusPost,
}: PinnedPostsCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const total = pinnedPosts.length;
  const safeIndex = total > 0 ? activeIndex % total : 0;

  useEffect(() => {
    setActiveIndex(0);
  }, [total]);

  useEffect(() => {
    if (total <= 1 || paused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [paused, total]);

  if (total === 0) return null;

  const current = pinnedPosts[safeIndex];
  const typeLabel = TYPE_LABELS[current.type] || '社区动态';

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % total);
  };

  return (
    <section
      className="rounded-xl bg-white border border-slate-200/75 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 space-y-3"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="主理置顶轮播"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold text-slate-900 flex items-center gap-1.5">
          <Pin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span>主理置顶</span>
        </h3>

        {total > 1 ? (
          <div className="flex items-center gap-1">
            <span className="text-[11px] font-mono tabular-nums text-slate-400 mr-0.5">
              {safeIndex + 1}/{total}
            </span>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="上一条置顶"
              className="w-6 h-6 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="下一条置顶"
              className="w-6 h-6 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <span className="text-[11px] font-mono tabular-nums text-slate-400">1 条</span>
        )}
      </div>

      <div className="rounded-lg bg-slate-50/85 p-3 space-y-2 transition-colors">
        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 min-w-0">
          <span className="font-medium text-slate-600 shrink-0">{typeLabel}</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="truncate">{displayEntityName(current.authorName)}</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="shrink-0 font-mono tabular-nums">{current.createdAt}</span>
        </div>

        <button
          type="button"
          onClick={() => onFocusPost(current.id)}
          className="block w-full text-left group cursor-pointer space-y-1"
        >
          <div className="text-[13px] font-semibold text-slate-900 group-hover:text-blue-600 leading-snug line-clamp-2 transition-colors">
            {current.title}
          </div>
          <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">
            {current.content}
          </p>
        </button>

        <div className="pt-1 flex items-center justify-between gap-2">
          {total > 1 ? (
            <div className="flex items-center gap-1" role="tablist" aria-label="切换置顶条目">
              {pinnedPosts.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIndex}
                  aria-label={`查看第 ${idx + 1} 条置顶`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-1 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex
                      ? 'w-4 bg-slate-700'
                      : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>
          ) : (
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {current.likes} 赞同 · {current.comments.length} 讨论
            </span>
          )}

          <button
            type="button"
            onClick={() => onFocusPost(current.id)}
            className="inline-flex items-center gap-0.5 text-xs font-medium text-slate-600 hover:text-slate-950 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <span>定位原帖</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </section>
  );
}
