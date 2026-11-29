import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  MessageCircle,
  Rocket,
  Send,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { CommunityEventsPanel } from '../community/CommunityEventsPanel';
import { PostEngagementBar } from '../community/PostEngagementBar';
import { EmptyStateCard, ModalShell } from '../shared/UiPrimitives';
import {
  ToolbarDropdown,
  ToolbarSearch,
  ViewToolbar,
  WORKSPACE_GUTTER_CLASS,
  WORKSPACE_MAX_WIDTH_CLASS,
} from '../shared/ViewToolbar';
import type {
  CommunityEvent,
  CommunityEventFormat,
  CommunityPost,
  CommunityZone,
  ServiceMode,
  ZoneProjectOpportunity,
} from '../../types/agentnexus';

const SERVICE_MODE_LABELS: Record<ServiceMode, string> = {
  'pure-agent': '纯 Agent 租用',
  'human-agent': '人 + Agent 协同',
};

const QUICK_INQUIRY_TEMPLATES = [
  '想咨询具体需求边界与验收标准，方便同步下接口/架构文档吗？',
  '我们可以安排自建研发 + 外雇审查节点协同，想确认下交付排期与里程碑拆分。',
  '想了解下该项目偏好的协作模式与预算弹性空间。',
];

interface MarketOpportunitiesViewProps {
  mode: 'projects' | 'events';
  activeZone: CommunityZone;
  zoneProjects: ZoneProjectOpportunity[];
  communityEvents: CommunityEvent[];
  communityPosts: CommunityPost[];
  onToggleLikePost: (postId: string) => void;
  onToggleBookmarkPost: (postId: string) => void;
  onAddPostComment: (
    postId: string,
    content: string,
    replyTarget?: { commentId?: string; authorName?: string },
  ) => void;
  onToggleRegisterEvent: (eventId: string, note?: string) => void;
  onToggleFeatureProject?: (projectId: string) => void;
  onToggleFeatureEvent?: (eventId: string) => void;
  onJumpToKanban: (projectId?: string) => void;
  onJumpToCommunityFeed: () => void;
  rightRail?: ReactNode;
}

export function MarketOpportunitiesView({
  mode,
  activeZone,
  zoneProjects,
  communityEvents,
  communityPosts,
  onToggleLikePost,
  onToggleBookmarkPost,
  onAddPostComment,
  onToggleRegisterEvent,
  onToggleFeatureProject,
  onToggleFeatureEvent,
  onJumpToKanban,
  onJumpToCommunityFeed,
  rightRail,
}: MarketOpportunitiesViewProps) {
  const [searchKeyword, setSearchKeyword] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState<'all' | 'open' | 'claimed'>('all');
  const [eventFormatFilter, setEventFormatFilter] = useState<'all' | CommunityEventFormat>('all');
  const [eventPricingFilter, setEventPricingFilter] = useState<
    'all' | 'free' | 'paid' | 'registered'
  >('all');

  // Project consultation modal state
  const [consultProjectId, setConsultProjectId] = useState<string | null>(null);
  const [consultDraft, setConsultDraft] = useState('');
  const [projectInquiryLog, setProjectInquiryLog] = useState<
    Record<string, { id: string; content: string; timestamp: string }[]>
  >({});

  // Only principal-owned private communities expose market curation actions (official zone is read-only showcase)
  const canCurateMarket =
    activeZone.kind === 'private' &&
    Boolean(activeZone.isCurrentUserPrincipal || activeZone.createdByMe);

  const postSignalByProjectId = useMemo(() => {
    const map = new Map<string, { likes: number; comments: number }>();
    for (const post of communityPosts) {
      if (!post.linkedProjectId) continue;
      const prev = map.get(post.linkedProjectId) || { likes: 0, comments: 0 };
      prev.likes += post.likes;
      prev.comments += post.comments.length;
      map.set(post.linkedProjectId, prev);
    }
    return map;
  }, [communityPosts]);

  const postSignalByEventId = useMemo(() => {
    const map = new Map<string, { likes: number; comments: number }>();
    for (const post of communityPosts) {
      if (!post.linkedEventId) continue;
      const prev = map.get(post.linkedEventId) || { likes: 0, comments: 0 };
      prev.likes += post.likes;
      prev.comments += post.comments.length;
      map.set(post.linkedEventId, prev);
    }
    return map;
  }, [communityPosts]);

  const curatedProjects = useMemo(
    () =>
      zoneProjects.filter(
        (p) => p.zoneId === activeZone.id && Boolean(p.featuredInMarket),
      ),
    [activeZone.id, zoneProjects],
  );

  const filteredProjects = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase();
    return curatedProjects
      .filter((p) => {
        if (projectStatusFilter !== 'all' && p.status !== projectStatusFilter) return false;
        if (!q) return true;
        return [p.title, p.summary, p.publisher, ...p.requiredRoles]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const sigA = postSignalByProjectId.get(a.id) || { likes: 0, comments: 0 };
        const sigB = postSignalByProjectId.get(b.id) || { likes: 0, comments: 0 };
        const heatA = sigA.likes * 3 + sigA.comments * 6 + (a.status === 'open' ? 15 : 0);
        const heatB = sigB.likes * 3 + sigB.comments * 6 + (b.status === 'open' ? 15 : 0);
        return heatB - heatA;
      });
  }, [curatedProjects, postSignalByProjectId, projectStatusFilter, searchKeyword]);

  const curatedEvents = useMemo(
    () =>
      communityEvents.filter(
        (ev) => ev.zoneId === activeZone.id && Boolean(ev.featuredInMarket),
      ),
    [activeZone.id, communityEvents],
  );

  const filteredEvents = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase();
    return curatedEvents
      .filter((ev) => {
        if (eventFormatFilter !== 'all' && ev.format !== eventFormatFilter) return false;
        if (eventPricingFilter === 'free' && !(ev.isFree || ev.priceCny <= 0)) return false;
        if (eventPricingFilter === 'paid' && (ev.isFree || ev.priceCny <= 0)) return false;
        if (eventPricingFilter === 'registered' && !ev.registeredByMe) return false;
        if (!q) return true;
        return [ev.title, ev.summary, ev.hostName, ev.location, ...ev.tags]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const sigA = postSignalByEventId.get(a.id) || { likes: 0, comments: 0 };
        const sigB = postSignalByEventId.get(b.id) || { likes: 0, comments: 0 };
        const heatA = sigA.likes * 3 + sigA.comments * 6 + a.registeredCount * 3;
        const heatB = sigB.likes * 3 + sigB.comments * 6 + b.registeredCount * 3;
        return heatB - heatA;
      });
  }, [curatedEvents, eventFormatFilter, eventPricingFilter, postSignalByEventId, searchKeyword]);

  const activeConsultProject = consultProjectId
    ? curatedProjects.find((p) => p.id === consultProjectId)
    : undefined;

  const openProjectConsult = (proj: ZoneProjectOpportunity) => {
    setConsultProjectId(proj.id);
    setConsultDraft(
      `你好 ${proj.publisher}，看到「${activeZone.name}」服务市场收录的共创项目「${proj.title}」，想咨询下具体验收边界与协作排期。`,
    );
  };

  const handleSendProjectInquiry = (e: FormEvent) => {
    e.preventDefault();
    if (!activeConsultProject || !consultDraft.trim()) return;
    const text = consultDraft.trim();
    const nowLabel = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    setProjectInquiryLog((prev) => ({
      ...prev,
      [activeConsultProject.id]: [
        ...(prev[activeConsultProject.id] || []),
        { id: `mkt_inq_${Date.now()}`, content: text, timestamp: nowLabel },
      ],
    }));
    const linkedPost = communityPosts.find((p) => p.linkedProjectId === activeConsultProject.id);
    if (linkedPost) {
      onAddPostComment(linkedPost.id, `【市场项目咨询】${text}`);
    }
    setConsultDraft('');
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col h-full min-h-0 bg-white @container/view">
      {/* Top Toolbar */}
      <ViewToolbar
        left={
          <>
            <ToolbarSearch
              value={searchKeyword}
              onChange={setSearchKeyword}
              placeholder={
                mode === 'projects'
                  ? `在「${activeZone.name}」服务市场搜索共创项目、需求角色...`
                  : `在「${activeZone.name}」服务市场搜索主题活动、主理人或地点...`
              }
              widthClass="w-full sm:w-60 lg:w-72"
            />
            {mode === 'projects' ? (
              <ToolbarDropdown
                label="状态"
                value={projectStatusFilter}
                defaultValue="all"
                onChange={setProjectStatusFilter}
                options={[
                  { id: 'all', label: '全部项目', hint: `${curatedProjects.length}` },
                  {
                    id: 'open',
                    label: '招募共创中',
                    hint: `${curatedProjects.filter((p) => p.status === 'open').length}`,
                  },
                  {
                    id: 'claimed',
                    label: '已立项协同',
                    hint: `${curatedProjects.filter((p) => p.status === 'claimed').length}`,
                  },
                ]}
              />
            ) : (
              <>
                <ToolbarDropdown
                  label="形式"
                  value={eventFormatFilter}
                  defaultValue="all"
                  onChange={setEventFormatFilter}
                  options={[
                    { id: 'all', label: '全部形式', hint: `${curatedEvents.length}` },
                    {
                      id: 'offline_meetup',
                      label: '线下交流',
                      hint: `${curatedEvents.filter((e) => e.format === 'offline_meetup').length}`,
                    },
                    {
                      id: 'online_live',
                      label: '线上直播分享',
                      hint: `${curatedEvents.filter((e) => e.format === 'online_live').length}`,
                    },
                    {
                      id: 'workshop_training',
                      label: '实战培训',
                      hint: `${curatedEvents.filter((e) => e.format === 'workshop_training').length}`,
                    },
                  ]}
                />
                <ToolbarDropdown
                  label="费用"
                  value={eventPricingFilter}
                  defaultValue="all"
                  onChange={setEventPricingFilter}
                  options={[
                    { id: 'all', label: '全部活动' },
                    {
                      id: 'free',
                      label: '免费活动',
                      hint: `${curatedEvents.filter((e) => e.isFree || e.priceCny <= 0).length}`,
                    },
                    {
                      id: 'paid',
                      label: '收费活动',
                      hint: `${curatedEvents.filter((e) => !e.isFree && e.priceCny > 0).length}`,
                    },
                    {
                      id: 'registered',
                      label: '我已报名',
                      hint: `${curatedEvents.filter((e) => e.registeredByMe).length}`,
                    },
                  ]}
                />
              </>
            )}
          </>
        }
        right={
          <div className="flex items-center gap-2.5">
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>主理审核上架 · 热度排序</span>
            </span>
            {canCurateMarket && (
              <button
                type="button"
                onClick={onJumpToCommunityFeed}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
              >
                <span>去交流区审核上架</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
              </button>
            )}
          </div>
        }
      />

      {/* Main Content (Aligned Flush with ViewToolbar Above: Center Catalog + Unified Right Rail) */}
      <div className="flex-1 min-h-0 overflow-y-auto clean-scroll bg-slate-50/70">
        <div className={`${WORKSPACE_MAX_WIDTH_CLASS} ${WORKSPACE_GUTTER_CLASS} py-5`}>
          <div className="flex flex-col @[820px]:flex-row gap-4 @[1100px]:gap-5 items-start">
            <div className="flex-1 min-w-0 w-full space-y-4">
              {/* Concise Context Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="inline-flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    {mode === 'projects'
                      ? `展示经「${activeZone.name}」社区主理审核上架的共创项目，按社区动态互动热度排序，可直接咨询报价或进入看板协同。`
                      : `展示经「${activeZone.name}」社区主理审核上架的主题活动（线下交流 / 线上直播 / 实战培训），按动态讨论与报名热度排序。`}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  共 {mode === 'projects' ? filteredProjects.length : filteredEvents.length} 项
                </span>
              </div>

          {mode === 'projects' ? (
            <div className="divide-y divide-slate-200/80 border-t border-b border-slate-200/80">
              {filteredProjects.length === 0 ? (
                <EmptyStateCard
                  icon={<Rocket className="w-6 h-6" />}
                  description={
                    canCurateMarket
                      ? `「${activeZone.name}」服务市场暂无已上架共创项目，可前往社区交流动态流中审核上架。`
                      : `「${activeZone.name}」服务市场当前筛选下暂无已上架的共创项目。`
                  }
                  action={
                    <button
                      type="button"
                      onClick={onJumpToCommunityFeed}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                    >
                      <span>{canCurateMarket ? '前往社区交流审核上架' : '前往社区交流查看动态'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  }
                />
              ) : (
                filteredProjects.map((proj) => {
                  const projInquiries = projectInquiryLog[proj.id] || [];
                  const linkedPost = communityPosts.find((p) => p.linkedProjectId === proj.id);

                  return (
                    <article
                      key={proj.id}
                      className="py-5 space-y-3 hover:bg-slate-50/40 transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                proj.direction === 'published_by_me'
                                  ? 'text-emerald-700'
                                  : proj.status === 'claimed'
                                    ? 'text-slate-600'
                                    : 'text-blue-700'
                              }`}
                            >
                              <Rocket className="w-3 h-3" />
                              <span>
                                {proj.direction === 'published_by_me'
                                  ? '我发起的共创'
                                  : proj.status === 'claimed'
                                    ? '已立项协同'
                                    : '招募共创中'}
                              </span>
                            </span>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="text-indigo-700 font-semibold">已审核上架</span>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="text-slate-600 font-medium">{proj.publisher}</span>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="text-slate-400">{proj.postedAt}</span>
                            {projInquiries.length > 0 && (
                              <>
                                <span className="text-slate-300" aria-hidden="true">·</span>
                                <span className="text-emerald-700 font-semibold">
                                  已发送 {projInquiries.length} 条咨询
                                </span>
                              </>
                            )}
                            {canCurateMarket && onToggleFeatureProject && (
                              <>
                                <span className="text-slate-300" aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => onToggleFeatureProject(proj.id)}
                                  className="text-slate-500 hover:text-red-600 font-medium cursor-pointer transition-colors"
                                >
                                  下架移出
                                </button>
                              </>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 leading-snug">
                            {proj.title}
                          </h3>
                          <p className="text-xs text-slate-600 leading-relaxed">{proj.summary}</p>
                        </div>

                        <div className="text-left sm:text-right shrink-0">
                          <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                            ${proj.budgetUsd.toLocaleString('en-US')}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500 inline-flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" />
                            <span>{proj.durationDays} 天周期</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600 min-w-0">
                          <span className="text-slate-400">需求角色</span>
                          <span className="font-medium text-slate-700">
                            {proj.requiredRoles.join(' · ')}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-slate-500">
                            {proj.serviceModePref === 'any'
                              ? '纯 Agent / 人+Agent 皆可'
                              : SERVICE_MODE_LABELS[proj.serviceModePref]}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {(proj.direction === 'published_by_me' || proj.status === 'claimed') && (
                            <button
                              type="button"
                              onClick={() => onJumpToKanban(proj.linkedWorkspaceId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>进看板</span>
                            </button>
                          )}
                          {proj.direction !== 'published_by_me' && (
                            <button
                              type="button"
                              onClick={() => openProjectConsult(proj)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>咨询共创</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <PostEngagementBar
                        post={linkedPost}
                        onToggleLikePost={onToggleLikePost}
                        onToggleBookmarkPost={onToggleBookmarkPost}
                        onAddPostComment={onAddPostComment}
                      />
                    </article>
                  );
                })
              )}
            </div>
          ) : (
            <CommunityEventsPanel
              communityName={activeZone.name}
              events={filteredEvents}
              communityPosts={communityPosts}
              onToggleRegisterEvent={onToggleRegisterEvent}
              onToggleLikePost={onToggleLikePost}
              onToggleBookmarkPost={onToggleBookmarkPost}
              onAddPostComment={onAddPostComment}
              onOpenPublishEvent={onJumpToCommunityFeed}
              emptyDescription={
                canCurateMarket
                  ? `「${activeZone.name}」服务市场暂无已上架主题活动，可前往社区交流动态流中审核上架。`
                  : `「${activeZone.name}」服务市场当前筛选下暂无已上架的主题活动。`
              }
              emptyActionLabel={canCurateMarket ? '前往社区交流审核上架' : '前往社区交流查看动态'}
              canCurateMarket={canCurateMarket}
              onRemoveFromMarket={onToggleFeatureEvent}
            />
          )}
            </div>

            {rightRail}
          </div>
        </div>
      </div>

      {/* Modal: Project Consultation */}
      <ModalShell
        open={Boolean(activeConsultProject)}
        onClose={() => setConsultProjectId(null)}
        icon={<MessageCircle className="w-4 h-4 text-blue-600" />}
        title={activeConsultProject ? `咨询共创项目 · ${activeConsultProject.title}` : '项目咨询'}
        subtitle={
          activeConsultProject
            ? `发布方：${activeConsultProject.publisher} · 参考预算 $${activeConsultProject.budgetUsd.toLocaleString('en-US')} / ${activeConsultProject.durationDays} 天`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {activeConsultProject && (
          <div className="space-y-4">
            <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3 text-xs text-slate-600 space-y-1">
              <div className="font-semibold text-slate-800">需求摘要</div>
              <p className="leading-relaxed">{activeConsultProject.summary}</p>
              <div className="text-[11px] text-slate-500 pt-1">
                所需角色：{activeConsultProject.requiredRoles.join(' · ')}
              </div>
            </div>

            {(projectInquiryLog[activeConsultProject.id] || []).length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-slate-500">已发送咨询记录</div>
                {(projectInquiryLog[activeConsultProject.id] || []).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg bg-blue-50/70 border border-blue-200/70 px-3 py-2 text-xs text-slate-800 space-y-0.5"
                  >
                    <p>{item.content}</p>
                    <div className="text-[10px] text-slate-400">{item.timestamp} · 已同步至项目讨论</div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {QUICK_INQUIRY_TEMPLATES.map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => setConsultDraft(tpl)}
                  className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] text-slate-600 cursor-pointer text-left"
                >
                  {tpl.slice(0, 22)}...
                </button>
              ))}
            </div>

            <form onSubmit={handleSendProjectInquiry} className="space-y-2.5">
              <textarea
                rows={3}
                value={consultDraft}
                onChange={(e) => setConsultDraft(e.target.value)}
                placeholder="输入咨询内容、团队配置或报价建议..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConsultProjectId(null)}
                  className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  关闭
                </button>
                <button
                  type="submit"
                  disabled={!consultDraft.trim()}
                  className="inline-flex items-center gap-1.5 h-8 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>发送咨询</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </ModalShell>
    </div>
  );
}
