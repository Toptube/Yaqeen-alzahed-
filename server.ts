import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { EdgeTTS } from 'edge-tts-universal';

const PORT = Number(process.env.PORT) || 3000;
const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

function getCached<T>(key: string): T | null {
  const hit = memoryCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return hit.value as T;
}

function setCached<T>(key: string, value: T, ttl = CACHE_TTL_MS): T {
  memoryCache.set(key, { value, expiresAt: Date.now() + ttl });
  return value;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchWithRetry(url: string, cacheKey: string, expectJson: boolean): Promise<unknown> {
  const cached = getCached(cacheKey);
  if (cached !== null) return cached;

  const existing = inflightRequests.get(cacheKey);
  if (existing) return existing;

  const task = (async () => {
    let lastErr: Error | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0 al-zahid-encyclopedia/2.0' },
          signal: AbortSignal.timeout(12000),
        });
        if (response.status === 429) {
          await sleep(1100 * (attempt + 1));
          continue;
        }
        if (!response.ok) {
          throw new Error(`Upstream fetch failed (${response.status})`);
        }
        const rawText = await response.text();
        let value: unknown = rawText;
        if (expectJson) {
          try {
            value = JSON.parse(rawText);
          } catch {
            throw new Error('Upstream returned invalid JSON');
          }
        }
        return setCached(cacheKey, value);
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error('Upstream error');
        if (attempt < 2) await sleep(500 * (attempt + 1));
      }
    }
    throw lastErr ?? new Error('Upstream fetch failed');
  })();

  inflightRequests.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inflightRequests.delete(cacheKey);
  }
}

async function fetchJsonWithCache<T>(url: string, cacheKey: string): Promise<T> {
  return (await fetchWithRetry(url, cacheKey, true)) as T;
}

async function fetchTextWithCache(url: string, cacheKey: string): Promise<string> {
  return (await fetchWithRetry(url, cacheKey, false)) as string;
}

// Strict Al-Azhar & vetted Sunni books whitelist for api.turath.io
const VETTED_TURATH_BOOK_IDS = new Set<number>([
  146418, // موسوعة محاسن الإسلام ورد شبهات اللئام (12 مجلد - 7,349 صفحة)
  2280,   // محاضرات في النصرانية — الإمام محمد أبو زهرة (190 صفحة)
  11398,  // تقرير علمي: رد علمي للدكتور محمد عمارة (151 صفحة - هدية مجلة الأزهر)
  96301,  // الموسوعة القرآنية المتخصصة — المجلس الأعلى للشئون الإسلامية (864 صفحة)
  37071,  // زهرة التفاسير — الإمام محمد أبو زهرة (8,373 صفحة - 10 مجلدات)
  18795,  // النبأ العظيم: نظرات جديدة في القرآن — د. محمد عبد الله دراز (269 صفحة)
  7249,   // مناهل العرفان في علوم القرآن — الزرقاني (1,045 صفحة)
  21785,  // خصائص التعبير القرآني وسماته البلاغية — أ.د. عبد العظيم المطعني (956 صفحة)
  14579,  // موسوعة الأعمال الكاملة للإمام محمد الخضر حسين (7,266 صفحة)
  38093,  // مناهج المفسرين — أ.د. منيع بن عبد الحليم محمود (363 صفحة)
  95574,  // تنزيه القرآن الكريم عن دعاوى المبطلين — د. منقذ السقار (306 صفحة)
  37593,  // دفاع عن السنة ورد شبه المستشرقين — أ.د. محمد أبو شهبة (285 صفحة)
  1824,   // رد شبهات حول عصمة النبي ﷺ — د. عماد الشربيني (808 صفحة)
  432,    // فتاوى دار الإفتاء المصرية (4,930 صفحة - 5,036 فتوى)
  95667,  // الدين العالمي ومنهج الدعوة إليه — الشيخ عطية صقر (219 صفحة)
  433,    // موسوعة المفاهيم الإسلامية العامة — المجلس الأعلى للشئون الإسلامية بمصر (686 صفحة)
  953,    // إعجاز القرآن للباقلاني — تحقيق السيد أحمد صقر (402 صفحة)
  38726,  // موسوعة المذاهب الفكرية المعاصرة (776 صفحة)
  38219,  // موسوعة الملل والأديان (699 صفحة)
  9582,   // الموسوعة الميسرة في الأديان والمذاهب والأحزاب المعاصرة (808 صفحات)
  37713,  // الانتصارات الإسلامية في كشف شبه النصرانية — الطوفي (943 صفحة)
  9675,   // مباحث في إعجاز القرآن — أ.د. مصطفى مسلم (302 صفحة)
  10903,  // الوحي والإنسان: قراءة معرفية — د. محمد السيد الجليند (232 صفحة)
  12728,  // كواشف زيوف في المذاهب الفكرية المعاصرة — عبد الرحمن حبنكة الميداني (717 صفحة)
  96927,  // العلمانيون العرب وموقفهم من الإسلام — مصطفى باحو (384 صفحة)
  1120,   // معجزة القرآن — فضيلة الإمام الشيخ محمد متولي الشعراوي (80 صفحة)
  38086,  // من روائع القرآن: تأملات علمية وأدبية — د. محمد سعيد رمضان البوطي (281 صفحة)
  1820,   // كتابات أعداء الإسلام ومناقشتها — د. عماد السيد الشربيني (1,177 صفحة)
  7834,   // الرد الجميل على المشككين في الإسلام — عبد المجيد حامد صبح (216 صفحة)
  115127, // الدلالات العقدية للآيات الكونية — د. عبد المجيد الوعلان (702 صفحة)
  1397,   // الانتصار للقرآن — الإمام القاضي أبو بكر الباقلاني (756 صفحة)
  12028,  // صيد الخاطر — الإمام ابن الجوزي (893 صفحة)
  22721,  // إظهار الحق — العلامة رحمت الله الهندي الكيرانوي (1,321 صفحة - 4 مجلدات)
  6546,   // المناظرة التقريرية بين الشيخ رحمت الله الهندي والقسيس بفندر (133 صفحة)
  38190,  // هل العهد القديم كلمة الله؟ — د. منقذ السقار (206 صفحة)
  38189,  // هل العهد الجديد كلمة الله؟ — د. منقذ السقار (233 صفحة)
  95570,  // الله ﷻ واحد أم ثلاثة؟ — د. منقذ السقار (220 صفحة)
  38188,  // هل افتدانا المسيح على الصليب؟ — د. منقذ السقار (228 صفحة)
  38191,  // هل بشر الكتاب المقدس بمحمد ﷺ؟ — د. منقذ السقار (133 صفحة)
  23668,  // محمد ﷺ في الكتب المقدسة — د. سامي عامري (472 صفحة)
  5705,   // هداية الحيارى في أجوبة اليهود والنصارى — الإمام ابن القيم (517 صفحة)
  6517,   // الإعلام بما في دين النصارى من الفساد والأوهام وإظهار محاسن الإسلام — القرطبي (442 صفحة)
  22397,  // مناظرة بين الإسلام والنصرانية (477 صفحة)
  122258, // جهود علماء المسلمين في نقد الكتاب المقدس — د. رمضان الدسوقي (438 صفحة)
  132410, // منهج دراسة الأديان بين الشيخ رحمت الله الهندي والقس فندر (323 صفحة)
  132385, // الخطاب القرآني لأهل الكتاب وموقفهم منه قديماً وحديثاً (316 صفحة)
  9246,   // المنقذ من الضلال — الإمام الغزالي بتحقيق د. عبد الحليم محمود (93 صفحة)
  6364,   // غاية المرام في علم الكلام — الإمام الآمدي، المجلس الأعلى للشئون الإسلامية (378 صفحة)
  12725,  // صراع مع الملاحدة حتى العظم — الشيخ عبد الرحمن حبنكة الميداني (445 صفحة)
  1074,   // محمد في التوراة والإنجيل والقرآن — د. إبراهيم خليل أحمد (206 صفحة)
  12002,  // تخجيل من حرف التوراة والإنجيل (وفيه الأجوبة المسعدة عن أسئلة الملحدة) — الإمام أبو البقاء الهاشمي (882 صفحة)
  7565,   // البحث الصريح في أيما هو الدين الصحيح — زيادة بن يحيى النصب الراسي (297 صفحة)
  1414,   // شبهات حول القرآن — المفكر الأزهري د. محمد عمارة (14 صفحة)
  224,    // المعارضات الفكرية المعاصرة لأحاديث الصحيحين — دراسة نقدية — د. محمد زريوح (1,716 صفحة)
  7252,   // منهج القرآن الكريم في دعوة المشركين إلى الإسلام — د. حمود الرحيلي (832 صفحة)
  1203,   // فقه الدعوة الإسلامية ووجوب تجديدها على الحكمة والوسطية والاعتدال — أ. علي الريسوني (37 صفحة)
  2910,   // الظاهرة القرآنية — المفكر مالك بن نبي بتقديم شيخ الأزهر د. دراز ومحمود شاكر (318 صفحة)
  1791,   // نور وهداية — الشيخ العلامة علي الطنطاوي (264 صفحة)
  17361,  // فصول في الدعوة والإصلاح — الشيخ العلامة علي الطنطاوي (295 صفحة)
  11075,  // بناء المجتمع الإسلامي والعقيدة في مواجهة المفاهيم المعارضة — أ.د. نبيل السمالوطي (518 صفحة)
]);

const TURATH_BOOK_META: Record<number, { titleAr: string; authorAr: string }> = {
  146418: { titleAr: 'موسوعة محاسن الإسلام ورد شبهات اللئام', authorAr: 'نخبة من العلماء — إشراف د. سليمان الدريع' },
  2280: { titleAr: 'محاضرات في النصرانية', authorAr: 'الإمام الشيخ محمد أبو زهرة' },
  11398: { titleAr: 'تقرير علمي في الرد على الشبهات المعاصرة', authorAr: 'د. محمد عمارة — مجلة الأزهر' },
  96301: { titleAr: 'الموسوعة القرآنية المتخصصة', authorAr: 'المجلس الأعلى للشئون الإسلامية' },
  433: { titleAr: 'موسوعة المفاهيم الإسلامية العامة', authorAr: 'المجلس الأعلى للشئون الإسلامية — مصر' },
  37071: { titleAr: 'زهرة التفاسير', authorAr: 'الإمام الشيخ محمد أبو زهرة' },
  18795: { titleAr: 'النبأ العظيم: نظرات جديدة في القرآن', authorAr: 'أ.د. محمد عبد الله دراز' },
  7249: { titleAr: 'مناهل العرفان في علوم القرآن', authorAr: 'العلامة الشيخ الزرقاني' },
  21785: { titleAr: 'خصائص التعبير القرآني وسماته البلاغية', authorAr: 'أ.د. عبد العظيم المطعني' },
  14579: { titleAr: 'الأعمال الكاملة للإمام محمد الخضر حسين', authorAr: 'شيخ الأزهر الإمام الخضر حسين' },
  38093: { titleAr: 'مناهج المفسرين', authorAr: 'أ.د. منيع بن عبد الحليم محمود' },
  95574: { titleAr: 'تنزيه القرآن الكريم عن دعاوى المبطلين', authorAr: 'د. منقذ بن محمود السقار' },
  953: { titleAr: 'إعجاز القرآن', authorAr: 'الإمام القاضي أبو بكر الباقلاني' },
  37593: { titleAr: 'دفاع عن السنة ورد شبه المستشرقين', authorAr: 'أ.د. محمد أبو شهبة — مجمع البحوث الإسلامية' },
  1824: { titleAr: 'رد شبهات حول عصمة النبي ﷺ', authorAr: 'د. عماد السيد الشربيني' },
  432: { titleAr: 'فتاوى دار الإفتاء المصرية', authorAr: 'دار الإفتاء المصرية ومفتو الديار' },
  95667: { titleAr: 'الدين العالمي ومنهج الدعوة إليه', authorAr: 'الشيخ عطية صقر — مجمع البحوث الإسلامية' },
  38726: { titleAr: 'موسوعة المذاهب الفكرية المعاصرة', authorAr: 'نخبة من الباحثين في الفكر المعاصر' },
  38219: { titleAr: 'موسوعة الملل والأديان', authorAr: 'نخبة من الباحثين في مقارنة الأديان' },
  9582: { titleAr: 'الموسوعة الميسرة في الأديان والمذاهب المعاصرة', authorAr: 'أ.د. مانع بن حماد الجهني وفريق من الباحثين' },
  37713: { titleAr: 'الانتصارات الإسلامية في كشف شبه النصرانية', authorAr: 'الإمام الأصولي نجم الدين الطوفي' },
  9675: { titleAr: 'مباحث في إعجاز القرآن', authorAr: 'أ.د. مصطفى مسلم' },
  10903: { titleAr: 'الوحي والإنسان: قراءة معرفية', authorAr: 'أ.د. محمد السيد الجليند' },
  12728: { titleAr: 'كواشف زيوف في المذاهب الفكرية المعاصرة', authorAr: 'الشيخ عبد الرحمن حبنكة الميداني' },
  96927: { titleAr: 'العلمانيون العرب وموقفهم من الإسلام', authorAr: 'مصطفى باحو' },
  1120: { titleAr: 'معجزة القرآن', authorAr: 'فضيلة الإمام الشيخ محمد متولي الشعراوي' },
  38086: { titleAr: 'من روائع القرآن: تأملات علمية وأدبية', authorAr: 'د. محمد سعيد رمضان البوطي' },
  1820: { titleAr: 'كتابات أعداء الإسلام ومناقشتها', authorAr: 'د. عماد السيد الشربيني' },
  7834: { titleAr: 'الرد الجميل على المشككين في الإسلام من القرآن والتوراة والإنجيل والعلم', authorAr: 'عبد المجيد حامد صبح' },
  115127: { titleAr: 'الدلالات العقدية للآيات الكونية', authorAr: 'د. عبد المجيد بن محمد الوعلان' },
  1397: { titleAr: 'الانتصار للقرآن', authorAr: 'الإمام القاضي أبو بكر الباقلاني' },
  12028: { titleAr: 'صيد الخاطر', authorAr: 'الإمام أبو الفرج ابن الجوزي' },
  22721: { titleAr: 'إظهار الحق', authorAr: 'العلامة الشيخ رحمت الله الهندي الكيرانوي' },
  6546: { titleAr: 'المناظرة التقريرية بين الشيخ رحمت الله الهندي والقسيس بفندر', authorAr: 'العلامة الشيخ رحمت الله الهندي' },
  38190: { titleAr: 'هل العهد القديم كلمة الله؟', authorAr: 'د. منقذ بن محمود السقار' },
  38189: { titleAr: 'هل العهد الجديد كلمة الله؟', authorAr: 'د. منقذ بن محمود السقار' },
  95570: { titleAr: 'الله ﷻ واحد أم ثلاثة؟', authorAr: 'د. منقذ بن محمود السقار' },
  38188: { titleAr: 'هل افتدانا المسيح على الصليب؟', authorAr: 'د. منقذ بن محمود السقار' },
  38191: { titleAr: 'هل بشر الكتاب المقدس بمحمد ﷺ؟', authorAr: 'د. منقذ بن محمود السقار' },
  23668: { titleAr: 'محمد ﷺ في الكتب المقدسة', authorAr: 'د. سامي عامري' },
  5705: { titleAr: 'هداية الحيارى في أجوبة اليهود والنصارى', authorAr: 'الإمام شمس الدين ابن قيم الجوزية' },
  6517: { titleAr: 'الإعلام بما في دين النصارى من الفساد والأوهام وإظهار محاسن الإسلام', authorAr: 'الإمام أبو العباس القرطبي' },
  22397: { titleAr: 'مناظرة بين الإسلام والنصرانية', authorAr: 'مجموعة من علماء المسلمين والمفكرين' },
  122258: { titleAr: 'جهود علماء المسلمين في نقد الكتاب المقدس', authorAr: 'د. رمضان مصطفى الدسوقي' },
  132410: { titleAr: 'منهج دراسة الأديان بين الشيخ رحمت الله الهندي والقس فندر', authorAr: 'د. شريف مسعد فياض' },
  132385: { titleAr: 'الخطاب القرآني لأهل الكتاب وموقفهم منه قديماً وحديثاً', authorAr: 'د. هود محمد أبو راس' },
  9246: { titleAr: 'المنقذ من الضلال (بتحقيق شيخ الأزهر د. عبد الحليم محمود)', authorAr: 'حجة الإسلام أبو حامد الغزالي — تقديم د. عبد الحليم محمود' },
  6364: { titleAr: 'غاية المرام في علم الكلام', authorAr: 'الإمام سيف الدين الآمدي — المجلس الأعلى للشئون الإسلامية بمصر' },
  12725: { titleAr: 'صراع مع الملاحدة حتى العظم', authorAr: 'الشيخ عبد الرحمن حبنكة الميداني' },
  1074: { titleAr: 'محمد ﷺ في التوراة والإنجيل والقرآن', authorAr: 'د. إبراهيم خليل أحمد' },
  12002: { titleAr: 'تخجيل من حرّف التوراة والإنجيل (وفيه الأجوبة المسعدة عن أسئلة الملحدة)', authorAr: 'الإمام أبو البقاء صالح بن الحسين الجعفري الهاشمي' },
  7565: { titleAr: 'البحث الصريح في أيما هو الدين الصحيح (مناظرة وحوار)', authorAr: 'العلامة زيادة بن يحيى النصب الراسي' },
  1414: { titleAr: 'شبهات حول القرآن الكريم', authorAr: 'المفكر الأزهري د. محمد عمارة' },
  224: { titleAr: 'المعارضات الفكرية المعاصرة لأحاديث الصحيحين — دراسة نقدية', authorAr: 'د. محمد بن فريد زريوح' },
  7252: { titleAr: 'منهج القرآن الكريم في دعوة المشركين إلى الإسلام', authorAr: 'د. حمود بن أحمد الرحيلي' },
  1203: { titleAr: 'فقه الدعوة الإسلامية وتجديدها على الحكمة والوسطية والاعتدال', authorAr: 'أ. علي بن أحمد الريسوني' },
  2910: { titleAr: 'الظاهرة القرآنية (تقديم د. محمد عبد الله دراز والأستاذ محمود شاكر)', authorAr: 'المفكر الإسلامي مالك بن نبي' },
  1791: { titleAr: 'نور وهداية', authorAr: 'الشيخ العلامة علي الطنطاوي' },
  17361: { titleAr: 'فصول في الدعوة والإصلاح', authorAr: 'الشيخ العلامة علي الطنطاوي' },
  11075: { titleAr: 'بناء المجتمع الإسلامي', authorAr: 'أ.د. نبيل السمالوطي — جامعة الأزهر' },
};

function normalizeArabicForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[؟?!.,،؛:"«»()[\]{}<>'"/\\\-_–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeArabicSearch(text: string): string[] {
  const stopWords = new Set([
    'في', 'من', 'على', 'الى', 'عن', 'مع', 'هل', 'ما', 'ماذا', 'لماذا', 'كيف', 'ليه', 'ازاي',
    'ايه', 'اللي', 'ده', 'دي', 'هو', 'هي', 'ان', 'او', 'كل', 'ولا', 'مش', 'عشان', 'لو', 'يا',
    'حكم', 'صحيح', 'عايز', 'اريد', 'قول', 'سمعت', 'الاسلام', 'المسلمين', 'القران', 'السنه', 'النبي',
  ]);
  return normalizeArabicForSearch(text)
    .split(' ')
    .filter((w) => w.length >= 2 && !stopWords.has(w))
    .map((w) => {
      if (w.length >= 4 && w.startsWith('ال')) return w.slice(2);
      if (w.length >= 5 && (w.startsWith('وال') || w.startsWith('بال') || w.startsWith('كال') || w.startsWith('لل'))) {
        return w.startsWith('لل') ? w.slice(2) : w.slice(3);
      }
      return w;
    });
}

interface BayanSectionSpec {
  listId: number;
  titleAr: string;
}

const BAYAN_VOLUMES: Record<
  string,
  { titleAr: string; sections: BayanSectionSpec[] }
> = {
  'bayan-quran': {
    titleAr: 'موسوعة بيان الإسلام — القسم الأول: الرد على الشبهات حول القرآن الكريم',
    sections: [
      { listId: 47, titleAr: 'عصمة القرآن الكريم وتوثيقه' },
      { listId: 48, titleAr: 'لغة القرآن وإعجازه البياني' },
      { listId: 49, titleAr: 'العقيدة الإسلامية في القرآن' },
      { listId: 50, titleAr: 'الأنبياء والرسل والقصص القرآني' },
      { listId: 51, titleAr: 'التشريع الإسلامي والمقاصد' },
      { listId: 52, titleAr: 'العبادات والزكاة والمعاملات' },
      { listId: 53, titleAr: 'الحضارة والجهاد والعلاقات الدولية' },
      { listId: 54, titleAr: 'المجتمع المسلم والمرأة والأسرة' },
      { listId: 55, titleAr: 'التاريخ الإسلامي والصحابة' },
      { listId: 56, titleAr: 'القرآن يرد على الشبهات العقدية' },
    ],
  },
  'bayan-sunnah': {
    titleAr: 'موسوعة بيان الإسلام — القسم الثاني: الرد على الشبهات حول السنة النبوية',
    sections: [
      { listId: 69, titleAr: 'مصدر السنة وحجيتها' },
      { listId: 72, titleAr: 'تدوين السنة والوضع فيها' },
      { listId: 71, titleAr: 'قضايا الإسناد والمتن ومنهج النقد' },
      { listId: 70, titleAr: 'عدالة الصحابة والرد على الطاعنين' },
      { listId: 73, titleAr: 'الأئمة والرواة وضبطهم' },
      { listId: 74, titleAr: 'دواوين السنة والصحاح' },
      { listId: 64, titleAr: 'شبهات حول أحاديث العقيدة' },
      { listId: 65, titleAr: 'شبهات حول أحاديث الفقه والتشريع' },
    ],
  },
  'bayan-seerah': {
    titleAr: 'موسوعة بيان الإسلام — القسم الثالث: الرد على الشبهات حول النبي ﷺ والسيرة',
    sections: [
      { listId: 57, titleAr: 'حياة النبي ﷺ وبناء الأسرة' },
      { listId: 58, titleAr: 'أخلاق النبي ﷺ وشمائله' },
      { listId: 59, titleAr: 'عصمة النبي ﷺ وصدق نبوته' },
      { listId: 60, titleAr: 'دعوة النبي ﷺ ومصادر الوحي' },
      { listId: 61, titleAr: 'النبي ﷺ وأهل الكتاب والبشارات' },
      { listId: 62, titleAr: 'تشريع النبي ﷺ والغزوات' },
    ],
  },
  'bayan-science': {
    titleAr: 'موسوعة بيان الإسلام — القسم الرابع: الإعجاز العلمي والرد على الشبهات الكونية',
    sections: [
      { listId: 88, titleAr: 'الكون والفلك في القرآن والسنة' },
      { listId: 79, titleAr: 'الأرض والظواهر الطبيعية' },
      { listId: 78, titleAr: 'خلق الإنسان وعلم الأجنة' },
      { listId: 83, titleAr: 'الطب الوقائي والهدي النبوي' },
      { listId: 82, titleAr: 'عالم الحيوان والكائنات' },
    ],
  },
};

interface BayanArticleListItem {
  pageNumber: number;
  articleId: string;
  titleAr: string;
  sectionId: number;
  sectionTitleAr: string;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)));
}

function parseTurathPageText(rawText: string): {
  paragraphs: string[];
  footnotes: string[];
} {
  const cleaned = rawText
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\r\n/g, '\n');

  // Split footnotes if separated by standard shamela/turath divider (e.g. _____)
  const dividerMatch = cleaned.match(/\n_{4,}\n([\s\S]*)$/);
  let bodyRaw = cleaned;
  let footnotesRaw = '';

  if (dividerMatch && dividerMatch.index !== undefined) {
    bodyRaw = cleaned.slice(0, dividerMatch.index);
    footnotesRaw = dividerMatch[1] ?? '';
  }

  const paragraphs = bodyRaw
    .split(/\n+/)
    .map((line) => line.replace(/^\s*\.\s*/, '').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);

  const footnotes = footnotesRaw
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);

  return { paragraphs, footnotes };
}

function parseBayanArticleHtml(html: string): {
  titleAr: string;
  paragraphs: string[];
  footnotes: string[];
} {
  const startIdx = html.indexOf('id="ContentPlaceHolder1_lblContent"');
  if (startIdx === -1) {
    return { titleAr: '', paragraphs: [], footnotes: [] };
  }
  const endMarker = html.indexOf('id="ContentPlaceHolder1_btnFaceBook"', startIdx);
  const slice = endMarker > startIdx ? html.slice(startIdx, endMarker) : html.slice(startIdx, startIdx + 80000);

  // Convert legacy AGA Arabesque bracket spans around Quranic verses into clean Mushaf brackets ﴿...﴾
  let normalized = slice
    .replace(/^[^>]*>/, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(
      /<span[^>]*AGA Arabesque[^>]*>([\s\S]*?)<\/span>/gi,
      (_, inner) => inner.replace(/\)/g, '﴿').replace(/\(/g, '﴾')
    )
    .replace(/<\/?(?:p|div|br|li|h\d|tr)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  normalized = decodeHtmlEntities(normalized);

  const lines = normalized
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0 && !/^(?:أضف تعليق|طباعة|أرسل لصديق|مشاركة)/.test(l));

  const titleAr = (lines[0] ?? '').replace(/\(\*\)\s*$/, '').trim();
  const bodyLines = lines.slice(1);

  const paragraphs: string[] = [];
  const footnotes: string[] = [];
  let inFootnotes = false;

  for (const line of bodyLines) {
    if (
      /^\[\*+\]/.test(line) ||
      /^\[\d+\]/.test(line) ||
      /^_{4,}$/.test(line) ||
      /^(?:المراجع|المصادر)\s*:?\s*$/.test(line)
    ) {
      inFootnotes = true;
      if (!/^_{4,}$/.test(line)) {
        footnotes.push(line);
      }
      continue;
    }
    if (inFootnotes) {
      footnotes.push(line);
    } else {
      paragraphs.push(line);
    }
  }

  return { titleAr, paragraphs, footnotes };
}

// Strict Al-Azhar / Canonical Sunni whitelist for classical library works
const VETTED_CLASSICAL_BOOKS = new Set<string>([
  'aqeedah_wasitiyyah',
  'fiqh_akbar',
  'usul_al_sunnah',
  'bukhari',
  'muslim',
  'malik',
  'abudawud',
  'tirmidhi',
  'nasai',
  'ibnmajah',
  'darimi',
  'ahmed',
  'nawawi40hadith',
  'qudsi40hadith',
  'riyad_assalihin',
  'bulugh_almaram',
  'aladab_almufrad',
  'shamail_muhammadiyah',
  'tafsir_ibn_kathir',
  'tafsir_ibn_kathir_en',
  'tafsir_al_qurtubi',
  'tafsir_al_tabari',
  'tafsir_al_baghawi',
  'tafsir_al_jalalayn_en',
  'tafsir_al_saadi',
  'tafsir_al_wasit',
  'tafsir_muyassar',
  'sirat_ibn_hisham',
  'al_risala_shafii_v2',
  'al_umm_v2',
  'al_majmu_nawawi_v2',
  'al_mughni_v2',
  'al_mustasfa_v2',
  'muwatta_malik_v2',
  'minhaj_talibin_v2',
  'ihkam_usul_ahkam_v2',
  'kifayat_al_akhyar',
  'fath_al_qarib',
  'adhkar_nawawi_v2',
  'zad_al_maad_v2',
  'ilam_al_muwaqqiin_v2',
  'turuq_hukmiyya_v2',
  'ihya_ulum_al_din',
  'madarij_al_salikin',
  'ighathat_al_lahfan',
  'al_da_wal_dawa',
  'siyasa_shariyya_v2',
  'mishkat_almasabih',
]);

interface LibraryEncyclopediaSpec {
  appBookId: string;
  category: string;
  bookId: string;
  titleAr: string;
  authorAr: string;
  totalChapters: number;
}

const LIBRARY_BOOK_SPECS: Record<string, LibraryEncyclopediaSpec> = {
  tafsir_al_wasit: {
    appBookId: 'lib-tafsir-wasit',
    category: 'tafseer',
    bookId: 'tafsir_al_wasit',
    titleAr: 'التفسير الوسيط للقرآن الكريم — الإمام الأكبر د. محمد سيد طنطاوي',
    authorAr: 'شيخ الأزهر د. محمد سيد طنطاوي',
    totalChapters: 114,
  },
  ihya_ulum_al_din: {
    appBookId: 'lib-ihya-ghazali',
    category: 'tazkiyah',
    bookId: 'ihya_ulum_al_din',
    titleAr: 'إحياء علوم الدين — الإمام أبو حامد الغزالي',
    authorAr: 'الإمام حجة الإسلام أبو حامد الغزالي',
    totalChapters: 191,
  },
  madarij_al_salikin: {
    appBookId: 'lib-madarij-salikin',
    category: 'tazkiyah',
    bookId: 'madarij_al_salikin',
    titleAr: 'مدارج السالكين في منازل السائرين — الإمام ابن القيم',
    authorAr: 'الإمام شمس الدين ابن قيم الجوزية',
    totalChapters: 159,
  },
  ighathat_al_lahfan: {
    appBookId: 'lib-ighathat-lahfan',
    category: 'tazkiyah',
    bookId: 'ighathat_al_lahfan',
    titleAr: 'إغاثة اللهفان من مصايد الشيطان — الإمام ابن القيم',
    authorAr: 'الإمام شمس الدين ابن قيم الجوزية',
    totalChapters: 2,
  },
  al_da_wal_dawa: {
    appBookId: 'lib-da-wal-dawa',
    category: 'tazkiyah',
    bookId: 'al_da_wal_dawa',
    titleAr: 'الداء والدواء (الجواب الكافي) — الإمام ابن القيم',
    authorAr: 'الإمام شمس الدين ابن قيم الجوزية',
    totalChapters: 35,
  },
  al_mustasfa_v2: {
    appBookId: 'lib-al-mustasfa',
    category: 'fiqh',
    bookId: 'al_mustasfa_v2',
    titleAr: 'المستصفى من علم الأصول ومقدمة المنطق ومعيار العلم — الإمام الغزالي',
    authorAr: 'الإمام حجة الإسلام أبو حامد الغزالي',
    totalChapters: 73,
  },
};

interface ArchiveBookPartSpec {
  item: string;
  file: string;
  sectionTitle: string;
}

interface ArchiveBookSpec {
  appBookId: string;
  titleAr: string;
  authorAr: string;
  textLang: 'ar' | 'en';
  parts: ArchiveBookPartSpec[];
}

// Strict allowlist for Shaykh Ahmed Deedat's full verified texts on Archive.org
const VETTED_ARCHIVE_BOOKS: Record<string, ArchiveBookSpec> = {
  'deedat-choice': {
    appBookId: 'deedat-choice',
    titleAr: 'الاختيار بين الإسلام والنصرانية — الشيخ أحمد ديدات',
    authorAr: 'الشيخ الداعية أحمد ديدات (رحمه الله)',
    textLang: 'ar',
    parts: [
      {
        item: 'deedat_20151127_1741',
        file: 'كتاب الإختيار بين الإسلام والنصرانيه تأليف أحمد ديدات_djvu.txt',
        sectionTitle: 'الاختيار بين الإسلام والنصرانية',
      },
    ],
  },
  'deedat-bible-word': {
    appBookId: 'deedat-bible-word',
    titleAr: 'هل الكتاب المقدس كلام الله؟ — الشيخ أحمد ديدات',
    authorAr: 'الشيخ الداعية أحمد ديدات (رحمه الله)',
    textLang: 'ar',
    parts: [
      {
        item: 'deedat_20151127_1731',
        file: 'كتاب هل الكتاب المقدس كلام الله ؟ تأليف أحمد ديدات_djvu.txt',
        sectionTitle: 'هل الكتاب المقدس كلام الله؟',
      },
    ],
  },
  'deedat-miracle-quran': {
    appBookId: 'deedat-miracle-quran',
    titleAr: 'القرآن معجزة المعجزات — الشيخ أحمد ديدات',
    authorAr: 'الشيخ الداعية أحمد ديدات (رحمه الله)',
    textLang: 'ar',
    parts: [
      {
        item: 'Ahmed-Deedat_Arabic_Books',
        file: 'القرآن معجزة المعجزات_djvu.txt',
        sectionTitle: 'القرآن معجزة المعجزات',
      },
    ],
  },
  'deedat-christ-islam': {
    appBookId: 'deedat-christ-islam',
    titleAr: 'المسيح عليه السلام في الإسلام — الشيخ أحمد ديدات',
    authorAr: 'الشيخ الداعية أحمد ديدات (رحمه الله)',
    textLang: 'ar',
    parts: [
      {
        item: 'Ahmed-Deedat_Arabic_Books',
        file: 'المسيح عليه السلام في الإسلام_djvu.txt',
        sectionTitle: 'المسيح عليه السلام في الإسلام',
      },
    ],
  },
  'deedat-crucifixion': {
    appBookId: 'deedat-crucifixion',
    titleAr: 'مسألة صلب المسيح عليه السلام بين الحقيقة والافتراء — الشيخ أحمد ديدات',
    authorAr: 'الشيخ الداعية أحمد ديدات (رحمه الله)',
    textLang: 'ar',
    parts: [
      {
        item: 'Ahmed-Deedat_Arabic_Books',
        file: 'مسألة صلب المسيح عليه السلام بين الحقيقة والافتراء_djvu.txt',
        sectionTitle: 'مسألة صلب المسيح بين الحقيقة والافتراء',
      },
    ],
  },
  'deedat-allah-religions': {
    appBookId: 'deedat-allah-religions',
    titleAr: 'الله في اليهودية والمسيحية والإسلام — الشيخ أحمد ديدات',
    authorAr: 'الشيخ الداعية أحمد ديدات (رحمه الله)',
    textLang: 'ar',
    parts: [
      {
        item: 'Ahmed-Deedat_Arabic_Books',
        file: 'الله في اليهودية والمسيحية والإسلام_djvu.txt',
        sectionTitle: 'الله في اليهودية والمسيحية والإسلام',
      },
    ],
  },
  'deedat-bible-muhammad': {
    appBookId: 'deedat-bible-muhammad',
    titleAr: 'البشارات بمحمد ﷺ في الكتاب المقدس والخليفة الطبيعي للمسيح — الشيخ أحمد ديدات',
    authorAr: 'الشيخ الداعية أحمد ديدات (رحمه الله)',
    textLang: 'ar',
    parts: [
      {
        item: 'Ahmed-Deedat_Arabic_Books',
        file: 'ماذا يقول الكتاب المقدس عن محمد صلى الله عليه وسلم_djvu.txt',
        sectionTitle: 'ماذا يقول الكتاب المقدس عن محمد ﷺ',
      },
      {
        item: 'Ahmed-Deedat_Arabic_Books',
        file: 'محمد صلى الله عليه وسلم الخليفة الطبيعي للمسيح عليه السلام_djvu.txt',
        sectionTitle: 'محمد ﷺ الخليفة الطبيعي للمسيح',
      },
    ],
  },
  'deedat-is-jesus-god': {
    appBookId: 'deedat-is-jesus-god',
    titleAr: 'هل المسيح هو الله؟ وجواب الإنجيل على ذلك — الشيخ أحمد ديدات',
    authorAr: 'الشيخ الداعية أحمد ديدات (رحمه الله)',
    textLang: 'ar',
    parts: [
      {
        item: 'Ahmed-Deedat_Arabic_Books',
        file: 'هل المسيح هو الله؟ وجواب الإنجيل على ذلك_djvu.txt',
        sectionTitle: 'هل المسيح هو الله؟ وجواب الإنجيل',
      },
    ],
  },
  'deedat-debates': {
    appBookId: 'deedat-debates',
    titleAr: 'مناظرات العصر الكبرى (ديدات مع أنيس شروش وجيمي سواجارت)',
    authorAr: 'الشيخ الداعية أحمد ديدات (رحمه الله)',
    textLang: 'ar',
    parts: [
      {
        item: 'Ahmed-Deedat_Arabic_Books',
        file: 'مناظرة العصر بين العلاّمة ديدات والقس أنيس شروش_djvu.txt',
        sectionTitle: 'مناظرة العصر: الشيخ ديدات والقس أنيس شروش',
      },
      {
        item: 'Ahmed-Deedat_Arabic_Books',
        file: 'المناظرة بين سواجارت وديدات_djvu.txt',
        sectionTitle: 'المناظرة الكبرى: الشيخ ديدات وجيمي سواجارت',
      },
    ],
  },
  'deedat-atad-jihad': {
    appBookId: 'deedat-atad-jihad',
    titleAr: 'عتاد الجهاد: خلاصة خمسين سنة من البحث عن الحقيقة — الشيخ أحمد ديدات',
    authorAr: 'الشيخ الداعية أحمد ديدات (رحمه الله)',
    textLang: 'ar',
    parts: [
      {
        item: '20260627_20260627_0845',
        file: 'عتاد الجهاد ، خلاصة خمسين سنة من البحث عن الحقيقة # أحمد ديدات_djvu.txt',
        sectionTitle: 'عتاد الجهاد — خلاصة خمسين عاماً',
      },
    ],
  },
  'deedat-scholarly-study': {
    appBookId: 'deedat-scholarly-study',
    titleAr: 'الشيخ أحمد ديدات وجهوده العلمية في مقارنة الأديان والرد على الشبهات',
    authorAr: 'دراسة أكاديمية موثقة لمدرسة الشيخ أحمد ديدات',
    textLang: 'ar',
    parts: [
      {
        item: '0047-pdf_202101',
        file: '0047 pdf أحمد ديدات وجهوده في الرد على النصارى_djvu.txt',
        sectionTitle: 'دراسة موثقة لجهود الشيخ أحمد ديدات',
      },
    ],
  },
  'deedat-en-collected': {
    appBookId: 'deedat-en-collected',
    titleAr: 'الأعمال الكاملة للشيخ أحمد ديدات بالنص الإنجليزي الأصلي',
    authorAr: 'Shaykh Ahmed Deedat (Original English Works)',
    textLang: 'en',
    parts: [
      {
        item: 'ahmed-deedat_202606',
        file: 'Al-Quran_The_Miracle_of_Miracles_djvu.txt',
        sectionTitle: 'Al-Quran: The Miracle of Miracles',
      },
      {
        item: 'ahmed-deedat_202606',
        file: 'Is_The_Bible_Gods_Word_djvu.txt',
        sectionTitle: "Is the Bible God's Word?",
      },
      {
        item: 'ahmed-deedat_202606',
        file: 'Christ_In_Islam_djvu.txt',
        sectionTitle: 'Christ in Islam',
      },
      {
        item: 'ahmed-deedat_202606',
        file: 'Crucifixion_Or_Cruci-fiction_djvu.txt',
        sectionTitle: 'Crucifixion or Cruci-fiction?',
      },
      {
        item: 'ahmed-deedat_202606',
        file: 'What_The_Bible_Says_About_Muhammad_pbuh_djvu.txt',
        sectionTitle: 'What the Bible Says About Muhammad (PBUH)',
      },
      {
        item: 'ahmed-deedat_202606',
        file: 'The_Choice_Part_1_djvu.txt',
        sectionTitle: 'The Choice: Islam and Christianity (Vol. 1)',
      },
    ],
  },
  'ghazali-aqeedah-muslim': {
    appBookId: 'ghazali-aqeedah-muslim',
    titleAr: 'عقيدة المسلم — فضيلة الشيخ محمد الغزالي',
    authorAr: 'الشيخ المفكر الإسلامي محمد الغزالي (الأزهر الشريف)',
    textLang: 'ar',
    parts: [
      {
        item: '20250818_20250818_1155',
        file: 'عقيدة المسلم للشيخ محمد الغزالي مفهرس_djvu.txt',
        sectionTitle: 'عقيدة المسلم',
      },
    ],
  },
  'bucaille-science': {
    appBookId: 'bucaille-science',
    titleAr: 'The Bible, The Qur’an and Science — Dr. Maurice Bucaille',
    authorAr: 'Dr. Maurice Bucaille (Comparative Science & Scripture)',
    textLang: 'en',
    parts: [
      {
        item: 'the-bible-the-quran-and-science_202012',
        file: 'The Bible The Quran and Science_djvu.txt',
        sectionTitle: 'The Bible, The Qur’an and Science',
      },
    ],
  },
};

interface ArchiveBookPage {
  pageNumber: number;
  volume: string;
  headings: string[];
  paragraphs: string[];
}

interface ArchiveBookPayload {
  id: string;
  name: string;
  totalPages: number;
  headings: Array<{ title: string; level: number; page: number }>;
  pages: ArchiveBookPage[];
}

function cleanArchiveLine(line: string, lang: 'ar' | 'en'): string {
  let cleaned = line
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/الوق\s*ط\.?\s*[^\s]*\/\/:\s*(?:خط|ماغط|صراخط)?/g, '')
    .replace(/\/\/:\s*(?:صراخط|ماخط|ماغط|خط)/g, '')
    .replace(/\u200e|\u200f|\ufeff/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned || cleaned.length < 3) return '';
  if (/^[\d٠-٩\s.\-_/|•·]+$/.test(cleaned)) return '';

  if (lang === 'ar') {
    const arCount = (cleaned.match(/[\u0600-\u06FF]/g) || []).length;
    const latinCount = (cleaned.match(/[A-Za-z]/g) || []).length;
    // Skip noisy English-scanned-as-Arabic OCR artifact lines
    if (cleaned.length > 20 && arCount < 4 && latinCount > 12) return '';
    if (arCount === 0 && cleaned.length < 18) return '';
  } else {
    const alphaCount = (cleaned.match(/[A-Za-z]/g) || []).length;
    if (alphaCount < 3) return '';
  }

  return cleaned;
}

function isArchiveHeadingCandidate(line: string, lang: 'ar' | 'en'): boolean {
  if (line.length < 4 || line.length > 72) return false;
  if (lang === 'ar') {
    if (/[A-Za-z]{3,}|[«»﴿﴾،؛.]$/.test(line)) return false;
    if (/[«»﴿﴾،؛]/.test(line)) return false;
    return /^(?:الفصل|الباب|المبحث|المقدمة|الخاتمة|القسم|المناظرة|التمهيد|المحاضرة|الدرس)(?:\s+(?:الأول|الثان[يى]|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|[\d١-٩]{1,2})|\s*:|$)/.test(
      line
    );
  }
  const words = line.split(/\s+/);
  if (words.length > 9) return false;
  if (/^(?:CHAPTER|PART|SECTION)\s+(?:[IVXLC0-9]+|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN)\b/i.test(line)) {
    return true;
  }
  if (/^(?:Foreword|Introduction|Conclusion|General Conclusions|Preface|Epilogue|The Old Testament|The Gospels|The Qur'?an and Modern Science)$/i.test(line)) {
    return true;
  }
  return /^[A-Z][A-Z0-9\s,'’:-]{5,60}$/.test(line);
}

async function loadArchiveBookPages(archiveId: string): Promise<ArchiveBookPayload> {
  const spec = VETTED_ARCHIVE_BOOKS[archiveId];
  if (!spec) throw new Error('Archive book not found in vetted catalog');

  const cacheKey = `archive_book:${archiveId}`;
  const cached = getCached<ArchiveBookPayload>(cacheKey);
  if (cached) return cached;

  const partTexts = await Promise.all(
    spec.parts.map(async (part) => {
      const url = `https://archive.org/download/${encodeURIComponent(part.item)}/${encodeURIComponent(part.file)}`;
      const raw = await fetchTextWithCache(url, `archive_raw:${part.item}:${part.file}`);
      return { part, raw };
    })
  );

  const pages: ArchiveBookPage[] = [];
  const headings: Array<{ title: string; level: number; page: number }> = [];
  const PAGE_CHAR_TARGET = 1750;

  for (const { part, raw } of partTexts) {
    const rawLines = raw.replace(/\r\n/g, '\n').split(/\n+/);
    const mergedParas: string[] = [];
    let currentBuf = '';

    for (const rawLine of rawLines) {
      const line = cleanArchiveLine(rawLine, spec.textLang);
      if (!line) {
        if (currentBuf.trim()) {
          mergedParas.push(currentBuf.trim());
          currentBuf = '';
        }
        continue;
      }

      if (isArchiveHeadingCandidate(line, spec.textLang)) {
        if (currentBuf.trim()) {
          mergedParas.push(currentBuf.trim());
          currentBuf = '';
        }
        mergedParas.push(line);
        continue;
      }

      currentBuf = currentBuf ? `${currentBuf} ${line}` : line;
      if (currentBuf.length >= 420 && /[.؟!؛:\n]$/.test(line)) {
        mergedParas.push(currentBuf.trim());
        currentBuf = '';
      }
    }
    if (currentBuf.trim()) {
      mergedParas.push(currentBuf.trim());
    }

    const startPageOfPart = pages.length + 1;
    headings.push({ title: part.sectionTitle, level: 1, page: startPageOfPart });

    let pageParas: string[] = [];
    let pageCharCount = 0;
    let activeHeading = part.sectionTitle;

    const flushPage = () => {
      if (pageParas.length === 0) return;
      const pgNum = pages.length + 1;
      pages.push({
        pageNumber: pgNum,
        volume: part.sectionTitle,
        headings: [activeHeading],
        paragraphs: pageParas,
      });
      pageParas = [];
      pageCharCount = 0;
    };

    for (const para of mergedParas) {
      if (isArchiveHeadingCandidate(para, spec.textLang)) {
        if (pageCharCount > 450) {
          flushPage();
        }
        activeHeading = para;
        headings.push({ title: para, level: 2, page: pages.length + 1 });
      }
      pageParas.push(para);
      pageCharCount += para.length;
      if (pageCharCount >= PAGE_CHAR_TARGET) {
        flushPage();
      }
    }
    flushPage();
  }

  // Deduplicate adjacent identical heading titles on the same page
  const dedupHeadings: Array<{ title: string; level: number; page: number }> = [];
  for (const h of headings) {
    const prev = dedupHeadings[dedupHeadings.length - 1];
    if (prev && prev.page === h.page && prev.title === h.title) continue;
    dedupHeadings.push(h);
    if (dedupHeadings.length >= 250) break;
  }

  const payload: ArchiveBookPayload = {
    id: archiveId,
    name: spec.titleAr,
    totalPages: Math.max(1, pages.length),
    headings: dedupHeadings,
    pages,
  };
  return setCached(cacheKey, payload);
}

async function getSurahTitleList(): Promise<Array<{ number: number; name: string }>> {
  const cacheKey = 'surah_meta_list';
  const cached = getCached<Array<{ number: number; name: string }>>(cacheKey);
  if (cached) return cached;
  try {
    const res = await fetchJsonWithCache<{ data?: Array<{ number: number; name: string }> }>(
      'https://api.alquran.cloud/v1/surah',
      'alquran_surah_meta'
    );
    const list = (res.data ?? []).map((s) => ({ number: s.number, name: s.name }));
    if (list.length === 114) {
      return setCached(cacheKey, list);
    }
  } catch {
    // Fallback below
  }
  return Array.from({ length: 114 }, (_, idx) => ({
    number: idx + 1,
    name: `السورة رقم ${idx + 1}`,
  }));
}

interface LibraryTreeItem {
  path: string;
  type: string;
}

interface LibraryBookMeta {
  id: string;
  category: string;
  chapters: number[];
}

async function loadVettedLibraryCatalog(): Promise<{
  categories: string[];
  books: LibraryBookMeta[];
}> {
  const cacheKey = 'vetted_islamic_library_catalog';
  const cached = getCached<{ categories: string[]; books: LibraryBookMeta[] }>(cacheKey);
  if (cached) return cached;

  const treeUrl =
    'https://api.github.com/repos/mohammed-2-5/islamic-library-data/git/trees/master?recursive=1';
  const treeData = await fetchJsonWithCache<{ tree?: LibraryTreeItem[] }>(
    treeUrl,
    'islamic_library_tree'
  );

  const bookMap = new Map<string, { category: string; chapters: Set<number> }>();
  const categoriesSet = new Set<string>();

  for (const node of treeData.tree ?? []) {
    if (node.type !== 'blob') continue;
    if (!node.path.startsWith('data/books/')) continue;
    const parts = node.path.split('/');
    if (parts.length >= 6 && parts[4] === 'chapters' && parts[5].endsWith('.json')) {
      const category = parts[2];
      const bookId = parts[3];
      if (!VETTED_CLASSICAL_BOOKS.has(bookId)) continue;

      const chapterNum = Number.parseInt(parts[5].replace('.json', ''), 10);
      if (Number.isNaN(chapterNum)) continue;

      categoriesSet.add(category);
      const mapKey = `${category}::${bookId}`;
      let entry = bookMap.get(mapKey);
      if (!entry) {
        entry = { category, chapters: new Set<number>() };
        bookMap.set(mapKey, entry);
      }
      entry.chapters.add(chapterNum);
    }
  }

  const books: LibraryBookMeta[] = [];
  for (const [key, value] of bookMap.entries()) {
    const [, id] = key.split('::');
    books.push({
      id,
      category: value.category,
      chapters: Array.from(value.chapters).sort((a, b) => a - b),
    });
  }
  books.sort((a, b) => a.category.localeCompare(b.category) || a.id.localeCompare(b.id));

  return setCached(cacheKey, {
    categories: Array.from(categoriesSet).sort(),
    books,
  });
}

async function loadBayanVolumeArticles(volId: string): Promise<{
  titleAr: string;
  sections: Array<{ listId: number; titleAr: string; count: number; startPage: number }>;
  articles: BayanArticleListItem[];
}> {
  const spec = BAYAN_VOLUMES[volId];
  if (!spec) throw new Error('Unknown Bayan al-Islam volume');

  const cacheKey = `bayan_vol_index:${volId}`;
  const cached = getCached<{
    titleAr: string;
    sections: Array<{ listId: number; titleAr: string; count: number; startPage: number }>;
    articles: BayanArticleListItem[];
  }>(cacheKey);
  if (cached) return cached;

  const articles: BayanArticleListItem[] = [];
  const sections: Array<{ listId: number; titleAr: string; count: number; startPage: number }> = [];
  const seenIds = new Set<string>();
  let pageCounter = 1;

  // Fetch section lists in controlled batches of 4
  for (let i = 0; i < spec.sections.length; i += 4) {
    const chunk = spec.sections.slice(i, i + 4);
    const htmls = await Promise.all(
      chunk.map((s) =>
        fetchTextWithCache(
          `https://bayanelislam.net/SuspicionList.aspx?id=${s.listId}&show=1`,
          `bayan_list:${s.listId}`
        )
      )
    );

    chunk.forEach((sec, idx) => {
      const html = htmls[idx];
      const startPage = pageCounter;
      let count = 0;
      const rx = /href=["']Suspicion\.aspx\?id=([^"'&]+)[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi;
      let m: RegExpExecArray | null;
      while ((m = rx.exec(html)) !== null) {
        const articleId = m[1].trim();
        const titleAr = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
        if (!articleId || !titleAr || seenIds.has(articleId)) continue;
        seenIds.add(articleId);
        articles.push({
          pageNumber: pageCounter++,
          articleId,
          titleAr,
          sectionId: sec.listId,
          sectionTitleAr: sec.titleAr,
        });
        count++;
      }
      sections.push({
        listId: sec.listId,
        titleAr: sec.titleAr,
        count,
        startPage: count > 0 ? startPage : 1,
      });
    });
  }

  return setCached(cacheKey, {
    titleAr: spec.titleAr,
    sections,
    articles,
  });
}

// ===========================================================================
// 2D. NEURAL MULTILINGUAL TTS, MUHAMMAD JIBRIL QURAN STREAMING & RUSHDY LIBRARY
// ===========================================================================
type SupportedTtsLang = 'ar' | 'en' | 'fr' | 'de' | 'nl' | 'tr' | 'id' | 'es' | 'ur';

const EDGE_NEURAL_VOICE_BY_LANG: Record<SupportedTtsLang, string> = {
  ar: 'ar-EG-ShakirNeural',
  en: 'en-US-AndrewNeural',
  fr: 'fr-FR-YvesNeural',
  de: 'de-DE-ChristophNeural',
  nl: 'nl-NL-MaartenNeural',
  tr: 'tr-TR-AhmetNeural',
  id: 'id-ID-ArdiNeural',
  es: 'es-ES-AlvaroNeural',
  ur: 'ur-PK-AsadNeural',
};

const GTTS_LANG_MAP: Record<SupportedTtsLang, string> = {
  ar: 'ar',
  en: 'en',
  fr: 'fr',
  de: 'de',
  nl: 'nl',
  tr: 'tr',
  id: 'id',
  es: 'es',
  ur: 'ur',
};

const ttsAudioLruCache = new Map<string, Buffer>();
const quranAudioLruCache = new Map<number, Buffer>();
let edgeBlockedUntilMs = 0;

function setLruBuffer<K>(cache: Map<K, Buffer>, key: K, val: Buffer, maxEntries: number) {
  if (cache.has(key)) cache.delete(key);
  cache.set(key, val);
  if (cache.size > maxEntries) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
}

function normalizeTtsLang(rawLang: string): SupportedTtsLang {
  const clean = rawLang.trim().toLowerCase().slice(0, 2);
  if (clean in EDGE_NEURAL_VOICE_BY_LANG) {
    return clean as SupportedTtsLang;
  }
  return 'ar';
}

function prepareTtsSpeechText(rawText: string, lang: SupportedTtsLang): string {
  let txt = rawText
    .replace(/[﴿﴾«»*_`#>~]/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\r?\n+/g, '. ');

  if (lang === 'ar') {
    txt = txt
      .replace(/ﷺ/g, ' صلى الله عليه وسلم ')
      .replace(/ﷻ/g, ' جل جلاله ')
      .replace(/رضي الله عنهم|رضي الله عنه/g, ' رضي الله عنه ');
  } else {
    txt = txt
      .replace(/ﷺ/g, lang === 'en' ? ' peace be upon him ' : ' ')
      .replace(/ﷻ/g, ' ');
  }

  return txt.replace(/\s+/g, ' ').trim();
}

function splitSpeechIntoClauses(text: string, maxChars = 175): string[] {
  const chunks: string[] = [];
  let remaining = text.trim();

  while (remaining.length > maxChars) {
    let splitIdx = -1;
    const windowStr = remaining.slice(0, maxChars);
    for (const sep of ['. ', '؟ ', '! ', '؛ ', '، ', ', ', ': ', '; ']) {
      const idx = windowStr.lastIndexOf(sep);
      if (idx > maxChars * 0.35 && idx + sep.length > splitIdx) {
        splitIdx = idx + sep.length;
      }
    }
    if (splitIdx <= 0) {
      const spaceIdx = windowStr.lastIndexOf(' ');
      splitIdx = spaceIdx > maxChars * 0.35 ? spaceIdx + 1 : maxChars;
    }
    const piece = remaining.slice(0, splitIdx).trim();
    if (piece) chunks.push(piece);
    remaining = remaining.slice(splitIdx).trim();
  }

  if (remaining) chunks.push(remaining);
  return chunks;
}

async function synthesizeEdgeChunk(text: string, voice: string): Promise<Buffer> {
  const edge = new EdgeTTS(text, voice);
  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('EdgeTTS timeout')), 500)
  );
  const res = await Promise.race([edge.synthesize(), timeoutPromise]);
  const arrBuf = await res.audio.arrayBuffer();
  const buf = Buffer.from(arrBuf);
  if (!buf.length) throw new Error('Empty EdgeTTS audio');
  return buf;
}

async function synthesizeGoogleChunk(text: string, tl: string): Promise<Buffer> {
  const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${encodeURIComponent(
    tl
  )}&q=${encodeURIComponent(text)}`;
  const response = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`TTS upstream failed (${response.status})`);
  }
  const ab = await response.arrayBuffer();
  const buf = Buffer.from(ab);
  if (!buf.length) throw new Error('Empty TTS audio response');
  return buf;
}

async function synthesizeNeuralTts(rawText: string, lang: SupportedTtsLang): Promise<Buffer> {
  const prepared = prepareTtsSpeechText(rawText, lang);
  if (!prepared) throw new Error('No speakable text provided');

  const trimmed = prepared.slice(0, 1400);
  const hash = crypto.createHash('sha1').update(`${lang}::${trimmed}`).digest('hex');
  const cached = ttsAudioLruCache.get(hash);
  if (cached) return cached;

  const clauses = splitSpeechIntoClauses(trimmed, 175);
  const voice = EDGE_NEURAL_VOICE_BY_LANG[lang];
  const gLang = GTTS_LANG_MAP[lang];
  const audioParts: Buffer[] = [];

  for (const clause of clauses) {
    let chunkBuf: Buffer | null = null;
    if (Date.now() > edgeBlockedUntilMs) {
      try {
        chunkBuf = await synthesizeEdgeChunk(clause, voice);
      } catch {
        // Circuit-breaker: skip Edge WS for 60 minutes on cloud IP 403/timeout
        edgeBlockedUntilMs = Date.now() + 60 * 60 * 1000;
      }
    }
    if (!chunkBuf) {
      chunkBuf = await synthesizeGoogleChunk(clause, gLang);
    }
    audioParts.push(chunkBuf);
  }

  const combined = Buffer.concat(audioParts);
  setLruBuffer(ttsAudioLruCache, hash, combined, 400);
  return combined;
}

async function probeEdgeTtsAvailability(): Promise<void> {
  try {
    await synthesizeEdgeChunk('السلام', EDGE_NEURAL_VOICE_BY_LANG.ar);
  } catch {
    edgeBlockedUntilMs = Date.now() + 60 * 60 * 1000;
  }
}

interface IndexedQuranAyah {
  globalNumber: number;
  surahNumber: number;
  surahName: string;
  numberInSurah: number;
  text: string;
  norm: string;
}

let quranIndexPromise: Promise<IndexedQuranAyah[]> | null = null;

function normalizeQuranMatchText(input: string): string {
  return input
    .replace(/[﴿﴾\[\]()«».,،؛؟!:"'0-9٠-٩]/g, ' ')
    .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

async function getQuranIndex(): Promise<IndexedQuranAyah[]> {
  if (quranIndexPromise) return quranIndexPromise;
  quranIndexPromise = (async () => {
    const payload = await fetchJsonWithCache<{
      data?: {
        surahs?: Array<{
          number: number;
          name: string;
          ayahs: Array<{
            number: number;
            numberInSurah: number;
            text: string;
          }>;
        }>;
      };
    }>('https://api.alquran.cloud/v1/quran/quran-simple-clean', 'quran_simple_clean_full');

    const rows: IndexedQuranAyah[] = [];
    for (const surah of payload.data?.surahs ?? []) {
      for (const a of surah.ayahs ?? []) {
        rows.push({
          globalNumber: a.number,
          surahNumber: surah.number,
          surahName: surah.name,
          numberInSurah: a.numberInSurah,
          text: a.text,
          norm: normalizeQuranMatchText(a.text),
        });
      }
    }
    return rows;
  })().catch((err) => {
    quranIndexPromise = null;
    throw err;
  });
  return quranIndexPromise;
}

function matchQuranAyahsFromIndex(
  index: IndexedQuranAyah[],
  rawExcerpt: string
): IndexedQuranAyah[] {
  let clean = normalizeQuranMatchText(
    rawExcerpt
      .replace(/\.{2,}/g, ' ')
      .replace(/(?:سورة\s+\S+|آية\s*\d+|\d+\s*:\s*\d+)/g, ' ')
  );
  if (clean.length > 35 && clean.startsWith('بسم الله الرحمن الرحيم ')) {
    clean = clean.slice('بسم الله الرحمن الرحيم '.length).trim();
  }
  if (clean.length < 10) return [];

  // 1. Exact full ayah match
  const exact = index.find((a) => a.norm === clean);
  if (exact) return [exact];

  // 2. Partial excerpt contained inside a single ayah (pick tightest length match)
  let bestPartial: IndexedQuranAyah | null = null;
  let bestRatio = 0;
  for (const a of index) {
    if (a.norm.includes(clean)) {
      const ratio = clean.length / Math.max(a.norm.length, 1);
      if (ratio >= 0.34 && ratio > bestRatio) {
        bestRatio = ratio;
        bestPartial = a;
      }
    }
  }
  if (bestPartial) return [bestPartial];

  // 3. Multi-ayah concatenated quote (up to 6 consecutive ayahs)
  for (let i = 0; i < index.length; i++) {
    const first = index[i];
    if (!clean.startsWith(first.norm.slice(0, Math.min(18, first.norm.length)))) continue;
    let combined = first.norm;
    const matchedList: IndexedQuranAyah[] = [first];
    if (combined === clean || combined.includes(clean)) return matchedList;

    for (let step = 1; step <= 5 && i + step < index.length; step++) {
      const next = index[i + step];
      if (next.surahNumber !== first.surahNumber) break;
      combined = `${combined} ${next.norm}`;
      matchedList.push(next);
      if (combined === clean || (combined.includes(clean) && clean.length >= combined.length * 0.6)) {
        return matchedList;
      }
      if (combined.length > clean.length + 140) break;
    }
  }

  return [];
}

interface RushdyArticleSpec {
  slug: string;
  sectionAr: string;
  fallbackTitleAr: string;
  fallbackSummaryAr: string;
}

const RUSHDY_CURATED_ARTICLES: RushdyArticleSpec[] = [
  {
    slug: 'كيف-أجيب-على-طفلي-حين-يسألني-من-خلق-ٱلله',
    sectionAr: 'الرد على الشبهات الوجودية وتربية النشء',
    fallbackTitleAr: 'كيف أجيب طفلي حين يسألني: من خلق الله؟',
    fallbackSummaryAr: 'معالجة تربوية وعقلية لأسئلة الأطفال والناشئة حول الخالق سبحانه وتسلسل العلل بأسلوب أزهري ميسر.',
  },
  {
    slug: 'الفتوحات-الإسلامية-للدكتور-عبدالله-رشدي',
    sectionAr: 'شبهات السيرة والتاريخ الإسلامي',
    fallbackTitleAr: 'الفتوحات الإسلامية وضوابطها الشرعية والحضارية',
    fallbackSummaryAr: 'تفكيك دعوى انتشار الإسلام بحد السيف وبيان مقاصد الفتوحات الإسلامية ورحمة الشريعة في التاريخ.',
  },
  {
    slug: 'هل-يفضل-الله-الذكور-على-الإناث',
    sectionAr: 'شبهات الأسرة والمرأة والمواريث',
    fallbackTitleAr: 'هل يفضل الله الذكور على الإناث؟',
    fallbackSummaryAr: 'بيان ميزان التكريم والمساواة في الكرامة الإنسانية وتكامل الأدوار الشرعية بين الرجل والمرأة.',
  },
  {
    slug: 'التحايل-على-المواريث',
    sectionAr: 'شبهات الأسرة والمرأة والمواريث',
    fallbackTitleAr: 'التحايل على المواريث وحكمته الشرعية',
    fallbackSummaryAr: 'بيان عدالة قسمة المواريث في الإسلام وحرمة التحايل لحرمان أصحاب الفروض من حقوقهم الشرعية.',
  },
  {
    slug: 'reverse-violence',
    sectionAr: 'شبهات الأسرة والمرأة والمواريث',
    fallbackTitleAr: 'قضايا الأسرة والمعاشرة بالمعروف ورفض العنف الأسري',
    fallbackSummaryAr: 'تأصيل المودة والرحمة في الأسرة المسلمة ورفض العنف والإساءة الأسرية بأي صورة.',
  },
  {
    slug: 'sefat',
    sectionAr: 'العقيدة الأزهرية وعلم الكلام',
    fallbackTitleAr: 'منهج الأزهر والأشاعرة في الأسماء والصفات الخبرية',
    fallbackSummaryAr: 'تحرير محل النزاع العلمي في الصفات الخبرية بين التنزيه والتفويض والتأويل المنضبط وفق أصول أهل السنة.',
  },
  {
    slug: 'asha3rah',
    sectionAr: 'العقيدة الأزهرية وعلم الكلام',
    fallbackTitleAr: 'الأشاعرة وأهل السنة وميزان التنزيه العقلي والنقلي',
    fallbackSummaryAr: 'توضيح علمي هادئ لمنهج مدرسة الأزهر الشريف الأشعرية في تنزيه الخالق سبحانه عن الجسمية والمكان.',
  },
  {
    slug: 'tymeyah',
    sectionAr: 'العقيدة الأزهرية وعلم الكلام',
    fallbackTitleAr: 'مسألة الحقيقة والمجاز في القرآن وأصول التفسير',
    fallbackSummaryAr: 'دراسة أصولية في دلالة الألفاظ القرآنية بين الحقيقة والمجاز وأثرها في فهم النصوص الشرعية.',
  },
  {
    slug: 'tsawuf',
    sectionAr: 'التزكية والوسطية الأزهرية',
    fallbackTitleAr: 'التصوف السني بين العلماء والأدعياء',
    fallbackSummaryAr: 'بيان ميزان الأزهر الوسطي في التفريق بين التصوف المنضبط بالكتاب والسنة وبين البدع والخرافات.',
  },
  {
    slug: 'qaswa',
    sectionAr: 'الشريعة والمقاصد والحدود',
    fallbackTitleAr: 'الرد على شبهة قسوة العقوبات والحدود في الإسلام',
    fallbackSummaryAr: 'توضيح مقاصد العقوبات الشرعية في حفظ النفوس والأعراض والأموال وشروط درء الحدود بالشبهات.',
  },
  {
    slug: 'qadyaniya',
    sectionAr: 'الفرق والتيارات الفكرية',
    fallbackTitleAr: 'التعريف العلمي بالطائفة الأحمدية القاديانية',
    fallbackSummaryAr: 'عرض موثق لأصول القاديانية ومخالفتها لثابت عقيدة ختم النبوة وإجماع الأمة.',
  },
  {
    slug: 'qadyaniya2',
    sectionAr: 'الفرق والتيارات الفكرية',
    fallbackTitleAr: 'ضوابط التمييز العقدي لحماية وعي الشباب من الفرق المنحرفة',
    fallbackSummaryAr: 'بيان أسباب خطورة الانحرافات العقدية في تأويل النصوص وضرورة التحصين العلمي للشباب.',
  },
  {
    slug: 'حكم-الصيام-مع-انتشار-ڤيرس-كورونا',
    sectionAr: 'الفقه المعاصر والمستجدات',
    fallbackTitleAr: 'فقه الرخص الشرعية والصيام في النوازل والأوبئة',
    fallbackSummaryAr: 'بيان مرونة الفقه الإسلامي في حفظ النفس والأخذ بالفتاوى الطبية والشرعية المعتبرة.',
  },
  {
    slug: 'اللحية-والثوب-القصير',
    sectionAr: 'الفقه المعاصر والمستجدات',
    fallbackTitleAr: 'فقه السنن والعادات في المظهر المسلم بأسلوب وسطي',
    fallbackSummaryAr: 'توضيح الفارق الفقهي بين الواجبات والمندوبات والعادات دون غلو أو تبديع.',
  },
  {
    slug: 'حكم-الاستغفار-لمن-مات-على-الكفر',
    sectionAr: 'العقيدة والتعايش مع غير المسلمين',
    fallbackTitleAr: 'الجمع بين البر والتعايش الدنيوي وأحكام الدعاء الأخروي',
    fallbackSummaryAr: 'ضبط الفهم الشرعي الدقيق للعلاقة الإنسانية والبر بغير المسلمين وبين الضوابط التعبدية.',
  },
  {
    slug: 'الاختلاط-والخروج-إلى-المساجد-مع-التبرج-والتعطر',
    sectionAr: 'الآداب الشرعية وفقه الواقع',
    fallbackTitleAr: 'ضوابط الآداب العامة والذهاب إلى المساجد في الفقه الوسطي',
    fallbackSummaryAr: 'شرح علمي لأحاديث الآداب الشرعية ومسائل الخروج للمساجد بما يراعي المقاصد والاعتدال.',
  },
  {
    slug: 'lk-515',
    sectionAr: 'العقيدة والسيرة النبوية',
    fallbackTitleAr: 'تحرير القول الأزهري في نجاة والدي النبي ﷺ',
    fallbackSummaryAr: 'دراسة علمية منضبطة تقرر مذهب جمهور علماء الأزهر وأهل السنة في نجاة والدي المصطفى ﷺ وأهل الفترة.',
  },
  {
    slug: 'cv',
    sectionAr: 'الفقه والسنن والأعياد',
    fallbackTitleAr: 'هل ليلة المولد أفضل أم ليلة القدر؟ — بحث أصولي مقارن',
    fallbackSummaryAr: 'مناقشة علمية هادئة لموازنة العلماء بين ليلة القدر وليلة المولد النبوي الشريف بالأدلة والآداب.',
  },
  {
    slug: 'alsayed-albadawy',
    sectionAr: 'التزكية والوسطية الأزهرية',
    fallbackTitleAr: 'ميزان الأزهر في محبة الأولياء والصالحين — قضية السيد البدوي',
    fallbackSummaryAr: 'بيان ضوابط محبة أولياء الله الصالحين وإثبات الكرامات المنضبطة بالكتاب والسنة دون غلو أو بدع.',
  },
  {
    slug: 'ابن-تيمية-والدواعش',
    sectionAr: 'نقد التطرف والغلو المعاصر',
    fallbackTitleAr: 'تحرير النصوص الفقهية وبراءتها من استدلالات الجماعات المتطرفة',
    fallbackSummaryAr: 'تفكيك استدلالات تيارات الغلو المعاصرة وإثبات تحريم الفقهاء لقتل المدنيين ونشر الفتن.',
  },
  {
    slug: 'هدم-الأصل-الأول-لدى-الطائفة-الأحمدية-القاديانية-لإثبات-نبوة-نبيهم-الميرزا-غلام',
    sectionAr: 'الفرق والتيارات الفكرية',
    fallbackTitleAr: 'مناقشة أصول الطائفة الأحمدية القاديانية بالبرهان النقلي والعقلي (١)',
    fallbackSummaryAr: 'رد موثق على تأويلات الطائفة القاديانية وإثبات بطلان ادعاء النبوة بعد خاتم الأنبياء ﷺ.',
  },
  {
    slug: 'الضربة-القاضية-للطائفة-الأحمدية-القاديانية-ببيان-معنى-خاتم-النبيين-عند-الميرزا-غلام-نبيهم-الهندي-القادياني',
    sectionAr: 'الفرق والتيارات الفكرية',
    fallbackTitleAr: 'بيان معنى «خاتم النبيين» في اللغة والتفسير والرد على القاديانية (٢)',
    fallbackSummaryAr: 'دراسة لغوية وتفسيرية مفصلة في آية ﴿خَاتَمَ النَّبِيِّينَ﴾ وإجماع المفسرين والصحابة.',
  },
  {
    slug: 'الجماعة-الأحمدية-القاديانية-جماعة-تكفيرية',
    sectionAr: 'الفرق والتيارات الفكرية',
    fallbackTitleAr: 'كشف الغلو الإقصائي في نصوص الطائفة القاديانية (١)',
    fallbackSummaryAr: 'توثيق علمي من نصوص القاديانية يبيّن خطورة انحرافاتها العقدية وإقصائها لعموم المسلمين.',
  },
  {
    slug: 'الجماعة-الأحمدية-القاديانية-جماعة-تكفيرية-الجزء-الثاني',
    sectionAr: 'الفرق والتيارات الفكرية',
    fallbackTitleAr: 'مناقشة التناقضات العقدية في أدبيات القاديانية (٢)',
    fallbackSummaryAr: 'تتمة التوثيق العلمي لتحصين شباب المسلمين من دعاوى الطوائف المنحرفة بالحجة والبيان.',
  },
];

interface RushdyArticlePageData {
  pageNumber: number;
  volume: string;
  headings: string[];
  paragraphs: string[];
}

interface RushdyBookPayload {
  id: string;
  name: string;
  totalPages: number;
  headings: Array<{ title: string; level: number; page: number }>;
  pages: RushdyArticlePageData[];
}

function parseRushdyHtmlArticle(html: string, spec: RushdyArticleSpec): {
  title: string;
  paragraphs: string[];
} {
  const withoutNoise = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ');

  const h1Match = withoutNoise.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const titleText = h1Match
    ? decodeHtmlEntities(h1Match[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
    : spec.fallbackTitleAr;

  const articleMatch =
    withoutNoise.match(/<article[^>]*>([\s\S]*?)<\/article>/i) ??
    withoutNoise.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const scopeHtml = articleMatch ? articleMatch[1] : withoutNoise;

  const paragraphs: string[] = [];
  const blockRx = /<(?:p|h2|h3|li|blockquote)[^>]*>([\s\S]*?)<\/(?:p|h2|h3|li|blockquote)>/gi;
  let m: RegExpExecArray | null;
  while ((m = blockRx.exec(scopeHtml)) !== null) {
    const clean = decodeHtmlEntities(m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    if (
      clean.length >= 20 &&
      !clean.includes('جميع الحقوق محفوظة') &&
      !clean.includes('اقرأ أيضاً') &&
      !clean.includes('abdullahrushdy.com')
    ) {
      if (paragraphs[paragraphs.length - 1] !== clean) {
        paragraphs.push(clean);
      }
    }
  }

  return {
    title: titleText || spec.fallbackTitleAr,
    paragraphs: paragraphs.length > 0 ? paragraphs : [spec.fallbackSummaryAr],
  };
}

async function loadRushdyBookCatalog(): Promise<RushdyBookPayload> {
  const cacheKey = 'rushdy_curated_library_v1';
  const cached = getCached<RushdyBookPayload>(cacheKey);
  if (cached) return cached;

  const pages: RushdyArticlePageData[] = [];
  const headings: Array<{ title: string; level: number; page: number }> = [];

  const results = await Promise.allSettled(
    RUSHDY_CURATED_ARTICLES.map(async (spec, idx) => {
      const pageNum = idx + 1;
      try {
        const url = `https://www.abdullahrushdy.com/articles/${encodeURIComponent(spec.slug)}`;
        const html = await fetchTextWithCache(url, `rushdy_art:${spec.slug}`);
        const parsed = parseRushdyHtmlArticle(html, spec);
        return {
          pageNumber: pageNum,
          volume: spec.sectionAr,
          headings: [parsed.title],
          paragraphs: parsed.paragraphs,
        };
      } catch {
        return {
          pageNumber: pageNum,
          volume: spec.sectionAr,
          headings: [spec.fallbackTitleAr],
          paragraphs: [spec.fallbackSummaryAr],
        };
      }
    })
  );

  for (const res of results) {
    const pageData =
      res.status === 'fulfilled'
        ? res.value
        : {
            pageNumber: pages.length + 1,
            volume: 'مقالات وبحوث الدكتور عبد الله رشدي',
            headings: ['مقال بحثي في الفكر والدعوة'],
            paragraphs: ['محتوى بحثي أزهري منقح في قضايا العقيدة والرد على الشبهات.'],
          };
    pages.push(pageData);
    headings.push({
      title: pageData.headings[0],
      level: 1,
      page: pageData.pageNumber,
    });
  }

  const payload: RushdyBookPayload = {
    id: 'rushdy-articles',
    name: 'موسوعة الدكتور عبد الله رشدي في الفكر والعقيدة والرد على الشبهات',
    totalPages: pages.length,
    headings,
    pages,
  };

  return setCached(cacheKey, payload);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // ===========================================================================
  // 1. REAL FULL-BOOK ENGINE A: Turath.io (Full Multi-Hundred/Thousand Page Books)
  // ===========================================================================
  app.get('/api/turath/book/:id', async (req, res) => {
    try {
      const bookId = Number.parseInt(String(req.params.id), 10);
      if (!VETTED_TURATH_BOOK_IDS.has(bookId)) {
        res.status(400).json({ error: 'Book ID is not in the vetted Al-Azhar catalog.' });
        return;
      }

      const data = await fetchJsonWithCache<{
        meta?: { id?: number; name?: string; info?: string; pdf_links?: unknown };
        indexes?: {
          volumes?: string[];
          headings?: Array<{ title: string; level: number; page: number }>;
          page_map?: Record<string, string>;
          volume_bounds?: Record<string, [number, number]>;
        };
      }>(`https://api.turath.io/book?id=${bookId}&include=indexes&ver=3`, `turath_book:${bookId}`);

      const pageMap = data.indexes?.page_map ?? {};
      const totalPages = Object.keys(pageMap).length;

      // Compute sequential startPage / endPage / pageCount for every volume from page_map
      const volStats = new Map<string, { startPage: number; endPage: number; count: number }>();
      for (const [k, v] of Object.entries(pageMap)) {
        const seqPg = Number.parseInt(k, 10) + 1;
        if (Number.isNaN(seqPg)) continue;
        const commaIdx = String(v).indexOf(',');
        const volName = commaIdx > -1 ? String(v).slice(0, commaIdx) : '1';
        const existing = volStats.get(volName);
        if (!existing) {
          volStats.set(volName, { startPage: seqPg, endPage: seqPg, count: 1 });
        } else {
          if (seqPg < existing.startPage) existing.startPage = seqPg;
          if (seqPg > existing.endPage) existing.endPage = seqPg;
          existing.count += 1;
        }
      }

      const orderedVols = data.indexes?.volumes?.length
        ? data.indexes.volumes
        : Array.from(volStats.keys());

      const volumeRanges = orderedVols
        .filter((vol) => volStats.has(vol))
        .map((vol) => {
          const st = volStats.get(vol)!;
          return {
            volume: vol,
            startPage: st.startPage,
            endPage: st.endPage,
            pageCount: st.count,
          };
        });

      res.json({
        id: bookId,
        name: data.meta?.name ?? '',
        info: (data.meta?.info ?? '').trim(),
        totalPages,
        volumes: data.indexes?.volumes ?? ['1'],
        volumeBounds: data.indexes?.volume_bounds ?? {},
        volumeRanges,
        headings: (data.indexes?.headings ?? []).map((h) => ({
          title: h.title,
          level: h.level,
          page: h.page,
        })),
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load book index.';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/turath/page/:id/:pg', async (req, res) => {
    try {
      const bookId = Number.parseInt(String(req.params.id), 10);
      const pg = Number.parseInt(String(req.params.pg), 10);
      if (!VETTED_TURATH_BOOK_IDS.has(bookId) || Number.isNaN(pg) || pg < 1) {
        res.status(400).json({ error: 'Invalid book or page parameter.' });
        return;
      }

      const raw = await fetchJsonWithCache<{ meta?: string; text?: string }>(
        `https://api.turath.io/page?book_id=${bookId}&pg=${pg}&ver=3`,
        `turath_pg:${bookId}:${pg}`
      );

      let metaParsed: {
        headings?: string[];
        page?: number;
        vol?: string;
        book_name?: string;
        author_name?: string;
      } = {};
      try {
        if (raw.meta) metaParsed = JSON.parse(raw.meta);
      } catch {
        // Ignore meta parse edge cases
      }

      const parsed = parseTurathPageText(raw.text ?? '');
      res.json({
        bookId,
        pageNumber: pg,
        printedPage: metaParsed.page ?? pg,
        volume: metaParsed.vol ?? '1',
        headings: metaParsed.headings ?? [],
        paragraphs: parsed.paragraphs,
        footnotes: parsed.footnotes,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load page.';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/turath/search', async (req, res) => {
    try {
      const bookId = Number.parseInt(String(req.query.book_id ?? ''), 10);
      const q = String(req.query.q ?? '').trim();
      if (!VETTED_TURATH_BOOK_IDS.has(bookId) || !q) {
        res.json({ count: 0, hits: [] });
        return;
      }

      const data = await fetchJsonWithCache<{
        count?: number;
        data?: Array<{ meta?: string; snip?: string; text?: string }>;
      }>(
        `https://api.turath.io/search?q=${encodeURIComponent(q)}&book_id=${bookId}&ver=3`,
        `turath_search:${bookId}:${q}`
      );

      const hits = (data.data ?? []).slice(0, 30).map((item) => {
        let meta: { page_id?: number; page?: number; vol?: string } = {};
        try {
          if (item.meta) meta = JSON.parse(item.meta);
        } catch {
          // Ignore
        }
        const cleanSnip = (item.snip ?? item.text ?? '')
          .replace(/<[^>]+>/g, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 220);

        return {
          page: meta.page_id ?? meta.page ?? 1,
          printedPage: meta.page ?? meta.page_id ?? 1,
          volume: meta.vol ?? '1',
          snippet: cleanSnip,
        };
      });

      res.json({ count: data.count ?? hits.length, hits });
    } catch {
      res.json({ count: 0, hits: [] });
    }
  });

  // ===========================================================================
  // 2. REAL FULL-BOOK ENGINE B: Bayan al-Islam Encyclopedia (1,290 Full Articles)
  // ===========================================================================
  app.get('/api/bayan/volume/:volId', async (req, res) => {
    try {
      const volId = String(req.params.volId ?? '').trim();
      if (!BAYAN_VOLUMES[volId]) {
        res.status(404).json({ error: 'Volume not found.' });
        return;
      }
      const indexData = await loadBayanVolumeArticles(volId);
      res.json({
        id: volId,
        name: indexData.titleAr,
        totalPages: indexData.articles.length,
        sections: indexData.sections,
        headings: indexData.articles.map((a) => ({
          title: a.titleAr,
          sectionTitle: a.sectionTitleAr,
          articleId: a.articleId,
          page: a.pageNumber,
        })),
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load Bayan volume.';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/bayan/article/:volId/:pg', async (req, res) => {
    try {
      const volId = String(req.params.volId ?? '').trim();
      const pg = Number.parseInt(String(req.params.pg ?? ''), 10);
      if (!BAYAN_VOLUMES[volId] || Number.isNaN(pg) || pg < 1) {
        res.status(400).json({ error: 'Invalid Bayan page request.' });
        return;
      }

      const indexData = await loadBayanVolumeArticles(volId);
      const item = indexData.articles[pg - 1];
      if (!item) {
        res.status(404).json({ error: 'Article page not found.' });
        return;
      }

      const html = await fetchTextWithCache(
        `https://bayanelislam.net/Suspicion.aspx?id=${encodeURIComponent(item.articleId)}`,
        `bayan_art:${item.articleId}`
      );
      const parsed = parseBayanArticleHtml(html);

      res.json({
        bookId: volId,
        articleId: item.articleId,
        pageNumber: pg,
        volume: item.sectionTitleAr,
        headings: [item.sectionTitleAr, parsed.titleAr || item.titleAr],
        paragraphs: parsed.paragraphs,
        footnotes: parsed.footnotes,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load article.';
      res.status(502).json({ error: msg });
    }
  });

  // ===========================================================================
  // 2B. FIRST-CLASS LIBRARY ENCYCLOPEDIAS (Tantawi Al-Wasit & Imam Al-Ghazali)
  // ===========================================================================
  app.get('/api/library-book/:id', async (req, res) => {
    try {
      const libId = String(req.params.id ?? '').trim();
      const spec = LIBRARY_BOOK_SPECS[libId];
      if (!spec) {
        res.status(404).json({ error: 'Library encyclopedia not found.' });
        return;
      }

      if (libId === 'tafsir_al_wasit') {
        const surahs = await getSurahTitleList();
        res.json({
          id: libId,
          name: spec.titleAr,
          totalPages: surahs.length,
          headings: surahs.map((s) => ({
            title: `${s.number}. ${s.name}`,
            page: s.number,
          })),
        });
        return;
      }

      const catalog = await loadVettedLibraryCatalog();
      const meta = catalog.books.find((b) => b.id === libId);
      const count = meta?.chapters.length || spec.totalChapters;
      res.json({
        id: libId,
        name: spec.titleAr,
        totalPages: count,
        headings: Array.from({ length: count }, (_, idx) => ({
          title: `الباب ${idx + 1} من ${spec.titleAr}`,
          page: idx + 1,
        })),
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load library index.';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/library-book/:id/:pg', async (req, res) => {
    try {
      const libId = String(req.params.id ?? '').trim();
      const pg = Number.parseInt(String(req.params.pg ?? ''), 10);
      const spec = LIBRARY_BOOK_SPECS[libId];
      if (!spec || Number.isNaN(pg) || pg < 1) {
        res.status(400).json({ error: 'Invalid library chapter request.' });
        return;
      }

      let chapterNum = pg;
      if (libId !== 'tafsir_al_wasit') {
        try {
          const catalog = await loadVettedLibraryCatalog();
          const meta = catalog.books.find((b) => b.id === libId);
          if (meta && meta.chapters.length > 0) {
            if (pg > meta.chapters.length) {
              res.status(404).json({ error: 'Library chapter not found.' });
              return;
            }
            chapterNum = meta.chapters[pg - 1] ?? pg;
          }
        } catch {
          // Proceed with 1-indexed pg fallback
        }
      } else if (pg > 114) {
        res.status(404).json({ error: 'Surah number out of range.' });
        return;
      }

      const url = `https://raw.githubusercontent.com/mohammed-2-5/islamic-library-data/master/data/books/${spec.category}/${spec.bookId}/chapters/${chapterNum}.json`;
      const data = await fetchJsonWithCache<{
        title_ar?: string;
        title_en?: string;
        entries?: Array<{ id?: number; text_ar?: string; text_en?: string }>;
      }>(url, `lib_book:${libId}:${chapterNum}`);

      let headingAr = data.title_ar || data.title_en || `الباب ${pg}`;
      if (libId === 'tafsir_al_wasit') {
        const surahs = await getSurahTitleList();
        const found = surahs.find((s) => s.number === pg);
        if (found) headingAr = `${found.number}. ${found.name}`;
      }

      const paragraphs = (data.entries ?? [])
        .map((e) => (e.text_ar || e.text_en || '').replace(/\s+/g, ' ').trim())
        .filter((t) => t.length > 0);

      res.json({
        bookId: spec.appBookId,
        pageNumber: pg,
        volume: spec.authorAr,
        headings: [headingAr],
        paragraphs,
        footnotes: [],
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load chapter.';
      res.status(502).json({ error: msg });
    }
  });

  // ===========================================================================
  // 2C. VETTED ARCHIVE COMPARATIVE RELIGION BOOKS (Shaykh Ahmed Deedat)
  // ===========================================================================
  app.get('/api/archive-book/search', async (req, res) => {
    try {
      const id = String(req.query.book_id ?? '').trim();
      const q = String(req.query.q ?? '').trim();
      if (!VETTED_ARCHIVE_BOOKS[id] || q.length < 2) {
        res.json({ count: 0, hits: [] });
        return;
      }

      const bookData = await loadArchiveBookPages(id);
      const normQ = normalizeArabicForSearch(q);
      const tokens = tokenizeArabicSearch(q);
      const qLower = q.toLowerCase();
      const hits: Array<{ page: number; volume?: string; snippet: string }> = [];

      for (const p of bookData.pages) {
        const joined = p.paragraphs.join(' ');
        const normBody = normalizeArabicForSearch(joined);
        const lowerBody = joined.toLowerCase();
        const matched =
          normBody.includes(normQ) ||
          lowerBody.includes(qLower) ||
          (tokens.length > 0 && tokens.every((tk) => normBody.includes(tk)));
        if (!matched) continue;

        const matchIdx = Math.max(lowerBody.indexOf(qLower), normBody.indexOf(normQ), 0);
        const start = Math.max(0, matchIdx - 60);
        const snippet = joined.slice(start, start + 220).trim();
        hits.push({ page: p.pageNumber, volume: p.volume, snippet });
        if (hits.length >= 30) break;
      }

      res.json({ count: hits.length, hits });
    } catch {
      res.json({ count: 0, hits: [] });
    }
  });

  app.get('/api/archive-book/:id', async (req, res) => {
    try {
      const archiveId = String(req.params.id ?? '').trim();
      if (!VETTED_ARCHIVE_BOOKS[archiveId]) {
        res.status(404).json({ error: 'Archive book not found in vetted catalog.' });
        return;
      }
      const data = await loadArchiveBookPages(archiveId);
      res.json({
        id: data.id,
        name: data.name,
        totalPages: data.totalPages,
        headings: data.headings,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load archive book index.';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/archive-book/:id/:pg', async (req, res) => {
    try {
      const archiveId = String(req.params.id ?? '').trim();
      const pg = Number.parseInt(String(req.params.pg ?? ''), 10);
      const spec = VETTED_ARCHIVE_BOOKS[archiveId];
      if (!spec || Number.isNaN(pg) || pg < 1) {
        res.status(400).json({ error: 'Invalid archive page request.' });
        return;
      }
      const data = await loadArchiveBookPages(archiveId);
      const page = data.pages[pg - 1];
      if (!page) {
        res.status(404).json({ error: 'Archive page not found.' });
        return;
      }
      res.json({
        bookId: spec.appBookId,
        pageNumber: page.pageNumber,
        volume: page.volume,
        headings: page.headings,
        paragraphs: page.paragraphs,
        footnotes: [],
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load archive page.';
      res.status(502).json({ error: msg });
    }
  });

  // ===========================================================================
  // 2C. SHARED UNIFIED KNOWLEDGE SEARCH (Rafeeqy + Researcher Search Hub)
  // ===========================================================================
  async function runUnifiedKnowledgeSearch(q: string, maxHits: number) {
    const normQ = normalizeArabicForSearch(q);
    const tokens = tokenizeArabicSearch(q);
    const effectiveTokens =
      tokens.length > 0
        ? tokens
        : normQ.split(' ').filter((w) => w.length >= 2);

    const hits: Array<{
      bookId: string;
      bookTitle: string;
      author: string;
      sectionOrVolume?: string;
      pageNumber: number;
      title: string;
      snippet: string;
      sourceKind: 'bayan' | 'turath' | 'archive' | 'rushdy';
      score: number;
    }> = [];

    // 1. Search ALL 4 Bayan al-Islam volumes (1,290 vetted Al-Azhar studies)
    try {
      const volEntries = await Promise.all(
        Object.keys(BAYAN_VOLUMES).map(async (volId) => ({
          volId,
          data: await loadBayanVolumeArticles(volId),
        }))
      );

      const scoredBayan: Array<{
        volId: string;
        volTitle: string;
        item: BayanArticleListItem;
        score: number;
      }> = [];

      for (const { volId, data } of volEntries) {
        for (const item of data.articles) {
          const normTitle = normalizeArabicForSearch(item.titleAr);
          const normSec = normalizeArabicForSearch(item.sectionTitleAr);
          let score = 0;

          if (normQ.length >= 4 && normTitle.includes(normQ)) {
            score += 70;
          }
          for (const tok of effectiveTokens) {
            if (normTitle.includes(tok)) score += 18;
            if (normSec.includes(tok)) score += 7;
          }

          if (score >= 18) {
            scoredBayan.push({ volId, volTitle: data.titleAr, item, score });
          }
        }
      }

      scoredBayan.sort((a, b) => b.score - a.score);
      const topBayan = scoredBayan.slice(0, maxHits > 8 ? 6 : 3);

      const bayanExcerpts = await Promise.all(
        topBayan.map(async (match) => {
          try {
            const html = await fetchTextWithCache(
              `https://bayanelislam.net/Suspicion.aspx?id=${encodeURIComponent(match.item.articleId)}`,
              `bayan_art:${match.item.articleId}`
            );
            const parsed = parseBayanArticleHtml(html);
            const usableParas = parsed.paragraphs.filter(
              (p) => p.length > 25 && !/^مضمون الشبهة\s*:?\s*$/.test(p)
            );
            const snippet = usableParas.slice(0, 3).join('\n').slice(0, 560);
            return {
              bookId: match.volId,
              bookTitle: match.volTitle,
              author: 'علماء الأزهر — موسوعة بيان الإسلام',
              sectionOrVolume: match.item.sectionTitleAr,
              pageNumber: match.item.pageNumber,
              title: parsed.titleAr || match.item.titleAr,
              snippet: snippet || match.item.titleAr,
              sourceKind: 'bayan' as const,
              score: match.score,
            };
          } catch {
            return {
              bookId: match.volId,
              bookTitle: match.volTitle,
              author: 'علماء الأزهر — موسوعة بيان الإسلام',
              sectionOrVolume: match.item.sectionTitleAr,
              pageNumber: match.item.pageNumber,
              title: match.item.titleAr,
              snippet: match.item.titleAr,
              sourceKind: 'bayan' as const,
              score: match.score,
            };
          }
        })
      );

      hits.push(...bayanExcerpts);
    } catch {
      // Continue gracefully
    }

    // 2. Match Tantawi's Al-Tafsir al-Wasit (114 Surahs) by Surah name or Quranic topic keywords
    try {
      const surahs = await getSurahTitleList();
      const surahHits: Array<{ number: number; name: string; score: number }> = [];
      for (const s of surahs) {
        const normName = normalizeArabicForSearch(s.name).replace(/^سوره /, '');
        let sc = 0;
        if (normQ.includes(normName) && normName.length >= 3) sc += 65;
        for (const tok of effectiveTokens) {
          if (tok.length >= 3 && normName.includes(tok)) sc += 32;
        }
        if (sc >= 32) surahHits.push({ ...s, score: sc });
      }
      surahHits.sort((a, b) => b.score - a.score);
      if (surahHits.length > 0) {
        const topSurah = surahHits[0];
        const chUrl = `https://raw.githubusercontent.com/mohammed-2-5/islamic-library-data/master/data/books/tafseer/tafsir_al_wasit/chapters/${topSurah.number}.json`;
        const chData = await fetchJsonWithCache<{ entries?: Array<{ text_ar?: string }> }>(
          chUrl,
          `lib_book:tafsir_al_wasit:${topSurah.number}`
        );
        const excerpt = (chData.entries ?? [])
          .slice(0, 2)
          .map((e) => (e.text_ar ?? '').replace(/\s+/g, ' ').trim())
          .join('\n')
          .slice(0, 420);
        if (excerpt) {
          hits.push({
            bookId: 'lib-tafsir-wasit',
            bookTitle: 'التفسير الوسيط للقرآن الكريم',
            author: 'شيخ الأزهر د. محمد سيد طنطاوي',
            sectionOrVolume: `السورة ${topSurah.number}`,
            pageNumber: topSurah.number,
            title: `${topSurah.number}. ${topSurah.name}`,
            snippet: excerpt,
            sourceKind: 'turath',
            score: topSurah.score,
          });
        }
      }
    } catch {
      // Non-blocking
    }

    // 3. Search across all Vetted Turath Encyclopedias & Dar al-Ifta
    const searchTerms = effectiveTokens.slice(0, 4).join(' ') || q.slice(0, 60);
    try {
      const searchJson = await fetchJsonWithCache<{
        data?: Array<{ book_id?: number; meta?: string; snip?: string; text?: string }>;
      }>(
        `https://api.turath.io/search?q=${encodeURIComponent(searchTerms)}&ver=3`,
        `turath_rafeeqy:${searchTerms}`
      );

      const seenBooks = new Set<number>();
      const turathHits: typeof hits = [];

      for (const rawHit of searchJson.data ?? []) {
        const bid = rawHit.book_id;
        if (!bid || !VETTED_TURATH_BOOK_IDS.has(bid) || seenBooks.has(bid)) continue;
        seenBooks.add(bid);

        let meta: {
          page_id?: number;
          page?: number;
          vol?: string;
          book_name?: string;
          author_name?: string;
          headings?: string[];
        } = {};
        try {
          if (rawHit.meta) meta = JSON.parse(rawHit.meta);
        } catch {}

        const info = TURATH_BOOK_META[bid];
        const cleanSnip = decodeHtmlEntities(rawHit.snip ?? rawHit.text ?? '')
          .replace(/<[^>]+>/g, '')
          .replace(/_{3,}[\s\S]*$/, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 420);

        if (!cleanSnip) continue;
        const pg = meta.page_id ?? meta.page ?? 1;
        const headingTitle =
          (meta.headings && meta.headings[0]) ||
          `${info?.titleAr ?? meta.book_name ?? 'مرجع أزهري'} — ص ${meta.page ?? pg}`;

        turathHits.push({
          bookId: `turath-${bid}`,
          bookTitle: info?.titleAr ?? meta.book_name ?? '',
          author: info?.authorAr ?? meta.author_name ?? 'الأزهر الشريف',
          sectionOrVolume: meta.vol && meta.vol !== '1' ? `المجلد ${meta.vol}` : undefined,
          pageNumber: pg,
          title: headingTitle,
          snippet: cleanSnip,
          sourceKind: 'turath',
          score: 42,
        });
      }

      if (turathHits.length <= 2 && searchTerms.length >= 2) {
        const priorityBooks = [
          433, 432, 38726, 12728, 9246, 6364, 12725, 22721, 6546, 22397, 12002, 7565, 224, 7252, 2910, 1791, 17361, 11075, 38189, 23668, 1074, 1820, 10903, 146418, 1414,
        ];
        const targeted = await Promise.allSettled(
          priorityBooks
            .filter((bid) => !seenBooks.has(bid))
            .slice(0, 3)
            .map(async (bid) => {
              const d = await fetchJsonWithCache<{
                data?: Array<{ meta?: string; snip?: string; text?: string }>;
              }>(
                `https://api.turath.io/search?q=${encodeURIComponent(searchTerms)}&book_id=${bid}&ver=3`,
                `turath_search:${bid}:${searchTerms}`
              );
              const first = d.data?.[0];
              if (!first) return null;
              let meta: { page_id?: number; page?: number; vol?: string; headings?: string[] } = {};
              try {
                if (first.meta) meta = JSON.parse(first.meta);
              } catch {}
              const info = TURATH_BOOK_META[bid];
              const cleanSnip = decodeHtmlEntities(first.snip ?? first.text ?? '')
                .replace(/<[^>]+>/g, '')
                .replace(/_{3,}[\s\S]*$/, '')
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 420);
              if (!cleanSnip) return null;
              const pg = meta.page_id ?? meta.page ?? 1;
              return {
                bookId: `turath-${bid}`,
                bookTitle: info?.titleAr ?? '',
                author: info?.authorAr ?? 'الأزهر الشريف',
                sectionOrVolume: meta.vol && meta.vol !== '1' ? `المجلد ${meta.vol}` : undefined,
                pageNumber: pg,
                title: (meta.headings && meta.headings[0]) || `${info?.titleAr} — ص ${meta.page ?? pg}`,
                snippet: cleanSnip,
                sourceKind: 'turath' as const,
                score: 36,
              };
            })
        );

        for (const resItem of targeted) {
          if (resItem.status === 'fulfilled' && resItem.value) {
            turathHits.push(resItem.value);
          }
        }
      }

      hits.push(...turathHits.slice(0, maxHits > 8 ? 10 : 4));
    } catch {
      // Fallback smoothly
    }

    // 4. Search Shaykh Ahmed Deedat, Shaykh Muhammad al-Ghazali & Dr. Maurice Bucaille Archive volumes
    try {
      const comparativeIntent =
        /ديدات|مناظر|حوار|ملحد|الحاد|إلحاد|شبه|التثليث|الصلب|الفداء|انجيل|إنجيل|توراه|توراة|الكتاب المقدس|عيسي|عيسى|المسيح|فارقليط|بشاره|بشارة|صلب|قساوسه|تنصير|نصران|بوكاي|العلم|الكون|عقيد|توحيد|الغزالي|سؤال وجواب|يهود|تثنية|فاران|قيدار|إشعيا|يونان|جثسيماني|سواجارت|شروش|bible|deedat|debate|dialogue|atheis|bucaille|trinity|crucifix|gospel|christ|paraclete|science|embryology|creed|swaggart|shorrosh|jonah/i.test(
          q
        );
      if (comparativeIntent) {
        const archivePriorityScores: Array<{ id: string; priority: number }> = [
          {
            id: 'deedat-crucifixion',
            priority: /صلب|فداء|صليب|يونان|جثسيماني|crucif|atone|jonah/i.test(q) ? 100 : 10,
          },
          {
            id: 'deedat-bible-muhammad',
            priority: /بشار|فارقليط|تثني|فاران|قيدار|إشعيا|اشعيا|محمد.*الكتاب|paraclete|deuteron|kedar|paran|isaiah/i.test(q) ? 100 : 12,
          },
          {
            id: 'deedat-bible-word',
            priority: /هل الكتاب المقدس|كلمة الله|تحريف|عهد قديم|عهد جديد|god.?s word|textual/i.test(q) ? 98 : 14,
          },
          {
            id: 'deedat-is-jesus-god',
            priority: /هل المسيح هو الله|تثليث|ألوهية|اقانيم|أقانيم|ثلاثة|trinity|jesus god|divinity/i.test(q) ? 96 : 11,
          },
          {
            id: 'deedat-christ-islam',
            priority: /المسيح في الإسلام|عيسى|مريم|christ in islam|virgin mary/i.test(q) ? 95 : 15,
          },
          {
            id: 'deedat-debates',
            priority: /سواجارت|شروش|مناظر|swaggart|shorrosh|debate/i.test(q) ? 94 : 13,
          },
          {
            id: 'deedat-allah-religions',
            priority: /يهود|الله في اليهودية|judaism/i.test(q) ? 92 : 9,
          },
          {
            id: 'deedat-miracle-quran',
            priority: /معجزة المعجزات|إعجاز|miracle of miracles/i.test(q) ? 91 : 16,
          },
          {
            id: 'ghazali-aqeedah-muslim',
            priority: /غزالي|عقيد|توحيد|قدر|نبو|بعث|إيمان|ملائك|creed|aqeedah/i.test(q) ? 97 : 18,
          },
          {
            id: 'bucaille-science',
            priority: /بوكاي|علم|كون|جنين|فلك|فرعون|ملك|bucaille|science|embryology|pharaoh/i.test(q) ? 97 : 17,
          },
          {
            id: 'deedat-choice',
            priority: 25,
          },
          {
            id: 'deedat-en-collected',
            priority: /[a-z]{4,}/i.test(q) ? 95 : 8,
          },
        ];

        const selectedArchiveIds = archivePriorityScores
          .sort((a, b) => b.priority - a.priority)
          .slice(0, maxHits > 8 ? 6 : 4)
          .map((x) => x.id);

        const deedatResults = await Promise.allSettled(
          selectedArchiveIds.map(async (aid) => {
            const spec = VETTED_ARCHIVE_BOOKS[aid];
            if (!spec) return null;
            const bookData = await loadArchiveBookPages(aid);
            for (const p of bookData.pages) {
              const joined = p.paragraphs.join(' ');
              const normBody = normalizeArabicForSearch(joined);
              const lowerBody = joined.toLowerCase();
              const matchedToks = effectiveTokens.filter(
                (tk) => normBody.includes(tk) || lowerBody.includes(tk)
              );
              if (
                normBody.includes(normQ) ||
                lowerBody.includes(q.toLowerCase()) ||
                matchedToks.length >= Math.min(2, Math.max(1, effectiveTokens.length))
              ) {
                return {
                  bookId: spec.appBookId,
                  bookTitle: spec.titleAr,
                  author: spec.authorAr,
                  sectionOrVolume: p.volume,
                  pageNumber: p.pageNumber,
                  title: p.headings[0] ?? spec.titleAr,
                  snippet: joined.slice(0, 420).trim(),
                  sourceKind: 'archive' as const,
                  score: normBody.includes(normQ) ? 55 : 44,
                };
              }
            }
            return null;
          })
        );
        for (const dr of deedatResults) {
          if (dr.status === 'fulfilled' && dr.value) {
            hits.push(dr.value);
          }
        }
      }
    } catch {
      // Non-blocking
    }

    // 5. Search Curated Moderate Al-Azhar Articles (Dr. Abdullah Rushdy)
    try {
      const rushdyData = await loadRushdyBookCatalog();
      const rushdyIntentBoost =
        /عبد\s*الله\s*رشدي|رشدي|اشاعر|اشعري|أشاعر|تصوف|صوف|مواريث|فتوحات|قادياني|حدود|rushdy|ashari/i.test(
          q
        )
          ? 24
          : 0;
      const rushdyMatches: typeof hits = [];

      for (const page of rushdyData.pages) {
        const headingText = page.headings[0] ?? '';
        const bodyText = page.paragraphs.join(' ');
        const normHeading = normalizeArabicForSearch(headingText);
        const normBody = normalizeArabicForSearch(bodyText);
        let sc = rushdyIntentBoost;
        if (normQ.length >= 4 && (normHeading.includes(normQ) || normBody.includes(normQ))) {
          sc += 48;
        }
        for (const tok of effectiveTokens) {
          if (normHeading.includes(tok)) sc += 16;
          if (normBody.includes(tok)) sc += 7;
        }
        if (sc >= 24) {
          rushdyMatches.push({
            bookId: 'rushdy-scholarly-library',
            bookTitle: rushdyData.name,
            author: 'د. عبد الله رشدي — باحث وأستاذ بكلية الشريعة بالأزهر',
            sectionOrVolume: page.volume,
            pageNumber: page.pageNumber,
            title: headingText,
            snippet: bodyText.slice(0, 420).trim(),
            sourceKind: 'rushdy',
            score: sc,
          });
        }
      }

      rushdyMatches.sort((a, b) => b.score - a.score);
      hits.push(...rushdyMatches.slice(0, maxHits > 8 ? 4 : 2));
    } catch {
      // Non-blocking
    }

    hits.sort((a, b) => b.score - a.score);
    return hits.slice(0, maxHits).map(({ score: _s, ...rest }) => rest);
  }

  app.get('/api/rafeeqy/knowledge', async (req, res) => {
    try {
      const q = String(req.query.q ?? '').trim();
      if (q.length < 2) {
        res.json({ hits: [] });
        return;
      }
      const hits = await runUnifiedKnowledgeSearch(q, 6);
      res.json({ hits });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to search knowledge base.';
      res.status(500).json({ error: msg, hits: [] });
    }
  });

  app.get('/api/encyclopedias/unified-search', async (req, res) => {
    try {
      const q = String(req.query.q ?? '').trim();
      if (q.length < 2) {
        res.json({ hits: [] });
        return;
      }
      const hits = await runUnifiedKnowledgeSearch(q, 16);
      res.json({ hits });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to search all encyclopedias.';
      res.status(500).json({ error: msg, hits: [] });
    }
  });

  // ===========================================================================
  // 3. Classical Sunni Heritage Library & Itqan Hadith Concordance
  // ===========================================================================
  app.get('/api/encyclopedias/search-all', async (req, res) => {
    try {
      const q = String(req.query.q ?? '').trim().toLowerCase();
      if (!q) {
        res.json({ query: '', books: [] });
        return;
      }

      const catalog = await loadVettedLibraryCatalog();
      const books = catalog.books
        .filter(
          (b) => b.id.toLowerCase().includes(q) || b.category.toLowerCase().includes(q)
        )
        .slice(0, 12);

      res.json({ query: q, books });
    } catch {
      res.json({ query: '', books: [] });
    }
  });

  app.get('/api/encyclopedias/library', async (req, res) => {
    try {
      const category = String(req.query.category ?? '').trim();
      const book = String(req.query.book ?? '').trim();
      const chapter = String(req.query.chapter ?? '').trim();

      if (category && book && chapter) {
        if (
          !/^[a-z0-9_-]+$/i.test(category) ||
          !/^[a-z0-9_-]+$/i.test(book) ||
          !/^\d+$/.test(chapter) ||
          !VETTED_CLASSICAL_BOOKS.has(book)
        ) {
          res.status(400).json({ error: 'This book is not in the vetted classical list.' });
          return;
        }
        const chapterUrl = `https://raw.githubusercontent.com/mohammed-2-5/islamic-library-data/master/data/books/${category}/${book}/chapters/${chapter}.json`;
        const chapterData = await fetchJsonWithCache<Record<string, unknown>>(
          chapterUrl,
          `lib_ch:${category}:${book}:${chapter}`
        );
        res.json(chapterData);
        return;
      }

      const catalog = await loadVettedLibraryCatalog();
      const filteredBooks = category
        ? catalog.books.filter((b) => b.category === category)
        : catalog.books;

      res.json({
        categories: catalog.categories,
        totalBooks: catalog.books.length,
        books: filteredBooks,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to load classical library right now.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/encyclopedias/itqan', async (req, res) => {
    try {
      const root = String(req.query.root ?? '').trim();
      const [booksRes, bukhariRes] = await Promise.allSettled([
        fetchJsonWithCache<Record<string, unknown>>(
          'https://raw.githubusercontent.com/R3GENESI5/Itqan/master/app/data/books.json',
          'itqan_books'
        ),
        fetchJsonWithCache<{ hadiths?: Array<Record<string, unknown>> }>(
          'https://raw.githubusercontent.com/ahmedeltaher/Hadith-AI/main/hadith-rag/data/sahih_bukhari_sample.json',
          'hadith_ai_bukhari'
        ),
      ]);

      let rootMatch: Record<string, unknown> | null = null;
      let rootNotFound = false;
      if (root) {
        const rootUrl = `https://raw.githubusercontent.com/R3GENESI5/Itqan/master/app/data/bridge_ids/${encodeURIComponent(
          root
        )}.json`;
        try {
          rootMatch = await fetchJsonWithCache<Record<string, unknown>>(
            rootUrl,
            `itqan_root:${root}`
          );
        } catch {
          rootMatch = null;
          rootNotFound = true;
        }
      }

      res.json({
        books: booksRes.status === 'fulfilled' ? booksRes.value : {},
        bukhariHadiths:
          bukhariRes.status === 'fulfilled' ? bukhariRes.value.hadiths ?? [] : [],
        root,
        rootMatch,
        rootNotFound,
        sampleRoots: ['أله', 'رحم', 'علم', 'صبر', 'عدل', 'صدق', 'حكم', 'أمن', 'هدي', 'شكر'],
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to load Hadith concordance.';
      res.status(502).json({ error: message });
    }
  });

  // ===========================================================================
  // 4. NEURAL MULTILINGUAL TTS, MUHAMMAD JIBRIL QURAN AUDIO & RUSHDY LIBRARY
  // ===========================================================================
  app.get('/api/tts', async (req, res) => {
    try {
      const lang = normalizeTtsLang(String(req.query.lang ?? 'ar'));
      const text = String(req.query.text ?? '').trim();
      if (!text) {
        res.status(400).json({ error: 'Text parameter is required.' });
        return;
      }
      const audioBuf = await synthesizeNeuralTts(text, lang);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(audioBuf);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to generate speech.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const body = (req.body ?? {}) as { lang?: unknown; text?: unknown };
      const lang = normalizeTtsLang(String(body.lang ?? 'ar'));
      const text = String(body.text ?? '').trim();
      if (!text) {
        res.status(400).json({ error: 'Text field is required.' });
        return;
      }
      const audioBuf = await synthesizeNeuralTts(text, lang);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(audioBuf);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to generate speech.';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/quran-audio', async (req, res) => {
    try {
      const q = String(req.query.q ?? '').trim();
      if (!q || q.length < 6) {
        res.json({ matched: false, ayahs: [] });
        return;
      }
      const index = await getQuranIndex();
      const matched = matchQuranAyahsFromIndex(index, q);
      if (matched.length === 0) {
        res.json({ matched: false, ayahs: [] });
        return;
      }
      res.json({
        matched: true,
        surahNumber: matched[0].surahNumber,
        surahName: matched[0].surahName,
        ayahs: matched.map((a) => ({
          numberInSurah: a.numberInSurah,
          globalNumber: a.globalNumber,
          text: a.text,
          audioUrl: `/api/quran-stream/${a.globalNumber}`,
        })),
      });
    } catch {
      res.json({ matched: false, ayahs: [] });
    }
  });

  app.get('/api/quran-stream/:globalAyah', async (req, res) => {
    try {
      const globalNum = Number.parseInt(String(req.params.globalAyah ?? ''), 10);
      if (Number.isNaN(globalNum) || globalNum < 1 || globalNum > 6236) {
        res.status(400).json({ error: 'Invalid Quran ayah number.' });
        return;
      }

      const cached = quranAudioLruCache.get(globalNum);
      if (cached) {
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=604800');
        res.send(cached);
        return;
      }

      const candidates: string[] = [
        `https://cdn.islamic.network/quran/audio/128/ar.muhammadjibreel/${globalNum}.mp3`,
      ];

      try {
        const index = await getQuranIndex();
        const found = index.find((a) => a.globalNumber === globalNum);
        if (found) {
          const sss = String(found.surahNumber).padStart(3, '0');
          const aaa = String(found.numberInSurah).padStart(3, '0');
          candidates.push(`https://everyayah.com/data/Muhammad_Jibreel_128kbps/${sss}${aaa}.mp3`);
        }
      } catch {
        // Primary URL remains ready
      }

      let audioBuf: Buffer | null = null;
      for (const url of candidates) {
        try {
          const upstream = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0 al-zahid-encyclopedia/2.0' },
            signal: AbortSignal.timeout(10000),
          });
          if (!upstream.ok) continue;
          const ab = await upstream.arrayBuffer();
          if (ab.byteLength > 500) {
            audioBuf = Buffer.from(ab);
            break;
          }
        } catch {
          // Try next fallback
        }
      }

      if (!audioBuf) {
        res.status(502).json({ error: 'Unable to stream Quran recitation right now.' });
        return;
      }

      setLruBuffer(quranAudioLruCache, globalNum, audioBuf, 300);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.send(audioBuf);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to stream Quran audio.';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/rushdy-book/:id', async (req, res) => {
    try {
      const id = String(req.params.id ?? '').trim();
      if (id !== 'rushdy-articles' && id !== 'rushdy-scholarly-library') {
        res.status(404).json({ error: 'Scholarly article collection not found.' });
        return;
      }
      const catalog = await loadRushdyBookCatalog();
      res.json({
        id: catalog.id,
        name: catalog.name,
        totalPages: catalog.totalPages,
        headings: catalog.headings,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load articles index.';
      res.status(502).json({ error: msg });
    }
  });

  app.get('/api/rushdy-book/:id/:pg', async (req, res) => {
    try {
      const id = String(req.params.id ?? '').trim();
      const pg = Number.parseInt(String(req.params.pg ?? ''), 10);
      if ((id !== 'rushdy-articles' && id !== 'rushdy-scholarly-library') || Number.isNaN(pg) || pg < 1) {
        res.status(400).json({ error: 'Invalid article page request.' });
        return;
      }
      const catalog = await loadRushdyBookCatalog();
      const page = catalog.pages[pg - 1];
      if (!page) {
        res.status(404).json({ error: 'Article page not found.' });
        return;
      }
      res.json({
        bookId: 'rushdy-scholarly-library',
        pageNumber: page.pageNumber,
        volume: page.volume,
        headings: page.headings,
        paragraphs: page.paragraphs,
        footnotes: [],
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to load scholarly article.';
      res.status(502).json({ error: msg });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Al-Zahid server listening on http://0.0.0.0:${PORT}`);
    void probeEdgeTtsAvailability();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
