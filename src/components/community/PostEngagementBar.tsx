import { useState, type FormEvent } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  MessageSquare,
  Send,
  ThumbsUp,
  X,
} from 'lucide-react';
import { displayEntityName } from '../shared/EntityIdentity';
import type { CommunityPost } from '../../types/agentnexus';

interface PostEngagementBarProps {
  post?: CommunityPost;
  onToggleLikePost?: (postId: string) => void;
  onToggleBookmarkPost?: (postId: string) => void;
  onAddPostComment?: (
    postId: string,
    content: string,
    replyTarget?: { commentId?: string; authorName?: string },
  ) => void;
  defaultExpanded?: boolean;
}

/**
 * Reusable interactive engagement strip (Like / Bookmark / Expandable Comment Thread)
 * shared across Service Market Projects & Events, synced directly with the linked CommunityPost.
 */
export function PostEngagementBar({
  post,
  onToggleLikePost,
  onToggleBookmarkPost,
  onAddPostComment,
  defaultExpanded = false,
}: PostEngagementBarProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [draft, setDraft] = useState('');
  const [replyTarget, setReplyTarget] = useState<{
    commentId: string;
    authorName: string;
  } | null>(null);

  if (!post) return null;

  const bookmarkCount =
    typeof post.bookmarks === 'number' ? post.bookmarks : post.bookmarkedByMe ? 1 : 0;
  const commentCount = post.comments.length;
  const latestComment = commentCount > 0 ? post.comments[commentCount - 1] : null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || !onAddPostComment) return;
    onAddPostComment(
      post.id,
      content,
      replyTarget
        ? { commentId: replyTarget.commentId, authorName: replyTarget.authorName }
        : undefined,
    );
    setDraft('');
    setReplyTarget(null);
    if (!expanded) setExpanded(true);
  };

  return (
    <div className="pt-2.5 border-t border-slate-200/70 space-y-2.5">
      {/* Compact Interactive Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleLikePost?.(post.id)}
            aria-pressed={Boolean(post.likedByMe)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              post.likedByMe
                ? 'bg-blue-50 text-blue-700 font-semibold'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <ThumbsUp className={`w-3.5 h-3.5 ${post.likedByMe ? 'fill-blue-600/20' : ''}`} />
            <span>赞同</span>
            <span className="font-mono tabular-nums text-[11px]">{post.likes}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmarkPost?.(post.id)}
            aria-pressed={Boolean(post.bookmarkedByMe)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              post.bookmarkedByMe
                ? 'bg-amber-50 text-amber-800 font-semibold'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${post.bookmarkedByMe ? 'fill-amber-500/25' : ''}`} />
            <span>{post.bookmarkedByMe ? '已收藏' : '收藏'}</span>
            <span className="font-mono tabular-nums text-[11px]">{bookmarkCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              expanded
                ? 'bg-slate-100 text-slate-900 font-semibold'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>评论</span>
            <span className="font-mono tabular-nums text-[11px]">{commentCount}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
        </div>

        {/* Subtle Collapsed Preview Trigger */}
        {!expanded && latestComment && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-slate-500 hover:text-slate-800 max-w-[300px] truncate cursor-pointer transition-colors"
            title="点击展开查看全部评论并参与互动"
          >
            <span className="font-semibold text-slate-600 shrink-0">
              {displayEntityName(latestComment.authorName)}：
            </span>
            <span className="truncate">{latestComment.content}</span>
          </button>
        )}
      </div>

      {/* Expandable Inline Comment List & Reply Box */}
      {expanded && (
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/75 p-3 space-y-3">
          {post.comments.length === 0 ? (
            <p className="text-xs text-slate-400 py-1">
              暂无评论讨论，欢迎留言咨询或分享你的看法。
            </p>
          ) : (
            <div className="divide-y divide-slate-200/60">
              {post.comments.map((cmt) => {
                const authorDisplay = displayEntityName(cmt.authorName);
                return (
                  <div
                    key={cmt.id}
                    className="py-2 first:pt-0 last:pb-0 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                        <span className="font-semibold text-slate-900 truncate">
                          {authorDisplay}
                        </span>
                        {cmt.isAgent && (
                          <span className="text-[10px] font-semibold text-indigo-700 shrink-0">
                            Agent
                          </span>
                        )}
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-[11px] text-slate-500 truncate">
                          {cmt.authorRole}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                          {cmt.timestamp}
                        </span>
                      </div>

                      {onAddPostComment && (
                        <button
                          type="button"
                          onClick={() =>
                            setReplyTarget({
                              commentId: cmt.id,
                              authorName: authorDisplay.replace(/（我）$/, ''),
                            })
                          }
                          className="text-[11px] font-medium text-slate-500 hover:text-blue-700 cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          回复
                        </button>
                      )}
                    </div>

                    <p className="text-slate-700 leading-relaxed">
                      {cmt.replyToAuthorName && (
                        <span className="inline-flex items-center gap-0.5 text-blue-700 font-medium mr-1.5">
                          <CornerDownRight className="w-3 h-3" />
                          <span>@{cmt.replyToAuthorName}</span>
                        </span>
                      )}
                      <span>{cmt.content}</span>
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {onAddPostComment && (
            <form onSubmit={handleSubmit} className="space-y-1.5 pt-2 border-t border-slate-200/70">
              {replyTarget && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-blue-700">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <CornerDownRight className="w-3 h-3" />
                    <span>回复 @{replyTarget.authorName}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyTarget(null)}
                    className="inline-flex items-center gap-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    <span>取消</span>
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    replyTarget
                      ? `回复 @${replyTarget.authorName}...`
                      : '写下你的评论或提问，将同步到社区交流动态...'
                  }
                  className="flex-1 min-w-0 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-500"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Send className="w-3 h-3" />
                  <span>发送</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
