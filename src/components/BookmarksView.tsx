import { Bookmark, Briefcase, Download, Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  CategoryId,
  CategoryMeta,
  DoubtEntry,
  LanguageCode,
  UITranslations,
} from '../types/encyclopedia';
import { QuestionAccordion } from './QuestionAccordion';

interface BookmarksViewProps {
  t: UITranslations;
  lang: LanguageCode;
  dir: 'rtl' | 'ltr';
  categories: CategoryMeta[];
  questions: DoubtEntry[];
  bookmarks: string[];
  onToggleBookmark: (id: string) => void;
  onExploreAll: (axis?: CategoryId | 'all') => void;
  onAskRafeeqy?: (questionText: string) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildStandaloneStudyBookletHtml(
  entries: DoubtEntry[],
  bookletTitle: string,
  lang: LanguageCode,
  dir: 'rtl' | 'ltr',
  t: UITranslations
): string {
  const cardsHtml = entries
    .map((entry, index) => {
      const phrasingsHtml =
        entry.youth_phrasings.length > 0
          ? `<div class="block">
              <div class="label">${escapeHtml(t.youthPhrasingsLabel)}</div>
              <ul>${entry.youth_phrasings.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
            </div>`
          : '';

      const refsHtml =
        entry.references.length > 0
          ? `<div class="block refs">
              <div class="label">${escapeHtml(t.referencesLabel)}</div>
              <ul>${entry.references.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
            </div>`
          : '';

      return `<article class="entry">
        <div class="meta">${String(index + 1).padStart(2, '0')} · ${escapeHtml(entry.category)}</div>
        <h2>${escapeHtml(entry.question_title)}</h2>
        ${phrasingsHtml}
        <div class="summary">
          <div class="label">${escapeHtml(t.tldrLabel)}</div>
          <p>${escapeHtml(entry.tldr_summary)}</p>
        </div>
        <div class="block">
          <div class="label">${escapeHtml(t.logicalResponseLabel)}</div>
          <p>${escapeHtml(entry.logical_response).replace(/\n/g, '<br />')}</p>
        </div>
        <div class="block scriptural">
          <div class="label">${escapeHtml(t.scripturalResponseLabel)}</div>
          <p>${escapeHtml(entry.scriptural_response).replace(/\n/g, '<br />')}</p>
        </div>
        ${refsHtml}
      </article>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}" dir="${escapeHtml(dir)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(t.brandName)} — ${escapeHtml(bookletTitle)}</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 20px;
      background: #F8F6F1;
      color: #0F1F24;
      font-family: 'Cairo', 'Amiri', system-ui, -apple-system, 'Segoe UI', sans-serif;
      line-height: 1.75;
    }
    .container { max-width: 840px; margin: 0 auto; }
    .doc-header {
      border-bottom: 2px solid #0D414F;
      padding-bottom: 18px;
      margin-bottom: 28px;
    }
    .doc-kicker { color: #9A6616; font-weight: 700; font-size: 13px; margin: 0 0 6px; }
    .doc-title { color: #0D414F; font-size: 28px; margin: 0 0 8px; line-height: 1.3; }
    .doc-count { color: #4B5E63; font-size: 14px; margin: 0; }
    .entry {
      background: #FFFFFF;
      border: 1px solid #E3DDD1;
      border-radius: 10px;
      padding: 22px;
      margin-bottom: 22px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .meta { color: #9A6616; font-size: 12px; font-weight: 700; margin-bottom: 6px; }
    h2 { color: #0D414F; font-size: 20px; margin: 0 0 14px; line-height: 1.4; }
    .label { color: #0D414F; font-size: 13px; font-weight: 700; margin-bottom: 6px; }
    .summary {
      background: #F8F6F1;
      border-inline-start: 4px solid #0D414F;
      padding: 12px 14px;
      border-radius: 6px;
      margin-bottom: 14px;
    }
    .block { margin-bottom: 14px; }
    .scriptural {
      background: #FCF9F2;
      border: 1px solid #E3DDD1;
      padding: 12px 14px;
      border-radius: 6px;
    }
    .refs { font-size: 13px; color: #4B5E63; }
    p { margin: 0; }
    ul { margin: 0; padding-inline-start: 20px; }
    li { margin-bottom: 4px; }
    .doc-footer {
      border-top: 1px solid #E3DDD1;
      padding-top: 16px;
      margin-top: 32px;
      font-size: 12px;
      color: #4B5E63;
      text-align: center;
    }
    @media print {
      @page { size: A4 portrait; margin: 14mm; }
      body { background: #FFFFFF; padding: 0; }
      .entry { border-color: #CCCCCC; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="doc-header">
      <p class="doc-kicker">${escapeHtml(t.brandName)} · ${escapeHtml(t.branchTitle)}</p>
      <h1 class="doc-title">${escapeHtml(bookletTitle)}</h1>
      <p class="doc-count">${entries.length} ${escapeHtml(t.questionsLabel)}</p>
    </div>
    ${cardsHtml}
    <div class="doc-footer">${escapeHtml(t.footerNote)}</div>
  </div>
</body>
</html>`;
}

function triggerHtmlDownload(filename: string, html: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function BookmarksView({
  t,
  lang,
  dir,
  categories,
  questions,
  bookmarks,
  onToggleBookmark,
  onExploreAll,
  onAskRafeeqy,
}: BookmarksViewProps) {
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const [selectedAxisForBundle, setSelectedAxisForBundle] = useState<CategoryId | 'all'>(
    categories[0]?.id ?? 'existential'
  );

  const savedEntries = useMemo(
    () => questions.filter((q) => bookmarks.includes(q.id)),
    [questions, bookmarks]
  );

  const axisEntries = useMemo(() => {
    if (selectedAxisForBundle === 'all') return questions;
    return questions.filter((q) => q.category_id === selectedAxisForBundle);
  }, [questions, selectedAxisForBundle]);

  const selectedCategoryTitle = useMemo(() => {
    if (selectedAxisForBundle === 'all') return t.allAxesLabel;
    return (
      categories.find((c) => c.id === selectedAxisForBundle)?.title ?? t.allAxesLabel
    );
  }, [categories, selectedAxisForBundle, t.allAxesLabel]);

  const printableEntries = savedEntries.length > 0 ? savedEntries : axisEntries;
  const printableTitle =
    savedEntries.length > 0 ? t.bookmarksPageTitle : selectedCategoryTitle;

  const handleToggle = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDownloadSaved = () => {
    if (savedEntries.length === 0) return;
    const html = buildStandaloneStudyBookletHtml(
      savedEntries,
      t.bookmarksPageTitle,
      lang,
      dir,
      t
    );
    triggerHtmlDownload(`alzahid-study-bag-${lang}-saved.html`, html);
  };

  const handleDownloadAxisBundle = () => {
    if (axisEntries.length === 0) return;
    const html = buildStandaloneStudyBookletHtml(
      axisEntries,
      selectedCategoryTitle,
      lang,
      dir,
      t
    );
    triggerHtmlDownload(
      `alzahid-study-bag-${lang}-${selectedAxisForBundle}.html`,
      html
    );
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      <header className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-5 space-y-2 no-print">
        <p className="tabular-nums text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
          {savedEntries.length} {t.questionsLabel}
        </p>
        <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
          {t.bookmarksPageTitle}
        </h1>
        <p className="text-sm sm:text-base text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed">
          {t.bookmarksPageDesc}
        </p>
      </header>

      {/* Traveler & Student Offline Study Bag */}
      <section
        aria-label={t.studyBagTitle}
        className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-5 sm:p-6 space-y-5 no-print"
      >
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] flex items-center justify-center shrink-0">
            <Briefcase className="h-5 w-5 text-[#9A6616] dark:text-[#E5B254]" />
          </div>
          <div className="space-y-1">
            <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
              {t.studyBagTitle}
            </h2>
            <p className="text-xs sm:text-sm text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed">
              {t.studyBagSubtitle}
            </p>
          </div>
        </div>

        {/* Saved Bookmarks Export & Print Controls */}
        {savedEntries.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E3DDD1] dark:border-[#1E343D]">
            <p className="text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] tabular-nums">
              {savedEntries.length} {t.studyBagSelectedCount}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSaved}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-md text-xs sm:text-sm font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>{t.studyBagDownloadHtml}</span>
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
              >
                <Printer className="h-4 w-4 shrink-0 text-[#9A6616] dark:text-[#E5B254]" />
                <span>{t.studyBagPrintPdf}</span>
              </button>
            </div>
          </div>
        )}

        {/* Full-Pillar Offline Booklet Selector */}
        <div className="pt-4 border-t border-[#E3DDD1] dark:border-[#1E343D] space-y-2.5">
          <label
            htmlFor="study-bag-axis-select"
            className="block text-xs font-bold text-[#0F1F24] dark:text-[#F2EDE2]"
          >
            {t.studyBagAxisSelectLabel}
          </label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <select
              id="study-bag-axis-select"
              value={selectedAxisForBundle}
              onChange={(e) =>
                setSelectedAxisForBundle(e.target.value as CategoryId | 'all')
              }
              className="flex-1 min-h-[42px] px-3 py-2 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs sm:text-sm text-[#0F1F24] dark:text-[#F2EDE2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D414F] dark:focus-visible:ring-[#E5B254]"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {String(cat.order).padStart(2, '0')}. {cat.title}
                </option>
              ))}
              <option value="all">{t.allAxesLabel}</option>
            </select>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadAxisBundle}
                disabled={axisEntries.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-md text-xs sm:text-sm font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] disabled:opacity-50 dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>{t.studyBagBundleAxisCta}</span>
              </button>

              {savedEntries.length === 0 && (
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  disabled={axisEntries.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Printer className="h-4 w-4 shrink-0 text-[#9A6616] dark:text-[#E5B254]" />
                  <span>{t.studyBagPrintPdf}</span>
                </button>
              )}
            </div>
          </div>
          <p className="text-[11px] text-[#4B5E63] dark:text-[#A4B7BD] tabular-nums">
            {axisEntries.length} {t.studyBagSelectedCount}
          </p>
        </div>
      </section>

      {savedEntries.length === 0 ? (
        <div className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-8 sm:p-12 text-center space-y-4 no-print">
          <div className="mx-auto h-12 w-12 rounded-full border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] flex items-center justify-center">
            <Bookmark className="h-5 w-5 text-[#9A6616] dark:text-[#E5B254]" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-editorial text-xl font-bold text-[#0F1F24] dark:text-[#F2EDE2]">
              {t.bookmarksEmptyTitle}
            </h2>
            <p className="text-sm text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed">
              {t.bookmarksEmptyDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onExploreAll('all')}
            className="inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] rounded-md text-sm font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] transition-colors cursor-pointer"
          >
            {t.exploreAllCta}
          </button>
        </div>
      ) : (
        <div className="space-y-3 no-print">
          {savedEntries.map((entry, idx) => (
            <QuestionAccordion
              key={entry.id}
              entry={entry}
              index={idx}
              isOpen={Boolean(openIds[entry.id])}
              isBookmarked
              showCategoryKicker
              t={t}
              onToggle={handleToggle}
              onToggleBookmark={onToggleBookmark}
              onAskRafeeqy={onAskRafeeqy}
            />
          ))}
        </div>
      )}

      {/* Full A4 Print Layout (Visible Only During Print / Save PDF) */}
      <div className="hidden print-only space-y-6">
        <div className="border-b-2 border-[#0D414F] pb-4 space-y-1">
          <p className="text-xs font-bold text-[#9A6616]">
            {t.brandName} · {t.branchTitle}
          </p>
          <h1 className="font-editorial text-2xl font-bold text-[#0D414F]">
            {printableTitle}
          </h1>
          <p className="text-xs text-[#4B5E63] tabular-nums">
            {printableEntries.length} {t.questionsLabel}
          </p>
        </div>

        <div className="space-y-6">
          {printableEntries.map((entry, idx) => (
            <article
              key={entry.id}
              className="rounded-lg border border-[#E3DDD1] p-5 space-y-3 print-break-inside-avoid"
            >
              <p className="text-xs font-bold text-[#9A6616] tabular-nums">
                {String(idx + 1).padStart(2, '0')} · {entry.category}
              </p>
              <h2 className="font-editorial text-xl font-bold text-[#0D414F]">
                {entry.question_title}
              </h2>
              <div className="bg-[#F8F6F1] p-3 rounded border-s-4 border-[#0D414F] space-y-1">
                <p className="text-xs font-bold text-[#0D414F]">{t.tldrLabel}</p>
                <p className="text-sm leading-relaxed">{entry.tldr_summary}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#0D414F]">
                  {t.logicalResponseLabel}
                </p>
                <p className="text-sm leading-relaxed whitespace-pre-line">
                  {entry.logical_response}
                </p>
              </div>
              <div className="space-y-1 pt-2 border-t border-[#E3DDD1]">
                <p className="text-xs font-bold text-[#9A6616]">
                  {t.scripturalResponseLabel}
                </p>
                <p className="text-sm leading-relaxed whitespace-pre-line">
                  {entry.scriptural_response}
                </p>
              </div>
              {entry.references.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-[#E3DDD1] text-xs text-[#4B5E63]">
                  <p className="font-bold text-[#0F1F24]">{t.referencesLabel}</p>
                  <ul className="list-disc ps-5 space-y-0.5">
                    {entry.references.map((ref, ri) => (
                      <li key={ri}>{ref}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
