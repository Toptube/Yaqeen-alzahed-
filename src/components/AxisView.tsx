import { ArrowLeft, ArrowRight, BookOpen, ChevronDown, ChevronUp, MessageCircleHeart, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { YOUTH_CASE_STUDIES } from '../data/youthCases';
import type { CategoryId, CategoryMeta, DoubtEntry, LanguageCode, UITranslations } from '../types/encyclopedia';
import { QuestionAccordion } from './QuestionAccordion';

interface AxisViewProps {
  t: UITranslations;
  lang: LanguageCode;
  dir: 'rtl' | 'ltr';
  categories: CategoryMeta[];
  questions: DoubtEntry[];
  selectedAxis: CategoryId | 'all';
  bookmarks: string[];
  focusedQuestionId: string | null;
  onSelectAxis: (axisId: CategoryId | 'all') => void;
  onToggleBookmark: (id: string) => void;
  onOpenBook?: (bookId: string, pageIndex?: number, encyclopediaId?: string) => void;
  onAskRafeeqy?: (questionText: string) => void;
}

export function AxisView({
  t,
  lang,
  dir,
  categories,
  questions,
  selectedAxis,
  bookmarks,
  focusedQuestionId,
  onSelectAxis,
  onToggleBookmark,
  onOpenBook,
  onAskRafeeqy,
}: AxisViewProps) {
  const [filterText, setFilterText] = useState('');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>(() =>
    focusedQuestionId ? { [focusedQuestionId]: true } : {}
  );

  useEffect(() => {
    if (focusedQuestionId) {
      setOpenIds((prev) => ({ ...prev, [focusedQuestionId]: true }));
      const el = document.getElementById(focusedQuestionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [focusedQuestionId]);

  const activeCategory = useMemo(
    () =>
      selectedAxis === 'all'
        ? null
        : categories.find((c) => c.id === selectedAxis) ?? null,
    [categories, selectedAxis]
  );

  const countsByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const q of questions) {
      map[q.category_id] = (map[q.category_id] ?? 0) + 1;
    }
    return map;
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    const base =
      selectedAxis === 'all'
        ? questions
        : questions.filter((q) => q.category_id === selectedAxis);
    const term = filterText.trim().toLowerCase();
    if (!term) return base;
    return base.filter((q) => {
      const haystack = [
        q.question_title,
        q.tldr_summary,
        q.logical_response,
        q.scriptural_response,
        ...q.youth_phrasings,
        ...q.tags,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [questions, selectedAxis, filterText]);

  const handleToggle = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleExpandAll = () => {
    const next: Record<string, boolean> = {};
    for (const q of filteredQuestions) {
      next[q.id] = true;
    }
    setOpenIds(next);
  };

  const handleCollapseAll = () => {
    setOpenIds({});
  };

  const currentIdx = activeCategory
    ? categories.findIndex((c) => c.id === activeCategory.id)
    : -1;
  const prevCat = currentIdx > 0 ? categories[currentIdx - 1] : null;
  const nextCat =
    currentIdx >= 0 && currentIdx < categories.length - 1
      ? categories[currentIdx + 1]
      : null;

  const PrevArrow = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const NextArrow = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      {/* Mobile / Tablet Horizontal Axis Selector */}
      <div className="lg:hidden mb-6">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onSelectAxis('all')}
            className={`whitespace-nowrap shrink-0 px-3 py-2 min-h-[40px] rounded-md border text-xs font-medium transition-colors cursor-pointer ${
              selectedAxis === 'all'
                ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#0F1F24] dark:text-[#F2EDE2]'
            }`}
          >
            {t.allAxesLabel} ({questions.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectAxis(cat.id)}
              className={`whitespace-nowrap shrink-0 px-3 py-2 min-h-[40px] rounded-md border text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                selectedAxis === cat.id
                  ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                  : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#0F1F24] dark:text-[#F2EDE2]'
              }`}
            >
              {String(cat.order).padStart(2, '0')}. {cat.title}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-8 items-start">
        {/* Desktop Sticky Chapter Sidebar */}
        <aside className="hidden lg:block sticky top-20 space-y-3">
          <div className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-2 space-y-1">
            <button
              type="button"
              onClick={() => onSelectAxis('all')}
              className={`w-full px-3 py-2.5 rounded-md text-start text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer tabular-nums ${
                selectedAxis === 'all'
                  ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216]'
                  : 'text-[#0F1F24] dark:text-[#F2EDE2] hover:bg-[#F8F6F1] dark:hover:bg-[#13262E]'
              }`}
            >
              <span>{t.allAxesLabel}</span>
              <span>{questions.length}</span>
            </button>

            <div className="border-t border-[#E3DDD1] dark:border-[#1E343D] my-1.5" />

            {categories.map((cat) => {
              const active = selectedAxis === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectAxis(cat.id)}
                  className={`w-full px-3 py-2 rounded-md text-start text-xs flex items-start justify-between gap-2 transition-colors cursor-pointer tabular-nums ${
                    active
                      ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] font-semibold'
                      : 'text-[#4B5E63] dark:text-[#A4B7BD] hover:bg-[#F8F6F1] dark:hover:bg-[#13262E] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2]'
                  }`}
                >
                  <span className="leading-snug">
                    <span className="me-1.5 opacity-80">
                      {String(cat.order).padStart(2, '0')}
                    </span>
                    {cat.title}
                  </span>
                  <span className="shrink-0 opacity-80">
                    {countsByCategory[cat.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Axis Content & Sequential Q&A Stack */}
        <section className="space-y-6 min-w-0">
          {/* Axis Header */}
          <header className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-5 space-y-2">
            {activeCategory ? (
              <>
                <p className="tabular-nums text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
                  {String(activeCategory.order).padStart(2, '0')} · {activeCategory.subtitle} ·{' '}
                  {filteredQuestions.length} {t.questionsLabel}
                </p>
                <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
                  {activeCategory.title}
                </h1>
                <p className="text-sm sm:text-base text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed">
                  {activeCategory.description}
                </p>
              </>
            ) : (
              <>
                <p className="tabular-nums text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
                  {categories.length} {t.axesCountLabel} · {filteredQuestions.length}{' '}
                  {t.questionsLabel}
                </p>
                <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
                  {t.navAllQuestions}
                </h1>
                <p className="text-sm sm:text-base text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed">
                  {t.heroDescription}
                </p>
              </>
            )}
          </header>

          {/* Search & Expand/Collapse Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-[#4B5E63] dark:text-[#A4B7BD] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="search"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className="w-full min-h-[42px] ps-10 pe-9 py-2 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-sm text-[#0F1F24] dark:text-[#F2EDE2] placeholder:text-[#4B5E63]/70 dark:placeholder:text-[#A4B7BD]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D414F] dark:focus-visible:ring-[#E5B254]"
              />
              {filterText && (
                <button
                  type="button"
                  onClick={() => setFilterText('')}
                  aria-label={t.searchClear}
                  className="absolute top-1/2 -translate-y-1/2 end-2 p-1 text-[#4B5E63] dark:text-[#A4B7BD] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExpandAll}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-xs font-medium text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
              >
                <ChevronDown className="h-3.5 w-3.5" />
                <span>{t.expandAll}</span>
              </button>
              <button
                type="button"
                onClick={handleCollapseAll}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-xs font-medium text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
              >
                <ChevronUp className="h-3.5 w-3.5" />
                <span>{t.collapseAll}</span>
              </button>
            </div>
          </div>

          {/* Sequential Q&A Cards */}
          {filteredQuestions.length === 0 ? (
            <div className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-8 text-center space-y-2">
              <p className="font-editorial text-xl font-bold text-[#0F1F24] dark:text-[#F2EDE2]">
                {t.noResultsTitle}
              </p>
              <p className="text-sm text-[#4B5E63] dark:text-[#A4B7BD]">{t.noResultsDesc}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredQuestions.map((entry, idx) => (
                <QuestionAccordion
                  key={entry.id}
                  entry={entry}
                  index={idx}
                  isOpen={Boolean(openIds[entry.id])}
                  isBookmarked={bookmarks.includes(entry.id)}
                  showCategoryKicker={selectedAxis === 'all'}
                  t={t}
                  onToggle={handleToggle}
                  onToggleBookmark={onToggleBookmark}
                  onAskRafeeqy={onAskRafeeqy}
                />
              ))}
            </div>
          )}

          {/* Practical Youth Case Studies Shelf inside youth_faith Axis */}
          {selectedAxis === 'youth_faith' && !filterText.trim() && (
            <div className="pt-6 border-t border-[#E3DDD1] dark:border-[#1E343D] space-y-4">
              <div className="space-y-1">
                <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
                  {t.youthCasesTitle}
                </h2>
                <p className="text-xs sm:text-sm text-[#4B5E63] dark:text-[#A4B7BD]">
                  {t.youthCasesSubtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {YOUTH_CASE_STUDIES.map((cs) => (
                  <article
                    key={cs.id}
                    className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <p className="text-[11px] font-semibold text-[#9A6616] dark:text-[#E5B254]">
                        {cs.tagByLang[lang] ?? cs.tagByLang.ar}
                      </p>
                      <h3 className="font-editorial text-base sm:text-lg font-bold text-[#0D414F] dark:text-[#F2EDE2] leading-snug">
                        {cs.titleByLang[lang] ?? cs.titleByLang.ar}
                      </h3>
                      <p className="text-xs text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed">
                        <span className="font-semibold text-[#0F1F24] dark:text-[#F2EDE2]">
                          {t.youthCaseDiagnosisLabel}:{' '}
                        </span>
                        {cs.diagnosisByLang[lang] ?? cs.diagnosisByLang.ar}
                      </p>
                      <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] p-3 space-y-1">
                        <p className="text-[11px] font-bold text-[#0D414F] dark:text-[#E5B254]">
                          {t.youthCaseRemedyLabel}
                        </p>
                        <ul className="space-y-1 text-xs text-[#0F1F24]/90 dark:text-[#F2EDE2]/90">
                          {(cs.remedyStepsByLang[lang] ?? cs.remedyStepsByLang.ar).map(
                            (st, i) => (
                              <li key={i} className="leading-relaxed">
                                {i + 1}. {st}
                              </li>
                            )
                          )}
                        </ul>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenIds((prev) => ({
                            ...prev,
                            [cs.relatedQuestionId]: true,
                          }));
                          const targetEl = document.getElementById(cs.relatedQuestionId);
                          targetEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className="text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
                      >
                        {t.youthCaseOpenQuestionCta}
                      </button>

                      {onOpenBook && (
                        <>
                          <span className="text-[#E3DDD1] dark:text-[#1E343D]">|</span>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenBook(cs.relatedBookId, 0, cs.relatedEncyclopediaId)
                            }
                            className="inline-flex items-center gap-1 text-[#9A6616] dark:text-[#E5B254] hover:underline cursor-pointer"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>{t.certaintyOpenBookCta}</span>
                          </button>
                        </>
                      )}

                      {onAskRafeeqy && (
                        <>
                          <span className="text-[#E3DDD1] dark:text-[#1E343D]">|</span>
                          <button
                            type="button"
                            onClick={() =>
                              onAskRafeeqy(cs.titleByLang[lang] ?? cs.titleByLang.ar)
                            }
                            className="inline-flex items-center gap-1 text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
                          >
                            <MessageCircleHeart className="h-3.5 w-3.5" />
                            <span>{t.scholarAskButton}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* Previous / Next Axis Footer */}
          {activeCategory && (
            <div className="pt-6 border-t border-[#E3DDD1] dark:border-[#1E343D] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              {prevCat ? (
                <button
                  type="button"
                  onClick={() => {
                    onSelectAxis(prevCat.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-start hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                >
                  <PrevArrow className="h-4 w-4 shrink-0 text-[#0D414F] dark:text-[#E5B254]" />
                  <div>
                    <p className="text-[11px] text-[#4B5E63] dark:text-[#A4B7BD]">
                      {t.prevAxis}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2]">
                      {prevCat.title}
                    </p>
                  </div>
                </button>
              ) : (
                <div />
              )}

              {nextCat && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectAxis(nextCat.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center justify-between sm:justify-end gap-2 px-4 py-3 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-end hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                >
                  <div>
                    <p className="text-[11px] text-[#4B5E63] dark:text-[#A4B7BD]">
                      {t.nextAxis}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2]">
                      {nextCat.title}
                    </p>
                  </div>
                  <NextArrow className="h-4 w-4 shrink-0 text-[#0D414F] dark:text-[#E5B254]" />
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
