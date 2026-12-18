import { Check, Copy, Download, Share2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UITranslations } from '../types/encyclopedia';

export interface ShareCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  tldr: string;
  proofExcerpt: string;
  references: string[];
  categoryLabel: string;
  t: UITranslations;
  dir?: 'rtl' | 'ltr';
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  // If truncated before consuming all words, append ellipsis neatly to final line
  const consumedWords = lines.join(' ').split(' ').filter(Boolean).length;
  if (consumedWords < words.length && lines.length > 0) {
    lines[lines.length - 1] = `${lines[lines.length - 1].replace(/[.,،؛:!?]+$/, '')}…`;
  }

  return lines;
}

export function ShareCardModal({
  isOpen,
  onClose,
  title,
  tldr,
  proofExcerpt,
  references,
  categoryLabel,
  t,
  dir: explicitDir,
}: ShareCardModalProps) {
  const [copiedText, setCopiedText] = useState(false);
  const [downloadedPng, setDownloadedPng] = useState(false);

  const resolvedDir: 'rtl' | 'ltr' =
    explicitDir ??
    (typeof document !== 'undefined' && document.documentElement.dir === 'ltr' ? 'ltr' : 'rtl');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const formattedShareText = [
    `📖 ${t.brandName} — ${categoryLabel}`,
    `❓ ${title}`,
    '',
    `✅ ${t.tldrLabel}:`,
    tldr,
    ...(proofExcerpt.trim()
      ? ['', `📜 ${t.shareCardKeyProofLabel}:`, proofExcerpt.trim()]
      : []),
    ...(references.length > 0
      ? ['', `📚 ${t.referencesLabel}: ${references.slice(0, 3).join(' · ')}`]
      : []),
  ].join('\n');

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(formattedShareText);
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    const width = 1200;
    const height = 800;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isRtl = resolvedDir === 'rtl';
    ctx.direction = resolvedDir;
    ctx.textAlign = isRtl ? 'right' : 'left';
    ctx.textBaseline = 'top';

    const padX = 72;
    const contentWidth = width - padX * 2;
    const anchorX = isRtl ? width - padX : padX;
    const fontSerif = '"Amiri", "Noto Naskh Arabic", Georgia, serif';
    const fontSans = '"IBM Plex Sans Arabic", "Inter", system-ui, sans-serif';

    // 1. Warm Archival Paper Canvas Background
    ctx.fillStyle = '#F8F6F1';
    ctx.fillRect(0, 0, width, height);

    // Subtle double editorial frame
    ctx.strokeStyle = '#E3DDD1';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, width - 56, height - 56);

    ctx.strokeStyle = '#9A6616';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, 42);
    ctx.lineTo(width - padX, 42);
    ctx.stroke();

    // 2. Kicker Header (Brand · Category)
    ctx.fillStyle = '#9A6616';
    ctx.font = `700 22px ${fontSans}`;
    ctx.fillText(`${t.brandName} · ${categoryLabel}`, anchorX, 66);

    // 3. Question Title
    ctx.fillStyle = '#0D414F';
    ctx.font = `700 36px ${fontSerif}`;
    const titleLines = wrapCanvasLines(ctx, title, contentWidth, 3);
    let y = 112;
    for (const line of titleLines) {
      ctx.fillText(line, anchorX, y);
      y += 48;
    }

    // Divider hairline
    y += 12;
    ctx.strokeStyle = '#E3DDD1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();
    y += 24;

    // 4. TL;DR Box
    ctx.font = `500 24px ${fontSans}`;
    const tldrLines = wrapCanvasLines(ctx, tldr, contentWidth - 48, 5);
    const tldrBoxHeight = 52 + tldrLines.length * 36 + 18;
    ctx.fillStyle = '#F1ECE1';
    ctx.fillRect(padX, y, contentWidth, tldrBoxHeight);
    ctx.strokeStyle = '#D8D0C1';
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, y, contentWidth, tldrBoxHeight);

    const innerAnchorX = isRtl ? width - padX - 24 : padX + 24;
    ctx.fillStyle = '#0D414F';
    ctx.font = `700 20px ${fontSans}`;
    ctx.fillText(t.tldrLabel, innerAnchorX, y + 18);

    ctx.fillStyle = '#0F1F24';
    ctx.font = `500 23px ${fontSans}`;
    let ty = y + 50;
    for (const line of tldrLines) {
      ctx.fillText(line, innerAnchorX, ty);
      ty += 34;
    }
    y += tldrBoxHeight + 22;

    // 5. Key Proof Excerpt
    if (proofExcerpt.trim() && y < height - 170) {
      ctx.fillStyle = '#9A6616';
      ctx.font = `700 20px ${fontSans}`;
      ctx.fillText(t.shareCardKeyProofLabel, anchorX, y);
      y += 32;

      ctx.fillStyle = '#0D414F';
      ctx.font = `400 24px ${fontSerif}`;
      const proofLines = wrapCanvasLines(ctx, proofExcerpt, contentWidth, 3);
      for (const line of proofLines) {
        if (y > height - 110) break;
        ctx.fillText(line, anchorX, y);
        y += 34;
      }
    }

    // 6. Footer Bar (Verified References + Attribution)
    const footerY = height - 88;
    ctx.strokeStyle = '#E3DDD1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, footerY - 12);
    ctx.lineTo(width - padX, footerY - 12);
    ctx.stroke();

    const refSummary =
      references.length > 0
        ? `${t.referencesLabel}: ${references.slice(0, 2).join(' · ')}`
        : t.branchTitle;
    ctx.fillStyle = '#4B5E63';
    ctx.font = `600 18px ${fontSans}`;
    const refLines = wrapCanvasLines(ctx, refSummary, contentWidth, 2);
    refLines.forEach((line, i) => {
      ctx.fillText(line, anchorX, footerY + i * 24);
    });

    // Trigger file download cleanly
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `alzahid-card-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setDownloadedPng(true);
    window.setTimeout(() => setDownloadedPng(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={t.shareCardTitle}
    >
      <div
        dir={resolvedDir}
        className="w-full max-w-2xl rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-[#0F1F24] dark:text-[#F2EDE2] shadow-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Share2 className="h-4 w-4 text-[#9A6616] dark:text-[#E5B254] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-editorial text-base sm:text-lg font-bold text-[#0D414F] dark:text-[#F2EDE2] truncate">
                {t.shareCardTitle}
              </h2>
              <p className="text-[11px] text-[#4B5E63] dark:text-[#A4B7BD] truncate">
                {t.shareCardSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.shareCardClose}
            className="p-2 rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2] cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Card Preview */}
        <div className="p-5 sm:p-6 max-h-[70vh] overflow-y-auto space-y-4">
          <div className="rounded-lg border-2 border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-5 sm:p-6 space-y-4">
            <div className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-3 space-y-1.5">
              <p className="text-xs font-bold text-[#9A6616] dark:text-[#E5B254]">
                {t.brandName} · {categoryLabel}
              </p>
              <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#0D414F] dark:text-[#F2EDE2] leading-snug">
                {title}
              </h3>
            </div>

            <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F1ECE1]/70 dark:bg-[#13262E] p-4 space-y-1.5">
              <p className="text-xs font-bold text-[#0D414F] dark:text-[#E5B254]">
                {t.tldrLabel}
              </p>
              <p className="text-xs sm:text-sm leading-relaxed text-[#0F1F24] dark:text-[#F2EDE2]">
                {tldr}
              </p>
            </div>

            {proofExcerpt.trim() && (
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#9A6616] dark:text-[#E5B254]">
                  {t.shareCardKeyProofLabel}
                </p>
                <p className="font-editorial text-sm sm:text-base leading-loose text-[#0D414F] dark:text-[#F2EDE2]/95 line-clamp-4">
                  {proofExcerpt}
                </p>
              </div>
            )}

            {references.length > 0 && (
              <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] text-[11px] text-[#4B5E63] dark:text-[#A4B7BD]">
                <span className="font-semibold text-[#0F1F24] dark:text-[#F2EDE2]">
                  {t.referencesLabel}:{' '}
                </span>
                {references.slice(0, 3).join(' · ')}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 min-h-[38px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs font-semibold text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2] cursor-pointer"
          >
            {t.shareCardClose}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
            >
              {copiedText ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0D414F] dark:text-[#E5B254]" />
                  <span>{t.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>{t.shareCardCopyText}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-md text-xs font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] transition-colors cursor-pointer"
            >
              {downloadedPng ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>{t.copied}</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.shareCardDownloadPng}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
