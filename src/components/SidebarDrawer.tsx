import {
  BookMarked,
  BookOpen,
  ChevronDown,
  Compass,
  Home,
  Layers,
  Library,
  ScrollText,
  ShieldCheck,
  Tv,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { AZHAR_ENCYCLOPEDIAS, ENCYCLOPEDIA_DIVISIONS } from '../data/azharEncyclopedias';
import type {
  AppPage,
  CategoryId,
  CategoryMeta,
  LanguageCode,
  UITranslations,
} from '../types/encyclopedia';
import { AlZahidLogo } from './AlZahidLogo';

interface SidebarDrawerProps {
  open: boolean;
  onClose: () => void;
  t: UITranslations;
  lang: LanguageCode;
  dir: 'rtl' | 'ltr';
  currentPage: AppPage;
  selectedAxis: CategoryId | 'all';
  activeEncyclopediaId: string | null;
  categories: CategoryMeta[];
  bookmarksCount: number;
  onNavigateHome: () => void;
  onNavigateAxis: (axis: CategoryId | 'all') => void;
  onOpenEncyclopedia: (encyclopediaId: string) => void;
  onNavigatePage: (page: AppPage) => void;
}

export function SidebarDrawer({
  open,
  onClose,
  t,
  lang,
  dir,
  currentPage,
  selectedAxis,
  activeEncyclopediaId,
  categories,
  bookmarksCount,
  onNavigateHome,
  onNavigateAxis,
  onOpenEncyclopedia,
  onNavigatePage,
}: SidebarDrawerProps) {
  // Single-open mutually exclusive accordion state
  const [openAccordion, setOpenAccordion] = useState<string | null>(null);

  if (!open) return null;

  const toggleAccordion = (key: string) => {
    setOpenAccordion((prev) => (prev === key ? null : key));
  };

  // Arabic/Urdu (rtl) -> opens on the RIGHT edge; English/LTR -> opens on the LEFT edge
  const panelSideClass =
    dir === 'rtl'
      ? 'right-0 border-l border-[#E3DDD1] dark:border-[#1E343D]'
      : 'left-0 border-r border-[#E3DDD1] dark:border-[#1E343D]';

  const scholarlyDivisions = ENCYCLOPEDIA_DIVISIONS.filter((d) => d.id !== 'heritage');

  const closeAndRun = (fn: () => void) => {
    fn();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={t.navMenuOpen}>
      {/* Backdrop */}
      <button
        type="button"
        onClick={onClose}
        aria-label={t.navMenuClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px] cursor-pointer"
      />

      {/* Side Drawer Panel */}
      <aside
        className={`fixed top-0 bottom-0 w-[320px] sm:w-[360px] max-w-[90vw] bg-[#F8F6F1] dark:bg-[#081216] shadow-2xl flex flex-col z-10 ${panelSideClass}`}
      >
        {/* Drawer Header */}
        <div className="px-4 py-3.5 border-b border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => closeAndRun(onNavigateHome)}
            className="flex items-center gap-2.5 text-start cursor-pointer"
          >
            <AlZahidLogo className="h-8 w-8 shrink-0" alt={t.brandName} />
            <div className="min-w-0">
              <p className="font-editorial font-bold text-base text-[#0D414F] dark:text-[#E5B254] truncate">
                {t.brandName}
              </p>
              <p className="text-[11px] text-[#4B5E63] dark:text-[#A4B7BD] truncate">
                {t.branchTitle}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.navMenuClose}
            className="p-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Scrollable Categories */}
        <nav className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Section 1: Main Doubts & 8 Pillars */}
          <div className="space-y-1.5">
            <p className="px-2 text-[11px] font-bold text-[#9A6616] dark:text-[#E5B254]">
              {t.sidebarMainSection}
            </p>

            <button
              type="button"
              onClick={() => closeAndRun(onNavigateHome)}
              className={`w-full px-3 py-2.5 rounded-md text-start text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                currentPage === 'home'
                  ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] font-semibold'
                  : 'text-[#0F1F24] dark:text-[#F2EDE2] hover:bg-white dark:hover:bg-[#0E1C22]'
              }`}
            >
              <Home className="h-4 w-4 shrink-0" />
              <span>{t.navHome}</span>
            </button>

            <button
              type="button"
              onClick={() => closeAndRun(() => onNavigateAxis('all'))}
              className={`w-full px-3 py-2.5 rounded-md text-start text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                currentPage === 'axis' && selectedAxis === 'all'
                  ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] font-semibold'
                  : 'text-[#0F1F24] dark:text-[#F2EDE2] hover:bg-white dark:hover:bg-[#0E1C22]'
              }`}
            >
              <Layers className="h-4 w-4 shrink-0" />
              <span>{t.navAllQuestions}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleAccordion('axes')}
              aria-expanded={openAccordion === 'axes'}
              className="w-full px-3 py-2 rounded-md text-start text-xs font-semibold flex items-center justify-between text-[#4B5E63] dark:text-[#A4B7BD] hover:bg-white dark:hover:bg-[#0E1C22] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Compass className="h-3.5 w-3.5" />
                <span>{t.allAxesLabel} ({categories.length})</span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${openAccordion === 'axes' ? 'rotate-180' : ''}`}
              />
            </button>

            {openAccordion === 'axes' && (
              <div className="ps-3 space-y-1 border-s border-[#E3DDD1] dark:border-[#1E343D] ms-3">
                {categories.map((cat) => {
                  const active = currentPage === 'axis' && selectedAxis === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => closeAndRun(() => onNavigateAxis(cat.id))}
                      className={`w-full px-2.5 py-1.5 rounded text-start text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] font-semibold'
                          : 'text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0D414F] dark:hover:text-[#E5B254]'
                      }`}
                    >
                      {String(cat.order).padStart(2, '0')}. {cat.title}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 2: Categorized Al-Azhar Scholar Encyclopedias & Fatwas */}
          <div className="space-y-3 pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D]">
            <div className="px-2 flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-[#9A6616] dark:text-[#E5B254]">
                {t.sidebarEncyclopediasSection}
              </p>
              <button
                type="button"
                onClick={() => closeAndRun(() => onNavigatePage('encyclopedias'))}
                className="text-[11px] font-semibold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
              >
                {t.navEncyclopedias}
              </button>
            </div>

            {scholarlyDivisions.map((div) => {
              const items = AZHAR_ENCYCLOPEDIAS.filter((e) => e.divisionId === div.id);
              const divKey = `div:${div.id}`;
              const isExpanded = openAccordion === divKey;
              return (
                <div key={div.id} className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => toggleAccordion(divKey)}
                    aria-expanded={isExpanded}
                    className="w-full px-2.5 py-2 rounded-md text-start text-xs font-semibold flex items-center justify-between gap-2 text-[#0F1F24] dark:text-[#F2EDE2] bg-white/60 dark:bg-[#0E1C22]/70 border border-[#E3DDD1]/70 dark:border-[#1E343D]/70 hover:border-[#0D414F] dark:hover:border-[#E5B254] cursor-pointer"
                  >
                    <span className="leading-snug flex-1">
                      {div.titleByLang[lang] ?? div.titleByLang.ar}{' '}
                      <span className="tabular-nums text-[11px] text-[#9A6616] dark:text-[#E5B254]">
                        ({items.length})
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isExpanded && (
                    <div className="ps-2 space-y-1.5">
                      {items.map((enc) => {
                        const isOpenEnc =
                          (currentPage === 'encyclopedia' || currentPage === 'book') &&
                          activeEncyclopediaId === enc.id;
                        return (
                          <button
                            key={enc.id}
                            type="button"
                            onClick={() => closeAndRun(() => onOpenEncyclopedia(enc.id))}
                            className={`w-full px-3 py-2 rounded-md text-start transition-colors cursor-pointer ${
                              isOpenEnc
                                ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216]'
                                : 'bg-white dark:bg-[#0E1C22] text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] border border-[#E3DDD1]/80 dark:border-[#1E343D]/80'
                            }`}
                          >
                            <p className="text-xs font-semibold leading-snug">
                              {enc.sidebarLabelByLang[lang] ?? enc.titleByLang[lang] ?? enc.titleByLang.ar}
                            </p>
                            <p
                              className={`text-[11px] mt-0.5 truncate ${
                                isOpenEnc
                                  ? 'opacity-90'
                                  : 'text-[#4B5E63] dark:text-[#A4B7BD]'
                              }`}
                            >
                              {lang === 'ar' || lang === 'ur' ? enc.statsLabelAr : enc.statsLabelEn}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Section 3: Classical Library & Hadith Concordance (Single-Open Accordion) */}
          <div className="space-y-1.5 pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D]">
            <button
              type="button"
              onClick={() => toggleAccordion('heritage')}
              aria-expanded={openAccordion === 'heritage'}
              className="w-full px-2 py-1.5 rounded-md flex items-center justify-between text-[11px] font-bold text-[#9A6616] dark:text-[#E5B254] hover:bg-white dark:hover:bg-[#0E1C22] cursor-pointer"
            >
              <span>{t.sidebarHeritageSection}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  openAccordion === 'heritage' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openAccordion === 'heritage' && (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => closeAndRun(() => onNavigatePage('classical'))}
                  className={`w-full px-3 py-2.5 rounded-md text-start text-xs sm:text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                    currentPage === 'classical'
                      ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] font-semibold'
                      : 'text-[#0F1F24] dark:text-[#F2EDE2] hover:bg-white dark:hover:bg-[#0E1C22]'
                  }`}
                >
                  <Library className="h-4 w-4 shrink-0" />
                  <span>{t.encTabLibrary}</span>
                </button>

                <button
                  type="button"
                  onClick={() => closeAndRun(() => onNavigatePage('itqan'))}
                  className={`w-full px-3 py-2.5 rounded-md text-start text-xs sm:text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                    currentPage === 'itqan'
                      ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] font-semibold'
                      : 'text-[#0F1F24] dark:text-[#F2EDE2] hover:bg-white dark:hover:bg-[#0E1C22]'
                  }`}
                >
                  <ScrollText className="h-4 w-4 shrink-0" />
                  <span>{t.encTabItqan}</span>
                </button>
              </div>
            )}
          </div>

          {/* Section 4: Rafeeqy & Study Tools (Single-Open Accordion) */}
          <div className="space-y-1.5 pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D]">
            <button
              type="button"
              onClick={() => toggleAccordion('tools')}
              aria-expanded={openAccordion === 'tools'}
              className="w-full px-2 py-1.5 rounded-md flex items-center justify-between text-[11px] font-bold text-[#9A6616] dark:text-[#E5B254] hover:bg-white dark:hover:bg-[#0E1C22] cursor-pointer"
            >
              <span>{t.sidebarToolsSection}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  openAccordion === 'tools' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openAccordion === 'tools' && (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => closeAndRun(() => onNavigatePage('immunity'))}
                  className={`w-full px-3 py-2.5 rounded-md text-start text-xs sm:text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                    currentPage === 'immunity'
                      ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] font-semibold'
                      : 'text-[#0F1F24] dark:text-[#F2EDE2] hover:bg-white dark:hover:bg-[#0E1C22]'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>{t.navImmunity}</span>
                </button>

                <button
                  type="button"
                  onClick={() => closeAndRun(() => onNavigatePage('academy'))}
                  className={`w-full px-3 py-2.5 rounded-md text-start text-xs sm:text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                    currentPage === 'academy' || currentPage === 'episode'
                      ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] font-semibold'
                      : 'text-[#0F1F24] dark:text-[#F2EDE2] hover:bg-white dark:hover:bg-[#0E1C22]'
                  }`}
                >
                  <Tv className="h-4 w-4 shrink-0" />
                  <span>{t.navAcademy}</span>
                </button>

                <button
                  type="button"
                  onClick={() => closeAndRun(() => onNavigatePage('bookmarks'))}
                  className={`w-full px-3 py-2.5 rounded-md text-start text-xs sm:text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer tabular-nums ${
                    currentPage === 'bookmarks'
                      ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] font-semibold'
                      : 'text-[#0F1F24] dark:text-[#F2EDE2] hover:bg-white dark:hover:bg-[#0E1C22]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <BookMarked className="h-4 w-4 shrink-0" />
                    <span>{t.navBookmarks}</span>
                  </span>
                  {bookmarksCount > 0 && <span>{bookmarksCount}</span>}
                </button>

                <button
                  type="button"
                  onClick={() => closeAndRun(() => onNavigatePage('methodology'))}
                  className={`w-full px-3 py-2.5 rounded-md text-start text-xs sm:text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                    currentPage === 'methodology'
                      ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] font-semibold'
                      : 'text-[#0F1F24] dark:text-[#F2EDE2] hover:bg-white dark:hover:bg-[#0E1C22]'
                  }`}
                >
                  <BookOpen className="h-4 w-4 shrink-0" />
                  <span>{t.navMethodology}</span>
                </button>
              </div>
            )}
          </div>
        </nav>
      </aside>
    </div>
  );
}
