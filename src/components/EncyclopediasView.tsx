import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  History,
  Library,
  Loader2,
  MessageCircleHeart,
  ScrollText,
  Search,
  Type,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  AZHAR_ENCYCLOPEDIAS,
  AZHAR_SERIES_ENCYCLOPEDIA_IDS,
  DEBATE_ENCYCLOPEDIA_IDS,
  ENCYCLOPEDIA_DIVISIONS,
} from '../data/azharEncyclopedias';
import type {
  AppPage,
  EncyclopediaKnowledgeHit,
  LanguageCode,
  UITranslations,
} from '../types/encyclopedia';

interface EncyclopediasViewProps {
  mode: 'shelf' | 'classical' | 'itqan';
  t: UITranslations;
  lang: LanguageCode;
  dir: 'rtl' | 'ltr';
  initialClassicalBook?: string | null;
  initialClassicalCategory?: string | null;
  onOpenEncyclopedia: (encyclopediaId: string) => void;
  onOpenBookPage?: (bookId: string, pageIndex?: number, encyclopediaId?: string) => void;
  onNavigatePage: (page: AppPage) => void;
  onAskRafeeqy: (questionText: string) => void;
}

interface LastReadRecord {
  bookId: string;
  encyclopediaId?: string;
  pageNumber: number;
  totalPages: number;
  bookTitle: string;
  headingTitle?: string;
}

interface LibraryBookMeta {
  id: string;
  category: string;
  chapters: number[];
}

interface LibraryChapter {
  book_id: string;
  chapter_id: number;
  title_ar?: string;
  title_en?: string;
  entries?: Array<{ id: number; text_ar?: string; text_en?: string }>;
}

const BOOK_ARABIC_NAMES: Record<string, string> = {
  aqeedah_wasitiyyah: 'العقيدة الواسطية',
  fiqh_akbar: 'الفقه الأكبر للإمام أبي حنيفة',
  usul_al_sunnah: 'أصول السنة',
  bukhari: 'صحيح البخاري',
  muslim: 'صحيح مسلم',
  malik: 'موطأ الإمام مالك',
  abudawud: 'سنن أبي داود',
  tirmidhi: 'جامع الترمذي',
  nasai: 'سنن النسائي',
  ibnmajah: 'سنن ابن ماجه',
  darimi: 'سنن الدارمي',
  ahmed: 'مسند الإمام أحمد',
  nawawi40hadith: 'الأربعون النووية',
  qudsi40hadith: 'الأربعون القدسية',
  riyad_assalihin: 'رياض الصالحين للنووي',
  bulugh_almaram: 'بلوغ المرام لابن حجر',
  aladab_almufrad: 'الأدب المفرد للبخاري',
  shamail_muhammadiyah: 'الشمائل المحمدية للترمذي',
  tafsir_ibn_kathir: 'تفسير القرآن العظيم (ابن كثير)',
  tafsir_ibn_kathir_en: 'Tafsir Ibn Kathir (English)',
  tafsir_al_qurtubi: 'الجامع لأحكام القرآن (القرطبي)',
  tafsir_al_tabari: 'جامع البيان (تفسير الطبري)',
  tafsir_al_baghawi: 'معالم التنزيل (تفسير البغوي)',
  tafsir_al_jalalayn_en: 'Tafsir al-Jalalayn (English)',
  tafsir_al_saadi: 'تيسير الكريم الرحمن (السعدي)',
  tafsir_al_wasit: 'التفسير الوسيط للقرآن الكريم (طنطاوي)',
  tafsir_muyassar: 'التفسير الميسر',
  sirat_ibn_hisham: 'السيرة النبوية لابن هشام',
  al_risala_shafii_v2: 'الرسالة للإمام الشافعي',
  al_umm_v2: 'الأم للإمام الشافعي',
  al_majmu_nawawi_v2: 'المجموع شرح المهذب للنووي',
  al_mughni_v2: 'المغني لابن قدامة',
  al_mustasfa_v2: 'المستصفى في علم الأصول للغزالي',
  muwatta_malik_v2: 'الموطأ (النسخة المحققة)',
  minhaj_talibin_v2: 'منهاج الطالبين للنووي',
  ihkam_usul_ahkam_v2: 'الإحكام في أصول الأحكام للآمدي',
  kifayat_al_akhyar: 'كفاية الأخيار',
  fath_al_qarib: 'فتح القريب المجيب',
  adhkar_nawawi_v2: 'الأذكار للنووي',
  zad_al_maad_v2: 'زاد المعاد في هدي خير العباد',
  ilam_al_muwaqqiin_v2: 'إعلام الموقعين عن رب العالمين',
  turuq_hukmiyya_v2: 'الطرق الحكمية في السياسة الشرعية',
  ihya_ulum_al_din: 'إحياء علوم الدين للإمام الغزالي',
  madarij_al_salikin: 'مدارج السالكين للإمام ابن القيم',
  ighathat_al_lahfan: 'إغاثة اللهفان من مصايد الشيطان',
  al_da_wal_dawa: 'الداء والدواء (الجواب الكافي)',
  al_tawwabin: 'كتاب التوابين لابن قدامة',
  al_wabil_al_sayyib: 'الوابل الصيب في الذكر والدعاء',
  bidayat_al_hidaya: 'بداية الهداية للإمام الغزالي',
  siyasa_shariyya_v2: 'السياسة الشرعية في إصلاح الراعي والرعية (ابن تيمية)',
  mishkat_almasabih: 'مشكاة المصابيح للخطيب التبريزي',
};

const CATEGORY_ARABIC_NAMES: Record<string, string> = {
  aqeedah: 'العقيدة الإسلامية',
  hadith: 'كتب الحديث والسنة',
  tafsir: 'كتب التفسير المعتمدة',
  tafseer: 'كتب التفسير المعتمدة',
  seerah: 'السيرة النبوية',
  fiqh: 'الفقه وأصوله',
  tazkiyah: 'التزكية والأخلاق وبناء اليقين',
};

const COLLECTION_LABELS: Record<string, string> = {
  bukhari: 'صحيح البخاري',
  muslim: 'صحيح مسلم',
  abudawud: 'سنن أبي داود',
  tirmidhi: 'جامع الترمذي',
  nasai: 'سنن النسائي',
  ibnmajah: 'سنن ابن ماجه',
  malik: 'موطأ مالك',
  ahmed: 'مسند أحمد',
  darimi: 'سنن الدارمي',
};

async function safeReadJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`HTTP ${res.status}: Invalid server response`);
  }
}

function formatClassicalBookName(id: string, lang: LanguageCode): string {
  if (lang === 'ar' || lang === 'ur') {
    return BOOK_ARABIC_NAMES[id] ?? id.replace(/_/g, ' ');
  }
  return id.replace(/_v2$/, '').replace(/_/g, ' ');
}

function formatCategoryName(cat: string, lang: LanguageCode): string {
  if (lang === 'ar' || lang === 'ur') {
    return CATEGORY_ARABIC_NAMES[cat] ?? cat;
  }
  if (cat === 'tafseer') return 'Tafsir';
  return cat.charAt(0).toUpperCase() + cat.slice(1);
}

const ENTRIES_PER_BOOK_PAGE = 6;

export function EncyclopediasView({
  mode,
  t,
  lang,
  dir,
  initialClassicalBook,
  initialClassicalCategory,
  onOpenEncyclopedia,
  onOpenBookPage,
  onNavigatePage,
  onAskRafeeqy,
}: EncyclopediasViewProps) {
  const [shelfSearch, setShelfSearch] = useState('');
  const [shelfFocus, setShelfFocus] = useState<'all' | 'debates' | 'azhar'>('all');
  const [unifiedHits, setUnifiedHits] = useState<EncyclopediaKnowledgeHit[] | null>(null);
  const [unifiedSearching, setUnifiedSearching] = useState(false);
  const [unifiedSearchError, setUnifiedSearchError] = useState<string | null>(null);
  const [unifiedSearchedQuery, setUnifiedSearchedQuery] = useState('');
  const [lastRead, setLastRead] = useState<LastReadRecord | null>(null);

  useEffect(() => {
    if (mode !== 'shelf') return;
    try {
      const raw = localStorage.getItem('alzahid_last_read');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.bookId === 'string' && typeof parsed.pageNumber === 'number') {
          setLastRead(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, [mode]);

  const executeUnifiedSearch = async (queryText: string) => {
    const clean = queryText.trim();
    if (clean.length < 2) {
      setUnifiedHits(null);
      setUnifiedSearchError(null);
      setUnifiedSearchedQuery('');
      return;
    }
    setUnifiedSearching(true);
    setUnifiedSearchError(null);
    setUnifiedSearchedQuery(clean);
    try {
      const res = await fetch(`/api/encyclopedias/unified-search?q=${encodeURIComponent(clean)}`);
      const data = await safeReadJson<{ hits?: EncyclopediaKnowledgeHit[]; error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'Search failed');
      setUnifiedHits(Array.isArray(data.hits) ? data.hits : []);
    } catch (err) {
      setUnifiedHits([]);
      setUnifiedSearchError(err instanceof Error ? err.message : 'Unable to search encyclopedias');
    } finally {
      setUnifiedSearching(false);
    }
  };

  // Classical Library Reader state
  const [libLoading, setLibLoading] = useState(false);
  const [libError, setLibError] = useState<string | null>(null);
  const [libCategories, setLibCategories] = useState<string[]>([]);
  const [selectedLibCat, setSelectedLibCat] = useState<string>(initialClassicalCategory || 'hadith');
  const [libBooks, setLibBooks] = useState<LibraryBookMeta[]>([]);
  const [selectedBook, setSelectedBook] = useState<LibraryBookMeta | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<number>(1);
  const [chapterData, setChapterData] = useState<LibraryChapter | null>(null);
  const [chapterFilter, setChapterFilter] = useState('');
  const [classicalPage, setClassicalPage] = useState(1);
  const [classicalFontScale, setClassicalFontScale] = useState<'sm' | 'md' | 'lg'>('md');

  // Itqan & Sahih al-Bukhari Reader state
  const [itqanRootInput, setItqanRootInput] = useState('أله');
  const [itqanRoot, setItqanRoot] = useState('أله');
  const [itqanLoading, setItqanLoading] = useState(false);
  const [itqanError, setItqanError] = useState<string | null>(null);
  const [itqanData, setItqanData] = useState<{
    sampleRoots: string[];
    rootMatch: Record<string, Record<string, number[]>> | null;
    rootNotFound?: boolean;
    bukhariHadiths: Array<{ number?: number; text?: string; english?: string }>;
  } | null>(null);
  const [bukhariPage, setBukhariPage] = useState(1);

  // Load Classical Library Catalog when in classical mode
  useEffect(() => {
    if (mode !== 'classical' || libBooks.length > 0) return;
    let active = true;
    setLibLoading(true);
    setLibError(null);

    fetch('/api/encyclopedias/library')
      .then(async (r) => {
        const j = await safeReadJson<{
          categories?: string[];
          books?: LibraryBookMeta[];
          error?: string;
        }>(r);
        if (!r.ok) throw new Error(j.error || 'Failed to load library');
        return j;
      })
      .then((d) => {
        if (!active) return;
        const cats: string[] = d.categories || [];
        const books: LibraryBookMeta[] = d.books || [];
        setLibCategories(cats);
        setLibBooks(books);

        const targetBook =
          (initialClassicalBook
            ? books.find((b) => b.id === initialClassicalBook)
            : null) ??
          books.find((b) => b.category === (initialClassicalCategory || 'hadith')) ??
          books[0] ??
          null;

        if (targetBook) {
          setSelectedLibCat(targetBook.category);
          setSelectedBook(targetBook);
          setSelectedChapter(targetBook.chapters[0] ?? 1);
          setClassicalPage(1);
        }
      })
      .catch((err) => {
        if (active) setLibError(err instanceof Error ? err.message : 'Error');
      })
      .finally(() => {
        if (active) setLibLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, libBooks.length, initialClassicalBook, initialClassicalCategory]);

  // Load chapter text when book/chapter changes
  useEffect(() => {
    if (mode !== 'classical' || !selectedBook) return;
    let active = true;
    setLibLoading(true);
    setLibError(null);
    setClassicalPage(1);

    const params = new URLSearchParams({
      category: selectedBook.category,
      book: selectedBook.id,
      chapter: String(selectedChapter),
    });

    fetch(`/api/encyclopedias/library?${params}`)
      .then(async (r) => {
        const j = await safeReadJson<LibraryChapter & { error?: string }>(r);
        if (!r.ok) throw new Error(j.error || 'Failed to load chapter');
        return j;
      })
      .then((d) => {
        if (active) setChapterData(d);
      })
      .catch((err) => {
        if (active) setLibError(err instanceof Error ? err.message : 'Error');
      })
      .finally(() => {
        if (active) setLibLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, selectedBook, selectedChapter]);

  // Load Itqan Nine Hadith Books + Sahih al-Bukhari when in itqan mode
  useEffect(() => {
    if (mode !== 'itqan') return;
    let active = true;
    setItqanLoading(true);
    setItqanError(null);

    fetch(`/api/encyclopedias/itqan?root=${encodeURIComponent(itqanRoot)}`)
      .then(async (r) => {
        const d = await safeReadJson<{
          sampleRoots: string[];
          rootMatch: Record<string, Record<string, number[]>> | null;
          rootNotFound?: boolean;
          bukhariHadiths: Array<{ number?: number; text?: string; english?: string }>;
          error?: string;
        }>(r);
        if (!r.ok || d.error) throw new Error(d.error || 'Failed to load Itqan data');
        return d;
      })
      .then((d) => {
        if (active) {
          setItqanData(d);
          setBukhariPage(1);
        }
      })
      .catch((err) => {
        if (active) setItqanError(err instanceof Error ? err.message : 'Unable to load Hadith index');
      })
      .finally(() => {
        if (active) setItqanLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, itqanRoot]);

  const PrevIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const NextIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  // ---------------------------------------------------------------------------
  // MODE 1: Categorized Al-Azhar Encyclopedias Bookshelf (Zero External Links)
  // ---------------------------------------------------------------------------
  if (mode === 'shelf') {
    const q = shelfSearch.trim().toLowerCase();
    const debateSet = new Set(DEBATE_ENCYCLOPEDIA_IDS);
    const azharSeriesSet = new Set(AZHAR_SERIES_ENCYCLOPEDIA_IDS);
    const focusBase =
      shelfFocus === 'debates'
        ? AZHAR_ENCYCLOPEDIAS.filter((enc) => debateSet.has(enc.id))
        : shelfFocus === 'azhar'
        ? AZHAR_ENCYCLOPEDIAS.filter((enc) => azharSeriesSet.has(enc.id))
        : AZHAR_ENCYCLOPEDIAS;
    const filteredEncyclopedias = q
      ? focusBase.filter((enc) => {
          const haystack = [
            enc.titleByLang[lang] ?? '',
            enc.titleByLang.ar,
            enc.authorByLang[lang] ?? '',
            enc.authorByLang.ar,
            enc.ideaSummaryByLang[lang] ?? '',
            enc.ideaSummaryByLang.ar,
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(q);
        })
      : focusBase;

    const divisions = ENCYCLOPEDIA_DIVISIONS.filter((d) => d.id !== 'heritage');
    const heritageDiv = ENCYCLOPEDIA_DIVISIONS.find((d) => d.id === 'heritage');

    const isArUr = lang === 'ar' || lang === 'ur';
    const quickUnifiedQueries = isArUr
      ? ['الإلحاد', 'أحمد ديدات', 'التثليث', 'النبوة', 'العلمانية', 'إظهار الحق']
      : ['Atheism', 'Ahmed Deedat', 'Trinity', 'Prophethood', 'Secularism', 'Izhar al-Haqq'];

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        {/* Resume Reading Strip when local progress exists */}
        {lastRead && onOpenBookPage && (
          <div className="rounded-lg border border-[#0D414F]/25 dark:border-[#E5B254]/35 bg-white dark:bg-[#0E1C22] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <History className="h-4 w-4 text-[#9A6616] dark:text-[#E5B254] shrink-0 mt-0.5 sm:mt-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#9A6616] dark:text-[#E5B254]">
                  {isArUr ? 'متابعة آخر قراءة' : 'Continue Reading'}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] truncate">
                  {lastRead.bookTitle}
                  {lastRead.headingTitle ? ` · ${lastRead.headingTitle}` : ''} (
                  {t.bookPageLabel} {lastRead.pageNumber.toLocaleString()} {t.bookOfLabel}{' '}
                  {lastRead.totalPages.toLocaleString()})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenBookPage(
                  lastRead.bookId,
                  Math.max(0, lastRead.pageNumber - 1),
                  lastRead.encyclopediaId
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] text-xs font-semibold shrink-0 self-start sm:self-auto cursor-pointer"
            >
              <span>{isArUr ? 'أكمل القراءة' : 'Resume'}</span>
              <NextIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <header className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-6 space-y-5">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
              {t.brandName} · {t.navEncyclopedias}
            </p>
            <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
              {t.encyclopediasTitle}
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD]">
              {t.encyclopediasSubtitle}
            </p>
          </div>

          {/* Dual Search Bar: Filter 46 Encyclopedias + Full-Text Search Across All Books, Tafsir & Fatwas */}
          <div className="space-y-2.5 max-w-2xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                executeUnifiedSearch(shelfSearch);
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-[#4B5E63] dark:text-[#A4B7BD] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type="search"
                  value={shelfSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setShelfSearch(val);
                    if (!val.trim()) {
                      setUnifiedHits(null);
                      setUnifiedSearchedQuery('');
                    }
                  }}
                  placeholder={
                    isArUr
                      ? 'ابحث باسم الموسوعة أو ابحث في النصوص الكاملة للفتاوى والتفسير والشبهات...'
                      : 'Filter encyclopedias or search inside all full texts, Tafsir & fatwas...'
                  }
                  className="w-full min-h-[44px] ps-10 pe-10 py-2 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-sm text-[#0F1F24] dark:text-[#F2EDE2]"
                />
                {shelfSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setShelfSearch('');
                      setUnifiedHits(null);
                      setUnifiedSearchedQuery('');
                    }}
                    className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 text-[#4B5E63] cursor-pointer"
                    aria-label={t.searchClear}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={unifiedSearching || shelfSearch.trim().length < 2}
                className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-md bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] text-xs sm:text-sm font-semibold disabled:opacity-50 cursor-pointer shrink-0"
              >
                {unifiedSearching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span>
                  {isArUr ? 'بحث في جميع النصوص' : 'Search All Texts'}
                </span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#4B5E63] dark:text-[#A4B7BD]">
              <span className="font-semibold">
                {isArUr ? 'أمثلة بحث مباشر:' : 'Try searching:'}
              </span>
              {quickUnifiedQueries.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setShelfSearch(sample);
                    executeUnifiedSearch(sample);
                  }}
                  className="px-2 py-0.5 rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] hover:border-[#0D414F] dark:hover:border-[#E5B254] text-[#0F1F24] dark:text-[#F2EDE2] cursor-pointer"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {/* Shelf Focus Filter Tabs (All / Documented Debates / Al-Azhar Series) */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['all', t.encFilterAll, AZHAR_ENCYCLOPEDIAS.length],
                  ['debates', t.encFilterDebates, DEBATE_ENCYCLOPEDIA_IDS.length],
                  ['azhar', t.encFilterAzharSeries, AZHAR_SERIES_ENCYCLOPEDIA_IDS.length],
                ] as const
              ).map(([focusKey, label, count]) => {
                const active = shelfFocus === focusKey;
                return (
                  <button
                    key={focusKey}
                    type="button"
                    onClick={() => setShelfFocus(focusKey)}
                    className={`px-3.5 py-2 min-h-[38px] rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      active
                        ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                        : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2] hover:border-[#0D414F]/50 dark:hover:border-[#E5B254]/50'
                    }`}
                  >
                    {label} ({count})
                  </button>
                );
              })}
            </div>

            {shelfFocus === 'debates' && (
              <div className="rounded-md border border-[#9A6616]/30 dark:border-[#E5B254]/35 bg-[#FBF9F5] dark:bg-[#0D1A20] px-4 py-3 text-xs sm:text-sm leading-relaxed text-[#0F1F24]/90 dark:text-[#F2EDE2]/90">
                {t.encDebatesIntro}
              </div>
            )}
          </div>

          {/* Unified Cross-Encyclopedia Full-Text Search Results */}
          {(unifiedSearching || unifiedHits !== null) && (
            <div className="rounded-lg border border-[#D8D0C1] dark:border-[#1E343D] bg-[#FBF9F5] dark:bg-[#0D1A20] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-bold text-[#0D414F] dark:text-[#E5B254]">
                  {unifiedSearching
                    ? isArUr
                      ? `جاري البحث في الموسوعات الأزهرية وبيان الإسلام ودار الإفتاء والتفسير الوسيط...`
                      : 'Searching across Al-Azhar Encyclopedias, Bayan al-Islam, Dar al-Ifta & Tantawi Tafsir...'
                    : `${
                        isArUr
                          ? `نتائج البحث في النصوص الكاملة عن «${unifiedSearchedQuery}»`
                          : `Full-text results for "${unifiedSearchedQuery}"`
                      } (${unifiedHits?.length ?? 0})`}
                </p>
                {!unifiedSearching && (
                  <button
                    type="button"
                    onClick={() => {
                      setUnifiedHits(null);
                      setUnifiedSearchedQuery('');
                    }}
                    className="text-xs text-[#4B5E63] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2] cursor-pointer"
                    aria-label={t.searchClear}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {!unifiedSearching && unifiedSearchError && (
                <p className="text-xs text-red-700 dark:text-red-400">
                  {unifiedSearchError}
                </p>
              )}

              {!unifiedSearching && !unifiedSearchError && unifiedHits && unifiedHits.length === 0 && (
                <p className="text-xs text-[#4B5E63] dark:text-[#A4B7BD]">
                  {t.noResultsTitle}
                </p>
              )}

              {!unifiedSearching && unifiedHits && unifiedHits.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pe-1">
                  {unifiedHits.map((hit, idx) => (
                    <button
                      key={`${hit.bookId}-${hit.pageNumber}-${idx}`}
                      type="button"
                      onClick={() => onOpenBookPage?.(hit.bookId, Math.max(0, hit.pageNumber - 1))}
                      className="group text-start rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-3.5 flex flex-col justify-between gap-2 hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#9A6616] dark:text-[#E5B254]">
                          <span className="truncate">{hit.bookTitle}</span>
                          <span className="shrink-0 tabular-nums">
                            {t.bookPageLabel} {hit.pageNumber.toLocaleString()}
                          </span>
                        </div>
                        <h3 className="font-editorial text-sm sm:text-base font-bold text-[#0F1F24] dark:text-[#F2EDE2] group-hover:text-[#0D414F] dark:group-hover:text-[#E5B254] line-clamp-1">
                          {hit.title}
                        </h3>
                        <p className="text-xs text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed line-clamp-3">
                          {hit.snippet}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#0D414F] dark:text-[#E5B254] pt-1.5 border-t border-[#E3DDD1]/70 dark:border-[#1E343D]/70">
                        <span className="truncate">{hit.author}</span>
                        <span className="shrink-0 inline-flex items-center gap-1">
                          <span>{isArUr ? 'افتح الصفحة' : 'Open page'}</span>
                          <NextIcon className="h-3 w-3" />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </header>

        {/* 4 Scholarly Divisions (One Clean Card per Encyclopedia) */}
        {divisions.map((div) => {
          const items = filteredEncyclopedias.filter((e) => e.divisionId === div.id);
          if (items.length === 0) return null;

          return (
            <section key={div.id} className="space-y-4">
              <div className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-2.5 space-y-1">
                <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#0D414F] dark:text-[#E5B254]">
                  {String(div.order).padStart(2, '0')}. {div.titleByLang[lang] ?? div.titleByLang.ar}
                </h2>
                <p className="text-xs text-[#4B5E63] dark:text-[#A4B7BD]">
                  {div.subtitleByLang[lang] ?? div.subtitleByLang.ar}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((enc) => (
                  <button
                    key={enc.id}
                    type="button"
                    onClick={() => onOpenEncyclopedia(enc.id)}
                    className="group text-start rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-5 flex flex-col justify-between gap-4 hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                  >
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold text-[#9A6616] dark:text-[#E5B254] tabular-nums">
                        {lang === 'ar' || lang === 'ur' ? enc.statsLabelAr : enc.statsLabelEn}
                      </p>
                      <h3 className="font-editorial text-lg sm:text-xl font-bold leading-snug text-[#0F1F24] dark:text-[#F2EDE2] group-hover:text-[#0D414F] dark:group-hover:text-[#E5B254]">
                        {enc.titleByLang[lang] ?? enc.titleByLang.ar}
                      </h3>
                      <p className="text-xs font-semibold text-[#0D414F] dark:text-[#E5B254]/90">
                        {enc.authorByLang[lang] ?? enc.authorByLang.ar}
                      </p>
                      <p className="text-xs sm:text-sm text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed line-clamp-3">
                        {enc.ideaSummaryByLang[lang] ?? enc.ideaSummaryByLang.ar}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] flex items-center justify-between text-xs font-semibold text-[#0D414F] dark:text-[#E5B254]">
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>
                          {lang === 'ar' || lang === 'ur'
                            ? 'عرض المجلدات والتفاصيل'
                            : 'View Volumes & Overview'}
                        </span>
                      </span>
                      <NextIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          );
        })}

        {/* Classical Heritage Library & Hadith Concordance Cards (Internal App Views) */}
        {heritageDiv && !q && shelfFocus === 'all' && (
          <section className="space-y-4">
            <div className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-2.5 space-y-1">
              <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#0D414F] dark:text-[#E5B254]">
                05. {heritageDiv.titleByLang[lang] ?? heritageDiv.titleByLang.ar}
              </h2>
              <p className="text-xs text-[#4B5E63] dark:text-[#A4B7BD]">
                {heritageDiv.subtitleByLang[lang] ?? heritageDiv.subtitleByLang.ar}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => onNavigatePage('classical')}
                className="group text-start rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-5 flex flex-col justify-between gap-4 hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
                    <Library className="h-4 w-4" />
                    <span>{t.encTabLibrary}</span>
                  </div>
                  <h3 className="font-editorial text-xl font-bold text-[#0F1F24] dark:text-[#F2EDE2]">
                    {lang === 'ar' || lang === 'ur'
                      ? 'قارئ أمهات كتب التفسير والحديث والفقه والسيرة'
                      : 'Classical Tafsir, Sahih Hadith, Seerah & Fiqh Reader'}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed">
                    {lang === 'ar' || lang === 'ur'
                      ? 'تصفح صحيح البخاري ومسلم وتفسير ابن كثير والطبري والقرطبي وسيرة ابن هشام ورياض الصالحين والرسالة والمجموع ككتاب مفتوح داخل الموقع.'
                      : 'Browse Sahih Bukhari, Muslim, Tafsir Ibn Kathir, Tabari, Qurtubi, Sirat Ibn Hisham, and Riyad al-Salihin page by page inside the app.'}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] flex items-center justify-between text-xs font-semibold text-[#0D414F] dark:text-[#E5B254]">
                  <span>{t.bookReadButton}</span>
                  <NextIcon className="h-4 w-4" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigatePage('itqan')}
                className="group text-start rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-5 flex flex-col justify-between gap-4 hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
                    <ScrollText className="h-4 w-4" />
                    <span>{t.encTabItqan}</span>
                  </div>
                  <h3 className="font-editorial text-xl font-bold text-[#0F1F24] dark:text-[#F2EDE2]">
                    {lang === 'ar' || lang === 'ur'
                      ? 'معجم إتقان لكتب السنة التسعة وصحيح البخاري'
                      : 'Itqan Nine Hadith Collections & Sahih Bukhari Excerpts'}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed">
                    {lang === 'ar' || lang === 'ur'
                      ? 'استكشف مواضع الجذور العربية في كتب الحديث التسعة وتصفح متون صحيح البخاري الموثقة صفحـة بصفحة.'
                      : 'Search Arabic root concordances across the 9 canonical Hadith collections and flip through authenticated Bukhari excerpts.'}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] flex items-center justify-between text-xs font-semibold text-[#0D414F] dark:text-[#E5B254]">
                  <span>{t.bookReadButton}</span>
                  <NextIcon className="h-4 w-4" />
                </div>
              </button>
            </div>
          </section>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // MODE 2: Classical Books Interactive Page-Turning Reader
  // ---------------------------------------------------------------------------
  if (mode === 'classical') {
    const booksInSelectedCategory = libBooks.filter((b) => b.category === selectedLibCat);
    const filteredEntries = (chapterData?.entries ?? []).filter((entry) => {
      const term = chapterFilter.trim().toLowerCase();
      if (!term) return true;
      return (
        (entry.text_ar ?? '').toLowerCase().includes(term) ||
        (entry.text_en ?? '').toLowerCase().includes(term)
      );
    });

    const totalPages = Math.max(1, Math.ceil(filteredEntries.length / ENTRIES_PER_BOOK_PAGE));
    const safePage = Math.min(classicalPage, totalPages);
    const pageEntries = filteredEntries.slice(
      (safePage - 1) * ENTRIES_PER_BOOK_PAGE,
      safePage * ENTRIES_PER_BOOK_PAGE
    );

    const chaptersList = selectedBook?.chapters ?? [1];
    const currentChIdx = chaptersList.indexOf(selectedChapter);
    const prevChapter = currentChIdx > 0 ? chaptersList[currentChIdx - 1] : null;
    const nextChapter =
      currentChIdx >= 0 && currentChIdx < chaptersList.length - 1
        ? chaptersList[currentChIdx + 1]
        : null;

    const fontSizeClass =
      classicalFontScale === 'sm'
        ? 'text-base sm:text-[17px]'
        : classicalFontScale === 'lg'
        ? 'text-xl sm:text-[22px]'
        : 'text-lg sm:text-[19px]';

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <header className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
                {t.sidebarHeritageSection}
              </p>
              <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
                {selectedBook
                  ? formatClassicalBookName(selectedBook.id, lang)
                  : t.encTabLibrary}
              </h1>
            </div>

            <div className="inline-flex items-center rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] overflow-hidden self-start">
              {(['sm', 'md', 'lg'] as const).map((sz, i) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setClassicalFontScale(sz)}
                  className={`px-2.5 py-2 min-h-[38px] text-xs font-bold flex items-center gap-1 cursor-pointer ${
                    classicalFontScale === sz
                      ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216]'
                      : 'text-[#4B5E63] dark:text-[#A4B7BD]'
                  }`}
                >
                  <Type className="h-3 w-3" />
                  <span>{i === 0 ? '−' : i === 1 ? 'أ' : '+'}</span>
                </button>
              ))}
            </div>
          </div>

          {libError && (
            <div className="rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] p-3 text-xs text-[#4B5E63] dark:text-[#A4B7BD]">
              {libError}
            </div>
          )}

          {/* Book, Category & Chapter Selectors */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              value={selectedLibCat}
              onChange={(e) => {
                const cat = e.target.value;
                setSelectedLibCat(cat);
                setLibError(null);
                setChapterFilter('');
                const first = libBooks.find((b) => b.category === cat) ?? null;
                setSelectedBook(first);
                if (first) setSelectedChapter(first.chapters[0] ?? 1);
              }}
              className="min-h-[42px] px-3 py-2 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-sm"
            >
              {libCategories.map((c) => (
                <option key={c} value={c}>
                  {formatCategoryName(c, lang)}
                </option>
              ))}
            </select>

            <select
              value={selectedBook?.id || ''}
              onChange={(e) => {
                const b = booksInSelectedCategory.find((x) => x.id === e.target.value) ?? null;
                setLibError(null);
                setChapterFilter('');
                setSelectedBook(b);
                if (b) setSelectedChapter(b.chapters[0] ?? 1);
              }}
              className="min-h-[42px] px-3 py-2 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-sm"
            >
              {booksInSelectedCategory.map((b) => (
                <option key={b.id} value={b.id}>
                  {formatClassicalBookName(b.id, lang)} ({b.chapters.length})
                </option>
              ))}
            </select>

            <select
              value={selectedChapter}
              onChange={(e) => setSelectedChapter(Number(e.target.value))}
              className="min-h-[42px] px-3 py-2 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-sm"
            >
              {chaptersList.map((ch) => (
                <option key={ch} value={ch}>
                  {lang === 'ar' || lang === 'ur' ? `الباب / الفصل ${ch}` : `Chapter ${ch}`}
                </option>
              ))}
            </select>

            <input
              type="search"
              value={chapterFilter}
              onChange={(e) => {
                setChapterFilter(e.target.value);
                setClassicalPage(1);
              }}
              placeholder={t.bookSearchPlaceholder}
              className="min-h-[42px] px-3 py-2 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-sm"
            />
          </div>
        </header>

        {/* Book Sheet Canvas */}
        {libLoading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-sm text-[#4B5E63]">
            <Loader2 className="h-5 w-5 animate-spin text-[#0D414F] dark:text-[#E5B254]" />
            <span>{lang === 'ar' ? 'جاري فتح صفحات الكتاب...' : 'Loading book pages...'}</span>
          </div>
        ) : (
          chapterData && (
            <article className="rounded-lg border border-[#D8D0C1] dark:border-[#1E343D] bg-[#FBF9F5] dark:bg-[#0D1A20] shadow-md p-6 sm:p-10 space-y-6">
              {/* Running Book Header */}
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E3DDD1] dark:border-[#1E343D] text-xs font-semibold text-[#4B5E63] dark:text-[#A4B7BD] tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-[#9A6616] dark:text-[#E5B254]" />
                  <span>
                    {selectedBook ? formatClassicalBookName(selectedBook.id, lang) : chapterData.book_id} ·{' '}
                    {lang === 'ar' ? `الباب ${chapterData.chapter_id}` : `Chapter ${chapterData.chapter_id}`}
                  </span>
                </span>
                <span className="text-[#9A6616] dark:text-[#E5B254]">
                  {t.bookPageLabel} {safePage} {t.bookOfLabel} {totalPages}
                </span>
              </div>

              {(chapterData.title_ar || chapterData.title_en) && (
                <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#0D414F] dark:text-[#E5B254]">
                  {lang === 'ar' || lang === 'ur'
                    ? chapterData.title_ar || chapterData.title_en
                    : chapterData.title_en || chapterData.title_ar}
                </h2>
              )}

              <div className="space-y-6 divide-y divide-[#E3DDD1] dark:divide-[#1E343D]">
                {pageEntries.map((entry) => (
                  <div key={entry.id} className="pt-5 first:pt-0 space-y-2.5">
                    {entry.text_ar && (
                      <p
                        dir="rtl"
                        className={`font-editorial ${fontSizeClass} leading-[1.9] text-[#0F1F24] dark:text-[#F2EDE2] whitespace-pre-line`}
                      >
                        {entry.text_ar}
                      </p>
                    )}
                    {entry.text_en && lang !== 'ar' && (
                      <p
                        dir="ltr"
                        className="text-sm leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD] whitespace-pre-line"
                      >
                        {entry.text_en}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </article>
          )
        )}

        {/* Bottom Page-Turn & Chapter-Turn Bar */}
        <div className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1 && !prevChapter}
              onClick={() => {
                if (safePage > 1) {
                  setClassicalPage((p) => p - 1);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                } else if (prevChapter !== null) {
                  setSelectedChapter(prevChapter);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs sm:text-sm font-semibold disabled:opacity-40 cursor-pointer"
            >
              <PrevIcon className="h-4 w-4 text-[#0D414F] dark:text-[#E5B254]" />
              <span>{t.bookPrevPage}</span>
            </button>
          </div>

          <span className="text-xs font-semibold text-[#4B5E63] dark:text-[#A4B7BD] tabular-nums">
            {t.bookPageLabel} {safePage} {t.bookOfLabel} {totalPages}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage >= totalPages && !nextChapter}
              onClick={() => {
                if (safePage < totalPages) {
                  setClassicalPage((p) => p + 1);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                } else if (nextChapter !== null) {
                  setSelectedChapter(nextChapter);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs sm:text-sm font-semibold disabled:opacity-40 cursor-pointer"
            >
              <span>{t.bookNextPage}</span>
              <NextIcon className="h-4 w-4 text-[#0D414F] dark:text-[#E5B254]" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // MODE 3: Itqan Nine Hadith Collections & Sahih al-Bukhari Page-Turn Reader
  // ---------------------------------------------------------------------------
  const bukhariList = itqanData?.bukhariHadiths ?? [];
  const bukhariTotalPages = Math.max(1, Math.ceil(bukhariList.length / 4));
  const safeBukhariPage = Math.min(bukhariPage, bukhariTotalPages);
  const bukhariSlice = bukhariList.slice((safeBukhariPage - 1) * 4, safeBukhariPage * 4);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <header className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-5 space-y-2">
        <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
          {t.sidebarHeritageSection}
        </p>
        <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
          {t.encTabItqan}
        </h1>
      </header>

      {/* Root Concordance */}
      <section className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-5 sm:p-6 space-y-4">
        <h2 className="font-editorial text-xl font-bold text-[#0D414F] dark:text-[#E5B254]">
          {lang === 'ar' || lang === 'ur'
            ? 'فهرس الجذور العربية في كتب السنة التسعة'
            : 'Arabic Root Index Across the Nine Hadith Collections'}
        </h2>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (itqanRootInput.trim()) setItqanRoot(itqanRootInput.trim());
          }}
          className="flex items-center gap-2 max-w-sm"
        >
          <input
            type="text"
            dir="rtl"
            value={itqanRootInput}
            onChange={(e) => setItqanRootInput(e.target.value)}
            placeholder="اكتب الجذر الثلاثي (مثل: علم، صبر، عدل)"
            className="flex-1 min-h-[42px] px-3 py-1.5 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 min-h-[42px] rounded-md text-xs font-semibold bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] cursor-pointer"
          >
            {t.scholarSubmit}
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {(itqanData?.sampleRoots ?? ['أله', 'رحم', 'علم', 'صبر', 'عدل']).map((root) => (
            <button
              key={root}
              type="button"
              onClick={() => {
                setItqanRootInput(root);
                setItqanRoot(root);
              }}
              className={`px-3 py-1.5 rounded border text-sm font-editorial cursor-pointer ${
                itqanRoot === root
                  ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                  : 'border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216]'
              }`}
            >
              {root}
            </button>
          ))}
        </div>

        {itqanError && (
          <p className="text-xs text-red-700 dark:text-red-400">{itqanError}</p>
        )}

        {itqanLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : itqanData?.rootMatch ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {Object.entries(itqanData.rootMatch).map(([collection, chapters]) => (
              <div
                key={collection}
                className="rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] p-3.5 space-y-1"
              >
                <p className="font-bold text-[#0D414F] dark:text-[#E5B254]">
                  {lang === 'ar' || lang === 'ur'
                    ? COLLECTION_LABELS[collection] ?? collection
                    : collection}
                </p>
                <p className="text-[#4B5E63] dark:text-[#A4B7BD] tabular-nums">
                  {lang === 'ar' ? 'الأبواب' : 'Chapters'}: {Object.keys(chapters).length} ·{' '}
                  {lang === 'ar' ? 'أرقام الأحاديث' : 'Hadiths'}:{' '}
                  {Object.values(chapters).flat().slice(0, 8).join(', ')}
                </p>
              </div>
            ))}
          </div>
        ) : (
          itqanData?.rootNotFound && (
            <p className="text-xs text-[#4B5E63] dark:text-[#A4B7BD]">
              {t.noResultsTitle} ({itqanRoot})
            </p>
          )
        )}
      </section>

      {/* Sahih al-Bukhari Book Sheet Reader */}
      {bukhariSlice.length > 0 && (
        <section className="space-y-4">
          <div className="rounded-lg border border-[#D8D0C1] dark:border-[#1E343D] bg-[#FBF9F5] dark:bg-[#0D1A20] shadow-md p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E3DDD1] dark:border-[#1E343D] pb-3">
              <h3 className="font-editorial text-xl font-bold text-[#0D414F] dark:text-[#E5B254]">
                {lang === 'ar' || lang === 'ur'
                  ? 'مختارات صحيح الإمام البخاري'
                  : 'Sahih al-Bukhari Authenticated Excerpts'}
              </h3>
              <span className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254] tabular-nums">
                {t.bookPageLabel} {safeBukhariPage} {t.bookOfLabel} {bukhariTotalPages}
              </span>
            </div>

            <div className="space-y-5 divide-y divide-[#E3DDD1] dark:divide-[#1E343D]">
              {bukhariSlice.map((h, i) => (
                <div key={i} className="pt-4 first:pt-0 space-y-2">
                  <p className="font-editorial text-lg leading-loose" dir="rtl">
                    {h.text}
                  </p>
                  {h.english && lang !== 'ar' && (
                    <p className="text-sm text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed" dir="ltr">
                      {h.english}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => onAskRafeeqy(h.text ?? '')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
                  >
                    <MessageCircleHeart className="h-3.5 w-3.5" />
                    <span>{t.scholarAskButton}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] px-4 py-3 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={safeBukhariPage <= 1}
              onClick={() => setBukhariPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <PrevIcon className="h-4 w-4 text-[#0D414F] dark:text-[#E5B254]" />
              <span>{t.bookPrevPage}</span>
            </button>
            <span className="text-xs font-semibold tabular-nums text-[#4B5E63] dark:text-[#A4B7BD]">
              {safeBukhariPage} / {bukhariTotalPages}
            </span>
            <button
              type="button"
              disabled={safeBukhariPage >= bukhariTotalPages}
              onClick={() => setBukhariPage((p) => Math.min(bukhariTotalPages, p + 1))}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <span>{t.bookNextPage}</span>
              <NextIcon className="h-4 w-4 text-[#0D414F] dark:text-[#E5B254]" />
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
