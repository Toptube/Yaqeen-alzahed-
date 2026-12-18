import { ArrowLeft, ArrowRight, Home, MessageCircleHeart } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AcademyHubView } from './components/AcademyHubView';
import { AlZahidLogo } from './components/AlZahidLogo';
import { AxisView } from './components/AxisView';
import { BookReaderView } from './components/BookReaderView';
import { BookmarksView } from './components/BookmarksView';
import { EncyclopediaDetailView } from './components/EncyclopediaDetailView';
import { EncyclopediasView } from './components/EncyclopediasView';
import { EpisodeDetailView } from './components/EpisodeAndTrackViews';
import { HeroOverview } from './components/HeroOverview';
import { ImmunityHubView } from './components/ImmunityHubView';
import { MethodologyView } from './components/MethodologyView';
import { Navbar } from './components/Navbar';
import { RafeeqyChat } from './components/RafeeqyChat';
import { SidebarDrawer } from './components/SidebarDrawer';
import { loadQuestionsByLanguage } from './data';
import { getAzharBookById, getEncyclopediaById } from './data/azharEncyclopedias';
import { CATEGORIES_BY_LANG, LANGUAGES, UI_TRANSLATIONS } from './data/locales';
import { getVisualDebateById } from './data/visualDebates';
import type {
  AppPage,
  CategoryId,
  ChatMessage,
  DoubtEntry,
  LanguageCode,
  NavStateSnapshot,
} from './types/encyclopedia';

const STORAGE_LANG_KEY = 'alzahid_doubts_lang';
const STORAGE_THEME_KEY = 'alzahid_doubts_theme';
const STORAGE_BOOKMARKS_KEY = 'alzahid_doubts_bookmarks';
const SESSION_CHAT_KEY = 'alzahid_rafeeqy_chat';

function readInitialLang(): LanguageCode {
  try {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    if (saved && LANGUAGES.some((l) => l.code === saved)) {
      return saved as LanguageCode;
    }
  } catch {
    // Storage restricted
  }
  return 'ar';
}

function readInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // Storage restricted
  }
  return 'light';
}

function readInitialBookmarks(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_BOOKMARKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is string => typeof id === 'string');
      }
    }
  } catch {
    // Storage restricted
  }
  return [];
}

function readInitialChat(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(SESSION_CHAT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Storage restricted
  }
  return [];
}

export default function App() {
  const [lang, setLang] = useState<LanguageCode>(readInitialLang);
  const [theme, setTheme] = useState<'light' | 'dark'>(readInitialTheme);
  const [bookmarks, setBookmarks] = useState<string[]>(readInitialBookmarks);

  // Single-view navigation state + in-app Back & Forward history stacks
  const [currentPage, setCurrentPage] = useState<AppPage>('home');
  const [selectedAxis, setSelectedAxis] = useState<CategoryId | 'all'>('all');
  const [activeEncyclopediaId, setActiveEncyclopediaId] = useState<string | null>(null);
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [activeBookPageIndex, setActiveBookPageIndex] = useState<number>(0);
  const [activeEpisodeId, setActiveEpisodeId] = useState<string | null>(null);
  const [navHistory, setNavHistory] = useState<NavStateSnapshot[]>([]);
  const [navForwardHistory, setNavForwardHistory] = useState<NavStateSnapshot[]>([]);

  const [focusedQuestionId, setFocusedQuestionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<DoubtEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(readInitialChat);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [immunityInitialTab, setImmunityInitialTab] = useState<'quiz' | 'dialogue'>('quiz');
  const [rafeeqyDrawerOpen, setRafeeqyDrawerOpen] = useState(false);
  const [pendingRafeeqyPrompt, setPendingRafeeqyPrompt] = useState<string | null>(null);

  const langMeta = useMemo(
    () => LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0],
    [lang]
  );
  const t = UI_TRANSLATIONS[lang] ?? UI_TRANSLATIONS.ar;
  const categories = CATEGORIES_BY_LANG[lang] ?? CATEGORIES_BY_LANG.ar;

  const activeBook = useMemo(() => getAzharBookById(activeBookId), [activeBookId]);
  const activeEncyclopedia = useMemo(
    () => getEncyclopediaById(activeEncyclopediaId ?? activeBook?.encyclopediaId),
    [activeEncyclopediaId, activeBook]
  );
  const activeEpisode = useMemo(() => getVisualDebateById(activeEpisodeId), [activeEpisodeId]);

  // Lazy-load active language Q&A JSON
  useEffect(() => {
    let active = true;
    loadQuestionsByLanguage(lang).then((data) => {
      if (active) setQuestions(data);
    });
    return () => {
      active = false;
    };
  }, [lang]);

  // Sync HTML dir/lang attributes & localStorage
  useEffect(() => {
    document.documentElement.lang = langMeta.code;
    document.documentElement.dir = langMeta.dir;
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang, langMeta]);

  // Sync dark mode class & localStorage
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Persist bookmarks
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // Ignore storage errors
    }
  }, [bookmarks]);

  // Persist Rafeeqy session dialogue
  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_CHAT_KEY, JSON.stringify(chatMessages.slice(-24)));
    } catch {
      // Ignore storage errors
    }
  }, [chatMessages]);

  // Close drawers on Escape key
  useEffect(() => {
    if (!rafeeqyDrawerOpen && !sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRafeeqyDrawerOpen(false);
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rafeeqyDrawerOpen, sidebarOpen]);

  const currentSnapshot = useCallback(
    (): NavStateSnapshot => ({
      page: currentPage,
      axis: selectedAxis,
      encyclopediaId: activeEncyclopediaId,
      bookId: activeBookId,
      bookPageIndex: activeBookPageIndex,
      episodeId: activeEpisodeId,
    }),
    [
      currentPage,
      selectedAxis,
      activeEncyclopediaId,
      activeBookId,
      activeBookPageIndex,
      activeEpisodeId,
    ]
  );

  // Push current screen snapshot onto internal history stack before transitioning
  const pushHistorySnapshot = useCallback(() => {
    const snap = currentSnapshot();
    setNavHistory((prev) => [...prev.slice(-24), snap]);
    setNavForwardHistory([]);
  }, [currentSnapshot]);

  // Support deep linking via URL hash (e.g. #existential-01)
  useEffect(() => {
    const syncFromHash = () => {
      const hashId = window.location.hash.replace(/^#/, '').trim();
      if (!hashId || questions.length === 0) return;
      const found = questions.find((q) => q.id === hashId);
      if (found) {
        setSelectedAxis(found.category_id);
        setFocusedQuestionId(found.id);
        setCurrentPage('axis');
      }
    };

    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [questions]);

  const handleNavigateHome = useCallback(() => {
    if (currentPage !== 'home') {
      pushHistorySnapshot();
    }
    setCurrentPage('home');
    setFocusedQuestionId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage, pushHistorySnapshot]);

  const handleNavigate = useCallback(
    (page: AppPage, axis?: CategoryId | 'all') => {
      if (page === 'home') {
        handleNavigateHome();
        return;
      }
      if (page !== currentPage || (axis && axis !== selectedAxis)) {
        pushHistorySnapshot();
      }
      setCurrentPage(page);
      if (axis) {
        setSelectedAxis(axis);
      }
      if (page === 'scholar') {
        setRafeeqyDrawerOpen(false);
      }
      setFocusedQuestionId(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentPage, selectedAxis, handleNavigateHome, pushHistorySnapshot]
  );

  const handleSelectAxis = useCallback(
    (axis: CategoryId | 'all') => {
      if (currentPage !== 'axis' || selectedAxis !== axis) {
        pushHistorySnapshot();
      }
      setSelectedAxis(axis);
      setFocusedQuestionId(null);
      setCurrentPage('axis');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentPage, selectedAxis, pushHistorySnapshot]
  );

  const handleOpenQuestion = useCallback(
    (questionId: string, axis: CategoryId = 'youth_faith') => {
      pushHistorySnapshot();
      setSelectedAxis(axis);
      setFocusedQuestionId(questionId);
      setCurrentPage('axis');
    },
    [pushHistorySnapshot]
  );

  const handleOpenEncyclopedia = useCallback(
    (encyclopediaId: string) => {
      if (!getEncyclopediaById(encyclopediaId)) {
        setCurrentPage('encyclopedias');
        setSidebarOpen(false);
        setRafeeqyDrawerOpen(false);
        return;
      }
      if (currentPage !== 'encyclopedia' || activeEncyclopediaId !== encyclopediaId) {
        pushHistorySnapshot();
      }
      setActiveEncyclopediaId(encyclopediaId);
      setCurrentPage('encyclopedia');
      setRafeeqyDrawerOpen(false);
      setSidebarOpen(false);
      setFocusedQuestionId(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentPage, activeEncyclopediaId, pushHistorySnapshot]
  );

  const handleOpenBook = useCallback(
    (bookId: string, pageIndex = 0, encyclopediaId?: string) => {
      const targetBook = getAzharBookById(bookId);
      if (!targetBook) {
        setCurrentPage('encyclopedias');
        setRafeeqyDrawerOpen(false);
        setSidebarOpen(false);
        return;
      }
      const resolvedEncId = encyclopediaId ?? targetBook.encyclopediaId ?? activeEncyclopediaId;
      if (currentPage !== 'book' || activeBookId !== bookId) {
        pushHistorySnapshot();
      }
      if (resolvedEncId) setActiveEncyclopediaId(resolvedEncId);
      setActiveBookId(bookId);
      setActiveBookPageIndex(Math.max(0, pageIndex));
      setCurrentPage('book');
      setRafeeqyDrawerOpen(false);
      setSidebarOpen(false);
      setFocusedQuestionId(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentPage, activeBookId, activeEncyclopediaId, pushHistorySnapshot]
  );

  const restoreSnapshot = useCallback((snap: NavStateSnapshot) => {
    let safePage = snap.page;
    if (safePage === 'book' && !getAzharBookById(snap.bookId)) {
      safePage = 'encyclopedias';
    } else if (safePage === 'encyclopedia' && !getEncyclopediaById(snap.encyclopediaId)) {
      safePage = 'encyclopedias';
    } else if (safePage === 'episode' && !getVisualDebateById(snap.episodeId)) {
      safePage = 'academy';
    }
    setCurrentPage(safePage);
    if (snap.axis) setSelectedAxis(snap.axis);
    if (snap.encyclopediaId !== undefined) setActiveEncyclopediaId(snap.encyclopediaId);
    if (snap.bookId !== undefined) setActiveBookId(snap.bookId);
    if (snap.bookPageIndex !== undefined) setActiveBookPageIndex(snap.bookPageIndex);
    if (snap.episodeId !== undefined) setActiveEpisodeId(snap.episodeId);
    setFocusedQuestionId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenAcademy = useCallback(() => {
    if (currentPage !== 'academy') {
      pushHistorySnapshot();
    }
    setCurrentPage('academy');
    setRafeeqyDrawerOpen(false);
    setSidebarOpen(false);
    setFocusedQuestionId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage, pushHistorySnapshot]);

  const handleOpenEpisode = useCallback(
    (episodeId: string) => {
      if (!getVisualDebateById(episodeId)) {
        handleOpenAcademy();
        return;
      }
      if (currentPage !== 'episode' || activeEpisodeId !== episodeId) {
        pushHistorySnapshot();
      }
      setActiveEpisodeId(episodeId);
      setCurrentPage('episode');
      setRafeeqyDrawerOpen(false);
      setSidebarOpen(false);
      setFocusedQuestionId(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentPage, activeEpisodeId, pushHistorySnapshot, handleOpenAcademy]
  );

  const handleGoBack = useCallback(() => {
    if (navHistory.length === 0) {
      if (currentPage !== 'home') {
        const snap = currentSnapshot();
        setNavForwardHistory((prev) => [snap, ...prev].slice(0, 24));
      }
      setCurrentPage('home');
      setFocusedQuestionId(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const previous = navHistory[navHistory.length - 1];
    const snap = currentSnapshot();
    setNavHistory((prev) => prev.slice(0, -1));
    setNavForwardHistory((prev) => [snap, ...prev].slice(0, 24));
    restoreSnapshot(previous);
  }, [navHistory, currentPage, currentSnapshot, restoreSnapshot]);

  const handleGoForward = useCallback(() => {
    if (navForwardHistory.length === 0) return;
    const next = navForwardHistory[0];
    const snap = currentSnapshot();
    setNavForwardHistory((prev) => prev.slice(1));
    setNavHistory((prev) => [...prev.slice(-24), snap]);
    restoreSnapshot(next);
  }, [navForwardHistory, currentSnapshot, restoreSnapshot]);

  const handleToggleBookmark = (id: string) => {
    setBookmarks((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleAskRafeeqy = useCallback(
    (questionText: string) => {
      setPendingRafeeqyPrompt(questionText);
      if (currentPage !== 'scholar') {
        setRafeeqyDrawerOpen(true);
      }
    },
    [currentPage]
  );

  const handleConsumePendingPrompt = useCallback(() => {
    setPendingRafeeqyPrompt(null);
  }, []);

  // Compute human-readable current location label for the inner-page Back / Forward / Home bar
  const currentBreadcrumbTitle = useMemo(() => {
    if (currentPage === 'axis') {
      if (selectedAxis === 'all') return t.navAllQuestions;
      return categories.find((c) => c.id === selectedAxis)?.title ?? t.navAxes;
    }
    if (currentPage === 'encyclopedia' && activeEncyclopedia) {
      return activeEncyclopedia.titleByLang[lang] ?? activeEncyclopedia.titleByLang.ar;
    }
    if (currentPage === 'book' && activeBook) {
      return activeBook.titleByLang[lang] ?? activeBook.titleByLang.ar;
    }
    if (currentPage === 'episode' && activeEpisode) {
      return activeEpisode.titleByLang[lang] ?? activeEpisode.titleByLang.ar;
    }
    if (currentPage === 'academy') return t.navAcademy;
    if (currentPage === 'encyclopedias') return t.navEncyclopedias;
    if (currentPage === 'classical') return t.encTabLibrary;
    if (currentPage === 'itqan') return t.encTabItqan;
    if (currentPage === 'scholar') return t.navScholar;
    if (currentPage === 'immunity') return t.navImmunity;
    if (currentPage === 'bookmarks') return t.navBookmarks;
    if (currentPage === 'methodology') return t.navMethodology;
    return t.navHome;
  }, [
    currentPage,
    selectedAxis,
    categories,
    activeEncyclopedia,
    activeBook,
    activeEpisode,
    lang,
    t,
  ]);

  const BackArrowIcon = langMeta.dir === 'rtl' ? ArrowRight : ArrowLeft;
  const ForwardArrowIcon = langMeta.dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6F1] text-[#0F1F24] dark:bg-[#081216] dark:text-[#F2EDE2] transition-colors">
      <Navbar
        t={t}
        lang={lang}
        theme={theme}
        currentPage={currentPage}
        selectedAxis={selectedAxis}
        bookmarksCount={bookmarks.length}
        onChangeLang={setLang}
        onToggleTheme={handleToggleTheme}
        onNavigate={handleNavigate}
        onOpenSidebar={() => setSidebarOpen(true)}
      />

      {/* Direction-Aware Categorized Sidebar Drawer (Left in Arabic/RTL, Right in English/LTR) */}
      <SidebarDrawer
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        t={t}
        lang={lang}
        dir={langMeta.dir}
        currentPage={currentPage}
        selectedAxis={selectedAxis}
        activeEncyclopediaId={activeEncyclopedia?.id ?? activeEncyclopediaId}
        categories={categories}
        bookmarksCount={bookmarks.length}
        onNavigateHome={handleNavigateHome}
        onNavigateAxis={handleSelectAxis}
        onOpenEncyclopedia={handleOpenEncyclopedia}
        onNavigatePage={(page) => handleNavigate(page)}
      />

      <main className="flex-1 pb-12">
        {/* Clean Back, Forward, Home & Hub Navigation Strip inside Sub-Views */}
        {currentPage !== 'home' && (
          <div className="border-b border-[#E3DDD1] dark:border-[#1E343D] bg-white/70 dark:bg-[#0E1C22]/70 no-print">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={handleGoBack}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:border-[#0D414F] dark:hover:border-[#E5B254] cursor-pointer shrink-0 transition-colors"
                >
                  <BackArrowIcon className="h-3.5 w-3.5" />
                  <span>{t.navBack}</span>
                </button>

                <button
                  type="button"
                  disabled={navForwardHistory.length === 0}
                  onClick={handleGoForward}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:border-[#0D414F] dark:hover:border-[#E5B254] disabled:opacity-40 cursor-pointer disabled:cursor-default shrink-0 transition-colors"
                >
                  <span>{t.navForward}</span>
                  <ForwardArrowIcon className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleNavigateHome}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-xs font-medium text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0D414F] dark:hover:text-[#E5B254] hover:border-[#0D414F] dark:hover:border-[#E5B254] cursor-pointer shrink-0 transition-colors"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span>{t.navHome}</span>
                </button>

                <span className="text-xs text-[#4B5E63] dark:text-[#A4B7BD] hidden sm:inline">
                  /
                </span>
                <span className="text-xs font-semibold text-[#0F1F24] dark:text-[#F2EDE2] truncate hidden sm:inline">
                  {currentBreadcrumbTitle}
                </span>
              </div>

              {(currentPage === 'book' ||
                currentPage === 'encyclopedia' ||
                currentPage === 'classical' ||
                currentPage === 'itqan') && (
                <div className="flex items-center gap-3 shrink-0">
                  {currentPage === 'book' && activeEncyclopedia && (
                    <button
                      type="button"
                      onClick={() => handleOpenEncyclopedia(activeEncyclopedia.id)}
                      className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254] hover:underline cursor-pointer"
                    >
                      {activeEncyclopedia.titleByLang[lang] ?? activeEncyclopedia.titleByLang.ar}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleNavigate('encyclopedias')}
                    className="text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
                  >
                    {t.navEncyclopedias}
                  </button>
                </div>
              )}

              {currentPage === 'episode' && (
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenAcademy()}
                    className="text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
                  >
                    {t.navAcademy}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Single-View Page Renderer */}
        {currentPage === 'home' && (
          <HeroOverview
            t={t}
            dir={langMeta.dir}
            categories={categories}
            questions={questions}
            bookmarks={bookmarks}
            onSelectAxis={handleSelectAxis}
            onToggleBookmark={handleToggleBookmark}
            onAskRafeeqy={handleAskRafeeqy}
            onOpenMethodology={() => handleNavigate('methodology')}
            onOpenImmunity={(tab = 'quiz') => {
              setImmunityInitialTab(tab);
              handleNavigate('immunity');
            }}
            onOpenAcademy={handleOpenAcademy}
          />
        )}

        {currentPage === 'axis' && (
          <AxisView
            t={t}
            lang={lang}
            dir={langMeta.dir}
            categories={categories}
            questions={questions}
            selectedAxis={selectedAxis}
            bookmarks={bookmarks}
            focusedQuestionId={focusedQuestionId}
            onSelectAxis={handleSelectAxis}
            onToggleBookmark={handleToggleBookmark}
            onOpenBook={handleOpenBook}
            onAskRafeeqy={handleAskRafeeqy}
          />
        )}

        {currentPage === 'encyclopedias' && (
          <EncyclopediasView
            mode="shelf"
            t={t}
            lang={lang}
            dir={langMeta.dir}
            onOpenEncyclopedia={handleOpenEncyclopedia}
            onOpenBookPage={handleOpenBook}
            onNavigatePage={(p) => handleNavigate(p)}
            onAskRafeeqy={handleAskRafeeqy}
          />
        )}

        {currentPage === 'encyclopedia' && activeEncyclopedia && (
          <EncyclopediaDetailView
            encyclopedia={activeEncyclopedia}
            t={t}
            lang={lang}
            dir={langMeta.dir}
            onOpenVolume={(encId, bookId, startIdx = 0) =>
              handleOpenBook(bookId, startIdx, encId)
            }
          />
        )}

        {currentPage === 'book' && activeBook && (
          <BookReaderView
            book={activeBook}
            parentEncyclopedia={activeEncyclopedia}
            initialPageIndex={activeBookPageIndex}
            onPageIndexChange={setActiveBookPageIndex}
            onOpenEncyclopedia={handleOpenEncyclopedia}
            onSwitchVolume={(bookId, pgIdx = 0) =>
              handleOpenBook(bookId, pgIdx, activeEncyclopedia?.id)
            }
            t={t}
            lang={lang}
            dir={langMeta.dir}
            onAskRafeeqy={handleAskRafeeqy}
          />
        )}

        {((currentPage === 'book' && !activeBook) ||
          (currentPage === 'encyclopedia' && !activeEncyclopedia)) && (
          <EncyclopediasView
            mode="shelf"
            t={t}
            lang={lang}
            dir={langMeta.dir}
            onOpenEncyclopedia={handleOpenEncyclopedia}
            onOpenBookPage={handleOpenBook}
            onNavigatePage={(p) => handleNavigate(p)}
            onAskRafeeqy={handleAskRafeeqy}
          />
        )}

        {currentPage === 'classical' && (
          <EncyclopediasView
            mode="classical"
            t={t}
            lang={lang}
            dir={langMeta.dir}
            onOpenEncyclopedia={handleOpenEncyclopedia}
            onNavigatePage={(p) => handleNavigate(p)}
            onAskRafeeqy={handleAskRafeeqy}
          />
        )}

        {currentPage === 'itqan' && (
          <EncyclopediasView
            mode="itqan"
            t={t}
            lang={lang}
            dir={langMeta.dir}
            onOpenEncyclopedia={handleOpenEncyclopedia}
            onNavigatePage={(p) => handleNavigate(p)}
            onAskRafeeqy={handleAskRafeeqy}
          />
        )}

        {currentPage === 'scholar' && (
          <RafeeqyChat
            t={t}
            lang={lang}
            questions={questions}
            messages={chatMessages}
            pendingPrompt={pendingRafeeqyPrompt}
            onConsumePendingPrompt={handleConsumePendingPrompt}
            onUpdateMessages={setChatMessages}
            onOpenBook={(bookId, pgIdx = 0) => handleOpenBook(bookId, pgIdx)}
            onOpenEpisode={handleOpenEpisode}
          />
        )}

        {currentPage === 'immunity' && (
          <ImmunityHubView
            key={immunityInitialTab}
            t={t}
            lang={lang}
            dir={langMeta.dir}
            initialTab={immunityInitialTab}
            onSelectAxis={handleSelectAxis}
            onOpenQuestion={handleOpenQuestion}
            onOpenBook={handleOpenBook}
            onAskRafeeqy={handleAskRafeeqy}
          />
        )}

        {currentPage === 'academy' && (
          <AcademyHubView
            t={t}
            lang={lang}
            dir={langMeta.dir}
            onOpenEpisode={handleOpenEpisode}
          />
        )}

        {currentPage === 'episode' && activeEpisode && (
          <EpisodeDetailView
            episode={activeEpisode}
            t={t}
            lang={lang}
            dir={langMeta.dir}
            onSwitchEpisode={handleOpenEpisode}
            onReturnToHub={() => handleOpenAcademy()}
            onOpenQuestion={handleOpenQuestion}
            onOpenBook={handleOpenBook}
            onAskRafeeqy={handleAskRafeeqy}
          />
        )}

        {currentPage === 'episode' && !activeEpisode && (
          <AcademyHubView
            t={t}
            lang={lang}
            dir={langMeta.dir}
            onOpenEpisode={handleOpenEpisode}
          />
        )}

        {currentPage === 'bookmarks' && (
          <BookmarksView
            t={t}
            lang={lang}
            dir={langMeta.dir}
            categories={categories}
            questions={questions}
            bookmarks={bookmarks}
            onToggleBookmark={handleToggleBookmark}
            onExploreAll={(axis = 'all') => handleSelectAxis(axis)}
            onAskRafeeqy={handleAskRafeeqy}
          />
        )}

        {currentPage === 'methodology' && (
          <MethodologyView
            t={t}
            lang={lang}
            dir={langMeta.dir}
            onNavigate={handleNavigate}
            onSelectAxis={handleSelectAxis}
            onOpenQuestion={handleOpenQuestion}
            onOpenEncyclopedia={handleOpenEncyclopedia}
            onOpenBook={handleOpenBook}
            onAskRafeeqy={handleAskRafeeqy}
          />
        )}
      </main>

      {/* Floating «رفيقي» Chatbot Launcher */}
      {currentPage !== 'scholar' && !rafeeqyDrawerOpen && (
        <button
          type="button"
          onClick={() => setRafeeqyDrawerOpen(true)}
          aria-label={t.scholarTitle}
          title={t.scholarTitle}
          className="fixed bottom-5 end-5 z-30 inline-flex items-center gap-2 px-4 py-3 rounded-full shadow-lg border border-[#0D414F]/20 dark:border-[#E5B254]/30 bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] transition-transform hover:scale-105 cursor-pointer no-print"
        >
          <MessageCircleHeart className="h-5 w-5 shrink-0" />
          <span className="text-xs sm:text-sm font-bold whitespace-nowrap">{t.navScholar}</span>
        </button>
      )}

      {/* Slide-over «رفيقي» Multi-Turn Chat Drawer */}
      {rafeeqyDrawerOpen && currentPage !== 'scholar' && (
        <div className="fixed inset-0 z-50 flex justify-end no-print">
          <button
            type="button"
            aria-label="Close overlay"
            onClick={() => setRafeeqyDrawerOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
          />
          <aside
            aria-label={t.scholarTitle}
            className="relative w-full sm:w-[440px] max-w-full h-full bg-[#F8F6F1] dark:bg-[#081216] border-s border-[#E3DDD1] dark:border-[#1E343D] shadow-2xl z-10"
          >
            <RafeeqyChat
              isDrawer
              t={t}
              lang={lang}
              questions={questions}
              messages={chatMessages}
              pendingPrompt={pendingRafeeqyPrompt}
              onConsumePendingPrompt={handleConsumePendingPrompt}
              onUpdateMessages={setChatMessages}
              onOpenBook={(bookId, pgIdx = 0) => handleOpenBook(bookId, pgIdx)}
              onOpenEpisode={handleOpenEpisode}
              onCloseDrawer={() => setRafeeqyDrawerOpen(false)}
            />
          </aside>
        </div>
      )}

      <footer className="border-t border-[#E3DDD1] dark:border-[#1E343D] bg-[#F1ECE1]/50 dark:bg-[#0E1C22]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleNavigateHome}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <AlZahidLogo className="h-7 w-7" alt={t.brandName} />
            <span className="font-editorial font-bold text-sm text-[#0D414F] dark:text-[#E5B254]">
              {t.brandName}
            </span>
          </button>

          <div className="flex items-center gap-5 text-xs font-medium text-[#4B5E63] dark:text-[#A4B7BD]">
            <button
              type="button"
              onClick={() => handleNavigate('encyclopedias')}
              className="hover:text-[#0D414F] dark:hover:text-[#E5B254] cursor-pointer"
            >
              {t.navEncyclopedias}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('methodology')}
              className="hover:text-[#0D414F] dark:hover:text-[#E5B254] cursor-pointer"
            >
              {t.navMethodology}
            </button>
            <span className="hidden md:inline text-[#4B5E63]/80 dark:text-[#A4B7BD]/80">
              {t.footerNote}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
