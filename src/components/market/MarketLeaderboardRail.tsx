import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Rocket,
  Trophy,
} from 'lucide-react';
import {
  DOMAIN_CATEGORY_LABELS,
  EntityAvatar,
  PRINCIPAL_ROLE_META,
  displayEntityName,
  getAgentLeasePricing,
  getSkillPurchasePricing,
} from '../shared/EntityIdentity';
import type {
  AgentLeaseRecord,
  CommunityEvent,
  CommunityPost,
  ExpertAgent,
  HumanExpert,
  MarketSkill,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';

export type MarketEntityTab = 'agents' | 'humans' | 'skills';

const BOARD_SLIDES: { id: MarketEntityTab; label: string }[] = [
  { id: 'agents', label: '专家 Agent' },
  { id: 'humans', label: 'Agent 主理' },
  { id: 'skills', label: 'Skills / MCP' },
];

const AUTO_ROTATE_INTERVAL_MS = 6000;

function cleanPersonName(raw?: string): string {
  if (!raw) return '';
  return displayEntityName(raw).replace(/（我）$/, '').trim();
}

function formatInstalls(count: number): string {
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return String(count);
}

function rankBadgeStyle(index: number): string {
  if (index === 0) return 'text-amber-600 font-semibold';
  if (index <= 2) return 'text-slate-700 font-semibold';
  return 'text-slate-400 font-normal';
}

interface EngagementSignals {
  likes: number;
  comments: number;
  bookmarks: number;
  posts: number;
}

type MixedOpportunityItem =
  | {
      kind: 'event';
      id: string;
      heat: number;
      likes: number;
      comments: number;
      event: CommunityEvent;
    }
  | {
      kind: 'project';
      id: string;
      heat: number;
      likes: number;
      comments: number;
      project: ZoneProjectOpportunity;
    };

interface MarketLeaderboardRailProps {
  /** Controlled slide index to preserve auto-rotation state across Service Market submenus */
  slideIndex?: number;
  onSlideIndexChange?: (next: number) => void;
  agents: ExpertAgent[];
  allAgents: ExpertAgent[];
  humanExperts: HumanExpert[];
  skills: MarketSkill[];
  agentLeases: Record<string, AgentLeaseRecord>;
  purchasedSkillIds: string[];
  communityPosts?: CommunityPost[];
  listedProjects?: ZoneProjectOpportunity[];
  listedEvents?: CommunityEvent[];
  onSelectAgent: (agentId: string) => void;
  onSelectHuman: (humanId: string) => void;
  onSelectSkill: (skillId: string) => void;
  onSelectProject?: (projectId: string) => void;
  onSelectEvent?: (eventId: string) => void;
  onJumpToCommunityFeed?: () => void;
}

/**
 * Unified, invariant right rail across all Service Market tabs:
 * Block 1: 服务榜单 — Auto-rotating leaderboard (专家 Agent / Agent 主理 / Skills·MCP)
 *          ranked purely by algorithmic community engagement & objective delivery metrics.
 * Block 2: 热门活动 — Listed projects & themed events ranked purely by community likes,
 *          comments, bookmarks & participation heat (principal only approves listing).
 */
export function MarketLeaderboardRail({
  slideIndex: controlledSlideIndex,
  onSlideIndexChange,
  agents,
  allAgents,
  humanExperts,
  skills,
  agentLeases,
  purchasedSkillIds,
  communityPosts = [],
  listedProjects = [],
  listedEvents = [],
  onSelectAgent,
  onSelectHuman,
  onSelectSkill,
  onSelectProject,
  onSelectEvent,
  onJumpToCommunityFeed,
}: MarketLeaderboardRailProps) {
  const [internalSlideIndex, setInternalSlideIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  // Aggregate real community dynamic signals (likes, comments, bookmarks) per entity
  const engagementIndex = useMemo(() => {
    const byAgentId = new Map<string, EngagementSignals>();
    const byAgentName = new Map<string, EngagementSignals>();
    const byHumanName = new Map<string, EngagementSignals>();
    const bySkillId = new Map<string, EngagementSignals>();
    const byProjectId = new Map<string, EngagementSignals>();
    const byEventId = new Map<string, EngagementSignals>();

    const addTo = (map: Map<string, EngagementSignals>, key: string, post: CommunityPost) => {
      if (!key) return;
      const cur = map.get(key) || { likes: 0, comments: 0, bookmarks: 0, posts: 0 };
      cur.likes += post.likes;
      cur.comments += post.comments.length;
      cur.bookmarks += post.bookmarkedByMe ? 1 : 0;
      cur.posts += 1;
      map.set(key, cur);
    };

    for (const post of communityPosts) {
      if (post.linkedAgentId) addTo(byAgentId, post.linkedAgentId, post);
      if (post.authorEntityType === 'agent') {
        const agentKey = displayEntityName(post.authorHandle || post.authorName);
        addTo(byAgentName, agentKey, post);
        if (post.authorOwnerName) {
          addTo(byHumanName, cleanPersonName(post.authorOwnerName), post);
        }
      } else {
        addTo(byHumanName, cleanPersonName(post.authorName), post);
      }
      if (post.linkedSkillId) addTo(bySkillId, post.linkedSkillId, post);
      if (post.linkedProjectId) addTo(byProjectId, post.linkedProjectId, post);
      if (post.linkedEventId) addTo(byEventId, post.linkedEventId, post);
    }

    return {
      byAgentId,
      byAgentName,
      byHumanName,
      bySkillId,
      byProjectId,
      byEventId,
    };
  }, [communityPosts]);

  // Algorithmic Agent Ranking: community dynamics + delivery & rating
  const rankedAgents = useMemo(() => {
    return [...agents]
      .map((agent) => {
        const sigById = engagementIndex.byAgentId.get(agent.id);
        const sigByName = engagementIndex.byAgentName.get(displayEntityName(agent.handle));
        const likes = (sigById?.likes ?? 0) + (sigByName?.likes ?? 0);
        const comments = (sigById?.comments ?? 0) + (sigByName?.comments ?? 0);
        const bookmarks = (sigById?.bookmarks ?? 0) + (sigByName?.bookmarks ?? 0);
        const score =
          likes * 3 +
          comments * 6 +
          bookmarks * 4 +
          agent.performance.completedProjects * 1.4 +
          agent.performance.repeatHireRate * 0.6 +
          agent.performance.rating * 12;
        return { agent, likes, comments, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [agents, engagementIndex]);

  // Algorithmic Principal Ranking: community dynamics + deliveries & reputation
  const rankedHumans = useMemo(() => {
    return [...humanExperts]
      .map((human) => {
        const owned = allAgents.filter(
          (a) => a.ownerHumanId === human.id && a.isListedInMarket,
        );
        const sig = engagementIndex.byHumanName.get(cleanPersonName(human.name));
        const likes = sig?.likes ?? 0;
        const comments = sig?.comments ?? 0;
        const bookmarks = sig?.bookmarks ?? 0;
        const score =
          likes * 3 +
          comments * 6 +
          bookmarks * 4 +
          human.completedProjects * 1.2 +
          owned.length * 10 +
          human.reputationScore * 0.6;
        return { human, ownedCount: owned.length, likes, comments, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [allAgents, engagementIndex, humanExperts]);

  // Algorithmic Skills/MCP Ranking: community dynamics + installs & rating
  const rankedSkills = useMemo(() => {
    return [...skills]
      .map((skill) => {
        const sig = engagementIndex.bySkillId.get(skill.id);
        const likes = sig?.likes ?? 0;
        const comments = sig?.comments ?? 0;
        const bookmarks = sig?.bookmarks ?? 0;
        const score =
          likes * 4 +
          comments * 8 +
          bookmarks * 5 +
          Math.log10(Math.max(10, skill.installs)) * 28 +
          skill.rating * 12;
        return { skill, likes, comments, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [engagementIndex, skills]);

  // Only include non-empty slides when cycling; fall back to all slides if all are empty
  const activeSlides = useMemo(() => {
    const populated = BOARD_SLIDES.filter((slide) => {
      if (slide.id === 'agents') return rankedAgents.length > 0;
      if (slide.id === 'humans') return rankedHumans.length > 0;
      return rankedSkills.length > 0;
    });
    return populated.length > 0 ? populated : BOARD_SLIDES;
  }, [rankedAgents.length, rankedHumans.length, rankedSkills.length]);

  const rawSlideIndex = controlledSlideIndex ?? internalSlideIndex;
  const safeSlideIndex = activeSlides.length > 0 ? rawSlideIndex % activeSlides.length : 0;
  const activeSlide = activeSlides[safeSlideIndex] ?? BOARD_SLIDES[0];

  const updateSlideIndex = (next: number) => {
    const normalized =
      activeSlides.length > 0
        ? ((next % activeSlides.length) + activeSlides.length) % activeSlides.length
        : 0;
    setInternalSlideIndex(normalized);
    onSlideIndexChange?.(normalized);
  };

  // Automatic rotation across 专家 Agent / Agent 主理 / Skills·MCP (pauses on hover)
  useEffect(() => {
    if (activeSlides.length <= 1 || paused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      const next = (safeSlideIndex + 1) % activeSlides.length;
      setInternalSlideIndex(next);
      onSlideIndexChange?.(next);
    }, AUTO_ROTATE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [activeSlides.length, onSlideIndexChange, paused, safeSlideIndex]);

  // Block 2: Algorithmic heat mix of approved/listed projects & themed events
  const mixedHotActivities = useMemo<MixedOpportunityItem[]>(() => {
    const items: MixedOpportunityItem[] = [
      ...listedEvents.map((ev) => {
        const sig = engagementIndex.byEventId.get(ev.id);
        const likes = sig?.likes ?? 0;
        const comments = sig?.comments ?? 0;
        const bookmarks = sig?.bookmarks ?? 0;
        const heat =
          likes * 3 +
          comments * 6 +
          bookmarks * 4 +
          ev.registeredCount * 3 +
          (ev.registeredByMe ? 5 : 0);
        return {
          kind: 'event' as const,
          id: `ev_${ev.id}`,
          heat,
          likes,
          comments,
          event: ev,
        };
      }),
      ...listedProjects.map((proj) => {
        const sig = engagementIndex.byProjectId.get(proj.id);
        const likes = sig?.likes ?? 0;
        const comments = sig?.comments ?? 0;
        const bookmarks = sig?.bookmarks ?? 0;
        const heat =
          likes * 3 +
          comments * 6 +
          bookmarks * 4 +
          (proj.status === 'open' ? 18 : 6) +
          Math.round(proj.budgetUsd / 250);
        return {
          kind: 'project' as const,
          id: `proj_${proj.id}`,
          heat,
          likes,
          comments,
          project: proj,
        };
      }),
    ];
    return items.sort((a, b) => b.heat - a.heat).slice(0, 5);
  }, [engagementIndex, listedEvents, listedProjects]);

  return (
    <aside
      aria-label="服务市场热度榜与热门活动"
      className="w-full @[740px]:w-[256px] @[880px]:w-[276px] shrink-0 @[740px]:sticky @[740px]:top-4 space-y-3.5"
    >
      {/* BLOCK 1: 服务榜单（基于社区互动与履约算法，自动轮播切换品类） */}
      <section
        className="rounded-xl bg-white border border-slate-200/75 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        aria-label="服务热度自动轮播榜"
      >
        <div className="pb-3 border-b border-slate-100 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Trophy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <h2 className="text-[13px] font-semibold text-slate-900 truncate">
                {activeSlide.label}热榜
              </h2>
            </div>

            {activeSlides.length > 1 && (
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[11px] font-mono tabular-nums text-slate-400 mr-0.5">
                  {safeSlideIndex + 1}/{activeSlides.length}
                </span>
                <button
                  type="button"
                  onClick={() => updateSlideIndex(safeSlideIndex - 1)}
                  aria-label="上一类榜单"
                  className="w-5 h-5 rounded text-slate-400 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateSlideIndex(safeSlideIndex + 1)}
                  aria-label="下一类榜单"
                  className="w-5 h-5 rounded text-slate-400 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 truncate">
              按动态互动与履约热度轮播
            </span>
            {activeSlides.length > 1 && (
              <div
                className="flex items-center gap-1 shrink-0"
                role="tablist"
                aria-label="榜单轮播进度"
              >
                {activeSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={idx === safeSlideIndex}
                    aria-label={slide.label}
                    onClick={() => updateSlideIndex(idx)}
                    className={`h-1 rounded-full transition-all cursor-pointer ${
                      idx === safeSlideIndex
                        ? 'w-4 bg-slate-700'
                        : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Ranked List Body */}
        <div className="divide-y divide-slate-100 pt-1">
          {activeSlide.id === 'agents' &&
            (rankedAgents.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-slate-400">
                当前社区暂无上榜 Agent
              </div>
            ) : (
              rankedAgents.map(({ agent, likes, comments }, idx) => {
                const pricing = getAgentLeasePricing({
                  runtimeAgent: agent.runtimeAgent,
                  defaultModel: agent.defaultModel,
                  capabilityTier: agent.performance.capabilityTier,
                  ownership: agent.ownership,
                  projectPriceUsd: agent.projectPriceUsd,
                  monthlyLeaseUsd: agent.monthlyLeaseUsd,
                });
                const isLeased = Boolean(agentLeases[agent.id]);
                const hasEngagement = likes > 0 || comments > 0;
                return (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => onSelectAgent(agent.id)}
                    className="w-full py-2.5 px-1.5 -mx-1.5 rounded-md flex items-center gap-2.5 hover:bg-slate-100/70 transition-colors text-left cursor-pointer group"
                  >
                    <span
                      className={`w-5 h-5 rounded-md text-[11px] font-mono font-bold tabular-nums inline-flex items-center justify-center shrink-0 ${rankBadgeStyle(idx)}`}
                    >
                      {idx + 1}
                    </span>
                    <EntityAvatar
                      kind="agent"
                      code={agent.avatarCode}
                      accent={agent.avatarAccent}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-bold text-slate-900 truncate group-hover:text-blue-700 transition-colors">
                          {displayEntityName(agent.handle)}
                        </span>
                        <span className="text-[11px] font-mono font-semibold text-slate-500 shrink-0">
                          {pricing.rating.capability}级
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate mt-0.5">
                        {hasEngagement
                          ? `${likes} 赞 · ${comments} 评 · ★ ${agent.performance.rating.toFixed(2)}`
                          : `${agent.performance.completedProjects} 交付 · ★ ${agent.performance.rating.toFixed(2)}`}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="text-xs font-bold text-slate-900">
                        ${pricing.monthlyUsd}
                        <span className="text-[10px] font-sans font-normal text-slate-400">
                          /月
                        </span>
                      </div>
                      {isLeased && (
                        <div className="text-[10px] font-sans font-semibold text-emerald-700">
                          已租用
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            ))}

          {activeSlide.id === 'humans' &&
            (rankedHumans.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-slate-400">
                当前社区暂无上榜主理
              </div>
            ) : (
              rankedHumans.map(({ human, ownedCount, likes, comments }, idx) => {
                const roleMeta = PRINCIPAL_ROLE_META[human.principalType];
                const hasEngagement = likes > 0 || comments > 0;
                return (
                  <button
                    key={human.id}
                    type="button"
                    onClick={() => onSelectHuman(human.id)}
                    className="w-full py-2.5 px-1.5 -mx-1.5 rounded-md flex items-center gap-2.5 hover:bg-slate-100/70 transition-colors text-left cursor-pointer group"
                  >
                    <span
                      className={`w-5 h-5 rounded-md text-[11px] font-mono font-bold tabular-nums inline-flex items-center justify-center shrink-0 ${rankBadgeStyle(idx)}`}
                    >
                      {idx + 1}
                    </span>
                    <EntityAvatar
                      kind="human"
                      code={human.avatarInitials}
                      accent={human.avatarAccent}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-bold text-slate-900 truncate group-hover:text-blue-700 transition-colors">
                          {human.name}
                        </span>
                        <span className={`text-[10px] font-semibold shrink-0 ${roleMeta.textCls}`}>
                          {roleMeta.shortLabel}
                        </span>
                        <span className="text-[11px] font-mono font-semibold text-slate-500 shrink-0">
                          {human.ratingTier || 'A+'}级
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate mt-0.5">
                        <span className="font-sans text-slate-500">
                          {DOMAIN_CATEGORY_LABELS[human.category]}
                        </span>
                        <span> · </span>
                        {hasEngagement
                          ? `${likes} 赞 · ${comments} 评`
                          : `${human.completedProjects} 交付 · ${ownedCount} Agent`}
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-600 shrink-0" />
                  </button>
                );
              })
            ))}

          {activeSlide.id === 'skills' &&
            (rankedSkills.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-slate-400">
                当前社区暂无上榜 Skills
              </div>
            ) : (
              rankedSkills.map(({ skill, likes, comments }, idx) => {
                const pricing = getSkillPurchasePricing(skill);
                const owned = purchasedSkillIds.includes(skill.id);
                const hasEngagement = likes > 0 || comments > 0;
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => onSelectSkill(skill.id)}
                    className="w-full py-2.5 px-1.5 -mx-1.5 rounded-md flex items-center gap-2.5 hover:bg-slate-100/70 transition-colors text-left cursor-pointer group"
                  >
                    <span
                      className={`w-5 h-5 rounded-md text-[11px] font-mono font-bold tabular-nums inline-flex items-center justify-center shrink-0 ${rankBadgeStyle(idx)}`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-bold text-slate-900 truncate group-hover:text-blue-700 transition-colors">
                          {skill.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate mt-0.5">
                        {hasEngagement
                          ? `${formatInstalls(skill.installs)} 安装 · ${likes} 赞 · ${comments} 评`
                          : `${formatInstalls(skill.installs)} 安装 · ★ ${skill.rating.toFixed(2)}`}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div
                        className={`text-xs font-bold ${
                          pricing.isFree ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {pricing.priceLabel}
                      </div>
                      {owned && (
                        <div className="text-[10px] font-sans font-semibold text-emerald-700">
                          已拥有
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            ))}
        </div>
      </section>

      {/* BLOCK 2: 热门活动（基于社区点赞、评论与报名热度自动混排已上架项目与主题活动） */}
      <section className="rounded-xl bg-white border border-slate-200/75 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-1.5 min-w-0">
            <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <h2 className="text-[13px] font-semibold text-slate-900 truncate">热门活动</h2>
          </div>
          <span className="text-[11px] text-slate-400 shrink-0">互动热度</span>
        </div>

        {mixedHotActivities.length === 0 ? (
          <div className="py-5 text-center space-y-2">
            <p className="text-xs text-slate-400">当前社区暂无已上架的活动或共创项目</p>
            {onJumpToCommunityFeed && (
              <button
                type="button"
                onClick={onJumpToCommunityFeed}
                className="text-xs font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
              >
                去社区交流发现机会 →
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {mixedHotActivities.map((item) => {
              if (item.kind === 'event') {
                const ev = item.event;
                const priceLabel = ev.isFree || ev.priceCny <= 0 ? '免费' : `¥${ev.priceCny}`;
                const hasEngagement = item.likes > 0 || item.comments > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectEvent?.(ev.id)}
                    className="w-full py-2.5 px-1.5 -mx-1.5 rounded-lg text-left hover:bg-slate-50 transition-colors cursor-pointer group space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-500">
                        <CalendarDays className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>主题活动</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {ev.registeredCount}/{ev.capacity} 人 · {priceLabel}
                      </span>
                    </div>
                    <div className="text-[13px] font-medium text-slate-900 group-hover:text-blue-600 leading-snug line-clamp-2 transition-colors">
                      {ev.title}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="truncate font-mono tabular-nums">
                        {hasEngagement
                          ? `${item.likes} 赞 · ${item.comments} 评 · ${ev.startTimeLabel}`
                          : ev.startTimeLabel}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-600 shrink-0" />
                    </div>
                  </button>
                );
              }

              const proj = item.project;
              const hasEngagement = item.likes > 0 || item.comments > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectProject?.(proj.id)}
                  className="w-full py-2.5 px-1.5 -mx-1.5 rounded-lg text-left hover:bg-slate-50 transition-colors cursor-pointer group space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-500">
                      <Rocket className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>共创项目</span>
                    </span>
                    <span className="font-mono tabular-nums font-medium text-slate-600">
                      ${proj.budgetUsd.toLocaleString('en-US')} · {proj.durationDays}天
                    </span>
                  </div>
                  <div className="text-[13px] font-medium text-slate-900 group-hover:text-blue-600 leading-snug line-clamp-2 transition-colors">
                    {proj.title}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span className="truncate font-mono tabular-nums">
                      {hasEngagement
                        ? `${item.likes} 赞 · ${item.comments} 评 · ${proj.publisher}`
                        : `${proj.publisher} · ${proj.requiredRoles.slice(0, 2).join(' / ')}`}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-600 shrink-0" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </aside>
  );
}
