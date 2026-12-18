import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronsLeft,
  ChevronsRight,
  Columns2,
  FileText,
  List,
  Loader2,
  MessageCircleHeart,
  RotateCcw,
  Search,
  Type,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AzharBookMeta,
  EncyclopediaCollectionMeta,
  LanguageCode,
  LiveBookHeading,
  LiveBookPageContent,
  UITranslations,
} from '../types/encyclopedia';
import { getAzharBookById } from '../data/azharEncyclopedias';
import { AudioReadButton } from './AudioReadButton';

interface BookReaderViewProps {
  book: AzharBookMeta;
  parentEncyclopedia?: EncyclopediaCollectionMeta | null;
  initialPageIndex?: number;
  onPageIndexChange?: (pageIndex: number) => void;
  onOpenEncyclopedia?: (encyclopediaId: string) => void;
  onSwitchVolume?: (bookId: string, pageIndex?: number) => void;
  t: UITranslations;
  lang: LanguageCode;
  dir: 'rtl' | 'ltr';
  onAskRafeeqy: (questionText: string) => void;
}

interface BookIndexPayload {
  id: string | number;
  name: string;
  info?: string;
  totalPages: number;
  sections?: Array<{ listId: number; titleAr: string; count: number; startPage: number }>;
  headings: LiveBookHeading[];
}

interface SearchHit {
  page: number;
  printedPage?: number;
  volume?: string;
  snippet: string;
}

function getBookPageCacheKey(book: AzharBookMeta, pg: number): string {
  return `${book.id}::${pg}`;
}

async function safeReadJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`HTTP ${res.status}: Invalid response from reader service`);
  }
}

async function fetchBookIndex(book: AzharBookMeta): Promise<BookIndexPayload> {
  const url =
    book.sourceType === 'bayan'
      ? `/api/bayan/volume/${encodeURIComponent(book.bayanVolumeId ?? book.id)}`
      : book.sourceType === 'library'
      ? `/api/library-book/${encodeURIComponent(book.libraryBookId ?? book.id)}`
      : book.sourceType === 'archive'
      ? `/api/archive-book/${encodeURIComponent(book.archiveBookId ?? book.id)}`
      : book.sourceType === 'rushdy'
      ? `/api/rushdy-book/${encodeURIComponent(book.rushdyBookId ?? 'rushdy-articles')}`
      : `/api/turath/book/${book.turathBookId}`;
  const res = await fetch(url);
  const data = await safeReadJson<BookIndexPayload & { error?: string }>(res);
  if (!res.ok) throw new Error(data.error || 'Unable to load book index');
  return data;
}

async function fetchBookPage(book: AzharBookMeta, pg: number): Promise<LiveBookPageContent> {
  const url =
    book.sourceType === 'bayan'
      ? `/api/bayan/article/${encodeURIComponent(book.bayanVolumeId ?? book.id)}/${pg}`
      : book.sourceType === 'library'
      ? `/api/library-book/${encodeURIComponent(book.libraryBookId ?? book.id)}/${pg}`
      : book.sourceType === 'archive'
      ? `/api/archive-book/${encodeURIComponent(book.archiveBookId ?? book.id)}/${pg}`
      : book.sourceType === 'rushdy'
      ? `/api/rushdy-book/${encodeURIComponent(book.rushdyBookId ?? 'rushdy-articles')}/${pg}`
      : `/api/turath/page/${book.turathBookId}/${pg}`;
  const res = await fetch(url);
  const data = await safeReadJson<LiveBookPageContent & { error?: string }>(res);
  if (!res.ok) throw new Error(data.error || 'Unable to load page');
  return data;
}

function SingleLiveBookSheet({
  pageData,
  loading,
  error,
  onRetry,
  totalPages,
  bookTitle,
  author,
  activeHeadingTitle,
  fontSizeClass,
  textLang,
  lang,
  t,
  onAskRafeeqy,
}: {
  pageData: LiveBookPageContent | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  totalPages: number;
  bookTitle: string;
  author: string;
  activeHeadingTitle: string;
  fontSizeClass: string;
  textLang: 'ar' | 'en';
  lang: LanguageCode;
  t: UITranslations;
  onAskRafeeqy: (questionText: string) => void;
}) {
  const isArabicOrUrdu = lang === 'ar' || lang === 'ur';
  const contentDir = textLang === 'en' ? 'ltr' : 'rtl';

  if (loading && !pageData) {
    return (
      <div className="min-h-[540px] p-8 bg-[#FBF9F5] dark:bg-[#0D1A20] flex flex-col items-center justify-center gap-3 text-sm text-[#4B5E63] dark:text-[#A4B7BD]">
        <Loader2 className="h-6 w-6 animate-spin text-[#0D414F] dark:text-[#E5B254]" />
        <span>
          {isArabicOrUrdu ? 'جاري فتح صفحات الكتاب الموثقة...' : 'Loading authenticated book page...'}
        </span>
      </div>
    );
  }

  if (error && !pageData) {
    return (
      <div className="min-h-[540px] p-8 bg-[#FBF9F5] dark:bg-[#0D1A20] flex flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-[#4B5E63] dark:text-[#A4B7BD]">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] text-xs font-semibold cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{isArabicOrUrdu ? 'إعادة التحميل' : 'Retry'}</span>
        </button>
      </div>
    );
  }

  if (!pageData) return null;

  const headingDisplay = pageData.headings.filter(Boolean).join(' · ') || activeHeadingTitle;

  return (
    <article className="flex flex-col justify-between h-full min-h-[560px] p-6 sm:p-9 bg-[#FBF9F5] dark:bg-[#0D1A20]">
      <div className="space-y-5">
        {/* Running Book Sheet Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E3DDD1] dark:border-[#1E343D] text-[11px] font-semibold text-[#4B5E63] dark:text-[#A4B7BD] tabular-nums">
          <span className="truncate">{bookTitle}</span>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-[#9A6616] dark:text-[#E5B254]">
              {pageData.volume && !/^\d+$/.test(pageData.volume) ? `${pageData.volume} · ` : ''}
              {pageData.volume && /^\d+$/.test(pageData.volume) && Number(pageData.volume) > 0
                ? `ج${pageData.volume} · `
                : ''}
              {t.bookPageLabel} {pageData.pageNumber.toLocaleString()} {t.bookOfLabel}{' '}
              {totalPages.toLocaleString()}
            </span>
            {pageData.paragraphs.length > 0 && (
              <AudioReadButton
                playerKey={`book-${pageData.bookId ?? bookTitle}-pg-${pageData.pageNumber}`}
                text={[headingDisplay, ...pageData.paragraphs].filter(Boolean).join('. ')}
                lang={textLang === 'en' ? 'en' : 'ar'}
                t={t}
                compact
              />
            )}
          </div>
        </div>

        {/* Context Language Note */}
        {textLang === 'ar' && !isArabicOrUrdu && (
          <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F1ECE1]/60 dark:bg-[#13262E] px-3.5 py-2.5 text-xs text-[#4B5E63] dark:text-[#A4B7BD]">
            Original Arabic scholarly text shown below in full ({totalPages.toLocaleString()} pages).
          </div>
        )}
        {textLang === 'en' && isArabicOrUrdu && (
          <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F1ECE1]/60 dark:bg-[#13262E] px-3.5 py-2.5 text-xs text-[#4B5E63] dark:text-[#A4B7BD]">
            النص الإنجليزي الأصلي الكامل بقلم الشيخ أحمد ديدات ({totalPages.toLocaleString()} صفحة) — ومتاح مترجماً بالكامل إلى العربية في المجلدات السابقة.
          </div>
        )}

        {/* Active Chapter / Essay Heading */}
        {headingDisplay && (
          <header className="space-y-1">
            <h2
              dir={contentDir}
              className="font-editorial text-xl sm:text-2xl font-bold leading-snug text-[#0D414F] dark:text-[#E5B254]"
            >
              {headingDisplay}
            </h2>
            <p className="text-xs text-[#4B5E63] dark:text-[#A4B7BD]">{author}</p>
          </header>
        )}

        {/* Authentic Scholarly Text */}
        <div dir={contentDir} className="space-y-3.5">
          {pageData.paragraphs.length > 0 ? (
            pageData.paragraphs.map((para, idx) => {
              const isSectionHeader =
                para.length < 95 &&
                (/^(?:مضمون الشبهة|وجوه? إبطال الشبهة|التفصيل|الخلاصة|المبحث|الفصل|الباب|أول[اًا]|ثاني[اًا]|ثالث[اًا]|رابع[اًا]|خامس[اًا]|CHAPTER|PART|SECTION)/i.test(
                  para
                ) ||
                  para.endsWith(':'));

              return (
                <p
                  key={idx}
                  className={`font-editorial leading-[1.95] text-justify ${
                    isSectionHeader
                      ? 'text-lg sm:text-xl font-bold text-[#0D414F] dark:text-[#E5B254] pt-2'
                      : `${fontSizeClass} text-[#0F1F24] dark:text-[#F2EDE2]`
                  }`}
                >
                  {para}
                </p>
              );
            })
          ) : (
            <p className="text-sm text-[#4B5E63] dark:text-[#A4B7BD] py-8 text-center">
              {isArabicOrUrdu ? 'صفحة عنوان أو فاصل مطبعي في الكتاب.' : 'Section divider page.'}
            </p>
          )}
        </div>
      </div>

      {/* Page Footnotes + Bottom Page Folio */}
      <footer className="mt-8 pt-4 border-t border-[#E3DDD1] dark:border-[#1E343D] space-y-3">
        {pageData.footnotes.length > 0 && (
          <div
            dir={contentDir}
            className="space-y-1 text-xs text-[#4B5E63] dark:text-[#A4B7BD] bg-white/60 dark:bg-[#081216]/60 rounded-md p-3.5 border border-[#E3DDD1]/70 dark:border-[#1E343D]/70"
          >
            <p className="font-semibold text-[#0F1F24] dark:text-[#F2EDE2] mb-1">
              {t.bookNotesLabel}:
            </p>
            {pageData.footnotes.map((note, idx) => (
              <p key={idx} className="leading-relaxed">
                {note}
              </p>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-[#4B5E63] dark:text-[#A4B7BD] tabular-nums">
            — {pageData.printedPage ?? pageData.pageNumber} —
          </span>
          <button
            type="button"
            onClick={() => onAskRafeeqy(headingDisplay || bookTitle)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#0D414F]/30 dark:border-[#E5B254]/40 bg-white dark:bg-[#081216] text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:bg-[#0D414F] hover:text-[#F8F6F1] dark:hover:bg-[#E5B254] dark:hover:text-[#081216] transition-colors cursor-pointer"
          >
            <MessageCircleHeart className="h-3.5 w-3.5" />
            <span>{t.scholarAskButton}</span>
          </button>
        </div>
      </footer>
    </article>
  );
}

export function BookReaderView({
  book,
  parentEncyclopedia,
  initialPageIndex = 0,
  onPageIndexChange,
  onOpenEncyclopedia,
  onSwitchVolume,
  t,
  lang,
  dir,
  onAskRafeeqy,
}: BookReaderViewProps) {
  // 1-indexed page state
  const [currentPageNum, setCurrentPageNum] = useState<number>(() =>
    Math.min(Math.max(1, initialPageIndex + 1), Math.max(1, book.totalPages))
  );
  const [jumpInput, setJumpInput] = useState<string>('1');
  const [indexData, setIndexData] = useState<BookIndexPayload | null>(null);
  const [indexLoading, setIndexLoading] = useState(false);

  const pageCacheRef = useRef<Map<string, LiveBookPageContent>>(new Map());
  const indexCacheRef = useRef<Map<string, BookIndexPayload>>(new Map());

  const [leftSheet, setLeftSheet] = useState<LiveBookPageContent | null>(null);
  const [rightSheet, setRightSheet] = useState<LiveBookPageContent | null>(null);
  const [pageLoading, setPageLoading] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  const [tocOpen, setTocOpen] = useState(false);
  const [tocFilter, setTocFilter] = useState('');
  const [selectedBayanSection, setSelectedBayanSection] = useState<string>('all');
  const [spreadMode, setSpreadMode] = useState(false);
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>('md');

  const [bookSearch, setBookSearch] = useState('');
  const [searchingBook, setSearchingBook] = useState(false);
  const [turathHits, setTurathHits] = useState<SearchHit[] | null>(null);

  const totalPages = indexData?.totalPages || book.totalPages;
  const isArabicOrUrdu = lang === 'ar' || lang === 'ur';

  // Sync on book change
  useEffect(() => {
    const startPg = Math.min(Math.max(1, initialPageIndex + 1), Math.max(1, book.totalPages));
    setCurrentPageNum(startPg);
    setJumpInput(String(startPg));
    setBookSearch('');
    setTurathHits(null);
    setTocFilter('');
    setSelectedBayanSection('all');
    setPageError(null);
    setLeftSheet(null);
    setRightSheet(null);

    const cachedIdx = indexCacheRef.current.get(book.id);
    if (cachedIdx) {
      setIndexData(cachedIdx);
      setIndexLoading(false);
      return;
    }

    // Clear previous book index immediately so headings & totalPages never leak across books
    setIndexData(null);
    let active = true;
    setIndexLoading(true);
    fetchBookIndex(book)
      .then((idx) => {
        if (!active) return;
        indexCacheRef.current.set(book.id, idx);
        setIndexData(idx);
      })
      .catch(() => {
        // Fallback metadata totalPages still allows reading page-by-page
      })
      .finally(() => {
        if (active) setIndexLoading(false);
      });

    return () => {
      active = false;
    };
  }, [book, initialPageIndex]);

  const loadSinglePage = useCallback(
    async (pg: number): Promise<LiveBookPageContent> => {
      const key = getBookPageCacheKey(book, pg);
      const cached = pageCacheRef.current.get(key);
      if (cached) return cached;
      const fetched = await fetchBookPage(book, pg);
      pageCacheRef.current.set(key, fetched);
      return fetched;
    },
    [book]
  );

  // Load current page (and facing page in spread mode) + prefetch next page
  const loadCurrentSheets = useCallback(() => {
    let active = true;
    setPageLoading(true);
    setPageError(null);

    const loadLeft = loadSinglePage(currentPageNum);
    const loadRight =
      spreadMode && currentPageNum + 1 <= totalPages
        ? loadSinglePage(currentPageNum + 1).catch(() => null)
        : Promise.resolve(null);

    Promise.all([loadLeft, loadRight])
      .then(([left, right]) => {
        if (!active) return;
        setLeftSheet(left);
        setRightSheet(right);
        // Gentle background prefetch of next turn
        const prefetchPg = currentPageNum + (spreadMode ? 2 : 1);
        if (prefetchPg <= totalPages && !pageCacheRef.current.has(getBookPageCacheKey(book, prefetchPg))) {
          loadSinglePage(prefetchPg).catch(() => {});
        }
      })
      .catch((err) => {
        if (!active) return;
        setPageError(err instanceof Error ? err.message : 'Unable to load page');
      })
      .finally(() => {
        if (active) setPageLoading(false);
      });

    return () => {
      active = false;
    };
  }, [book, currentPageNum, spreadMode, totalPages, loadSinglePage]);

  useEffect(() => {
    return loadCurrentSheets();
  }, [loadCurrentSheets]);

  const goToPageNumber = useCallback(
    (pg: number) => {
      const clamped = Math.min(Math.max(1, pg), Math.max(1, totalPages));
      setCurrentPageNum(clamped);
      setJumpInput(String(clamped));
      onPageIndexChange?.(clamped - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [totalPages, onPageIndexChange]
  );

  const step = spreadMode ? 2 : 1;
  const canPrev = currentPageNum > 1;
  const canNext = spreadMode ? currentPageNum + 2 <= totalPages : currentPageNum + 1 <= totalPages;

  // Keyboard arrow navigation respecting RTL/LTR reading direction
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'ArrowRight') {
        if (dir === 'rtl' && canPrev) goToPageNumber(currentPageNum - step);
        if (dir === 'ltr' && canNext) goToPageNumber(currentPageNum + step);
      } else if (e.key === 'ArrowLeft') {
        if (dir === 'rtl' && canNext) goToPageNumber(currentPageNum + step);
        if (dir === 'ltr' && canPrev) goToPageNumber(currentPageNum - step);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dir, canPrev, canNext, currentPageNum, step, goToPageNumber]);

  // Run full-text search (server-side for Turath books, title/section search for Bayan 1,291 essays)
  const handleBookSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = bookSearch.trim();
    if (!q) {
      setTurathHits(null);
      return;
    }

    if (book.sourceType === 'bayan' || book.sourceType === 'library' || book.sourceType === 'rushdy') {
      const ql = q.toLowerCase();
      const hits: SearchHit[] = (indexData?.headings ?? [])
        .filter(
          (h) =>
            h.title.toLowerCase().includes(ql) ||
            (h.sectionTitle ?? '').toLowerCase().includes(ql)
        )
        .slice(0, 60)
        .map((h) => ({
          page: h.page,
          volume: h.sectionTitle,
          snippet: h.title,
        }));
      setTurathHits(hits);
      return;
    }

    setSearchingBook(true);
    try {
      const searchUrl =
        book.sourceType === 'archive'
          ? `/api/archive-book/search?book_id=${encodeURIComponent(book.archiveBookId ?? book.id)}&q=${encodeURIComponent(q)}`
          : `/api/turath/search?book_id=${book.turathBookId}&q=${encodeURIComponent(q)}`;
      const res = await fetch(searchUrl);
      const data = await safeReadJson<{ hits?: SearchHit[] }>(res);
      if (!res.ok) throw new Error('Search error');
      setTurathHits(data.hits ?? []);
    } catch {
      setTurathHits([]);
    } finally {
      setSearchingBook(false);
    }
  };

  // Filtered Table of Contents (caps visible slice for massive 7,600-heading books)
  const filteredHeadings = useMemo(() => {
    const all = indexData?.headings ?? [];
    const q = tocFilter.trim().toLowerCase();
    return all
      .filter((h) => {
        if (
          book.sourceType === 'bayan' &&
          selectedBayanSection !== 'all' &&
          h.sectionTitle !== selectedBayanSection
        ) {
          return false;
        }
        if (!q) return true;
        return (
          h.title.toLowerCase().includes(q) ||
          (h.sectionTitle ?? '').toLowerCase().includes(q)
        );
      })
      .slice(0, 160);
  }, [indexData, tocFilter, selectedBayanSection, book.sourceType]);

  // Derive nearest heading above or on currentPageNum
  const activeHeadingTitle = useMemo(() => {
    const headings = indexData?.headings ?? [];
    let latest = '';
    for (const h of headings) {
      if (h.page <= currentPageNum) latest = h.title;
      else break;
    }
    return latest;
  }, [indexData, currentPageNum]);

  // Windowed page bar (shows up to 9 quick page buttons around currentPageNum)
  const pageWindow = useMemo(() => {
    const start = Math.max(1, currentPageNum - 3);
    const end = Math.min(totalPages, start + 6);
    const adjStart = Math.max(1, end - 6);
    const arr: number[] = [];
    for (let i = adjStart; i <= end; i++) arr.push(i);
    return arr;
  }, [currentPageNum, totalPages]);

  const bookTitle = book.titleByLang[lang] ?? book.titleByLang.ar;
  const author = book.authorByLang[lang] ?? book.authorByLang.ar;
  const subtitle = book.subtitleByLang[lang] ?? book.subtitleByLang.ar;

  // Save reading position locally so the user can resume immediately from the bookshelf
  useEffect(() => {
    try {
      localStorage.setItem(
        'alzahid_last_read',
        JSON.stringify({
          bookId: book.id,
          encyclopediaId: book.encyclopediaId,
          pageNumber: currentPageNum,
          totalPages,
          bookTitle,
          headingTitle: activeHeadingTitle,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [book.id, book.encyclopediaId, bookTitle, currentPageNum, totalPages, activeHeadingTitle]);
  const fontSizeClass =
    fontScale === 'sm'
      ? 'text-base sm:text-[17px]'
      : fontScale === 'lg'
      ? 'text-xl sm:text-[22px]'
      : 'text-lg sm:text-[19px]';

  const progressPercent = Math.min(
    100,
    Math.max(1, Math.round(((currentPageNum + (spreadMode && rightSheet ? 1 : 0)) / totalPages) * 100))
  );

  const PrevIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const NextIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;
  const FirstIcon = dir === 'rtl' ? ChevronsRight : ChevronsLeft;
  const LastIcon = dir === 'rtl' ? ChevronsLeft : ChevronsRight;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Book Title & Controls Bar */}
      <header className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-4 sm:p-6 space-y-4">
        {/* Parent Encyclopedia Back Link & Sibling Volumes Bar */}
        {parentEncyclopedia && onOpenEncyclopedia && (
          <div className="pb-3 border-b border-[#E3DDD1] dark:border-[#1E343D] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onOpenEncyclopedia(parentEncyclopedia.id)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
            >
              <PrevIcon className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isArabicOrUrdu
                  ? `العودة إلى صفحة: ${parentEncyclopedia.titleByLang[lang] ?? parentEncyclopedia.titleByLang.ar}`
                  : `Back to: ${parentEncyclopedia.titleByLang[lang] ?? parentEncyclopedia.titleByLang.en}`}
              </span>
            </button>

            {parentEncyclopedia.volumeIds.length > 1 && onSwitchVolume && (
              <div className="flex flex-wrap items-center gap-1.5">
                {parentEncyclopedia.volumeIds.map((vid, idx) => {
                  const vMeta = getAzharBookById(vid);
                  if (!vMeta) return null;
                  const activeVol = vid === book.id;
                  return (
                    <button
                      key={vid}
                      type="button"
                      onClick={() => !activeVol && onSwitchVolume(vid, 0)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer border ${
                        activeVol
                          ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                          : 'border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] hover:border-[#0D414F] dark:hover:border-[#E5B254]'
                      }`}
                    >
                      {isArabicOrUrdu
                        ? `مجلد ${idx + 1}: ${vMeta.shortVolumeTitleAr?.split(':')[1]?.trim() || vMeta.editionLabelAr}`
                        : `Vol. ${idx + 1}`}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254] flex items-center gap-2">
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span>{isArabicOrUrdu ? book.editionLabelAr : book.editionLabelEn}</span>
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
              {bookTitle}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[#4B5E63] dark:text-[#A4B7BD]">
              {t.bookAuthorLabel}: {author} · {subtitle}
            </p>
          </div>

          {/* Interactive Reader Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTocOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                tocOpen
                  ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                  : 'border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] hover:border-[#0D414F] dark:hover:border-[#E5B254]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>
                {t.bookTableOfContents} ({(indexData?.headings.length || book.sectionsCount).toLocaleString()})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSpreadMode((prev) => !prev)}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs font-semibold hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
            >
              {spreadMode ? (
                <>
                  <FileText className="h-3.5 w-3.5" />
                  <span>{t.bookSingleMode}</span>
                </>
              ) : (
                <>
                  <Columns2 className="h-3.5 w-3.5" />
                  <span>{t.bookSpreadMode}</span>
                </>
              )}
            </button>

            <div className="inline-flex items-center rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] overflow-hidden">
              {(['sm', 'md', 'lg'] as const).map((sz, i) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setFontScale(sz)}
                  className={`px-2.5 py-2 min-h-[38px] text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                    fontScale === sz
                      ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216]'
                      : 'text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2]'
                  }`}
                >
                  <Type className="h-3 w-3" />
                  <span>{i === 0 ? '−' : i === 1 ? 'أ' : '+'}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Reading Progress Bar + Direct Page Jump + Full-Book Search */}
        <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#4B5E63] dark:text-[#A4B7BD] tabular-nums">
              <span>
                {t.bookPageLabel} {currentPageNum.toLocaleString()}
                {spreadMode && rightSheet ? `–${rightSheet.pageNumber.toLocaleString()}` : ''}{' '}
                {t.bookOfLabel} {totalPages.toLocaleString()}
              </span>
              <span>{progressPercent}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#E3DDD1] dark:bg-[#1E343D] overflow-hidden">
              <div
                className="h-full bg-[#0D414F] dark:bg-[#E5B254] transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Jump to Exact Page Number */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number.parseInt(jumpInput, 10);
                if (!Number.isNaN(parsed)) goToPageNumber(parsed);
              }}
              className="flex items-center gap-1.5"
            >
              <label className="text-[11px] text-[#4B5E63] dark:text-[#A4B7BD]">
                {t.bookPageLabel}:
              </label>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                className="w-20 min-h-[36px] px-2 py-1 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs text-center tabular-nums"
              />
              <button
                type="submit"
                className="px-2.5 min-h-[36px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs font-semibold hover:border-[#0D414F] dark:hover:border-[#E5B254] cursor-pointer"
              >
                {isArabicOrUrdu ? 'انتقال' : 'Go'}
              </button>
            </form>

            {/* Full-Text In-Book Search */}
            <form onSubmit={handleBookSearchSubmit} className="relative flex items-center gap-1.5">
              <div className="relative w-52 sm:w-64">
                <Search className="h-3.5 w-3.5 text-[#4B5E63] dark:text-[#A4B7BD] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="search"
                  value={bookSearch}
                  onChange={(e) => {
                    setBookSearch(e.target.value);
                    if (!e.target.value.trim()) setTurathHits(null);
                  }}
                  placeholder={t.bookSearchPlaceholder}
                  className="w-full min-h-[36px] ps-9 pe-7 py-1 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs text-[#0F1F24] dark:text-[#F2EDE2]"
                />
                {bookSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setBookSearch('');
                      setTurathHits(null);
                    }}
                    className="absolute top-1/2 -translate-y-1/2 end-2 text-[#4B5E63] cursor-pointer"
                    aria-label={t.searchClear}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={searchingBook}
                className="px-3 min-h-[36px] rounded-md bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {searchingBook ? '...' : t.scholarSubmit}
              </button>
            </form>
          </div>
        </div>

        {/* Full-Book Search Results */}
        {turathHits !== null && (
          <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254] tabular-nums">
                {t.searchResultsCount}: {turathHits.length}
              </p>
              <button
                type="button"
                onClick={() => setTurathHits(null)}
                className="text-xs text-[#4B5E63] hover:text-[#0F1F24] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {turathHits.length === 0 ? (
              <p className="text-xs text-[#4B5E63] dark:text-[#A4B7BD]">{t.noResultsTitle}</p>
            ) : (
              <div className="max-h-60 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-2">
                {turathHits.map((hit, i) => (
                  <button
                    key={`${hit.page}-${i}`}
                    type="button"
                    onClick={() => {
                      goToPageNumber(hit.page);
                      setTurathHits(null);
                    }}
                    className="text-start p-2.5 rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] hover:border-[#0D414F] dark:hover:border-[#E5B254] cursor-pointer space-y-1"
                  >
                    <p className="text-[11px] font-bold text-[#9A6616] dark:text-[#E5B254] tabular-nums">
                      {t.bookPageLabel} {hit.page}
                      {hit.volume ? ` · ${hit.volume}` : ''}
                    </p>
                    <p className="text-xs text-[#0F1F24] dark:text-[#F2EDE2] line-clamp-2">
                      {hit.snippet}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </header>

      {/* Expandable Searchable Table of Contents (All Sections & Chapters) */}
      {tocOpen && (
        <section
          aria-label={t.bookTableOfContents}
          className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-editorial text-lg font-bold text-[#0D414F] dark:text-[#E5B254]">
              {t.bookTableOfContents}
            </h2>

            <div className="flex items-center gap-2">
              <input
                type="search"
                value={tocFilter}
                onChange={(e) => setTocFilter(e.target.value)}
                placeholder={isArabicOrUrdu ? 'ابحث في فهرس الأبواب...' : 'Filter chapters...'}
                className="min-h-[36px] px-3 py-1 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs w-56"
              />
              <button
                type="button"
                onClick={() => setTocOpen(false)}
                className="text-xs text-[#4B5E63] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Bayan al-Islam Section Filter Tabs */}
          {book.sourceType === 'bayan' && indexData?.sections && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedBayanSection('all')}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer border ${
                  selectedBayanSection === 'all'
                    ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                    : 'border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216]'
                }`}
              >
                {t.allAxesLabel} ({indexData.totalPages})
              </button>
              {indexData.sections.map((sec) => (
                <button
                  key={sec.listId}
                  type="button"
                  onClick={() => setSelectedBayanSection(sec.titleAr)}
                  className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer border ${
                    selectedBayanSection === sec.titleAr
                      ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                      : 'border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216]'
                  }`}
                >
                  {sec.titleAr} ({sec.count})
                </button>
              ))}
            </div>
          )}

          {indexLoading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#4B5E63]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{isArabicOrUrdu ? 'جاري تحميل فهرس الكتاب...' : 'Loading headings...'}</span>
            </div>
          ) : (
            <div className="max-h-96 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pe-1">
              {filteredHeadings.map((h, i) => {
                const isCurrent = h.page === currentPageNum;
                return (
                  <button
                    key={`${h.page}-${i}`}
                    type="button"
                    onClick={() => {
                      goToPageNumber(h.page);
                      setTocOpen(false);
                    }}
                    className={`px-3 py-2 rounded-md border text-start text-xs flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216] font-semibold'
                        : 'border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] hover:border-[#0D414F] dark:hover:border-[#E5B254]'
                    }`}
                  >
                    <span className="line-clamp-2">{h.title}</span>
                    <span className="shrink-0 tabular-nums text-[11px] opacity-80">
                      {t.bookPageLabel} {h.page}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Open Physical Book Canvas (1 Page OR 2 Facing Pages on Desktop) */}
      <div
        className={`rounded-lg border border-[#D8D0C1] dark:border-[#1E343D] shadow-md overflow-hidden ${
          spreadMode && rightSheet ? 'grid grid-cols-1 lg:grid-cols-2' : 'max-w-3xl mx-auto'
        }`}
      >
        <div
          className={
            spreadMode && rightSheet
              ? 'lg:border-e lg:border-[#D8D0C1] dark:lg:border-[#1E343D]'
              : ''
          }
        >
          <SingleLiveBookSheet
            pageData={leftSheet}
            loading={pageLoading}
            error={pageError}
            onRetry={loadCurrentSheets}
            totalPages={totalPages}
            bookTitle={bookTitle}
            author={author}
            activeHeadingTitle={activeHeadingTitle}
            fontSizeClass={fontSizeClass}
            textLang={book.textLang ?? 'ar'}
            lang={lang}
            t={t}
            onAskRafeeqy={onAskRafeeqy}
          />
        </div>

        {spreadMode && rightSheet && (
          <div>
            <SingleLiveBookSheet
              pageData={rightSheet}
              loading={pageLoading}
              error={null}
              onRetry={loadCurrentSheets}
              totalPages={totalPages}
              bookTitle={bookTitle}
              author={author}
              activeHeadingTitle={activeHeadingTitle}
              fontSizeClass={fontSizeClass}
              textLang={book.textLang ?? 'ar'}
              lang={lang}
              t={t}
              onAskRafeeqy={onAskRafeeqy}
            />
          </div>
        )}
      </div>

      {/* Bottom Book Page-Turn Navigation Bar */}
      <div
        className={`${
          spreadMode && rightSheet ? '' : 'max-w-3xl mx-auto'
        } rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] px-4 py-3 flex flex-wrap items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => goToPageNumber(1)}
            aria-label="First page"
            className="p-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] disabled:opacity-40 cursor-pointer"
          >
            <FirstIcon className="h-4 w-4 text-[#0D414F] dark:text-[#E5B254]" />
          </button>
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => goToPageNumber(currentPageNum - step)}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <PrevIcon className="h-4 w-4 shrink-0 text-[#0D414F] dark:text-[#E5B254]" />
            <span>{t.bookPrevPage}</span>
          </button>
        </div>

        {/* Windowed Quick Page Numbers */}
        <div className="flex items-center gap-1 overflow-x-auto px-1">
          {pageWindow.map((pg) => {
            const active =
              pg === currentPageNum || (spreadMode && rightSheet && pg === currentPageNum + 1);
            return (
              <button
                key={pg}
                type="button"
                onClick={() => goToPageNumber(pg)}
                className={`min-w-[34px] h-8 px-2 rounded text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216]'
                    : 'text-[#4B5E63] dark:text-[#A4B7BD] hover:bg-[#F1ECE1] dark:hover:bg-[#13262E]'
                }`}
              >
                {pg}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canNext}
            onClick={() => goToPageNumber(currentPageNum + step)}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <span>{t.bookNextPage}</span>
            <NextIcon className="h-4 w-4 shrink-0 text-[#0D414F] dark:text-[#E5B254]" />
          </button>
          <button
            type="button"
            disabled={!canNext}
            onClick={() => goToPageNumber(totalPages)}
            aria-label="Last page"
            className="p-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] disabled:opacity-40 cursor-pointer"
          >
            <LastIcon className="h-4 w-4 text-[#0D414F] dark:text-[#E5B254]" />
          </button>
        </div>
      </div>
    </div>
  );
}
