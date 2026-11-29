import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  CornerDownRight,
  MessageSquare,
  Reply,
  Send,
} from 'lucide-react';
import type {
  CommunityComment,
  CommunityPost,
  CommunityPostType,
  ExpertAgent,
} from '../../types/agentnexus';
import { AgentMark, EntityAvatar, displayEntityName } from '../shared/EntityIdentity';

export type MyCommentsFilter = 'all' | 'replies_to_me' | 'sent_by_me';

export interface CommentInteractionItem {
  id: string;
  kind: 'reply_to_my_comment' | 'comment_on_my_post' | 'my_comment';
  post: CommunityPost;
  comment: CommunityComment;
  parentComment?: CommunityComment;
}

const POST_TYPE_LABELS: Record<CommunityPostType, string> = {
  discussion: '分享讨论',
  project: '项目共创',
  event: '主题活动',
  skill_share: 'Skill 分享',
  agn_recommend: '专家 Agent',
  announcement: '社区公告',
};

export function isCommunityCurrentUser(name: string): boolean {
  const clean = displayEntityName(name).replace(/（我）$/, '').trim();
  return clean === '林致远' || clean === '我';
}

export function isCommentByCurrentUser(cmt: CommunityComment): boolean {
  return Boolean(cmt.isCurrentUser || isCommunityCurrentUser(cmt.authorName));
}

/**
 * Extracts all comment interactions relevant to the current user from a community's posts:
 * 1) Direct replies to the user's comments
 * 2) Other members' comments on posts published by the user
 * 3) Comments and replies authored by the user
 */
export function collectMyCommentInteractions(posts: CommunityPost[]): CommentInteractionItem[] {
  const items: CommentInteractionItem[] = [];

  posts.forEach((post) => {
    const isMyPost =
      post.authorEntityType !== 'agent' && isCommunityCurrentUser(post.authorName);
    const commentById = new Map<string, CommunityComment>();
    post.comments.forEach((c) => commentById.set(c.id, c));

    // Walk newest comments first within each post
    for (let i = post.comments.length - 1; i >= 0; i -= 1) {
      const cmt = post.comments[i];
      const byMe = isCommentByCurrentUser(cmt);
      const parentComment = cmt.replyToCommentId
        ? commentById.get(cmt.replyToCommentId)
        : undefined;
      const repliesToMe =
        !byMe &&
        ((cmt.replyToAuthorName && isCommunityCurrentUser(cmt.replyToAuthorName)) ||
          (parentComment && isCommentByCurrentUser(parentComment)));

      if (repliesToMe) {
        items.push({
          id: `${post.id}__${cmt.id}`,
          kind: 'reply_to_my_comment',
          post,
          comment: cmt,
          parentComment,
        });
      } else if (byMe) {
        items.push({
          id: `${post.id}__${cmt.id}`,
          kind: 'my_comment',
          post,
          comment: cmt,
          parentComment,
        });
      } else if (isMyPost) {
        items.push({
          id: `${post.id}__${cmt.id}`,
          kind: 'comment_on_my_post',
          post,
          comment: cmt,
          parentComment,
        });
      }
    }
  });

  // Prioritize incoming replies & comments on my posts first when timestamps are relative
  return items.sort((a, b) => {
    const rank = (k: CommentInteractionItem['kind']) =>
      k === 'reply_to_my_comment' ? 0 : k === 'comment_on_my_post' ? 1 : 2;
    return rank(a.kind) - rank(b.kind);
  });
}

interface MyCommentsPanelProps {
  communityName: string;
  zonePosts: CommunityPost[];
  allAgents: ExpertAgent[];
  filter: MyCommentsFilter;
  searchKeyword: string;
  onAddPostComment: (
    postId: string,
    content: string,
    replyTarget?: { commentId?: string; authorName?: string },
  ) => void;
  onJumpToPost: (postId: string) => void;
}

/**
 * Dedicated perspective view for 「我的评论」:
 * Surfaces incoming replies, comments on my posts, and comments I sent,
 * with inline @reply composition, thread context preview, and one-click jump to the original post.
 */
export function MyCommentsPanel({
  communityName,
  zonePosts,
  allAgents,
  filter,
  searchKeyword,
  onAddPostComment,
  onJumpToPost,
}: MyCommentsPanelProps) {
  const [activeReplyKey, setActiveReplyKey] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [expandedThreadKeys, setExpandedThreadKeys] = useState<Record<string, boolean>>({});

  const allInteractions = useMemo(
    () => collectMyCommentInteractions(zonePosts),
    [zonePosts],
  );

  const filteredInteractions = useMemo(() => {
    const q = searchKeyword.trim().toLowerCase();
    return allInteractions.filter((item) => {
      if (filter === 'replies_to_me' && item.kind === 'my_comment') return false;
      if (filter === 'sent_by_me' && item.kind !== 'my_comment') return false;
      if (!q) return true;
      const haystack = [
        item.comment.content,
        item.comment.authorName,
        item.comment.replyToAuthorName || '',
        item.post.title,
        item.post.authorName,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allInteractions, filter, searchKeyword]);

  const handleSubmitReply = (item: CommentInteractionItem, e: FormEvent) => {
    e.preventDefault();
    const text = (replyDrafts[item.id] || '').trim();
    if (!text) return;

    const targetAuthor = isCommentByCurrentUser(item.comment)
      ? item.comment.replyToAuthorName || displayEntityName(item.post.authorName)
      : displayEntityName(item.comment.authorName).replace(/（我）$/, '').trim();

    onAddPostComment(item.post.id, text, {
      commentId: item.comment.id,
      authorName: targetAuthor,
    });
    setReplyDrafts((prev) => ({ ...prev, [item.id]: '' }));
    setActiveReplyKey(null);
    setExpandedThreadKeys((prev) => ({ ...prev, [item.id]: true }));
  };

  if (filteredInteractions.length === 0) {
    return (
      <div className="border-t border-b border-slate-200/80 py-14 px-6 text-center space-y-2.5">
        <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 inline-flex items-center justify-center mx-auto">
          <MessageSquare className="w-5 h-5" />
        </div>
        <p className="text-sm font-bold text-slate-900">
          {filter === 'replies_to_me'
            ? '暂无收到的新回复'
            : filter === 'sent_by_me'
              ? '你还没有发表过评论'
              : `「${communityName}」暂无评论互动记录`}
        </p>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          你在社区动态中的发言、他人对你评论的回复，以及别人对你发布动态的评论，都会集中整理在这里方便追踪与回应。
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-200/80 border-t border-b border-slate-200/80">
      {filteredInteractions.map((item) => {
        const { post, comment, parentComment, kind } = item;
        const cleanAuthor = displayEntityName(comment.authorName);
        const cmtAgent = comment.isAgent
          ? allAgents.find(
              (a) =>
                a.handle === comment.authorHandle ||
                displayEntityName(a.handle) === cleanAuthor,
            )
          : undefined;
        const isReplying = activeReplyKey === item.id;
        const isThreadOpen = Boolean(expandedThreadKeys[item.id]);
        const postTypeLabel = POST_TYPE_LABELS[post.type] || '社区动态';

        const relationText =
          kind === 'reply_to_my_comment'
            ? '回复了你的评论'
            : kind === 'comment_on_my_post'
              ? '评论了你的动态'
              : comment.replyToAuthorName
                ? `我回复了 @${displayEntityName(comment.replyToAuthorName)}`
                : '我评论了动态';

        const relationCls =
          kind === 'reply_to_my_comment'
            ? 'text-blue-700 font-semibold'
            : kind === 'comment_on_my_post'
              ? 'text-emerald-700 font-semibold'
              : 'text-slate-500 font-medium';

        const replyPlaceholder = isCommentByCurrentUser(comment)
          ? `补充一条新回复到「${post.title.slice(0, 16)}...」`
          : `回复 @${cleanAuthor.replace(/（我）$/, '')}...`;

        return (
          <article key={item.id} className="py-4 space-y-2.5">
            {/* Header: Actor + Interaction Semantics + Timestamp */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <EntityAvatar
                  kind={comment.isAgent ? 'agent' : 'human'}
                  code={cleanAuthor.slice(0, 2)}
                  accent={
                    kind === 'my_comment'
                      ? '#0284c7'
                      : comment.isAgent
                        ? '#4f46e5'
                        : '#334155'
                  }
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                    <span className="font-bold text-slate-900">{cleanAuthor}</span>
                    {comment.isAgent && (
                      <AgentMark runtime={cmtAgent?.runtimeAgent || 'Agent'} />
                    )}
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className={`text-[11px] ${relationCls}`}>{relationText}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {comment.timestamp}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {comment.authorRole}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onJumpToPost(post.id)}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <span>查看原帖</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            {/* Primary Comment Body */}
            <div className="pl-9 space-y-2">
              <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                {comment.replyToAuthorName && (
                  <span className="text-blue-700 font-semibold mr-1">
                    @{displayEntityName(comment.replyToAuthorName)}
                  </span>
                )}
                {comment.content}
              </p>

              {/* Quoted Parent Comment if this is a direct reply */}
              {parentComment && (
                <div className="flex items-start gap-1.5 text-[11px] text-slate-500 bg-slate-50/80 rounded-md px-2.5 py-1.5 border border-slate-200/70">
                  <CornerDownRight className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 line-clamp-2">
                    <span className="font-semibold text-slate-700 mr-1">
                      {displayEntityName(parentComment.authorName)}：
                    </span>
                    <span>{parentComment.content}</span>
                  </div>
                </div>
              )}

              {/* Compact Original Post Context Strip */}
              <button
                type="button"
                onClick={() => onJumpToPost(post.id)}
                className="w-full text-left rounded-lg bg-[#FAFAFA] hover:bg-slate-50 border border-slate-200/80 px-3 py-2 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-700">{postTypeLabel}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span>{displayEntityName(post.authorName)}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{post.createdAt}</span>
                </div>
                <div className="text-xs font-semibold text-slate-900 group-hover:text-blue-700 truncate mt-0.5 transition-colors">
                  {post.title}
                </div>
              </button>

              {/* Action Row: Quick Reply + Expand Full Thread */}
              <div className="pt-0.5 flex flex-wrap items-center gap-4 text-[11px]">
                <button
                  type="button"
                  onClick={() => setActiveReplyKey(isReplying ? null : item.id)}
                  className={`inline-flex items-center gap-1 font-semibold cursor-pointer transition-colors ${
                    isReplying
                      ? 'text-blue-700'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Reply className="w-3.5 h-3.5" />
                  <span>{isReplying ? '收起回复框' : '回复'}</span>
                </button>

                {post.comments.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedThreadKeys((prev) => ({
                        ...prev,
                        [item.id]: !prev[item.id],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 font-medium cursor-pointer transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span className="font-mono tabular-nums">
                      {isThreadOpen
                        ? '收起上下文对话'
                        : `查看全部 ${post.comments.length} 条讨论`}
                    </span>
                  </button>
                )}

                <span className="text-slate-400 font-mono tabular-nums">
                  原帖 {post.likes} 赞同 · {post.bookmarks ?? 0} 收藏
                </span>
              </div>

              {/* Inline Reply Composer */}
              {isReplying && (
                <form
                  onSubmit={(e) => handleSubmitReply(item, e)}
                  className="pt-1 flex items-center gap-2"
                >
                  <input
                    type="text"
                    autoFocus
                    value={replyDrafts[item.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({
                        ...prev,
                        [item.id]: e.target.value,
                      }))
                    }
                    placeholder={replyPlaceholder}
                    className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  <button
                    type="submit"
                    disabled={!(replyDrafts[item.id] || '').trim()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3 h-3" />
                    <span>发送</span>
                  </button>
                </form>
              )}

              {/* Optional Expanded Thread Context */}
              {isThreadOpen && (
                <div className="pt-2 space-y-1.5 border-t border-slate-100">
                  {post.comments.map((threadCmt) => {
                    const isSelf = isCommentByCurrentUser(threadCmt);
                    const isHighlighted = threadCmt.id === comment.id;
                    return (
                      <div
                        key={threadCmt.id}
                        className={`rounded-lg px-3 py-2 text-xs space-y-0.5 ${
                          isHighlighted
                            ? 'bg-blue-50/70 border border-blue-200/70'
                            : 'bg-slate-50 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-slate-800">
                            {displayEntityName(threadCmt.authorName)}
                            {isSelf && !threadCmt.authorName.includes('（我）') ? '（我）' : ''}
                          </span>
                          <span className="text-slate-400 font-mono tabular-nums">
                            {threadCmt.timestamp}
                          </span>
                        </div>
                        <p className="text-slate-700 leading-relaxed">
                          {threadCmt.replyToAuthorName && (
                            <span className="text-blue-700 font-semibold mr-1">
                              @{displayEntityName(threadCmt.replyToAuthorName)}
                            </span>
                          )}
                          {threadCmt.content}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
