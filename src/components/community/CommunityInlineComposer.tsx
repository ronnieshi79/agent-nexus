import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  Blocks,
  CalendarDays,
  Hash,
  Heading2,
  Megaphone,
  Pin,
  Rocket,
  Sparkles,
} from 'lucide-react';
import type { CommunityPostType } from '../../types/agentnexus';

interface CommunityInlineComposerProps {
  communityName: string;
  canManagePrincipal: boolean;
  onPublishQuickPost: (input: {
    title: string;
    content: string;
    tags?: string[];
    pinned?: boolean;
  }) => void;
  onOpenStructuredComposer: (mode: CommunityPostType, draftText?: string) => void;
}

function extractInlineTags(text: string): string[] {
  const matches = new Set<string>();
  const hashBlockRegex = /#([^#\s]{1,20})#/g;
  let m: RegExpExecArray | null;
  while ((m = hashBlockRegex.exec(text)) !== null) {
    if (m[1]) matches.add(m[1].trim());
  }
  if (matches.size === 0) {
    const simpleHashRegex = /(?:^|\s)#([^\s#]{1,18})/g;
    while ((m = simpleHashRegex.exec(text)) !== null) {
      if (m[1]) matches.add(m[1].trim());
    }
  }
  return Array.from(matches).slice(0, 4);
}

function deriveQuickTitle(rawTitle: string, rawContent: string): string {
  const explicit = rawTitle.trim();
  if (explicit) return explicit;
  const firstLine = rawContent
    .split(/\n+/)
    .map((line) => line.replace(/#([^#\s]{1,20})#/g, '$1').trim())
    .find(Boolean);
  if (!firstLine) return '社区动态分享';
  return firstLine.length > 34 ? `${firstLine.slice(0, 34)}…` : firstLine;
}

export function CommunityInlineComposer({
  communityName,
  canManagePrincipal,
  onPublishQuickPost,
  onOpenStructuredComposer,
}: CommunityInlineComposerProps) {
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [showTitleInput, setShowTitleInput] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinPost, setPinPost] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const canSubmit = Boolean(content.trim() || title.trim());

  const submitQuickPost = () => {
    if (!canSubmit) return;
    const cleanBody = content.trim() || title.trim();
    const derivedTitle = deriveQuickTitle(title, cleanBody);
    const extractedTags = extractInlineTags(`${title} ${cleanBody}`);

    onPublishQuickPost({
      title: derivedTitle,
      content: cleanBody,
      tags: extractedTags.length > 0 ? extractedTags : undefined,
      pinned: canManagePrincipal && pinPost,
    });

    setContent('');
    setTitle('');
    setShowTitleInput(false);
    setPinPost(false);
    setFocused(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitQuickPost();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      submitQuickPost();
    }
  };

  const handleInsertHashtag = () => {
    const next = content.trim().length > 0 ? `${content.trimEnd()} #话题# ` : '#话题# ';
    setContent(next);
    setFocused(true);
    window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const start = next.lastIndexOf('#话题#') + 1;
      el.setSelectionRange(start, start + 2);
    });
  };

  const structuredTriggers: {
    mode: CommunityPostType;
    label: string;
    icon: typeof Rocket;
    iconCls: string;
  }[] = [
    { mode: 'project', label: '项目', icon: Rocket, iconCls: 'text-blue-600' },
    { mode: 'event', label: '活动', icon: CalendarDays, iconCls: 'text-violet-600' },
    { mode: 'skill_share', label: 'Skill', icon: Blocks, iconCls: 'text-amber-600' },
    { mode: 'agn_recommend', label: 'Agent', icon: Sparkles, iconCls: 'text-indigo-600' },
    { mode: 'announcement', label: '公告', icon: Megaphone, iconCls: 'text-slate-500' },
  ];

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-xl border transition-colors px-3.5 pt-3 pb-2.5 ${
        focused || canSubmit
          ? 'border-slate-300 bg-white'
          : 'border-slate-200/90 bg-slate-50/55 hover:border-slate-300/80'
      }`}
    >
      {showTitleInput && (
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="可选标题（留空将自动提取首句）"
          className="w-full bg-transparent border-b border-slate-200/80 pb-1.5 mb-2 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
        />
      )}

      <textarea
        ref={textareaRef}
        rows={focused || content.length > 60 ? 3 : 2}
        value={content}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          if (!content.trim() && !title.trim()) {
            setFocused(false);
          }
        }}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={`在「${communityName}」分享观点、实战复盘，或直接发起讨论...`}
        className="w-full bg-transparent text-[13px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none resize-none"
      />

      <div className="mt-2 pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-0.5 flex-wrap">
          {structuredTriggers.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.mode}
                type="button"
                onClick={() => onOpenStructuredComposer(item.mode, content.trim() || undefined)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-100/90 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${item.iconCls}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleInsertHashtag}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100/90 cursor-pointer transition-colors whitespace-nowrap"
            title="插入话题标签"
          >
            <Hash className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            <span>话题</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 ml-auto shrink-0">
          <button
            type="button"
            onClick={() => setShowTitleInput((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
              showTitleInput
                ? 'bg-slate-100 text-slate-900'
                : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100/70'
            }`}
            title={showTitleInput ? '收起标题栏' : '添加可选标题'}
          >
            <Heading2 className="w-3.5 h-3.5 shrink-0" />
            <span>标题</span>
          </button>

          {canManagePrincipal && (
            <button
              type="button"
              onClick={() => setPinPost((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                pinPost
                  ? 'bg-amber-50 text-amber-800'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100/70'
              }`}
              title="主理置顶此条动态"
            >
              <Pin className="w-3 h-3 shrink-0" />
              <span>置顶</span>
            </button>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="h-7 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            发布
          </button>
        </div>
      </div>
    </form>
  );
}
