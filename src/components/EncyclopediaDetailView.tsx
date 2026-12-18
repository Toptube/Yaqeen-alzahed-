import { ArrowLeft, ArrowRight, BookOpen, Layers, Loader2, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getAzharBookById } from '../data/azharEncyclopedias';
import type {
  AzharBookMeta,
  EncyclopediaCollectionMeta,
  LanguageCode,
  LiveBookHeading,
  TurathVolumeRange,
  UITranslations,
} from '../types/encyclopedia';
import { AudioReadButton } from './AudioReadButton';

interface EncyclopediaDetailViewProps {
  encyclopedia: EncyclopediaCollectionMeta;
  t: UITranslations;
  lang: LanguageCode;
  dir: 'rtl' | 'ltr';
  onOpenVolume: (encyclopediaId: string, bookId: string, startPageIndex?: number) => void;
}

interface TurathIndexSummary {
  volumeRanges: TurathVolumeRange[];
  headings: LiveBookHeading[];
  totalPages: number;
}

const ARABIC_ORDINALS = [
  'الأول',
  'الثاني',
  'الثالث',
  'الرابع',
  'الخامس',
  'السادس',
  'السابع',
  'الثامن',
  'التاسع',
  'العاشر',
  'الحادي عشر',
  'الثاني عشر',
  'الثالث عشر',
  'الرابع عشر',
  'الخامس عشر',
];

function formatTurathVolumeTitle(volLabel: string, idx: number, isArUr: boolean): string {
  const num = Number.parseInt(volLabel, 10);
  if (isArUr) {
    if (!Number.isNaN(num) && num >= 1 && num <= ARABIC_ORDINALS.length) {
      return `المجلد ${ARABIC_ORDINALS[num - 1]}`;
    }
    return `الجزء / المجلد: ${volLabel}`;
  }
  return `Volume ${volLabel || idx + 1}`;
}

export function EncyclopediaDetailView({
  encyclopedia,
  t,
  lang,
  dir,
  onOpenVolume,
}: EncyclopediaDetailViewProps) {
  const volumes = encyclopedia.volumeIds
    .map((id) => getAzharBookById(id))
    .filter((b): b is AzharBookMeta => Boolean(b));

  const primaryBook = volumes[0];
  const isSingleTurathWork = volumes.length === 1 && primaryBook?.sourceType === 'turath';
  const isSingleLibraryWork = volumes.length === 1 && primaryBook?.sourceType === 'library';
  const isSingleArchiveWork = volumes.length === 1 && primaryBook?.sourceType === 'archive';
  const isSingleRushdyWork = volumes.length === 1 && primaryBook?.sourceType === 'rushdy';
  const isSingleWork =
    isSingleTurathWork || isSingleLibraryWork || isSingleArchiveWork || isSingleRushdyWork;

  const [turathIndex, setTurathIndex] = useState<TurathIndexSummary | null>(null);
  const [loadingIndex, setLoadingIndex] = useState(false);
  const [chapterQuery, setChapterQuery] = useState('');
  const [showAllChapters, setShowAllChapters] = useState(false);

  useEffect(() => {
    setTurathIndex(null);
    setChapterQuery('');
    setShowAllChapters(false);

    const endpoint =
      isSingleTurathWork && primaryBook?.turathBookId
        ? `/api/turath/book/${primaryBook.turathBookId}`
        : isSingleLibraryWork && primaryBook?.libraryBookId
        ? `/api/library-book/${encodeURIComponent(primaryBook.libraryBookId)}`
        : isSingleArchiveWork && primaryBook?.archiveBookId
        ? `/api/archive-book/${encodeURIComponent(primaryBook.archiveBookId)}`
        : isSingleRushdyWork
        ? `/api/rushdy-book/${encodeURIComponent(primaryBook?.rushdyBookId ?? 'rushdy-articles')}`
        : null;

    if (!endpoint) return;

    let active = true;
    setLoadingIndex(true);
    fetch(endpoint)
      .then(async (r) => {
        const text = await r.text();
        const d = JSON.parse(text);
        if (!r.ok || d.error) return null;
        return d;
      })
      .then((d) => {
        if (!active || !d) return;
        setTurathIndex({
          volumeRanges: d.volumeRanges ?? [],
          headings: d.headings ?? [],
          totalPages: d.totalPages ?? primaryBook.totalPages,
        });
      })
      .catch(() => {
        // Fallback still allows opening book from page 1
      })
      .finally(() => {
        if (active) setLoadingIndex(false);
      });

    return () => {
      active = false;
    };
  }, [
    encyclopedia.id,
    isSingleTurathWork,
    isSingleLibraryWork,
    isSingleArchiveWork,
    isSingleRushdyWork,
    primaryBook?.turathBookId,
    primaryBook?.libraryBookId,
    primaryBook?.archiveBookId,
    primaryBook?.rushdyBookId,
    primaryBook?.totalPages,
  ]);

  const isArUr = lang === 'ar' || lang === 'ur';
  const NextIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  // Build major chapter quick-entry cards for single-volume works
  const singleVolMajorChapters = (() => {
    if (!isSingleWork || !turathIndex) return [];
    if (turathIndex.volumeRanges.length > 1) return [];
    const h = turathIndex.headings.filter((item) => (item.level ?? 1) <= 2 && item.page >= 1);
    const pool = h.length >= 4 ? h : turathIndex.headings;
    const trimmedQ = chapterQuery.trim().toLowerCase();
    const filtered = trimmedQ
      ? pool.filter((item) => item.title.toLowerCase().includes(trimmedQ))
      : pool;
    if (trimmedQ || showAllChapters) return filtered;
    return filtered.slice(0, isSingleLibraryWork ? 24 : 12);
  })();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      {/* 1. Unified Encyclopedia Header */}
      <header className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254] flex items-center gap-2">
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span>{isArUr ? encyclopedia.statsLabelAr : encyclopedia.statsLabelEn}</span>
          </p>
          <AudioReadButton
            playerKey={`enc-${encyclopedia.id}`}
            text={[
              encyclopedia.titleByLang[lang] ?? encyclopedia.titleByLang.ar,
              encyclopedia.authorByLang[lang] ?? encyclopedia.authorByLang.ar,
              encyclopedia.ideaSummaryByLang[lang] ?? encyclopedia.ideaSummaryByLang.ar,
            ].join('. ')}
            lang={lang}
            t={t}
            compact
          />
        </div>
        <h1 className="font-editorial text-2xl sm:text-4xl font-bold leading-tight text-[#0D414F] dark:text-[#F2EDE2]">
          {encyclopedia.titleByLang[lang] ?? encyclopedia.titleByLang.ar}
        </h1>
        <p className="text-sm font-medium text-[#4B5E63] dark:text-[#A4B7BD]">
          {t.bookAuthorLabel}: {encyclopedia.authorByLang[lang] ?? encyclopedia.authorByLang.ar}
        </p>
      </header>

      {/* 2. Volumes / Parts Section (Interactive Cards or Buttons) */}
      <section className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#0D414F] dark:text-[#E5B254] flex items-center gap-2">
            <Layers className="h-5 w-5 shrink-0" />
            <span>
              {volumes.length > 1 || (turathIndex?.volumeRanges.length ?? 0) > 1
                ? isArUr
                  ? 'مجلدات الموسوعة وأقسامها الرئيسية'
                  : 'Encyclopedia Volumes'
                : isArUr
                ? 'فتح الكتاب وأبرز أبوابه'
                : 'Open Complete Volume & Key Chapters'}
            </span>
          </h2>
          {loadingIndex && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#4B5E63]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{isArUr ? 'جاري جلب الفهرس...' : 'Loading volumes...'}</span>
            </span>
          )}
        </div>

        {/* Case A: Multi-volume Encyclopedia (e.g., Bayan al-Islam with 4 sub-volumes) */}
        {volumes.length > 1 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {volumes.map((vol, idx) => (
              <button
                key={vol.id}
                type="button"
                onClick={() => onOpenVolume(encyclopedia.id, vol.id, 0)}
                className="group text-start rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#9A6616] dark:text-[#E5B254] tabular-nums">
                    <span>
                      {isArUr
                        ? `المجلد ${ARABIC_ORDINALS[idx] ?? idx + 1}`
                        : `Volume ${idx + 1}`}
                    </span>
                    <span>{isArUr ? vol.editionLabelAr : vol.editionLabelEn}</span>
                  </div>
                  <h3 className="font-editorial text-lg sm:text-xl font-bold leading-snug text-[#0F1F24] dark:text-[#F2EDE2] group-hover:text-[#0D414F] dark:group-hover:text-[#E5B254]">
                    {isArUr
                      ? vol.shortVolumeTitleAr ?? vol.titleByLang.ar
                      : vol.shortVolumeTitleEn ?? vol.titleByLang[lang] ?? vol.titleByLang.en}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed">
                    {vol.descriptionByLang[lang] ?? vol.descriptionByLang.ar}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] flex items-center justify-between text-xs font-semibold text-[#0D414F] dark:text-[#E5B254]">
                  <span>{isArUr ? 'الدخول إلى هذا المجلد وقراءته' : 'Enter & Read Volume'}</span>
                  <NextIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Case B: Multi-volume Turath Encyclopedia (volumeRanges > 1, e.g. 12-vol Mahasin, 15-vol Khidr Husayn, 10-vol Zahrat al-Tafasir) */}
        {isSingleTurathWork && primaryBook && turathIndex && turathIndex.volumeRanges.length > 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {turathIndex.volumeRanges.map((vr, idx) => {
              const firstHeading = turathIndex.headings.find(
                (h) => h.page >= vr.startPage && h.page <= vr.endPage
              );
              return (
                <button
                  key={`${vr.volume}-${idx}`}
                  type="button"
                  onClick={() => onOpenVolume(encyclopedia.id, primaryBook.id, vr.startPage - 1)}
                  className="group text-start rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-5 flex flex-col justify-between gap-3 hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#9A6616] dark:text-[#E5B254] tabular-nums">
                      <span>{formatTurathVolumeTitle(vr.volume, idx, isArUr)}</span>
                      <span>
                        {vr.pageCount.toLocaleString()} {t.bookPageLabel}
                      </span>
                    </div>
                    <h3 className="font-editorial text-base sm:text-lg font-bold text-[#0F1F24] dark:text-[#F2EDE2] group-hover:text-[#0D414F] dark:group-hover:text-[#E5B254] line-clamp-2">
                      {firstHeading
                        ? firstHeading.title
                        : `${formatTurathVolumeTitle(vr.volume, idx, isArUr)} (${vr.pageCount} ${t.bookPageLabel})`}
                    </h3>
                    <p className="text-[11px] text-[#4B5E63] dark:text-[#A4B7BD] tabular-nums">
                      {isArUr
                        ? `من الصفحة ${vr.startPage.toLocaleString()} إلى ${vr.endPage.toLocaleString()}`
                        : `Pages ${vr.startPage.toLocaleString()}–${vr.endPage.toLocaleString()}`}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[#E3DDD1] dark:border-[#1E343D] flex items-center justify-between text-xs font-semibold text-[#0D414F] dark:text-[#E5B254]">
                    <span>{isArUr ? 'قراءة هذا المجلد' : 'Read Volume'}</span>
                    <NextIcon className="h-4 w-4" />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Case C: Single-volume Book (direct read card + main chapter / Surah jump cards) */}
        {isSingleWork && primaryBook && (!turathIndex || turathIndex.volumeRanges.length <= 1) && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => onOpenVolume(encyclopedia.id, primaryBook.id, 0)}
              className="group w-full text-start rounded-lg border-2 border-[#0D414F]/30 dark:border-[#E5B254]/40 bg-white dark:bg-[#0E1C22] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
            >
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#9A6616] dark:text-[#E5B254] tabular-nums">
                  {isArUr ? primaryBook.editionLabelAr : primaryBook.editionLabelEn}
                </p>
                <h3 className="font-editorial text-xl font-bold text-[#0D414F] dark:text-[#E5B254]">
                  {isArUr ? 'افتح الكتاب كاملاً وتصفحه من الصفحة الأولى' : 'Open Complete Book from Page 1'}
                </h3>
                <p className="text-xs text-[#4B5E63] dark:text-[#A4B7BD]">
                  {primaryBook.descriptionByLang[lang] ?? primaryBook.descriptionByLang.ar}
                </p>
              </div>
              <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216] text-xs font-semibold shrink-0">
                <span>{t.bookReadButton}</span>
                <NextIcon className="h-4 w-4" />
              </span>
            </button>

            {turathIndex && turathIndex.headings.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="relative max-w-xs w-full">
                    <Search className="h-3.5 w-3.5 text-[#4B5E63] dark:text-[#A4B7BD] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                    <input
                      type="search"
                      value={chapterQuery}
                      onChange={(e) => setChapterQuery(e.target.value)}
                      placeholder={
                        isArUr
                          ? 'ابحث في فهرس السور أو الأبواب...'
                          : 'Filter chapters or Surahs...'
                      }
                      className="w-full min-h-[38px] ps-9 pe-3 py-1.5 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-xs text-[#0F1F24] dark:text-[#F2EDE2]"
                    />
                  </div>

                  {!chapterQuery.trim() && turathIndex.headings.length > (isSingleLibraryWork ? 24 : 12) && (
                    <button
                      type="button"
                      onClick={() => setShowAllChapters((prev) => !prev)}
                      className="text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:underline self-start sm:self-auto cursor-pointer"
                    >
                      {showAllChapters
                        ? isArUr
                          ? 'عرض المختصر'
                          : 'Show fewer'
                        : isArUr
                        ? `عرض الفهرس كاملاً (${turathIndex.headings.length.toLocaleString()})`
                        : `Show all (${turathIndex.headings.length})`}
                    </button>
                  )}
                </div>

                {singleVolMajorChapters.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {singleVolMajorChapters.map((ch, idx) => (
                      <button
                        key={`${ch.page}-${idx}`}
                        type="button"
                        onClick={() =>
                          onOpenVolume(encyclopedia.id, primaryBook.id, Math.max(0, ch.page - 1))
                        }
                        className="group text-start rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-4 flex items-center justify-between gap-3 hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="text-[11px] font-semibold text-[#9A6616] dark:text-[#E5B254] tabular-nums">
                            {primaryBook.libraryBookId === 'tafsir_al_wasit'
                              ? isArUr
                                ? `السورة ${ch.page}`
                                : `Surah ${ch.page}`
                              : `${t.bookPageLabel} ${ch.page.toLocaleString()}`}
                          </p>
                          <p className="font-editorial text-sm font-bold text-[#0F1F24] dark:text-[#F2EDE2] group-hover:text-[#0D414F] dark:group-hover:text-[#E5B254] line-clamp-2">
                            {ch.title}
                          </p>
                        </div>
                        <NextIcon className="h-4 w-4 shrink-0 text-[#4B5E63] group-hover:text-[#0D414F] dark:group-hover:text-[#E5B254]" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#4B5E63] dark:text-[#A4B7BD]">
                    {t.noResultsTitle}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Encyclopedia Concept & Scope Summary Below the Volume Cards */}
      <section className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F1ECE1]/60 dark:bg-[#0E1C22] p-5 sm:p-7 space-y-2.5">
        <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#0D414F] dark:text-[#E5B254]">
          {isArUr ? 'فكرة الموسوعة ومنهجها العلمي' : 'About This Encyclopedia'}
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-[#0F1F24] dark:text-[#F2EDE2]">
          {encyclopedia.ideaSummaryByLang[lang] ?? encyclopedia.ideaSummaryByLang.ar}
        </p>
      </section>
    </div>
  );
}
