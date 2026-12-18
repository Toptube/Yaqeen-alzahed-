import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  Layers,
  MessageCircleHeart,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CERTAINTY_PATH_STEPS,
  SCHOLARLY_GLOSSARY,
  type GlossaryCategory,
} from '../data/certaintyAndGlossary';
import { CATEGORIES_BY_LANG } from '../data/locales';
import { YOUTH_CASE_STUDIES } from '../data/youthCases';
import type {
  AppPage,
  CategoryId,
  LanguageCode,
  UITranslations,
} from '../types/encyclopedia';

interface MethodologyViewProps {
  t: UITranslations;
  lang: LanguageCode;
  dir: 'rtl' | 'ltr';
  onNavigate: (page: AppPage, axis?: CategoryId | 'all') => void;
  onSelectAxis: (axis: CategoryId | 'all') => void;
  onOpenQuestion?: (questionId: string, axis?: CategoryId) => void;
  onOpenEncyclopedia: (encyclopediaId: string) => void;
  onOpenBook: (bookId: string, pageIndex?: number, encyclopediaId?: string) => void;
  onAskRafeeqy: (questionText: string) => void;
}

export function MethodologyView({
  t,
  lang,
  dir,
  onNavigate,
  onSelectAxis,
  onOpenQuestion,
  onOpenEncyclopedia,
  onOpenBook,
  onAskRafeeqy,
}: MethodologyViewProps) {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [activeCaseIndex, setActiveCaseIndex] = useState(0);
  const [glossaryCategory, setGlossaryCategory] = useState<GlossaryCategory | 'all'>('all');
  const [glossarySearch, setGlossarySearch] = useState('');

  const categories = CATEGORIES_BY_LANG[lang] ?? CATEGORIES_BY_LANG.ar;
  const activeStep = CERTAINTY_PATH_STEPS[activeStepIndex] ?? CERTAINTY_PATH_STEPS[0];
  const activeCase = YOUTH_CASE_STUDIES[activeCaseIndex] ?? YOUTH_CASE_STUDIES[0];
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const stepAxisTitle = useMemo(
    () =>
      categories.find((c) => c.id === activeStep.recommendedAxis)?.title ??
      activeStep.recommendedAxis,
    [categories, activeStep.recommendedAxis]
  );

  const filteredGlossary = useMemo(() => {
    const q = glossarySearch.trim().toLowerCase();
    return SCHOLARLY_GLOSSARY.filter((item) => {
      if (glossaryCategory !== 'all' && item.category !== glossaryCategory) {
        return false;
      }
      if (!q) return true;
      const term = (item.termByLang[lang] ?? item.termByLang.ar).toLowerCase();
      const termAr = item.termByLang.ar.toLowerCase();
      const def = (item.definitionByLang[lang] ?? item.definitionByLang.ar).toLowerCase();
      const clar = (
        item.azharClarificationByLang[lang] ?? item.azharClarificationByLang.ar
      ).toLowerCase();
      return (
        term.includes(q) ||
        termAr.includes(q) ||
        def.includes(q) ||
        clar.includes(q)
      );
    });
  }, [glossaryCategory, glossarySearch, lang]);

  const categoryLabelFor = (cat: GlossaryCategory) => {
    if (cat === 'creed_doubt') return t.glossaryFilterCreed;
    if (cat === 'science_shariah') return t.glossaryFilterSciences;
    return t.glossaryFilterSpiritual;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
      {/* Editorial Header */}
      <header className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-6 space-y-3 max-w-3xl">
        <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
          {t.brandName} · {t.branchTitle}
        </p>
        <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
          {t.methodologyTitle}
        </h1>
        <p className="text-sm sm:text-base leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD]">
          {t.methodologyIntro}
        </p>
      </header>

      {/* Core 4 Methodological Principles */}
      <section aria-label={t.methodologyTitle} className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {t.methodologyPrinciples.map((item, idx) => (
          <article
            key={idx}
            className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-6 space-y-2.5"
          >
            <h2 className="font-editorial text-xl font-bold text-[#0D414F] dark:text-[#E5B254]">
              {item.title}
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-[#0F1F24]/90 dark:text-[#F2EDE2]/90">
              {item.body}
            </p>
          </article>
        ))}
      </section>

      {/* Zone A: Interactive 7-Step Certainty Path (Two-Zone Explorer) */}
      <section
        aria-label={t.certaintyPathTitle}
        className="border-t border-[#E3DDD1] dark:border-[#1E343D] pt-10 space-y-6"
      >
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254] flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span>{t.branchTitle}</span>
          </p>
          <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
            {t.certaintyPathTitle}
          </h2>
          <p className="text-sm sm:text-base leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD]">
            {t.certaintyPathSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Control Rail: 7 Steps */}
          <div className="lg:col-span-4 space-y-2">
            {CERTAINTY_PATH_STEPS.map((step, idx) => {
              const selected = idx === activeStepIndex;
              const title = step.titleByLang[lang] ?? step.titleByLang.ar;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStepIndex(idx)}
                  aria-current={selected ? 'step' : undefined}
                  className={`w-full text-start rounded-md border px-3.5 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                      : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254]'
                  }`}
                >
                  <span
                    className={`tabular-nums text-xs font-bold pt-0.5 shrink-0 ${
                      selected
                        ? 'text-[#E5B254] dark:text-[#081216]'
                        : 'text-[#9A6616] dark:text-[#E5B254]'
                    }`}
                  >
                    {String(step.stepNumber).padStart(2, '0')}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold leading-snug">
                    {title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Stage Canvas */}
          <article className="lg:col-span-8 rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-6 sm:p-8 space-y-6">
            <div className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-4 space-y-2">
              <p className="tabular-nums text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
                <span>
                  {t.certaintyStepLabel} {String(activeStep.stepNumber).padStart(2, '0')} / 07
                </span>
                <span className="mx-2 text-[#4B5E63] dark:text-[#A4B7BD]">·</span>
                <span className="text-[#4B5E63] dark:text-[#A4B7BD]">{stepAxisTitle}</span>
              </p>
              <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
                {activeStep.titleByLang[lang] ?? activeStep.titleByLang.ar}
              </h3>
            </div>

            <p className="text-sm sm:text-base leading-relaxed text-[#0F1F24]/90 dark:text-[#F2EDE2]/90">
              {activeStep.summaryByLang[lang] ?? activeStep.summaryByLang.ar}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] p-4 space-y-1.5">
                <p className="text-xs font-bold text-[#0D414F] dark:text-[#E5B254] flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.certaintyKeyPrincipleLabel}</span>
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-[#0F1F24]/90 dark:text-[#F2EDE2]/90">
                  {activeStep.keyPrincipleByLang[lang] ?? activeStep.keyPrincipleByLang.ar}
                </p>
              </div>

              <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] p-4 space-y-1.5">
                <p className="text-xs font-bold text-[#9A6616] dark:text-[#E5B254] flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.certaintyActionLabel}</span>
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-[#0F1F24]/90 dark:text-[#F2EDE2]/90">
                  {activeStep.practicalActionByLang[lang] ??
                    activeStep.practicalActionByLang.ar}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E3DDD1] dark:border-[#1E343D] flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onSelectAxis(activeStep.recommendedAxis)}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md text-xs sm:text-sm font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span>{t.certaintyOpenAxisCta}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onOpenBook(
                    activeStep.recommendedBookId,
                    0,
                    activeStep.recommendedEncyclopediaId
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#9A6616] dark:text-[#E5B254]" />
                <span>{t.certaintyOpenBookCta}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onAskRafeeqy(
                    activeStep.titleByLang[lang] ?? activeStep.titleByLang.ar
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0D414F] dark:text-[#E5B254] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <MessageCircleHeart className="h-3.5 w-3.5 shrink-0" />
                <span>{t.certaintyAskRafeeqyCta}</span>
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* Zone B: Searchable & Filterable Scholarly Glossary */}
      <section
        aria-label={t.glossaryTitle}
        className="border-t border-[#E3DDD1] dark:border-[#1E343D] pt-10 space-y-6"
      >
        <div className="space-y-2 max-w-3xl">
          <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
            {t.glossaryTitle}
          </h2>
          <p className="text-sm sm:text-base leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD]">
            {t.glossarySubtitle}
          </p>
        </div>

        {/* Search & Category Filter Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', t.glossaryFilterAll],
                ['creed_doubt', t.glossaryFilterCreed],
                ['science_shariah', t.glossaryFilterSciences],
                ['psychology_spiritual', t.glossaryFilterSpiritual],
              ] as const
            ).map(([catKey, label]) => {
              const active = glossaryCategory === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setGlossaryCategory(catKey)}
                  className={`px-3 py-1.5 min-h-[36px] rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                      : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-80">
            <Search className="h-4 w-4 text-[#4B5E63] dark:text-[#A4B7BD] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="search"
              value={glossarySearch}
              onChange={(e) => setGlossarySearch(e.target.value)}
              placeholder={t.glossarySearchPlaceholder}
              aria-label={t.glossarySearchPlaceholder}
              className="w-full min-h-[40px] ps-9 pe-9 py-1.5 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-xs sm:text-sm text-[#0F1F24] dark:text-[#F2EDE2] placeholder:text-[#4B5E63]/70 dark:placeholder:text-[#A4B7BD]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D414F] dark:focus-visible:ring-[#E5B254]"
            />
            {glossarySearch && (
              <button
                type="button"
                onClick={() => setGlossarySearch('')}
                aria-label={t.searchClear}
                className="absolute top-1/2 -translate-y-1/2 end-2 p-1 rounded text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Glossary Cards */}
        {filteredGlossary.length === 0 ? (
          <div className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-8 text-center space-y-2">
            <p className="font-editorial text-lg font-bold text-[#0F1F24] dark:text-[#F2EDE2]">
              {t.noResultsTitle}
            </p>
            <button
              type="button"
              onClick={() => {
                setGlossaryCategory('all');
                setGlossarySearch('');
              }}
              className="text-xs sm:text-sm font-semibold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
            >
              {t.resetFilters}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {filteredGlossary.map((item) => {
              const axisTitle =
                categories.find((c) => c.id === item.relatedAxis)?.title ??
                item.relatedAxis;
              return (
                <article
                  key={item.id}
                  className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-5 sm:p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-semibold text-[#9A6616] dark:text-[#E5B254]">
                      <span>{categoryLabelFor(item.category)}</span>
                      <span className="mx-1.5 text-[#4B5E63] dark:text-[#A4B7BD]">·</span>
                      <span className="text-[#4B5E63] dark:text-[#A4B7BD]">{axisTitle}</span>
                    </p>
                    <h3 className="font-editorial text-lg sm:text-xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
                      {item.termByLang[lang] ?? item.termByLang.ar}
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed text-[#0F1F24]/90 dark:text-[#F2EDE2]/90">
                      {item.definitionByLang[lang] ?? item.definitionByLang.ar}
                    </p>
                    <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] p-3 space-y-1">
                      <p className="text-[11px] font-bold text-[#0D414F] dark:text-[#E5B254]">
                        {t.glossaryAzharNoteLabel}
                      </p>
                      <p className="text-xs leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD]">
                        {item.azharClarificationByLang[lang] ??
                          item.azharClarificationByLang.ar}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => onOpenEncyclopedia(item.relatedEncyclopediaId)}
                      className="inline-flex items-center gap-1 text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
                    >
                      <span>{t.glossaryOpenEncyclopediaCta}</span>
                      <ArrowIcon className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onAskRafeeqy(item.termByLang[lang] ?? item.termByLang.ar)
                      }
                      className="text-[#9A6616] dark:text-[#E5B254] hover:underline cursor-pointer"
                    >
                      {t.scholarAskButton}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Zone C: Practical Youth Faith Case Studies */}
      <section
        aria-label={t.youthCasesTitle}
        className="border-t border-[#E3DDD1] dark:border-[#1E343D] pt-10 space-y-6"
      >
        <div className="space-y-2 max-w-3xl">
          <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
            {t.youthCasesTitle}
          </h2>
          <p className="text-sm sm:text-base leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD]">
            {t.youthCasesSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Case List Selector */}
          <div className="lg:col-span-4 space-y-2">
            {YOUTH_CASE_STUDIES.map((cs, idx) => {
              const selected = idx === activeCaseIndex;
              return (
                <button
                  key={cs.id}
                  type="button"
                  onClick={() => setActiveCaseIndex(idx)}
                  className={`w-full text-start rounded-md border px-3.5 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                      : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254]'
                  }`}
                >
                  <span
                    className={`tabular-nums text-xs font-bold pt-0.5 shrink-0 ${
                      selected
                        ? 'text-[#E5B254] dark:text-[#081216]'
                        : 'text-[#9A6616] dark:text-[#E5B254]'
                    }`}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p
                      className={`text-[11px] font-semibold ${
                        selected
                          ? 'text-[#E5B254] dark:text-[#081216]/80'
                          : 'text-[#9A6616] dark:text-[#E5B254]'
                      }`}
                    >
                      {cs.tagByLang[lang] ?? cs.tagByLang.ar}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold leading-snug">
                      {cs.titleByLang[lang] ?? cs.titleByLang.ar}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Case Diagnosis & 3-Step Al-Azhar Remedy */}
          <article className="lg:col-span-8 rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-6 sm:p-8 space-y-5">
            <div className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-4 space-y-1.5">
              <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
                {activeCase.tagByLang[lang] ?? activeCase.tagByLang.ar}
              </p>
              <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
                {activeCase.titleByLang[lang] ?? activeCase.titleByLang.ar}
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] p-4 space-y-1.5">
                <p className="text-xs font-bold text-[#9A6616] dark:text-[#E5B254]">
                  {t.youthCaseScenarioLabel}
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-[#0F1F24]/90 dark:text-[#F2EDE2]/90">
                  {activeCase.scenarioByLang[lang] ?? activeCase.scenarioByLang.ar}
                </p>
              </div>

              <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F1ECE1]/60 dark:bg-[#13262E] p-4 space-y-1.5">
                <p className="text-xs font-bold text-[#0D414F] dark:text-[#E5B254]">
                  {t.youthCaseDiagnosisLabel}
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-[#0F1F24]/90 dark:text-[#F2EDE2]/90">
                  {activeCase.diagnosisByLang[lang] ?? activeCase.diagnosisByLang.ar}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#0D414F] dark:text-[#E5B254]">
                {t.youthCaseRemedyLabel}
              </p>
              <ol className="space-y-2">
                {(activeCase.remedyStepsByLang[lang] ?? activeCase.remedyStepsByLang.ar).map(
                  (stepText, sIdx) => (
                    <li
                      key={sIdx}
                      className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed text-[#0F1F24] dark:text-[#F2EDE2]"
                    >
                      <span className="tabular-nums font-bold text-[#9A6616] dark:text-[#E5B254] shrink-0">
                        {String(sIdx + 1).padStart(2, '0')}.
                      </span>
                      <span>{stepText}</span>
                    </li>
                  )
                )}
              </ol>
            </div>

            <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] flex flex-wrap items-center gap-2.5">
              {onOpenQuestion && (
                <button
                  type="button"
                  onClick={() => onOpenQuestion(activeCase.relatedQuestionId, 'youth_faith')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md text-xs sm:text-sm font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Layers className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.youthCaseOpenQuestionCta}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onOpenBook(
                    activeCase.relatedBookId,
                    0,
                    activeCase.relatedEncyclopediaId
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#9A6616] dark:text-[#E5B254]" />
                <span>{t.certaintyOpenBookCta}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onAskRafeeqy(activeCase.titleByLang[lang] ?? activeCase.titleByLang.ar)
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0D414F] dark:text-[#E5B254] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <MessageCircleHeart className="h-3.5 w-3.5 shrink-0" />
                <span>{t.certaintyAskRafeeqyCta}</span>
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* Bottom Action Bar */}
      <div className="pt-4 border-t border-[#E3DDD1] dark:border-[#1E343D] flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('axis', 'all')}
          className="inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] rounded-md text-sm font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] transition-colors cursor-pointer"
        >
          {t.exploreAllCta}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('immunity')}
          className="inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] rounded-md border border-[#0D414F] dark:border-[#E5B254] bg-white dark:bg-[#0E1C22] text-sm font-semibold text-[#0D414F] dark:text-[#E5B254] hover:bg-[#0D414F]/5 dark:hover:bg-[#E5B254]/10 transition-colors cursor-pointer"
        >
          {t.navImmunity}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('academy')}
          className="inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] rounded-md border border-[#0D414F] dark:border-[#E5B254] bg-white dark:bg-[#0E1C22] text-sm font-semibold text-[#0D414F] dark:text-[#E5B254] hover:bg-[#0D414F]/5 dark:hover:bg-[#E5B254]/10 transition-colors cursor-pointer"
        >
          {t.navAcademy}
        </button>
      </div>
    </div>
  );
}
