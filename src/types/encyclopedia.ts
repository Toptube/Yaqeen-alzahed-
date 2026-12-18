export type LanguageCode = 'ar' | 'en' | 'fr' | 'de' | 'nl' | 'tr' | 'id' | 'es' | 'ur';

export interface LanguageMeta {
  code: LanguageCode;
  name: string;
  nativeName: string;
  flag: string;
  dir: 'rtl' | 'ltr';
}

export type CategoryId =
  | 'existential'
  | 'youth_faith'
  | 'science'
  | 'quran'
  | 'sunnah'
  | 'seerah'
  | 'women'
  | 'governance'
  | 'contemporary';

export interface CategoryMeta {
  id: CategoryId;
  order: number;
  title: string;
  subtitle: string;
  description: string;
}

export interface DoubtEntry {
  id: string;
  category_id: CategoryId;
  category: string;
  question_title: string;
  youth_phrasings: string[];
  tldr_summary: string;
  logical_response: string;
  scriptural_response: string;
  tags: string[];
  references: string[];
}

export interface AzharScripturalEvidence {
  type: string;
  text: string;
  reference: string;
  explanation: string;
}

export interface AzharReference {
  book_title: string;
  author: string;
  book_id?: string;
  page_number?: number;
}

export interface AzharScholarlyResponse {
  question_id: string;
  category: string;
  formal_question: string;
  youth_phrasings: string[];
  tldr_summary: string;
  deconstructing_fallacy: string;
  logical_and_historical_response: string;
  scriptural_evidence: AzharScripturalEvidence[];
  azhar_references: AzharReference[];
  tags: string[];
}

export interface AcademyRecommendation {
  kind: 'episode';
  id: string;
  title: string;
  subtitle: string;
  durationLabel: string;
  format?: 'landscape' | 'reels';
}

export interface AzharChatTurnResponse {
  reply_mode: 'clarify' | 'scholarly_answer' | 'follow_up' | string;
  conversational_reply: string;
  clarifying_questions: string[];
  suggested_followups: string[];
  include_structured_entry: boolean;
  structured_entry: AzharScholarlyResponse;
  encyclopedia_hits?: EncyclopediaKnowledgeHit[];
  academy_links?: AcademyRecommendation[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  data?: AzharChatTurnResponse;
  error?: string;
}

export type EncyclopediaDivisionId =
  | 'doubts'
  | 'thought'
  | 'sunnah'
  | 'fatawa'
  | 'heritage';

export interface LiveBookHeading {
  title: string;
  level?: number;
  page: number;
  sectionTitle?: string;
  articleId?: string;
}

export interface LiveBookPageContent {
  bookId: string;
  pageNumber: number;
  printedPage?: number;
  volume?: string;
  headings: string[];
  paragraphs: string[];
  footnotes: string[];
}

export interface TurathVolumeRange {
  volume: string;
  startPage: number;
  endPage: number;
  pageCount: number;
}

export interface AzharBookMeta {
  id: string;
  encyclopediaId: string;
  divisionId: Exclude<EncyclopediaDivisionId, 'heritage'>;
  sourceType: 'turath' | 'bayan' | 'library' | 'archive' | 'rushdy';
  turathBookId?: number;
  bayanVolumeId?: 'bayan-quran' | 'bayan-sunnah' | 'bayan-seerah' | 'bayan-science';
  libraryCategory?: string;
  libraryBookId?: string;
  archiveBookId?: string;
  rushdyBookId?: string;
  textLang?: 'ar' | 'en';
  totalPages: number;
  sectionsCount: number;
  volumesCount?: number;
  titleByLang: Record<LanguageCode, string>;
  shortVolumeTitleAr?: string;
  shortVolumeTitleEn?: string;
  authorByLang: Record<LanguageCode, string>;
  subtitleByLang: Record<LanguageCode, string>;
  descriptionByLang: Record<LanguageCode, string>;
  editionLabelAr: string;
  editionLabelEn: string;
  relatedCategories: CategoryId[];
}

export interface EncyclopediaCollectionMeta {
  id: string;
  divisionId: Exclude<EncyclopediaDivisionId, 'heritage'>;
  sidebarLabelByLang: Record<LanguageCode, string>;
  titleByLang: Record<LanguageCode, string>;
  authorByLang: Record<LanguageCode, string>;
  statsLabelAr: string;
  statsLabelEn: string;
  ideaSummaryByLang: Record<LanguageCode, string>;
  volumeIds: string[];
}

export interface EncyclopediaKnowledgeHit {
  bookId: string;
  bookTitle: string;
  author: string;
  sectionOrVolume?: string;
  pageNumber: number;
  title: string;
  snippet: string;
  sourceKind: 'bayan' | 'turath' | 'archive' | 'rushdy';
}

export type AppPage =
  | 'home'
  | 'axis'
  | 'encyclopedias'
  | 'encyclopedia'
  | 'book'
  | 'classical'
  | 'itqan'
  | 'scholar'
  | 'immunity'
  | 'academy'
  | 'episode'
  | 'bookmarks'
  | 'methodology';

export interface NavStateSnapshot {
  page: AppPage;
  axis?: CategoryId | 'all';
  encyclopediaId?: string | null;
  bookId?: string | null;
  bookPageIndex?: number;
  classicalBookId?: string | null;
  classicalCategory?: string | null;
  episodeId?: string | null;
}

export interface UITranslations {
  brandName: string;
  branchTitle: string;
  branchSubtitle: string;
  heroDescription: string;
  navAxes: string;
  navAllQuestions: string;
  navScholar: string;
  navEncyclopedias: string;
  navBookmarks: string;
  navMethodology: string;
  navBack: string;
  navHome: string;
  navMenuOpen: string;
  navMenuClose: string;
  sidebarMainSection: string;
  sidebarEncyclopediasSection: string;
  sidebarHeritageSection: string;
  sidebarToolsSection: string;
  bookTableOfContents: string;
  bookPrevPage: string;
  bookNextPage: string;
  bookPageLabel: string;
  bookOfLabel: string;
  bookSpreadMode: string;
  bookSingleMode: string;
  bookSearchPlaceholder: string;
  bookChaptersLabel: string;
  bookAuthorLabel: string;
  bookReadButton: string;
  bookNotesLabel: string;
  bookEvidenceLabel: string;
  searchPlaceholder: string;
  searchClear: string;
  searchResultsCount: string;
  noResultsTitle: string;
  noResultsDesc: string;
  resetFilters: string;
  allAxesLabel: string;
  questionsLabel: string;
  axesCountLabel: string;
  languagesCountLabel: string;
  expandAll: string;
  collapseAll: string;
  youthPhrasingsLabel: string;
  tldrLabel: string;
  logicalResponseLabel: string;
  scripturalResponseLabel: string;
  referencesLabel: string;
  tagsLabel: string;
  copyAnswer: string;
  copied: string;
  copyLink: string;
  linkCopied: string;
  bookmarkAdd: string;
  bookmarkRemove: string;
  prevAxis: string;
  nextAxis: string;
  browseAxis: string;
  themeLight: string;
  themeDark: string;
  languageLabel: string;
  bookmarksEmptyTitle: string;
  bookmarksEmptyDesc: string;
  bookmarksPageTitle: string;
  bookmarksPageDesc: string;
  studyBagTitle: string;
  studyBagSubtitle: string;
  studyBagDownloadHtml: string;
  studyBagPrintPdf: string;
  studyBagAxisSelectLabel: string;
  studyBagBundleAxisCta: string;
  studyBagSelectedCount: string;
  methodologyTitle: string;
  methodologyIntro: string;
  methodologyPrinciples: { title: string; body: string }[];
  footerNote: string;
  totalQuestionsStat: string;
  exploreAllCta: string;
  scholarTitle: string;
  scholarSubtitle: string;
  scholarInputPlaceholder: string;
  scholarSubmit: string;
  scholarLoading: string;
  scholarFallacyLabel: string;
  scholarAzharRefsLabel: string;
  scholarExamplesLabel: string;
  scholarNewChat: string;
  scholarClarifyLabel: string;
  scholarFollowupsLabel: string;
  scholarAskButton: string;
  encyclopediasTitle: string;
  encyclopediasSubtitle: string;
  encTabUnified: string;
  encTabLibrary: string;
  encTabItqan: string;
  certaintyPathTitle: string;
  certaintyPathSubtitle: string;
  certaintyStepLabel: string;
  certaintyKeyPrincipleLabel: string;
  certaintyActionLabel: string;
  certaintyOpenAxisCta: string;
  certaintyOpenBookCta: string;
  certaintyAskRafeeqyCta: string;
  glossaryTitle: string;
  glossarySubtitle: string;
  glossarySearchPlaceholder: string;
  glossaryFilterAll: string;
  glossaryFilterCreed: string;
  glossaryFilterSciences: string;
  glossaryFilterSpiritual: string;
  glossaryAzharNoteLabel: string;
  glossaryOpenEncyclopediaCta: string;
  encFilterAll: string;
  encFilterDebates: string;
  encFilterAzharSeries: string;
  encDebatesIntro: string;
  youthCasesTitle: string;
  youthCasesSubtitle: string;
  youthCaseScenarioLabel: string;
  youthCaseDiagnosisLabel: string;
  youthCaseRemedyLabel: string;
  youthCaseOpenQuestionCta: string;
  shareCardButton: string;
  shareCardTitle: string;
  shareCardSubtitle: string;
  shareCardCopyText: string;
  shareCardDownloadPng: string;
  shareCardClose: string;
  shareCardKeyProofLabel: string;
  navImmunity: string;
  immunityTitle: string;
  immunitySubtitle: string;
  quizTabLabel: string;
  dialogueTabLabel: string;
  quizQuestionOfLabel: string;
  quizStartOver: string;
  quizNextQuestion: string;
  quizPrevQuestion: string;
  quizFinish: string;
  quizScoreLabel: string;
  quizBestScoreLabel: string;
  quizCorrectLabel: string;
  quizIncorrectLabel: string;
  quizExplanationLabel: string;
  quizWeakPillarsLabel: string;
  quizAllStrongNote: string;
  quizOpenQnaCta: string;
  dialogueWhenRaisedLabel: string;
  dialogueStepsLabel: string;
  dialogueCoreProofLabel: string;
  dialogueAllPillarsLabel: string;
  navForward: string;
  navAcademy: string;
  academyTitle: string;
  academySubtitle: string;
  debatesTabLabel: string;
  debatesFilterAll: string;
  debatesFilterLandscape: string;
  debatesFilterReels: string;
  playerFormatLandscape: string;
  playerFormatReels: string;
  playerSizeNormal: string;
  playerSizeWide: string;
  playerFullscreen: string;
  playerExitFullscreen: string;
  playerPlay: string;
  playerPause: string;
  playerTranscriptTitle: string;
  playerSummaryAndIdeasTab: string;
  playerTranscriptTab: string;
  playerKeyIdeasHeading: string;
  playerTakeawayLabel: string;
  playerPrevEpisode: string;
  playerNextEpisode: string;
  playerReturnToHub: string;
  audioListen: string;
  audioPause: string;
  audioResume: string;
  audioStop: string;
  audioLoading: string;
}
