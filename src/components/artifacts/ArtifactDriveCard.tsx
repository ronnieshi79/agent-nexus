import { useEffect, useRef, useState } from 'react';
import {
  Code2,
  Copy,
  FileCode2,
  FileText,
  MessageSquare,
  MoreVertical,
  Palette,
  Presentation,
  Share2,
  Star,
  Trash2,
} from 'lucide-react';
import type { ArtifactKind, ProjectArtifact } from '../../types/agentnexus';

const KIND_ICON_META: Record<
  ArtifactKind,
  { icon: typeof FileText; colorCls: string; label: string }
> = {
  prd: { icon: FileText, colorCls: 'text-sky-600', label: '文档' },
  solution: { icon: MessageSquare, colorCls: 'text-blue-600', label: '方案' },
  ppt: { icon: Presentation, colorCls: 'text-orange-600', label: '演示稿' },
  design: { icon: Palette, colorCls: 'text-violet-600', label: '设计' },
  architecture: { icon: Code2, colorCls: 'text-teal-600', label: '架构' },
  code_test: { icon: FileCode2, colorCls: 'text-emerald-600', label: '代码' },
};

interface ArtifactDriveCardProps {
  artifact: ProjectArtifact;
  projectName?: string;
  onOpenPreview: (artifactId: string) => void;
  onToggleStar: (artifactId: string) => void;
  onCopyContent: (artifact: ProjectArtifact) => void;
  onDelete: (artifactId: string) => void;
}

/**
 * Pure content-only visual thumbnail (Google Drive style: no floating pills, no nested mini-badges).
 */
function ArtifactPreviewSurface({ artifact }: { artifact: ProjectArtifact }) {
  if (artifact.kind === 'ppt') {
    const firstSlide = artifact.slides?.[0];
    const slideCount = artifact.slides?.length || 1;
    return (
      <div className="h-32 rounded-lg bg-white border border-slate-200/75 p-3 flex flex-col justify-between overflow-hidden relative">
        <div className="space-y-1.5">
          <div className="w-8 h-1 rounded-full bg-orange-400/80" />
          <div className="text-[11px] font-bold text-slate-800 leading-snug line-clamp-2">
            {firstSlide?.heading || artifact.title}
          </div>
          {firstSlide?.bullets && firstSlide.bullets.length > 0 ? (
            <ul className="space-y-0.5 text-[10px] text-slate-500 leading-snug">
              {firstSlide.bullets.slice(0, 2).map((b, idx) => (
                <li key={idx} className="truncate">
                  · {b}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[10px] text-slate-500 line-clamp-2 leading-snug">
              {artifact.summary}
            </p>
          )}
        </div>
        <div className="text-right text-[10px] font-mono tabular-nums text-slate-400">
          1 / {slideCount}
        </div>
      </div>
    );
  }

  if (artifact.kind === 'design') {
    const palette = artifact.designSpec?.palette || ['#0f172a', '#2563eb', '#8b5cf6', '#e2e8f0'];
    return (
      <div className="h-32 rounded-lg bg-white border border-slate-200/75 overflow-hidden flex flex-col">
        <div className="flex-1 flex">
          {palette.slice(0, 5).map((hex, i) => (
            <div
              key={`${hex}-${i}`}
              className="flex-1 h-full"
              style={{ backgroundColor: hex }}
              title={hex}
            />
          ))}
        </div>
        <div className="px-3 py-2 bg-white border-t border-slate-100 flex items-center justify-between gap-2 text-[10px] text-slate-500">
          <span className="truncate">
            {(artifact.designSpec?.components || [artifact.summary]).slice(0, 3).join(' · ')}
          </span>
        </div>
      </div>
    );
  }

  if (artifact.kind === 'code_test' || artifact.kind === 'architecture') {
    return (
      <div className="h-32 rounded-lg bg-slate-900 border border-slate-800/80 p-3 overflow-hidden">
        <pre className="text-[10px] leading-relaxed font-mono text-slate-300/95 line-clamp-6 whitespace-pre-wrap overflow-hidden">
          {artifact.content}
        </pre>
      </div>
    );
  }

  // Docs (PRD / Solution) — crisp paper document sheet preview
  const previewText = artifact.content?.trim() || artifact.summary;
  return (
    <div className="h-32 rounded-lg bg-white border border-slate-200/75 px-3.5 py-3 overflow-hidden space-y-1.5">
      <div className="text-[11px] font-semibold text-slate-800 truncate">{artifact.title}</div>
      <p className="text-[10.5px] text-slate-500 leading-relaxed line-clamp-4 whitespace-pre-line">
        {previewText}
      </p>
    </div>
  );
}

/**
 * Google Drive inspired minimalist Artifact card:
 * 1. Top single line: semantic file icon + 1-line title + star / overflow menu
 * 2. Center pure content preview canvas (zero pill badges or nested frames)
 * 3. Bottom single quiet line: project/author · updatedAt
 */
export function ArtifactDriveCard({
  artifact,
  projectName,
  onOpenPreview,
  onToggleStar,
  onCopyContent,
  onDelete,
}: ArtifactDriveCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [menuOpen]);

  const iconMeta = KIND_ICON_META[artifact.kind] || KIND_ICON_META.prd;
  const KindIcon = iconMeta.icon;
  const ownerOrProject =
    artifact.ownership === 'shared' && artifact.sharedByName
      ? `来自 ${artifact.sharedByName}`
      : projectName || artifact.authorName;

  return (
    <article
      onClick={() => onOpenPreview(artifact.id)}
      className="group relative bg-slate-50/75 hover:bg-slate-100/80 rounded-xl border border-slate-200/80 hover:border-slate-300/90 p-2.5 flex flex-col gap-2 cursor-pointer transition-colors"
    >
      {/* Top Bar: Icon + Title + Minimal Actions */}
      <div className="flex items-center justify-between gap-1.5 px-0.5 min-w-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <KindIcon className={`w-4 h-4 shrink-0 ${iconMeta.colorCls}`} />
          <h3 className="text-[13px] font-semibold text-slate-800 group-hover:text-slate-950 truncate">
            {artifact.title}
          </h3>
        </div>

        <div
          ref={menuRef}
          className="relative flex items-center gap-0.5 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onToggleStar(artifact.id)}
            title={artifact.starred ? '取消标星' : '标星收藏'}
            aria-label={artifact.starred ? '取消标星' : '标星收藏'}
            className={`w-6 h-6 rounded-md inline-flex items-center justify-center transition-all cursor-pointer ${
              artifact.starred
                ? 'text-amber-500 hover:bg-amber-50'
                : 'text-slate-400 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-amber-500 hover:bg-white'
            }`}
          >
            <Star className="w-3.5 h-3.5" fill={artifact.starred ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="更多操作"
            aria-expanded={menuOpen}
            className={`w-6 h-6 rounded-md inline-flex items-center justify-center transition-colors cursor-pointer ${
              menuOpen
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-400 hover:text-slate-800 hover:bg-white'
            }`}
          >
            <MoreVertical className="w-3.5 h-3.5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 w-36 rounded-xl border border-slate-200 bg-white shadow-lg p-1 z-30 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenPreview(artifact.id);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left text-slate-700 hover:bg-slate-100 flex items-center gap-2 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-blue-600" />
                <span>预览与分享</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCopyContent(artifact);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left text-slate-700 hover:bg-slate-100 flex items-center gap-2 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                <span>复制内容</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onToggleStar(artifact.id);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left text-slate-700 hover:bg-slate-100 flex items-center gap-2 cursor-pointer"
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    artifact.starred ? 'text-amber-500' : 'text-slate-400'
                  }`}
                  fill={artifact.starred ? 'currentColor' : 'none'}
                />
                <span>{artifact.starred ? '取消标星' : '标星收藏'}</span>
              </button>
              <div className="my-1 border-t border-slate-100" />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(artifact.id);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-left text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>删除</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Pure Content Preview Canvas */}
      <ArtifactPreviewSurface artifact={artifact} />

      {/* Quiet Single-Line Metadata Footer */}
      <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-slate-500">
        <span className="truncate">{ownerOrProject}</span>
        <span className="font-mono tabular-nums text-slate-400 shrink-0">{artifact.updatedAt}</span>
      </div>
    </article>
  );
}
