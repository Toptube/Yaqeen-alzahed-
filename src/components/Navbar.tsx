import { ChevronDown, Flag, Menu, Moon, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LANGUAGES } from '../data/locales';
import type {
  AppPage,
  CategoryId,
  LanguageCode,
  UITranslations,
} from '../types/encyclopedia';
import { AlZahidLogo } from './AlZahidLogo';

interface NavbarProps {
  t: UITranslations;
  lang: LanguageCode;
  theme: 'light' | 'dark';
  currentPage: AppPage;
  selectedAxis: CategoryId | 'all';
  bookmarksCount: number;
  onChangeLang: (lang: LanguageCode) => void;
  onToggleTheme: () => void;
  onNavigate: (page: AppPage, axis?: CategoryId | 'all') => void;
  onOpenSidebar: () => void;
}

export function Navbar({
  t,
  lang,
  theme,
  currentPage,
  selectedAxis,
  bookmarksCount,
  onChangeLang,
  onToggleTheme,
  onNavigate,
  onOpenSidebar,
}: NavbarProps) {
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeLang = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];
  const isAllQuestionsActive = currentPage === 'axis' && selectedAxis === 'all';
  const isAxesActive =
    currentPage === 'home' || (currentPage === 'axis' && selectedAxis !== 'all');
  const isEncyclopediasActive =
    currentPage === 'encyclopedias' ||
    currentPage === 'encyclopedia' ||
    currentPage === 'book' ||
    currentPage === 'classical' ||
    currentPage === 'itqan';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-40 h-[56px] md:h-[60px] border-b border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1]/95 dark:bg-[#081216]/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1 (Opening Side — Right in Arabic RTL, Left in English LTR): 3-Line Menu Button + Al-Zahid Logo */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label={t.navMenuOpen}
            title={t.navMenuOpen}
            className="inline-flex items-center justify-center w-[40px] h-[38px] rounded-md border border-[#0D414F]/30 dark:border-[#E5B254]/40 bg-white dark:bg-[#0E1C22] text-[#0D414F] dark:text-[#E5B254] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer shrink-0"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('home')}
            title={t.brandName}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D414F] dark:focus-visible:ring-[#E5B254] rounded-md py-1"
          >
            <AlZahidLogo className="h-8 w-8 md:h-9 md:w-9 shrink-0" alt={t.brandName} />
            <span className="font-editorial font-bold text-base sm:text-lg md:text-xl tracking-tight text-[#0D414F] dark:text-[#E5B254] whitespace-nowrap">
              {t.brandName}
            </span>
          </button>
        </div>

        {/* Zone 2: Clean Desktop Navigation Links (Single-line) */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-5 lg:gap-6 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`whitespace-nowrap shrink-0 py-1.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              isAxesActive
                ? 'border-[#0D414F] dark:border-[#E5B254] text-[#0D414F] dark:text-[#E5B254]'
                : 'border-transparent text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2]'
            }`}
          >
            {t.navAxes}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('axis', 'all')}
            className={`whitespace-nowrap shrink-0 py-1.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              isAllQuestionsActive
                ? 'border-[#0D414F] dark:border-[#E5B254] text-[#0D414F] dark:text-[#E5B254]'
                : 'border-transparent text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2]'
            }`}
          >
            {t.navAllQuestions}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('encyclopedias')}
            className={`whitespace-nowrap shrink-0 py-1.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              isEncyclopediasActive
                ? 'border-[#0D414F] dark:border-[#E5B254] text-[#0D414F] dark:text-[#E5B254]'
                : 'border-transparent text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2]'
            }`}
          >
            {t.navEncyclopedias}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('scholar')}
            className={`whitespace-nowrap shrink-0 py-1.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              currentPage === 'scholar'
                ? 'border-[#0D414F] dark:border-[#E5B254] text-[#0D414F] dark:text-[#E5B254]'
                : 'border-transparent text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2]'
            }`}
          >
            {t.navScholar}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('bookmarks')}
            className={`whitespace-nowrap shrink-0 py-1.5 text-sm font-medium border-b-2 transition-colors cursor-pointer tabular-nums ${
              currentPage === 'bookmarks'
                ? 'border-[#0D414F] dark:border-[#E5B254] text-[#0D414F] dark:text-[#E5B254]'
                : 'border-transparent text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2]'
            }`}
          >
            {t.navBookmarks}
            {bookmarksCount > 0 ? ` (${bookmarksCount})` : ''}
          </button>
        </nav>

        {/* Zone 3 (Trailing End — Left in Arabic RTL, Right in English LTR): Flag Language Selector + Theme Icon + 3-Line Hamburger Menu Button */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setLangMenuOpen((prev) => !prev)}
              aria-expanded={langMenuOpen}
              aria-haspopup="listbox"
              aria-label={t.languageLabel}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-xs font-medium text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Flag className="h-3.5 w-3.5 text-[#0D414F] dark:text-[#E5B254]" />
              <span className="text-sm leading-none" aria-hidden="true">
                {activeLang.flag}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[#4B5E63] dark:text-[#A4B7BD] transition-transform duration-150 ${
                  langMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {langMenuOpen && (
              <div
                role="listbox"
                aria-label={t.languageLabel}
                className="absolute end-0 mt-1.5 w-48 rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] shadow-lg py-1 z-50"
              >
                {LANGUAGES.map((item) => {
                  const selected = item.code === lang;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onChangeLang(item.code);
                        setLangMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2 text-start text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] font-semibold'
                          : 'text-[#0F1F24] dark:text-[#F2EDE2] hover:bg-[#F1ECE1] dark:hover:bg-[#13262E]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="text-base leading-none" aria-hidden="true">
                          {item.flag}
                        </span>
                        <span>{item.nativeName}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
            title={theme === 'dark' ? t.themeLight : t.themeDark}
            className="inline-flex items-center justify-center w-[38px] h-[38px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#E5B254]" />
            ) : (
              <Moon className="h-4 w-4 text-[#0D414F]" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
