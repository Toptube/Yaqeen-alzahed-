import { Bookmark, Check, ChevronDown, Copy, Link2, MessageCircleHeart, Share2 } from 'lucide-react';
import { useState } from 'react';
import type { DoubtEntry, LanguageCode, UITranslations } from '../types/encyclopedia';
import { AudioReadButton } from './AudioReadButton';
import { ShareCardModal } from './ShareCardModal';

interface QuestionAccordionProps {
  entry: DoubtEntry;
  index: number;
  isOpen: boolean;
  isBookmarked: boolean;
  showCategoryKicker?: boolean;
  t: UITranslations;
  lang?: LanguageCode;
  onToggle: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onAskRafeeqy?: (questionText: string) => void;
}

export function QuestionAccordion({
  entry,
  index,
  isOpen,
  isBookmarked,
  showCategoryKicker = false,
  t,
  lang,
  onToggle,
  onToggleBookmark,
  onAskRafeeqy,
}: QuestionAccordionProps) {
  const [copiedAnswer, setCopiedAnswer] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const effectiveLang: LanguageCode =
    lang ??
    ((typeof document !== 'undefined' ? (document.documentElement.lang as LanguageCode) : undefined) ||
      'ar');
  const formattedNum = String(index + 1).padStart(2, '0');

  const handleCopyAnswer = async () => {
    const text = [
      entry.question_title,
      '',
      `${t.tldrLabel}: ${entry.tldr_summary}`,
      '',
      `${t.logicalResponseLabel}:`,
      entry.logical_response,
      '',
      `${t.scripturalResponseLabel}:`,
      entry.scriptural_response,
      '',
      `${t.referencesLabel}: ${entry.references.join(' · ')}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedAnswer(true);
      window.setTimeout(() => setCopiedAnswer(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#${entry.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard fallback
    }
  };

  return (
    <article
      id={entry.id}
      className={`rounded-lg border transition-colors ${
        isOpen
          ? 'border-[#0D414F]/60 dark:border-[#E5B254]/50 bg-white dark:bg-[#0E1C22]'
          : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] hover:border-[#0D414F]/40 dark:hover:border-[#E5B254]/35'
      }`}
    >
      {/* Question Header Toggle */}
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={`${entry.id}-panel`}
          onClick={() => onToggle(entry.id)}
          className="w-full min-h-[60px] px-4 sm:px-6 py-4 flex items-start justify-between gap-4 text-start cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D414F] dark:focus-visible:ring-[#E5B254] rounded-lg"
        >
          <div className="flex items-start gap-3 sm:gap-4 min-w-0">
            <span className="tabular-nums text-sm sm:text-base font-bold text-[#9A6616] dark:text-[#E5B254] pt-0.5 shrink-0">
              {formattedNum}
            </span>
            <div className="min-w-0 space-y-1">
              {showCategoryKicker && (
                <p className="text-xs font-medium text-[#4B5E63] dark:text-[#A4B7BD]">
                  {entry.category}
                </p>
              )}
              <span className="block text-base sm:text-lg font-semibold leading-snug text-[#0F1F24] dark:text-[#F2EDE2]">
                {entry.question_title}
              </span>
            </div>
          </div>

          <ChevronDown
            className={`h-5 w-5 shrink-0 mt-1 text-[#0D414F] dark:text-[#E5B254] transition-transform duration-200 ${
              isOpen ? 'rotate-180' : 'rotate-0'
            }`}
          />
        </button>
      </h3>

      {/* Expanded Answer Body */}
      {isOpen && (
        <div
          id={`${entry.id}-panel`}
          className="px-4 sm:px-6 pb-6 pt-2 border-t border-[#E3DDD1] dark:border-[#1E343D] space-y-5"
        >
          {/* Youth Phrasings */}
          {entry.youth_phrasings.length > 0 && (
            <div className="rounded-md bg-[#F8F6F1] dark:bg-[#081216] border border-[#E3DDD1] dark:border-[#1E343D] p-4 space-y-2">
              <p className="text-xs font-semibold text-[#4B5E63] dark:text-[#A4B7BD]">
                {t.youthPhrasingsLabel}
              </p>
              <ul className="space-y-1.5 text-sm text-[#0F1F24] dark:text-[#F2EDE2]">
                {entry.youth_phrasings.map((phrase, idx) => (
                  <li key={idx} className="leading-relaxed">
                    «{phrase}»
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* TL;DR Summary */}
          <div className="rounded-md bg-[#F1ECE1]/70 dark:bg-[#13262E] border border-[#E3DDD1] dark:border-[#1E343D] p-4 space-y-1.5">
            <p className="text-xs font-bold text-[#0D414F] dark:text-[#E5B254]">
              {t.tldrLabel}
            </p>
            <p className="text-sm sm:text-[15px] font-medium leading-relaxed text-[#0F1F24] dark:text-[#F2EDE2]">
              {entry.tldr_summary}
            </p>
          </div>

          {/* Rational, Philosophical & Scientific Response */}
          <div className="space-y-2">
            <h4 className="text-xs sm:text-sm font-bold text-[#0D414F] dark:text-[#E5B254]">
              {t.logicalResponseLabel}
            </h4>
            <p className="text-[15px] sm:text-base leading-relaxed text-[#0F1F24]/90 dark:text-[#F2EDE2]/90">
              {entry.logical_response}
            </p>
          </div>

          {/* Quran & Sunnah Evidence */}
          <div className="pt-4 border-t border-[#E3DDD1] dark:border-[#1E343D] space-y-2">
            <h4 className="text-xs sm:text-sm font-bold text-[#9A6616] dark:text-[#E5B254]">
              {t.scripturalResponseLabel}
            </h4>
            <p className="font-editorial text-lg sm:text-[19px] leading-loose text-[#0D414F] dark:text-[#F2EDE2]">
              {entry.scriptural_response}
            </p>
          </div>

          {/* Unboxed Metadata & Action Controls */}
          <div className="pt-4 border-t border-[#E3DDD1] dark:border-[#1E343D] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 text-xs text-[#4B5E63] dark:text-[#A4B7BD] min-w-0">
              {entry.references.length > 0 && (
                <p className="leading-relaxed">
                  <span className="font-semibold text-[#0F1F24] dark:text-[#F2EDE2]">
                    {t.referencesLabel}:{' '}
                  </span>
                  {entry.references.join(' · ')}
                </p>
              )}
              {entry.tags.length > 0 && (
                <p className="leading-relaxed">
                  <span className="font-semibold text-[#0F1F24] dark:text-[#F2EDE2]">
                    {t.tagsLabel}:{' '}
                  </span>
                  {entry.tags.join(' · ')}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <AudioReadButton
                playerKey={`qa-${entry.id}`}
                text={[
                  entry.question_title,
                  entry.tldr_summary,
                  entry.logical_response,
                  entry.scriptural_response,
                ].join('. ')}
                lang={effectiveLang}
                t={t}
                compact
              />

              <button
                type="button"
                onClick={handleCopyAnswer}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs font-medium text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
              >
                {copiedAnswer ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#0D414F] dark:text-[#E5B254]" />
                    <span>{t.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{t.copyAnswer}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs font-medium text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#0D414F] dark:text-[#E5B254]" />
                    <span>{t.linkCopied}</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    <span>{t.copyLink}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleBookmark(entry.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded border text-xs font-medium transition-colors cursor-pointer ${
                  isBookmarked
                    ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                    : 'border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254]'
                }`}
              >
                <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                <span>{isBookmarked ? t.bookmarkRemove : t.bookmarkAdd}</span>
              </button>

              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs font-medium text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5 text-[#9A6616] dark:text-[#E5B254]" />
                <span>{t.shareCardButton}</span>
              </button>

              {onAskRafeeqy && (
                <button
                  type="button"
                  onClick={() => onAskRafeeqy(entry.question_title)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded border border-[#0D414F]/40 dark:border-[#E5B254]/50 bg-[#F8F6F1] dark:bg-[#081216] text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:bg-[#0D414F] hover:text-[#F8F6F1] dark:hover:bg-[#E5B254] dark:hover:text-[#081216] transition-colors cursor-pointer"
                >
                  <MessageCircleHeart className="h-3.5 w-3.5" />
                  <span>{t.scholarAskButton}</span>
                </button>
              )}
            </div>
          </div>

          <ShareCardModal
            isOpen={shareModalOpen}
            onClose={() => setShareModalOpen(false)}
            title={entry.question_title}
            tldr={entry.tldr_summary}
            proofExcerpt={entry.scriptural_response}
            references={entry.references}
            categoryLabel={entry.category}
            t={t}
          />
        </div>
      )}
    </article>
  );
}
