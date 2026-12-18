import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LANGUAGES } from '../data/locales';
import type { CategoryId, CategoryMeta, DoubtEntry, UITranslations } from '../types/encyclopedia';
import { AlZahidLogo } from './AlZahidLogo';
import { QuestionAccordion } from './QuestionAccordion';

interface HeroOverviewProps {
  t: UITranslations;
  dir: 'rtl' | 'ltr';
  categories: CategoryMeta[];
  questions: DoubtEntry[];
  bookmarks: string[];
  onSelectAxis: (axisId: CategoryId | 'all') => void;
  onToggleBookmark: (id: string) => void;
  onAskRafeeqy?: (questionText: string) => void;
  onOpenMethodology?: () => void;
  onOpenImmunity?: (tab?: 'quiz' | 'dialogue') => void;
  onOpenAcademy?: () => void;
}

export function HeroOverview({
  t,
  dir,
  categories,
  questions,
  bookmarks,
  onSelectAxis,
  onToggleBookmark,
  onAskRafeeqy,
  onOpenMethodology,
  onOpenImmunity,
  onOpenAcademy,
}: HeroOverviewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    return questions.filter((q) => {
      const haystack = [
        q.question_title,
        q.category,
        q.tldr_summary,
        q.logical_response,
        q.scriptural_response,
        ...q.youth_phrasings,
        ...q.tags,
        ...q.references,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [questions, normalizedQuery]);

  const countsByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const q of questions) {
      map[q.category_id] = (map[q.category_id] ?? 0) + 1;
    }
    return map;
  }, [questions]);

  const handleToggle = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10 sm:space-y-14">
      {/* Editorial Frontispiece */}
      <section className="max-w-3xl mx-auto text-center space-y-5">
        <div className="flex justify-center">
          <AlZahidLogo
            className="h-24 w-24 sm:h-28 sm:w-28"
            alt={`${t.brandName} — ${t.branchTitle}`}
          />
        </div>

        <div className="space-y-2">
          <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#9A6616] dark:text-[#E5B254]">
            {t.branchSubtitle}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-bold text-balance text-[#0D414F] dark:text-[#F2EDE2] leading-tight">
            {t.branchTitle}
          </h1>
        </div>

        <p className="text-sm sm:text-base leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD] max-w-2xl mx-auto">
          {t.heroDescription}
        </p>

        {/* Unboxed Archival Statistics */}
        <p className="tabular-nums text-xs sm:text-sm font-medium text-[#4B5E63] dark:text-[#A4B7BD]">
          <span>
            {categories.length} {t.axesCountLabel}
          </span>
          <span className="mx-2.5">·</span>
          <span>
            {questions.length || 100} {t.totalQuestionsStat}
          </span>
          <span className="mx-2.5">·</span>
          <span>
            {LANGUAGES.length} {t.languagesCountLabel}
          </span>
        </p>

        {(onOpenMethodology || onOpenImmunity || onOpenAcademy) && (
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {onOpenMethodology && (
              <button
                type="button"
                onClick={onOpenMethodology}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
              >
                <span>{t.certaintyPathTitle}</span>
                <ArrowIcon className="h-3.5 w-3.5" />
              </button>
            )}
            {onOpenImmunity && (
              <button
                type="button"
                onClick={() => onOpenImmunity('quiz')}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#9A6616] dark:text-[#E5B254] hover:underline cursor-pointer"
              >
                <span>{t.navImmunity}</span>
                <ArrowIcon className="h-3.5 w-3.5" />
              </button>
            )}
            {onOpenAcademy && (
              <button
                type="button"
                onClick={() => onOpenAcademy()}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
              >
                <span>{t.navAcademy}</span>
                <ArrowIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Global Instant Search */}
        <div className="pt-2 max-w-xl mx-auto">
          <div className="relative">
            <Search className="h-4 w-4 text-[#4B5E63] dark:text-[#A4B7BD] absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              className="w-full min-h-[48px] ps-11 pe-11 py-2.5 rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-sm sm:text-base text-[#0F1F24] dark:text-[#F2EDE2] placeholder:text-[#4B5E63]/70 dark:placeholder:text-[#A4B7BD]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D414F] dark:focus-visible:ring-[#E5B254]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.searchClear}
                className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1.5 rounded text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Live Search Results OR 8-Axis Curatorial Grid */}
      {normalizedQuery ? (
        <section className="max-w-4xl mx-auto space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-[#E3DDD1] dark:border-[#1E343D] pb-3">
            <p className="text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] tabular-nums">
              {t.searchResultsCount}: {searchResults.length}
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs sm:text-sm font-medium text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
            >
              {t.resetFilters}
            </button>
          </div>

          {searchResults.length === 0 ? (
            <div className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-8 text-center space-y-2">
              <p className="font-editorial text-xl font-bold text-[#0F1F24] dark:text-[#F2EDE2]">
                {t.noResultsTitle}
              </p>
              <p className="text-sm text-[#4B5E63] dark:text-[#A4B7BD]">
                {t.noResultsDesc}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {searchResults.map((entry, idx) => (
                <QuestionAccordion
                  key={entry.id}
                  entry={entry}
                  index={idx}
                  isOpen={Boolean(openIds[entry.id])}
                  isBookmarked={bookmarks.includes(entry.id)}
                  showCategoryKicker
                  t={t}
                  onToggle={handleToggle}
                  onToggleBookmark={onToggleBookmark}
                  onAskRafeeqy={onAskRafeeqy}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section aria-label={t.allAxesLabel} className="space-y-5">
          <div className="flex items-center justify-between border-b border-[#E3DDD1] dark:border-[#1E343D] pb-3">
            <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
              {t.allAxesLabel}
            </h2>
            <button
              type="button"
              onClick={() => onSelectAxis('all')}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
            >
              <span>{t.exploreAllCta}</span>
              <ArrowIcon className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {categories.map((cat) => {
              const count = countsByCategory[cat.id] ?? 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectAxis(cat.id)}
                  className="group text-start rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-5 flex flex-col justify-between gap-4 hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D414F] dark:focus-visible:ring-[#E5B254]"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-[#4B5E63] dark:text-[#A4B7BD] tabular-nums">
                      <span className="font-bold text-sm text-[#9A6616] dark:text-[#E5B254]">
                        {String(cat.order).padStart(2, '0')}
                      </span>
                      <span>
                        {count} {t.questionsLabel}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="font-editorial text-xl font-bold leading-snug text-[#0F1F24] dark:text-[#F2EDE2] group-hover:text-[#0D414F] dark:group-hover:text-[#E5B254] transition-colors">
                        {cat.title}
                      </h3>
                      <p className="text-xs font-medium text-[#9A6616] dark:text-[#E5B254]/90">
                        {cat.subtitle}
                      </p>
                    </div>

                    <p className="text-xs sm:text-sm leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD] line-clamp-3">
                      {cat.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] flex items-center justify-between text-xs font-semibold text-[#0D414F] dark:text-[#E5B254]">
                    <span>{t.browseAxis}</span>
                    <ArrowIcon className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
