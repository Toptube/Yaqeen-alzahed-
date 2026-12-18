import type { CategoryId, LanguageCode } from '../types/encyclopedia';

export type MediaFormat = 'landscape' | 'reels';

export type ScholarTabId =
  | 'tayyeb'
  | 'rushdy'
  | 'sharawi'
  | 'osama'
  | 'nabulsi'
  | 'haitham'
  | 'deedat'
  | 'azhar';

export interface ScholarTabMeta {
  id: ScholarTabId;
  nameByLang: Record<LanguageCode, string>;
}

export interface DebateTranscriptSegment {
  id: string;
  timecode: string;
  durationSec: number;
  headingByLang: Record<LanguageCode, string>;
  scriptByLang: Record<LanguageCode, string>;
}

export interface VisualDebateRichContent {
  summaryByLang: Record<LanguageCode, string>;
  keyIdeasByLang: Record<LanguageCode, string[]>;
  segments: DebateTranscriptSegment[];
}

export interface VisualDebateEpisodeRaw {
  id: string;
  scholarId?: ScholarTabId;
  format: MediaFormat;
  youtubeId: string;
  durationLabel: string;
  pillarId: CategoryId;
  relatedQuestionId: string;
  relatedBookId: string;
  relatedEncyclopediaId: string;
  titleByLang: Record<LanguageCode, string>;
  speakerByLang: Record<LanguageCode, string>;
  sourceChannelByLang: Record<LanguageCode, string>;
  summaryByLang: Record<LanguageCode, string>;
  keyIdeasByLang?: Record<LanguageCode, string[]>;
  takeawayByLang: Record<LanguageCode, string>;
  segments: DebateTranscriptSegment[];
}

export interface VisualDebateEpisode extends VisualDebateEpisodeRaw {
  scholarId: ScholarTabId;
  keyIdeasByLang: Record<LanguageCode, string[]>;
}
