import { ArrowLeft, ArrowRight, Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORIES_BY_LANG } from '../data/locales';
import {
  SCHOLAR_TABS,
  VISUAL_DEBATE_EPISODES,
  type ScholarTabId,
} from '../data/visualDebates';
import type { CategoryId, LanguageCode, UITranslations } from '../types/encyclopedia';

interface AcademyHubViewProps {
  t: UITranslations;
  lang: LanguageCode;
  dir: 'rtl' | 'ltr';
  onOpenEpisode: (episodeId: string) => void;
}

export function AcademyHubView({
  t,
  lang,
  dir,
  onOpenEpisode,
}: AcademyHubViewProps) {
  const [selectedScholar, setSelectedScholar] = useState<ScholarTabId>('tayyeb');
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  const categories = CATEGORIES_BY_LANG[lang] ?? CATEGORIES_BY_LANG.ar;
  const getPillarTitle = (id: CategoryId) =>
    categories.find((c) => c.id === id)?.title ?? id;

  const filteredEpisodes = useMemo(
    () => VISUAL_DEBATE_EPISODES.filter((ep) => ep.scholarId === selectedScholar),
    [selectedScholar]
  );

  const NextArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <header className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-6 space-y-3">
        <div className="max-w-3xl space-y-2.5">
          <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
            {t.brandName} · {t.branchTitle}
          </p>
          <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-[#0D414F] dark:text-[#F2EDE2] text-balance">
            {t.academyTitle}
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD]">
            {t.academySubtitle}
          </p>
        </div>
      </header>

      {/* Scholar Filter Strip */}
      <section aria-label={t.debatesTabLabel} className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          {SCHOLAR_TABS.map((scholar) => {
            const active = selectedScholar === scholar.id;
            const label = scholar.nameByLang[lang] ?? scholar.nameByLang.ar;
            return (
              <button
                key={scholar.id}
                type="button"
                onClick={() => setSelectedScholar(scholar.id)}
                className={`px-3.5 py-2 min-h-[40px] rounded-md border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                    : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#4B5E63] dark:text-[#A4B7BD] hover:border-[#0D414F] dark:hover:border-[#E5B254] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Scholar Episodes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredEpisodes.map((ep) => {
            const isReels = ep.format === 'reels';
            const showThumb = !failedThumbIds[ep.id];
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => onOpenEpisode(ep.id)}
                className="group text-start rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] overflow-hidden flex flex-col justify-between hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
              >
                {/* Adaptive Preview Frame */}
                <div className="bg-[#081216] p-4 flex items-center justify-center min-h-[205px] border-b border-[#E3DDD1] dark:border-[#1E343D]">
                  <div
                    className={`${
                      isReels ? 'w-28 aspect-[9/16]' : 'w-full aspect-video'
                    } relative overflow-hidden rounded-md border border-[#1E343D] bg-gradient-to-br from-[#0D414F]/85 via-[#0B2229] to-[#081216] flex items-center justify-center text-[#F8F6F1] shadow-md`}
                  >
                    {showThumb && (
                      <img
                        src={`https://i.ytimg.com/vi/${ep.youtubeId}/hqdefault.jpg`}
                        alt={ep.titleByLang[lang] ?? ep.titleByLang.ar}
                        loading="lazy"
                        onError={() =>
                          setFailedThumbIds((prev) => ({ ...prev, [ep.id]: true }))
                        }
                        className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    <span className="relative z-10 h-11 w-11 rounded-full bg-[#E5B254] text-[#081216] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                      <Play className="h-4 w-4 ms-0.5" />
                    </span>
                  </div>
                </div>

                {/* Episode Details */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-[#9A6616] dark:text-[#E5B254]">
                      {getPillarTitle(ep.pillarId)}
                    </p>
                    <h2 className="font-editorial text-lg font-bold text-[#0F1F24] dark:text-[#F2EDE2] leading-snug group-hover:text-[#0D414F] dark:group-hover:text-[#E5B254] transition-colors">
                      {ep.titleByLang[lang] ?? ep.titleByLang.ar}
                    </h2>
                    <p className="text-xs font-medium text-[#4B5E63] dark:text-[#A4B7BD]">
                      {ep.speakerByLang[lang] ?? ep.speakerByLang.ar}
                    </p>
                    <p className="text-xs leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD] line-clamp-3">
                      {ep.summaryByLang[lang] ?? ep.summaryByLang.ar}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] flex items-center justify-between text-xs font-semibold text-[#0D414F] dark:text-[#E5B254]">
                    <span>{t.playerPlay}</span>
                    <NextArrowIcon className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
