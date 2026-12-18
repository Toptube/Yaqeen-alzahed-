import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Layers,
  MessageCircleHeart,
  Share2,
} from 'lucide-react';
import { useState } from 'react';
import { CATEGORIES_BY_LANG } from '../data/locales';
import {
  VISUAL_DEBATE_EPISODES,
  type VisualDebateEpisode,
} from '../data/visualDebates';
import type { CategoryId, LanguageCode, UITranslations } from '../types/encyclopedia';
import { AudioReadButton } from './AudioReadButton';
import { InAppMediaTheater } from './InAppMediaTheater';
import { ShareCardModal } from './ShareCardModal';

interface EpisodeDetailViewProps {
  episode: VisualDebateEpisode;
  t: UITranslations;
  lang: LanguageCode;
  dir: 'rtl' | 'ltr';
  onSwitchEpisode: (episodeId: string) => void;
  onReturnToHub: () => void;
  onOpenQuestion: (questionId: string, axis?: CategoryId) => void;
  onOpenBook: (bookId: string, pageIndex?: number, encyclopediaId?: string) => void;
  onAskRafeeqy: (questionText: string) => void;
}

export function EpisodeDetailView({
  episode,
  t,
  lang,
  dir,
  onSwitchEpisode,
  onReturnToHub,
  onOpenQuestion,
  onOpenBook,
  onAskRafeeqy,
}: EpisodeDetailViewProps) {
  const [shareOpen, setShareOpen] = useState(false);

  const categories = CATEGORIES_BY_LANG[lang] ?? CATEGORIES_BY_LANG.ar;
  const pillarTitle =
    categories.find((c) => c.id === episode.pillarId)?.title ?? episode.pillarId;

  const epIndex = VISUAL_DEBATE_EPISODES.findIndex((e) => e.id === episode.id);
  const prevEp = epIndex > 0 ? VISUAL_DEBATE_EPISODES[epIndex - 1] : null;
  const nextEp =
    epIndex >= 0 && epIndex < VISUAL_DEBATE_EPISODES.length - 1
      ? VISUAL_DEBATE_EPISODES[epIndex + 1]
      : null;

  const PrevIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const NextIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Dedicated Episode Header + Return to Hub */}
      <header className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
            {pillarTitle}
          </p>

          <button
            type="button"
            onClick={onReturnToHub}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
          >
            <span>{t.playerReturnToHub}</span>
          </button>
        </div>

        <div className="max-w-4xl space-y-2">
          <h1 className="font-editorial text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0D414F] dark:text-[#F2EDE2] leading-snug text-balance">
            {episode.titleByLang[lang] ?? episode.titleByLang.ar}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-[#9A6616] dark:text-[#E5B254]">
            {episode.speakerByLang[lang] ?? episode.speakerByLang.ar}
          </p>
          <p className="text-sm sm:text-base leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD]">
            {episode.summaryByLang[lang] ?? episode.summaryByLang.ar}
          </p>
        </div>
      </header>

      {/* Adaptive In-App Media Theater */}
      <InAppMediaTheater episode={episode} lang={lang} t={t} />

      {/* Core Scholarly Takeaway + Encyclopedia Cross-Links */}
      <section className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-6 sm:p-8 space-y-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#0D414F] dark:text-[#E5B254]">
              {t.playerTakeawayLabel}
            </p>
            <AudioReadButton
              playerKey={`ep-takeaway-${episode.id}`}
              text={`${episode.titleByLang[lang] ?? episode.titleByLang.ar}. ${episode.summaryByLang[lang] ?? episode.summaryByLang.ar}. ${episode.takeawayByLang[lang] ?? episode.takeawayByLang.ar}`}
              lang={lang}
              t={t}
              compact
            />
          </div>
          <p className="font-editorial text-base sm:text-lg leading-relaxed text-[#0F1F24] dark:text-[#F2EDE2]">
            {episode.takeawayByLang[lang] ?? episode.takeawayByLang.ar}
          </p>
        </div>

        <div className="pt-4 border-t border-[#E3DDD1] dark:border-[#1E343D] flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenQuestion(episode.relatedQuestionId, episode.pillarId)}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md text-xs sm:text-sm font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Layers className="h-3.5 w-3.5 shrink-0" />
            <span>{t.quizOpenQnaCta}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onOpenBook(episode.relatedBookId, 0, episode.relatedEncyclopediaId)
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#9A6616] dark:text-[#E5B254]" />
            <span>{t.certaintyOpenBookCta}</span>
          </button>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0 text-[#9A6616] dark:text-[#E5B254]" />
            <span>{t.shareCardButton}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onAskRafeeqy(episode.titleByLang[lang] ?? episode.titleByLang.ar)
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0D414F] dark:text-[#E5B254] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageCircleHeart className="h-3.5 w-3.5 shrink-0" />
            <span>{t.scholarAskButton}</span>
          </button>
        </div>
      </section>

      {/* Previous / Next Episode Navigation */}
      <nav
        aria-label={t.debatesTabLabel}
        className="pt-2 flex flex-wrap items-center justify-between gap-3"
      >
        <button
          type="button"
          disabled={!prevEp}
          onClick={() => prevEp && onSwitchEpisode(prevEp.id)}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] disabled:opacity-40 cursor-pointer disabled:cursor-default hover:border-[#0D414F] dark:hover:border-[#E5B254]"
        >
          <PrevIcon className="h-4 w-4 shrink-0" />
          <span className="truncate max-w-[220px] sm:max-w-xs">
            {prevEp
              ? prevEp.titleByLang[lang] ?? prevEp.titleByLang.ar
              : t.playerPrevEpisode}
          </span>
        </button>

        <button
          type="button"
          disabled={!nextEp}
          onClick={() => nextEp && onSwitchEpisode(nextEp.id)}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-xs sm:text-sm font-semibold text-[#0D414F] dark:text-[#E5B254] disabled:opacity-40 cursor-pointer disabled:cursor-default hover:border-[#0D414F] dark:hover:border-[#E5B254]"
        >
          <span className="truncate max-w-[220px] sm:max-w-xs">
            {nextEp
              ? nextEp.titleByLang[lang] ?? nextEp.titleByLang.ar
              : t.playerNextEpisode}
          </span>
          <NextIcon className="h-4 w-4 shrink-0" />
        </button>
      </nav>

      <ShareCardModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        title={episode.titleByLang[lang] ?? episode.titleByLang.ar}
        tldr={episode.summaryByLang[lang] ?? episode.summaryByLang.ar}
        proofExcerpt={episode.takeawayByLang[lang] ?? episode.takeawayByLang.ar}
        references={[
          episode.speakerByLang[lang] ?? episode.speakerByLang.ar,
          pillarTitle,
        ]}
        categoryLabel={t.debatesTabLabel}
        t={t}
        dir={dir}
      />
    </div>
  );
}
