import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Layers,
  MessageCircleHeart,
  RotateCcw,
  Share2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES_BY_LANG } from '../data/locales';
import {
  CALM_DIALOGUE_GUIDES,
  CERTAINTY_QUIZ_QUESTIONS,
} from '../data/quizAndDialogue';
import type { CategoryId, LanguageCode, UITranslations } from '../types/encyclopedia';
import { AudioReadButton } from './AudioReadButton';
import { ShareCardModal } from './ShareCardModal';

const STORAGE_QUIZ_BEST_KEY = 'alzahid_certainty_quiz_best';

function readSavedBestScore(): number {
  try {
    const raw = localStorage.getItem(STORAGE_QUIZ_BEST_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0) {
        return Math.min(CERTAINTY_QUIZ_QUESTIONS.length, Math.floor(parsed));
      }
    }
  } catch {
    // Storage restricted
  }
  return 0;
}

interface ImmunityHubViewProps {
  t: UITranslations;
  lang: LanguageCode;
  dir: 'rtl' | 'ltr';
  initialTab?: 'quiz' | 'dialogue';
  onSelectAxis: (axis: CategoryId | 'all') => void;
  onOpenQuestion: (questionId: string, axis?: CategoryId) => void;
  onOpenBook: (bookId: string, pageIndex?: number, encyclopediaId?: string) => void;
  onAskRafeeqy: (questionText: string) => void;
}

export function ImmunityHubView({
  t,
  lang,
  dir,
  initialTab = 'quiz',
  onSelectAxis,
  onOpenQuestion,
  onOpenBook,
  onAskRafeeqy,
}: ImmunityHubViewProps) {
  const [activeTab, setActiveTab] = useState<'quiz' | 'dialogue'>(initialTab);

  // Quiz state (single-player score & best score persisted locally)
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizFinished, setQuizFinished] = useState(false);
  const [bestScore, setBestScore] = useState<number>(readSavedBestScore);

  // Calm Dialogue Guide state
  const [pillarFilter, setPillarFilter] = useState<CategoryId | 'all'>('all');
  const [activeGuideId, setActiveGuideId] = useState<string>(CALM_DIALOGUE_GUIDES[0].id);
  const [shareOpen, setShareOpen] = useState(false);

  const categories = CATEGORIES_BY_LANG[lang] ?? CATEGORIES_BY_LANG.ar;
  const totalQuestions = CERTAINTY_QUIZ_QUESTIONS.length;
  const activeQuestion = CERTAINTY_QUIZ_QUESTIONS[currentIdx] ?? CERTAINTY_QUIZ_QUESTIONS[0];
  const selectedOption = answers[activeQuestion.id];
  const isAnswered = selectedOption !== undefined;
  const isCorrect = selectedOption === activeQuestion.correctIndex;

  const answeredCount = Object.keys(answers).length;
  const currentScore = useMemo(
    () =>
      CERTAINTY_QUIZ_QUESTIONS.reduce(
        (acc, q) => (answers[q.id] === q.correctIndex ? acc + 1 : acc),
        0
      ),
    [answers]
  );

  useEffect(() => {
    if (currentScore > bestScore) {
      setBestScore(currentScore);
      try {
        localStorage.setItem(STORAGE_QUIZ_BEST_KEY, String(currentScore));
      } catch {
        // Storage restricted
      }
    }
  }, [currentScore, bestScore]);

  const pillarBreakdown = useMemo(() => {
    const map = new Map<
      CategoryId,
      { categoryId: CategoryId; total: number; correct: number; wrong: number }
    >();
    for (const q of CERTAINTY_QUIZ_QUESTIONS) {
      const existing = map.get(q.categoryId) ?? {
        categoryId: q.categoryId,
        total: 0,
        correct: 0,
        wrong: 0,
      };
      existing.total += 1;
      if (answers[q.id] === q.correctIndex) {
        existing.correct += 1;
      } else if (answers[q.id] !== undefined) {
        existing.wrong += 1;
      } else {
        existing.wrong += 1;
      }
      map.set(q.categoryId, existing);
    }
    return Array.from(map.values());
  }, [answers]);

  const weakPillars = useMemo(
    () => pillarBreakdown.filter((p) => p.correct < p.total),
    [pillarBreakdown]
  );

  const filteredGuides = useMemo(() => {
    if (pillarFilter === 'all') return CALM_DIALOGUE_GUIDES;
    return CALM_DIALOGUE_GUIDES.filter((g) => g.pillarId === pillarFilter);
  }, [pillarFilter]);

  const activeGuide = useMemo(
    () =>
      filteredGuides.find((g) => g.id === activeGuideId) ??
      filteredGuides[0] ??
      CALM_DIALOGUE_GUIDES[0],
    [filteredGuides, activeGuideId]
  );

  const uniqueDialoguePillars = useMemo(() => {
    const seen = new Set<CategoryId>();
    const list: CategoryId[] = [];
    for (const g of CALM_DIALOGUE_GUIDES) {
      if (!seen.has(g.pillarId)) {
        seen.add(g.pillarId);
        list.push(g.pillarId);
      }
    }
    return list;
  }, []);

  const getPillarTitle = (id: CategoryId) =>
    categories.find((c) => c.id === id)?.title ?? id;

  const handleSelectOption = (optIndex: number) => {
    if (isAnswered) return;
    setAnswers((prev) => ({ ...prev, [activeQuestion.id]: optIndex }));
  };

  const handleResetQuiz = () => {
    setAnswers({});
    setCurrentIdx(0);
    setQuizFinished(false);
  };

  const PrevIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const NextIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header & Top Segmented Mode Tabs */}
      <header className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-6 space-y-5">
        <div className="max-w-3xl space-y-2.5">
          <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254] flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>
              {t.brandName} · {t.branchTitle}
            </span>
          </p>
          <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-[#0D414F] dark:text-[#F2EDE2]">
            {t.immunityTitle}
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-[#4B5E63] dark:text-[#A4B7BD]">
            {t.immunitySubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'quiz'}
            onClick={() => setActiveTab('quiz')}
            className={`px-4 py-2.5 min-h-[42px] rounded-md border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'quiz'
                ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254]'
            }`}
          >
            {t.quizTabLabel}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'dialogue'}
            onClick={() => setActiveTab('dialogue')}
            className={`px-4 py-2.5 min-h-[42px] rounded-md border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'dialogue'
                ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254]'
            }`}
          >
            {t.dialogueTabLabel}
          </button>
        </div>
      </header>

      {/* TAB 1: Interactive Certainty & Doubt-Immunity Quiz */}
      {activeTab === 'quiz' && (
        <section aria-label={t.quizTabLabel} className="space-y-6">
          {/* Score & Best Score Bar */}
          <div className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6 tabular-nums">
              <div>
                <p className="text-[11px] font-semibold text-[#4B5E63] dark:text-[#A4B7BD]">
                  {t.quizScoreLabel}
                </p>
                <p className="text-lg sm:text-xl font-bold text-[#0D414F] dark:text-[#E5B254]">
                  {currentScore} / {totalQuestions}
                </p>
              </div>

              <div className="h-8 w-px bg-[#E3DDD1] dark:bg-[#1E343D]" />

              <div>
                <p className="text-[11px] font-semibold text-[#4B5E63] dark:text-[#A4B7BD]">
                  {t.quizBestScoreLabel}
                </p>
                <p className="text-lg sm:text-xl font-bold text-[#9A6616] dark:text-[#E5B254] flex items-center gap-1.5">
                  <Award className="h-4 w-4 shrink-0" />
                  <span>
                    {bestScore} / {totalQuestions}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {answeredCount > 0 && !quizFinished && (
                <button
                  type="button"
                  onClick={() => setQuizFinished(true)}
                  className="px-3.5 py-2 min-h-[38px] rounded-md border border-[#0D414F] dark:border-[#E5B254] text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:bg-[#0D414F]/5 dark:hover:bg-[#E5B254]/10 transition-colors cursor-pointer"
                >
                  {t.quizFinish}
                </button>
              )}
              <button
                type="button"
                onClick={handleResetQuiz}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-xs font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.quizStartOver}</span>
              </button>
            </div>
          </div>

          {!quizFinished ? (
            <div className="space-y-5">
              {/* Compact Numbered Stepper */}
              <div className="flex flex-wrap items-center gap-1.5" aria-label={t.quizQuestionOfLabel}>
                {CERTAINTY_QUIZ_QUESTIONS.map((q, idx) => {
                  const ans = answers[q.id];
                  const answeredRight = ans !== undefined && ans === q.correctIndex;
                  const answeredWrong = ans !== undefined && ans !== q.correctIndex;
                  const isCurrent = idx === currentIdx;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      aria-label={`${t.quizQuestionOfLabel} ${idx + 1}`}
                      className={`tabular-nums min-w-[34px] h-8 px-2 rounded border text-xs font-bold transition-colors cursor-pointer ${
                        isCurrent
                          ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                          : answeredRight
                            ? 'border-emerald-700/50 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200'
                            : answeredWrong
                              ? 'border-amber-700/50 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200'
                              : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#4B5E63] dark:text-[#A4B7BD] hover:border-[#0D414F] dark:hover:border-[#E5B254]'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              {/* Active Quiz Question Card */}
              <article className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-5 sm:p-8 space-y-6">
                <div className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="tabular-nums text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
                      <span>
                        {t.quizQuestionOfLabel} {currentIdx + 1} / {totalQuestions}
                      </span>
                      <span className="mx-2 text-[#4B5E63] dark:text-[#A4B7BD]">·</span>
                      <span>{getPillarTitle(activeQuestion.categoryId)}</span>
                    </p>
                    <AudioReadButton
                      playerKey={`quiz-q-${activeQuestion.id}`}
                      text={activeQuestion.questionByLang[lang] ?? activeQuestion.questionByLang.ar}
                      lang={lang}
                      t={t}
                      compact
                    />
                  </div>
                  <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#0D414F] dark:text-[#F2EDE2] leading-snug">
                    {activeQuestion.questionByLang[lang] ?? activeQuestion.questionByLang.ar}
                  </h2>
                </div>

                {/* 4 Options */}
                <div className="space-y-3">
                  {(activeQuestion.optionsByLang[lang] ?? activeQuestion.optionsByLang.ar).map(
                    (optText, optIdx) => {
                      const isThisCorrect = optIdx === activeQuestion.correctIndex;
                      const isThisSelected = optIdx === selectedOption;

                      let btnStyle =
                        'border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254]';
                      if (isAnswered) {
                        if (isThisCorrect) {
                          btnStyle =
                            'border-emerald-700 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/45 dark:text-emerald-100';
                        } else if (isThisSelected) {
                          btnStyle =
                            'border-rose-700 bg-rose-50 text-rose-950 dark:border-rose-500 dark:bg-rose-950/45 dark:text-rose-100';
                        } else {
                          btnStyle =
                            'border-[#E3DDD1]/70 dark:border-[#1E343D]/70 bg-[#F8F6F1]/50 dark:bg-[#081216]/50 text-[#4B5E63] dark:text-[#A4B7BD] opacity-80';
                        }
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={isAnswered}
                          onClick={() => handleSelectOption(optIdx)}
                          className={`w-full text-start rounded-md border px-4 py-3.5 min-h-[50px] flex items-start justify-between gap-3 transition-colors ${
                            isAnswered ? 'cursor-default' : 'cursor-pointer'
                          } ${btnStyle}`}
                        >
                          <span className="flex items-start gap-3">
                            <span className="tabular-nums font-bold text-xs pt-0.5 text-[#9A6616] dark:text-[#E5B254] shrink-0">
                              {String(optIdx + 1).padStart(2, '0')}
                            </span>
                            <span className="text-xs sm:text-sm font-medium leading-relaxed">
                              {optText}
                            </span>
                          </span>

                          {isAnswered && isThisCorrect && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 dark:text-emerald-300 shrink-0">
                              <CheckCircle2 className="h-4 w-4 shrink-0" />
                              <span>{t.quizCorrectLabel}</span>
                            </span>
                          )}
                          {isAnswered && isThisSelected && !isThisCorrect && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-800 dark:text-rose-300 shrink-0">
                              <XCircle className="h-4 w-4 shrink-0" />
                              <span>{t.quizIncorrectLabel}</span>
                            </span>
                          )}
                        </button>
                      );
                    }
                  )}
                </div>

                {/* Immediate Rational & Scriptural Explanation + Actions */}
                {isAnswered && (
                  <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F1ECE1]/70 dark:bg-[#13262E] p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold">
                      {isCorrect ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>
                            {t.quizCorrectLabel} — {t.quizExplanationLabel}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                          <XCircle className="h-4 w-4 shrink-0" />
                          <span>
                            {t.quizIncorrectLabel} — {t.quizExplanationLabel}
                          </span>
                        </span>
                      )}

                      <AudioReadButton
                        playerKey={`quiz-exp-${activeQuestion.id}`}
                        text={activeQuestion.explanationByLang[lang] ?? activeQuestion.explanationByLang.ar}
                        lang={lang}
                        t={t}
                        compact
                      />
                    </div>

                    <p className="text-xs sm:text-sm leading-relaxed text-[#0F1F24] dark:text-[#F2EDE2]">
                      {activeQuestion.explanationByLang[lang] ??
                        activeQuestion.explanationByLang.ar}
                    </p>

                    <div className="pt-2 border-t border-[#E3DDD1] dark:border-[#1E343D] flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenQuestion(
                            activeQuestion.relatedQuestionId,
                            activeQuestion.categoryId
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md text-xs font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] transition-colors cursor-pointer"
                      >
                        <Layers className="h-3.5 w-3.5 shrink-0" />
                        <span>{t.quizOpenQnaCta}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onOpenBook(
                            activeQuestion.relatedBookId,
                            0,
                            activeQuestion.relatedEncyclopediaId
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#081216] text-xs font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#9A6616] dark:text-[#E5B254]" />
                        <span>{t.certaintyOpenBookCta}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onAskRafeeqy(
                            activeQuestion.questionByLang[lang] ??
                              activeQuestion.questionByLang.ar
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#081216] text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                      >
                        <MessageCircleHeart className="h-3.5 w-3.5 shrink-0" />
                        <span>{t.scholarAskButton}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Prev / Next Controls */}
                <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] disabled:opacity-40 cursor-pointer disabled:cursor-default hover:border-[#0D414F] dark:hover:border-[#E5B254]"
                  >
                    <PrevIcon className="h-4 w-4" />
                    <span>{t.quizPrevQuestion}</span>
                  </button>

                  {currentIdx < totalQuestions - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIdx((i) => Math.min(totalQuestions - 1, i + 1))}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md text-xs sm:text-sm font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] cursor-pointer"
                    >
                      <span>{t.quizNextQuestion}</span>
                      <NextIcon className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setQuizFinished(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md text-xs sm:text-sm font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] cursor-pointer"
                    >
                      <span>{t.quizFinish}</span>
                      <NextIcon className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </article>
            </div>
          ) : (
            /* Detailed Quiz Results & Weak-Pillar Study Review */
            <div className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-6 sm:p-8 space-y-6">
              <div className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
                    {t.quizTabLabel}
                  </p>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#0D414F] dark:text-[#F2EDE2] tabular-nums">
                    {t.quizScoreLabel}: {currentScore} / {totalQuestions}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleResetQuiz}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md text-xs sm:text-sm font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{t.quizStartOver}</span>
                </button>
              </div>

              {/* Per-Pillar Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {pillarBreakdown.map((item) => {
                  const fullMark = item.correct === item.total;
                  return (
                    <div
                      key={item.categoryId}
                      className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-[#0F1F24] dark:text-[#F2EDE2]">
                          {getPillarTitle(item.categoryId)}
                        </p>
                        <p className="tabular-nums text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
                          {item.correct} / {item.total} —{' '}
                          {fullMark ? t.quizCorrectLabel : t.quizIncorrectLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectAxis(item.categoryId)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
                      >
                        <span>{t.browseAxis}</span>
                        <NextIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Weak Pillars Recommendation */}
              <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F1ECE1]/70 dark:bg-[#13262E] p-4 sm:p-5 space-y-3">
                <p className="text-xs sm:text-sm font-bold text-[#0D414F] dark:text-[#E5B254]">
                  {t.quizWeakPillarsLabel}
                </p>
                {weakPillars.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[#0F1F24] dark:text-[#F2EDE2]">
                    {t.quizAllStrongNote}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {weakPillars.map((wp) => (
                      <button
                        key={wp.categoryId}
                        type="button"
                        onClick={() => onSelectAxis(wp.categoryId)}
                        className="px-3.5 py-2 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#081216] text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:border-[#0D414F] dark:hover:border-[#E5B254] cursor-pointer"
                      >
                        {getPillarTitle(wp.categoryId)} ({wp.correct}/{wp.total})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: Calm 3-Step Dialogue Guide */}
      {activeTab === 'dialogue' && (
        <section aria-label={t.dialogueTabLabel} className="space-y-6">
          {/* Pillar Filter Strip */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPillarFilter('all')}
              className={`px-3 py-1.5 min-h-[36px] rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                pillarFilter === 'all'
                  ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                  : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2]'
              }`}
            >
              {t.dialogueAllPillarsLabel} ({CALM_DIALOGUE_GUIDES.length})
            </button>
            {uniqueDialoguePillars.map((pid) => {
              const active = pillarFilter === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setPillarFilter(pid)}
                  className={`px-3 py-1.5 min-h-[36px] rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                      : 'border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#4B5E63] dark:text-[#A4B7BD] hover:text-[#0F1F24] dark:hover:text-[#F2EDE2]'
                  }`}
                >
                  {getPillarTitle(pid)}
                </button>
              );
            })}
          </div>

          {/* Two-Zone Calm Dialogue Explorer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Guide Topics Selector */}
            <div className="lg:col-span-5 space-y-2">
              {filteredGuides.map((g, idx) => {
                const selected = g.id === activeGuide.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setActiveGuideId(g.id)}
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
                        {getPillarTitle(g.pillarId)}
                      </p>
                      <p className="text-xs sm:text-sm font-semibold leading-snug">
                        {g.titleByLang[lang] ?? g.titleByLang.ar}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Calm 3-Step Dialogue Canvas */}
            <article className="lg:col-span-7 rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-6 sm:p-8 space-y-5">
              <div className="border-b border-[#E3DDD1] dark:border-[#1E343D] pb-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
                    {getPillarTitle(activeGuide.pillarId)}
                  </p>
                  <AudioReadButton
                    playerKey={`dialogue-${activeGuide.id}`}
                    text={[
                      activeGuide.titleByLang[lang] ?? activeGuide.titleByLang.ar,
                      activeGuide.whenRaisedByLang[lang] ?? activeGuide.whenRaisedByLang.ar,
                      ...(activeGuide.stepsByLang[lang] ?? activeGuide.stepsByLang.ar),
                      activeGuide.coreProofByLang[lang] ?? activeGuide.coreProofByLang.ar,
                    ].join('. ')}
                    lang={lang}
                    t={t}
                    compact
                  />
                </div>
                <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#0D414F] dark:text-[#F2EDE2] leading-snug">
                  {activeGuide.titleByLang[lang] ?? activeGuide.titleByLang.ar}
                </h2>
              </div>

              {/* When Raised Context */}
              <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] p-4 space-y-1.5">
                <p className="text-xs font-bold text-[#9A6616] dark:text-[#E5B254]">
                  {t.dialogueWhenRaisedLabel}
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-[#0F1F24]/90 dark:text-[#F2EDE2]/90">
                  {activeGuide.whenRaisedByLang[lang] ?? activeGuide.whenRaisedByLang.ar}
                </p>
              </div>

              {/* 3 Calm Dialogue Steps */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-[#0D414F] dark:text-[#E5B254]">
                  {t.dialogueStepsLabel}
                </p>
                <ol className="space-y-2.5">
                  {(activeGuide.stepsByLang[lang] ?? activeGuide.stepsByLang.ar).map(
                    (stepText, sIdx) => (
                      <li
                        key={sIdx}
                        className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] px-4 py-3 flex items-start gap-3 text-xs sm:text-sm leading-relaxed text-[#0F1F24] dark:text-[#F2EDE2]"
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

              {/* Core Proof */}
              <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F1ECE1]/70 dark:bg-[#13262E] p-4 space-y-1.5">
                <p className="text-xs font-bold text-[#0D414F] dark:text-[#E5B254]">
                  {t.dialogueCoreProofLabel}
                </p>
                <p className="font-editorial text-sm sm:text-base leading-relaxed text-[#0D414F] dark:text-[#F2EDE2]">
                  {activeGuide.coreProofByLang[lang] ?? activeGuide.coreProofByLang.ar}
                </p>
              </div>

              {/* Action Row */}
              <div className="pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onOpenQuestion(activeGuide.relatedQuestionId, activeGuide.pillarId)
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md text-xs sm:text-sm font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] transition-colors cursor-pointer"
                >
                  <Layers className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.quizOpenQnaCta}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onOpenBook(
                      activeGuide.relatedBookId,
                      0,
                      activeGuide.relatedEncyclopediaId
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#9A6616] dark:text-[#E5B254]" />
                  <span>{t.certaintyOpenBookCta}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5 shrink-0 text-[#9A6616] dark:text-[#E5B254]" />
                  <span>{t.shareCardButton}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onAskRafeeqy(activeGuide.titleByLang[lang] ?? activeGuide.titleByLang.ar)
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#081216] text-xs sm:text-sm font-semibold text-[#0D414F] dark:text-[#E5B254] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                >
                  <MessageCircleHeart className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.scholarAskButton}</span>
                </button>
              </div>
            </article>
          </div>
        </section>
      )}

      <ShareCardModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        title={activeGuide.titleByLang[lang] ?? activeGuide.titleByLang.ar}
        tldr={(activeGuide.stepsByLang[lang] ?? activeGuide.stepsByLang.ar).join(' — ')}
        proofExcerpt={activeGuide.coreProofByLang[lang] ?? activeGuide.coreProofByLang.ar}
        references={[getPillarTitle(activeGuide.pillarId), t.branchTitle]}
        categoryLabel={t.dialogueTabLabel}
        t={t}
        dir={dir}
      />
    </div>
  );
}
