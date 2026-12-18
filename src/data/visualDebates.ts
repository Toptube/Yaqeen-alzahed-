import type { LanguageCode } from '../types/encyclopedia';
import { VISUAL_DEBATE_RICH_A1 } from './visualDebateRichA1';
import { VISUAL_DEBATE_RICH_A2 } from './visualDebateRichA2';
import { VISUAL_DEBATE_RICH_B1 } from './visualDebateRichB1';
import { VISUAL_DEBATE_RICH_B2 } from './visualDebateRichB2';
import { VISUAL_DEBATE_RICH_REELS1 } from './visualDebateRichReels1';
import { VISUAL_DEBATE_RICH_REELS2 } from './visualDebateRichReels2';
import { VISUAL_DEBATE_RICH_RUSHDY1 } from './visualDebateRichRushdy1';
import { VISUAL_DEBATE_RICH_RUSHDY2 } from './visualDebateRichRushdy2';
import { VISUAL_DEBATE_RICH_RUSHDY3 } from './visualDebateRichRushdy3';
import { VISUAL_DEBATES_BATCH_A } from './visualDebatesBatchA';
import { VISUAL_DEBATES_BATCH_B } from './visualDebatesBatchB';
import { VISUAL_DEBATE_REELS } from './visualDebatesReels';
import { VISUAL_DEBATES_RUSHDY } from './visualDebatesRushdy';
import type {
  ScholarTabId,
  ScholarTabMeta,
  VisualDebateEpisode,
  VisualDebateEpisodeRaw,
  VisualDebateRichContent,
} from './visualDebatesTypes';

export type {
  DebateTranscriptSegment,
  MediaFormat,
  ScholarTabId,
  ScholarTabMeta,
  VisualDebateEpisode,
  VisualDebateRichContent,
} from './visualDebatesTypes';

export const SCHOLAR_TABS: ScholarTabMeta[] = [
  {
    id: 'tayyeb',
    nameByLang: {
      ar: 'أ.د. أحمد الطيب (شيخ الأزهر)',
      en: 'Grand Imam Ahmad Al-Tayyeb',
      fr: 'Grand Imam Ahmad Al-Tayyeb',
      de: 'Großimam Ahmad Al-Tayyeb',
      nl: 'Grootimam Ahmad Al-Tayyeb',
      tr: 'Prof. Ahmed et-Tayyib',
      id: 'Grand Syekh Ahmad Al-Thayyib',
      es: 'Gran Imán Ahmad Al-Tayyeb',
      ur: 'امامِ اکبر ڈاکٹر احمد الطیب',
    },
  },
  {
    id: 'rushdy',
    nameByLang: {
      ar: 'د. عبد الله رشدي',
      en: 'Dr. Abdullah Rushdy',
      fr: 'Dr Abdullah Rushdy',
      de: 'Dr. Abdullah Rushdy',
      nl: 'Dr. Abdullah Rushdy',
      tr: 'Dr. Abdullah Rüşdî',
      id: 'Dr. Abdullah Rushdy',
      es: 'Dr. Abdullah Rushdy',
      ur: 'ڈاکٹر عبد اللہ رشدی',
    },
  },
  {
    id: 'sharawi',
    nameByLang: {
      ar: 'الإمام محمد متولي الشعراوي',
      en: 'Imam Al-Shaarawi',
      fr: 'Imam Al-Chaarawi',
      de: 'Imam Al-Schaarawi',
      nl: 'Imam Al-Shaarawi',
      tr: 'İmam eş-Şa’râvî',
      id: 'Syekh Al-Sya’rawi',
      es: 'Imán Al-Shaarawi',
      ur: 'امام محمد متولی شعراوی',
    },
  },
  {
    id: 'osama',
    nameByLang: {
      ar: 'أ.د. أسامة الأزهري',
      en: 'Prof. Osama Al-Azhari',
      fr: 'Prof. Oussama Al-Azhari',
      de: 'Prof. Osama Al-Azhari',
      nl: 'Prof. Osama Al-Azhari',
      tr: 'Prof. Usâme el-Ezherî',
      id: 'Prof. Osama Al-Azhari',
      es: 'Prof. Osama Al-Azhari',
      ur: 'ڈاکٹر اسامہ الازہری',
    },
  },
  {
    id: 'nabulsi',
    nameByLang: {
      ar: 'د. محمد راتب النابلسي',
      en: 'Dr. Muhammad Ratib Al-Nabulsi',
      fr: 'Dr M. Ratib Al-Nabulsi',
      de: 'Dr. M. Ratib Al-Nabulsi',
      nl: 'Dr. M. Ratib Al-Nabulsi',
      tr: 'Dr. M. Ratib en-Nâbulsî',
      id: 'Dr. M. Ratib Al-Nabulsi',
      es: 'Dr. M. Ratib Al-Nabulsi',
      ur: 'ڈاکٹر محمد راتب النابلسی',
    },
  },
  {
    id: 'haitham',
    nameByLang: {
      ar: 'د. هيثم طلعت',
      en: 'Dr. Haitham Talaat',
      fr: 'Dr Haitham Talaat',
      de: 'Dr. Haitham Talaat',
      nl: 'Dr. Haitham Talaat',
      tr: 'Dr. Heysem Talat',
      id: 'Dr. Haitham Talaat',
      es: 'Dr. Haitham Talaat',
      ur: 'ڈاکٹر ہیثم طلعت',
    },
  },
  {
    id: 'deedat',
    nameByLang: {
      ar: 'الشيخ أحمد ديدات',
      en: 'Shaykh Ahmed Deedat',
      fr: 'Cheikh Ahmed Deedat',
      de: 'Scheich Ahmed Deedat',
      nl: 'Sjeich Ahmed Deedat',
      tr: 'Şeyh Ahmed Didat',
      id: 'Syekh Ahmed Deedat',
      es: 'Sheij Ahmed Deedat',
      ur: 'شیخ احمد دیدات',
    },
  },
  {
    id: 'azhar',
    nameByLang: {
      ar: 'علماء وبرامج الأزهر الشريف',
      en: 'Al-Azhar Scholars & Programs',
      fr: 'Savants & Programmes d’Al-Azhar',
      de: 'Al-Azhar Gelehrte & Programme',
      nl: 'Al-Azhar Geleerden & Programma’s',
      tr: 'El-Ezher Âlimleri ve Programları',
      id: 'Ulama & Program Al-Azhar',
      es: 'Eruditos y Programas de Al-Azhar',
      ur: 'علماء و پروگرامز ازہر شریف',
    },
  },
];

function resolveScholarId(ep: VisualDebateEpisodeRaw): ScholarTabId {
  if (ep.scholarId) return ep.scholarId;
  const id = ep.id;
  if (id.includes('grand-imam') || id.includes('tayyeb')) return 'tayyeb';
  if (id.includes('rushdy')) return 'rushdy';
  if (id.includes('sharawi')) return 'sharawi';
  if (id.includes('osama')) return 'osama';
  if (id.includes('nabulsi')) return 'nabulsi';
  if (id.includes('haitham')) return 'haitham';
  if (id.includes('deedat')) return 'deedat';
  return 'azhar';
}

const RAW_EPISODES: VisualDebateEpisodeRaw[] = [
  ...VISUAL_DEBATES_BATCH_A,
  ...VISUAL_DEBATES_BATCH_B,
  ...VISUAL_DEBATES_RUSHDY,
  ...VISUAL_DEBATE_REELS,
];

const ALL_RICH_CONTENT: Record<string, VisualDebateRichContent> = {
  ...VISUAL_DEBATE_RICH_A1,
  ...VISUAL_DEBATE_RICH_A2,
  ...VISUAL_DEBATE_RICH_B1,
  ...VISUAL_DEBATE_RICH_B2,
  ...VISUAL_DEBATE_RICH_RUSHDY1,
  ...VISUAL_DEBATE_RICH_RUSHDY2,
  ...VISUAL_DEBATE_RICH_RUSHDY3,
  ...VISUAL_DEBATE_RICH_REELS1,
  ...VISUAL_DEBATE_RICH_REELS2,
};

const ALL_LANGS: readonly LanguageCode[] = [
  'ar',
  'en',
  'fr',
  'de',
  'nl',
  'tr',
  'id',
  'es',
  'ur',
];

export const VISUAL_DEBATE_EPISODES: VisualDebateEpisode[] = RAW_EPISODES.map((ep) => {
  const rich = ALL_RICH_CONTENT[ep.id];
  const fallbackKeyIdeas = Object.fromEntries(
    ALL_LANGS.map((l) => [l, ep.keyIdeasByLang?.[l] ?? [ep.takeawayByLang[l]]])
  ) as Record<LanguageCode, string[]>;

  return {
    ...ep,
    scholarId: resolveScholarId(ep),
    summaryByLang: rich?.summaryByLang ?? ep.summaryByLang,
    keyIdeasByLang: rich?.keyIdeasByLang ?? fallbackKeyIdeas,
    segments: rich?.segments ?? ep.segments,
  };
});

export function getVisualDebateById(id?: string | null): VisualDebateEpisode | undefined {
  if (!id) return undefined;
  return VISUAL_DEBATE_EPISODES.find((e) => e.id === id);
}
