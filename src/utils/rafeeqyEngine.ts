import { loadAllQuestionsBundle } from '../data';
import {
  AZHAR_BOOKS,
  AZHAR_ENCYCLOPEDIAS,
  DEBATE_ENCYCLOPEDIA_IDS,
  getAzharBookById,
} from '../data/azharEncyclopedias';
import {
  CERTAINTY_PATH_STEPS,
  SCHOLARLY_GLOSSARY,
} from '../data/certaintyAndGlossary';
import { UI_TRANSLATIONS } from '../data/locales';
import {
  CALM_DIALOGUE_GUIDES,
  CERTAINTY_QUIZ_QUESTIONS,
} from '../data/quizAndDialogue';
import {
  SCHOLAR_TABS,
  VISUAL_DEBATE_EPISODES,
  type VisualDebateEpisode,
} from '../data/visualDebates';
import { YOUTH_CASE_STUDIES } from '../data/youthCases';
import type {
  AcademyRecommendation,
  AzharChatTurnResponse,
  AzharScholarlyResponse,
  CategoryId,
  ChatMessage,
  DoubtEntry,
  EncyclopediaKnowledgeHit,
  LanguageCode,
} from '../types/encyclopedia';

// Normalize Arabic / Urdu / Latin (French, German, Turkish, Spanish, Dutch, Indonesian) text for resilient fuzzy + dialect matching
function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\u0131/g, 'i')
    // Remove Arabic diacritics & tatweel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    // Normalize Arabic & Urdu letter variants
    .replace(/\u06cc/g, 'ي')
    .replace(/\u06a9/g, 'ك')
    .replace(/[\u06c1\u06be]/g, 'ه')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    // Strip punctuation
    .replace(/[؟?!.,،؛:"«»()[\]{}<>'"/\\\-_–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text: string): string[] {
  const stopWords = new Set([
    'في', 'من', 'على', 'الى', 'عن', 'مع', 'هل', 'ما', 'ماذا', 'لماذا', 'كيف', 'ليه', 'ازاي',
    'ايه', 'اللي', 'ده', 'دي', 'هو', 'هي', 'ان', 'أن', 'او', 'أو', 'كل', 'ولا', 'مش', 'عشان',
    'لو', 'يا', 'بن', 'اليوم', 'امس', 'غدا', 'حاجة', 'شيء', 'سؤال', 'موضوع', 'كلام', 'ممكن', 'عايز', 'اريد',
    'واحد', 'صاحبي', 'سمعت', 'بيقول', 'ناس', 'بتقول', 'تقول', 'حكم', 'صحيح', 'معني', 'تفسير', 'قول', 'لي',
    'the', 'is', 'are', 'why', 'how', 'what', 'who', 'in', 'of', 'and', 'to', 'today', 'question', 'about',
    'for', 'with', 'do', 'does', 'can', 'tell', 'me', 'please', 'le', 'la', 'les', 'de', 'des', 'et', 'est',
    'pourquoi', 'comment', 'que', 'qui', 'der', 'die', 'das', 'und', 'ist', 'wie', 'warum',
    'het', 'een', 'van', 'waarom', 'hoe', 'bir', 've', 'ile', 'neden', 'nasil', 'apa', 'yang',
    'dan', 'el', 'los', 'las', 'por', 'como',
  ]);

  return normalizeText(text)
    .split(' ')
    .filter((w) => w.length >= 2 && !stopWords.has(w))
    .map((w) => {
      // Light Arabic prefix stripping for better stem overlap (preserve 'الله' / 'الذي' / 'التي')
      if (/^[\u0600-\u06FF]+$/.test(w) && w !== 'الله' && w !== 'الذي' && w !== 'التي') {
        if (w.length >= 4 && w.startsWith('ال')) return w.slice(2);
        if (
          w.length >= 5 &&
          (w.startsWith('وال') ||
            w.startsWith('بال') ||
            w.startsWith('كال') ||
            w.startsWith('فال') ||
            w.startsWith('لل'))
        ) {
          return w.startsWith('لل') ? w.slice(2) : w.slice(3);
        }
      }
      return w;
    });
}

// Detect query language across all 9 supported languages
export function detectQueryLanguage(text: string, fallback: LanguageCode): LanguageCode {
  const trimmed = text.trim();
  if (!trimmed) return fallback;

  // Urdu-specific Arabic script letters
  if (/[\u0679\u067E\u0686\u0688\u0691\u0698\u06AF\u06BA\u06BE\u06C1\u06D2]/.test(trimmed)) {
    return 'ur';
  }
  // Arabic script
  if (/[\u0600-\u06FF]/.test(trimmed)) {
    return 'ar';
  }

  const lower = trimmed.toLowerCase();
  if (/[ğşıİ]|\b(neden|nasil|nasıl|nedir|kuran|hadis|kadin|kadın|evrim|kader|özgür)\b/i.test(lower)) {
    return 'tr';
  }
  if (/[¿¡ñ]|\b(por qué|porque|cómo|qué|dios|corán|mujer|mujeres|profeta|esclavitud|herencia)\b/i.test(lower)) {
    return 'es';
  }
  if (/[äöüß]|\b(warum|wieso|welche|gott|koran|frau|frauen|schöpfung)\b/i.test(lower)) {
    return 'de';
  }
  if (/[àâèêëîïôùûüÿœ]|\b(pourquoi|comment|est-ce|quand|dieu|coran|femme|femmes|prophète|hérite|esclavage)\b/i.test(lower)) {
    return 'fr';
  }
  if (/\b(waarom|wanneer|welke|vrouw|vrouwen|profeet|slavernij|koran|evolutie)\b/i.test(lower)) {
    return 'nl';
  }
  if (/\b(mengapa|kenapa|bagaimana|apakah|perempuan|wanita|nabi|allah|tuhan|boleh)\b/i.test(lower)) {
    return 'id';
  }
  if (/[a-z]/i.test(lower)) {
    return fallback === 'ar' || fallback === 'ur' ? 'en' : fallback;
  }
  return fallback;
}

// Semantic synonym & colloquial Egyptian/multilingual phrase patterns mapped to exact entry IDs
const CONCEPT_PATTERNS: Record<string, string[]> = {
  'existential-01': ['معضله الشر', 'الشر والالم', 'خلق الشر', 'لماذا خلق الله الشر', 'لو ربنا رحيم ليه في شر', 'صاحبي بيسال لو ربنا رحيم', 'لو حد سالني ليه ربنا سايب الظلم', 'اطفال بتموت', 'اطفال غزه والحروب', 'ظلم وكوارث', 'ربنا سايب', 'امراض وحروب', 'problem of evil', 'allow evil', 'god allow evil', 'allow suffering', 'evil and suffering', 'suffering', 'pourquoi le mal', 'si dieu est bon', 'warum leid', 'kötülük sorunu', 'kotuluge izin veriyor', 'tanri neden kotuluge', 'mengapa tuhan membiarkan kejahatan', 'por que existe el mal', 'probleem van het kwaad'],
  'existential-02': ['قضاء وقدر', 'مسير', 'مخير', 'حريه الاراده', 'مكتوب عليا', 'اتحاسب', 'ربنا كاتبلي', 'مدام كل حاجه مكتوبه ليه نتحاسب', 'انا مجبور ولا مخير', 'مادام ربنا عارف مصيري', 'predestination', 'free will', 'destin et libre arbitre', 'schicksal und freier wille', 'kader', 'özgür irade', 'libre arbitre', 'takdir', 'destino y libre albedrio'],
  'existential-03': ['مصير غير المسلمين', 'اهل الفتره', 'مخترع', 'عالم مش مسلم', 'دخول النار', 'عمل خير', 'العلماء والمخترعين هيدخلوا النار', 'non muslims', 'salvation', 'people of the interval', 'destin des non musulmans'],
  'existential-04': ['من خلق الله', 'مين خلق ربنا', 'مين اللي خلق ربنا', 'واحد ملحد قالي من خلق الله', 'لو كل حاجه ليها صانع مين صنع الله', 'انفجار عظيم', 'بدايه الكون', 'تسلسل', 'صدفه', 'الكون جه بالصدفه', 'الحاد', 'who created god', 'big bang', 'urknall', 'atheism', 'qui a cree dieu', 'wer hat gott erschaffen', 'wie heeft god geschapen', 'tanriyi kim yaratti', 'siapa yang menciptakan tuhan', 'quien creo a dios'],
  'existential-05': ['غني عن العالمين', 'محتاج لعبادتنا', 'لازمه الصلاه', 'لماذا خلقنا', 'ليه نصلي', 'ربنا محتاج صلاتنا في ايه', 'why worship', 'need worship', 'pourquoi adorer dieu'],
  'existential-06': ['ابديه العذاب', 'عذاب ابدي', 'ذنب محدود', 'خلود في النار', 'عذاب جهنم', 'ازاي ذنب سنين يتحاسب بعذاب ابدي', 'eternal hell', 'eternal punishment', 'chatiment eternel', 'ewige holle'],
  'existential-07': ['تعدد الاديان', 'الاف الاديان', 'اي دين صح', 'لماذا الاسلام', 'اشمعنى الاسلام صح', 'اتولدت لقيت نفسي مسلم', 'اي دين حق', 'many religions', 'true religion', 'pourquoi l islam', 'warum der islam', 'neden islam', 'mengapa islam'],
  'existential-08': ['غياب المعجزات', 'معجزات اليوم', 'عصا موسى', 'معجزه نشوفها', 'ليه مفيش معجزات', 'ليه ربنا ميوريناش معجزه دلوقتي', 'miracles today', 'physical miracles'],
  'existential-09': ['الالحاد الجديد', 'العلمويه', 'الحس والمختبر', 'لا اؤمن بغير الماده', 'دوكنز', 'هيتشنز', 'العلم اثبت كل حاجه', 'new atheism', 'scientism', 'dawkins', 'empirical only'],
  'existential-10': ['معنى الحياه', 'العدميه', 'عبثيه الحياه', 'ليه عايشين', 'فلسفه العدم', 'ايه لازمه الحياه', 'meaning of life', 'nihilism', 'purpose of existence', 'sens de la vie', 'sinn des lebens'],
  'existential-11': ['الربوبيه', 'لادينيه', 'اؤمن بالله بلا دين', 'انا بؤمن بوجود اله بس مش مقتنع بالاديان', 'اؤمن بالخالق دون اديان', 'ليه نحتاج انبياء', 'ليه ربنا بعت رسل', 'بلا نبي', 'deism', 'deist', 'believe in god no religion', 'god without prophets', 'deisme'],
  'existential-12': ['اللاادريه', 'مش عارف', 'شاك', 'متشكك', 'لا اعلم', 'بحث صادق', 'ربنا يعاقب الشاك', 'خايف من الشكوك', 'agnosticism', 'agnostic', 'sincere doubt', 'searching for truth', 'agnosticisme'],
  'existential-13': ['اصل الدين النفسي', 'الخوف من الموت', 'اختراع بشري', 'افيون الشعوب', 'فرويد', 'احتياج نفسي', 'الدين اختراع للسيطره', 'psychological origin of religion', 'fear of death', 'invented religion', 'freud'],
  'existential-14': ['حجر ثقيل لا يرفعه', 'مغالطه القدره', 'قدره الله المطلقه', 'دائره مربعه', 'يخلق صخره', 'هل يقدر ربنا يخلق صخره تقيله', 'omnipotence paradox', 'heavy stone god cannot lift', 'square circle'],
  'existential-15': ['الاخلاق بدون اله', 'ملحد اخلاقي', 'اخلاق الالحاد', 'انسان كويس من غير دين', 'الملحد ممكن يبقى اخلاقه احسن', 'محتاج دين عشان ابقى كويس ليه', 'مرجعيه اخلاقيه', 'ethics without god', 'morality without religion', 'good without god', 'morale sans religion', 'ethik ohne gott'],
  'existential-16': ['اله الفجوات', 'العلم سيلغي الدين', 'العلم ضد الدين', 'كل ما العلم يتقدم', 'الدين والعلم بيتعارضوا', 'god of the gaps', 'science replace god', 'science disproves god', 'science et religion'],
  'existential-17': ['النبوه والوحي', 'رسول بشر', 'ليه الرسل مش ملائكه', 'حديث النفس', 'دليل النبوه', 'ليه ربنا مختارش ملك رسول', 'prophethood', 'why human messenger', 'revelation vs inspiration'],
  'existential-18': ['البعث الجسدي', 'الجنه الحسية', 'عوده الاجساد', 'عظام رميم', 'تراب', 'نعيم الجنه مادي', 'ازاي نرجع تاني بعد ما نبقى تراب', 'bodily resurrection', 'physical paradise', 'decayed bones'],
  'existential-19': ['خلق ابليس', 'ليه ربنا خلق الشيطان', 'وسوسه ابليس', 'غوايه الشيطان', 'creation of satan', 'why create iblis', 'devil temptation'],
  'existential-20': ['العلماء الغربيون', 'جائزه نوبل', 'ليه العلماء مش مسلمين', 'علماء الفيزياء ملاحده', 'western scientists not muslim', 'nobel prize muslims', 'scientists atheism'],
  'existential-21': ['التثليث', 'اقانيم', 'ثلاثه في واحد', 'الله واحد ام ثلاثه', 'التوحيد الخالص', 'تعدد الاقانيم', 'trinity', 'three in one', 'divine persons', 'nicene', 'is god one or three', 'tawhid vs trinity', 'trinite', 'dreieinigkeit', 'drie-eenheid', 'teslis', 'trinitas', 'trinidad'],
  'existential-22': ['موريس بوكاي', 'مقارنه الكتب السماويه', 'معجزه المعجزات', 'ملك وفرعون', 'الكتاب المقدس والعلم', 'maurice bucaille', 'compare scriptures science', 'miracle of miracles', 'king and pharaoh', 'bible and science'],
  'youth-01': ['فتور العباده', 'بصلي ومش حاسس بحاجه', 'قلبي ميت ومش حاسس بالصلاه', 'بصلي بالعافيه ومفيش خشوع', 'خايف اكون منافق', 'مبقتش احس بحلاوه القران', 'قسوه القلب', 'ضعف الايمان', 'هل انا منافق', 'حنظله', 'مش خاشع', 'spiritual slump', 'dry prayer', 'no khushu', 'weak faith', 'feeling hypocrite'],
  'youth-02': ['تاخر الدعاء', 'بدعي وربنا مبيستجيبش', 'بدعي بقالي سنين ومفيش حاجه بتتحقق', 'ليه دعائي مش بيتحقق', 'غير المسلمين اغنياء', 'دعيت كتير ومفيش استجابه', 'اشمعنى الظالمين مبسوطين', 'delayed dua', 'unanswered prayer', 'why dua not answered'],
  'youth-03': ['الوسواس القهري', 'وساوس الكفر', 'افكار وحشه غصب عني', 'بيجيلي افكار وحشه غصب عني وانا بصلي', 'خايف اكون كفرت بسبب الافكار دي', 'بعيد الوضوء والصلاه كتير', 'وسواس في الذات الالهيه', 'شتائم في بالي', 'religious ocd', 'waswas', 'intrusive thoughts', 'blasphemous thoughts'],
  'youth-04': ['جدوى الشعائر', 'الايمان في القلب', 'ليه نصلي خمس مرات', 'الدين اخلاق مش صلاه', 'ربنا قلب', 'المهم القلب نضيف مش الصلاه', 'value of rituals', 'faith in heart', 'why pray 5 times', 'good person without prayer'],
  'youth-05': ['تكرار الذنب', 'الانتكاس', 'بتوب وارجع تاني', 'كل ما اتوب ارجع تاني لنفس الذنب', 'حاسس ان ربنا مش هيقبلني تاني', 'ربنا مش هيغفرلي', 'يئست من التوبه', 'ذنب متكرر', 'repeated sin', 'relapse', 'repent and sin again', 'despair forgiveness'],
  'youth-06': ['تناقض المتدينين', 'كرهت الدين بسبب الناس', 'شيوخ قاسيين', 'نفاق المتدينين', 'معامله سيئه من متدين', 'religious hypocrisy', 'hurt by religious people', 'bad muslims'],
  'youth-07': ['الحريه الشخصيه', 'ليه كل حاجه حرام', 'قيود الدين', 'مقيدين', 'حلال وحرام', 'الدين بيقيد حريتنا ليه', 'personal freedom', 'too many haram rules', 'religious restrictions'],
  'youth-08': ['مقاطع التشكيك', 'ريلز وتيك توك', 'شوفت ريلز شككني في ديني', 'فيديوهات التيك توك فيها شبهات', 'اتلخبطت من كلام الملاحده على السوشيال', 'شبهه في 30 ثانيه', 'فيديوهات الحاد', 'المحتوى الرقمي', 'viral doubt clips', 'short videos', 'tiktok doubts'],
  'science-01': ['تطور', 'داروين', 'قرد', 'الانسان اصله قرد', 'نظريه التطور بتلغي خلق ادم', 'سلف مشترك', 'خلق ادم', 'طين', 'الشمبانزي', 'evolution', 'darwin', 'evrim', 'evolutie', 'evolucion'],
  'science-02': ['جريان الشمس', 'يمسك السماء', 'فلك', 'مركزيه الارض', 'توسع الكون', 'غروب الشمس', 'عين حمئه', 'sun orbit', 'astronomy', 'earth center'],
  'science-03': ['جنين', 'صلب وترائب', 'مضغه', 'عظاما', 'جالينوس', 'embryology', 'embryo', 'backbone and ribs'],
  'science-04': ['طوفان نوح', 'ياجوج وماجوج', 'سد ذي القرنين', 'سفينه نوح', 'اقمار صناعيه', 'noah flood', 'gog magog'],
  'science-05': ['عمر الارض', 'مليارات السنين', 'ستة ايام', 'جيولوجيا', 'age of earth', 'geology'],
  'science-06': ['الضبط الدقيق', 'ثوابت الكون', 'الاكوان المتعدده', 'تصميم ذكي', 'الجاذبيه', 'fine tuning', 'multiverse', 'cosmic constants'],
  'science-07': ['الذكاء الاصطناعي', 'الروبوتات', 'الروح والوعي', 'استبدال الانسان', 'اخلاقيات الذكاء', 'artificial intelligence', 'ai consciousness', 'robotics soul'],
  'science-08': ['الفراغ الكمي', 'الكون من لا شيء', 'لورانس كراوس', 'ستيفن هوكنج', 'فيزياء الكم', 'عدم كمي', 'quantum vacuum', 'universe from nothing', 'krauss', 'hawking'],
  'science-09': ['الهندسه الوراثيه', 'الاستنساخ', 'تعديل الجينات', 'تغيير خلق الله', 'كريسبر', 'امراض وراثيه', 'genetic engineering', 'cloning', 'gene editing', 'crispr'],
  'science-10': ['ما بعد الانسانيه', 'الخلود الرقمي', 'شرائح الدماغ', 'نقل الوعي', 'رفع الذكريات', 'transhumanism', 'digital immortality', 'brain chips', 'mind uploading'],
  'science-11': ['فرضيه المحاكاه', 'عايشين في محاكاه', 'لعبه كمبيوتر', 'سيميوليشن', 'simulation hypothesis', 'simulation theory', 'computer simulation', 'matrix'],
  'science-12': ['الكائنات الفضائيه', 'حياه خارج الارض', 'كواكب اخرى', 'مخلوقات فضائيه', 'رب العالمين', 'extraterrestrial life', 'aliens', 'life on other planets', 'exoplanets'],
  'science-13': ['القدر والتداوي', 'دكتور نفسي', 'التوكل والعلاج', 'ترك الدواء', 'رقيه تغني عن الدواء', 'destiny vs medicine', 'tawakkul therapy', 'psychiatrist medicine'],
  'quran-01': ['حرق المصاحف', 'ليه عثمان حرق المصاحف', 'القران اتجمع ازاي', 'في ايات ضاعت', 'عثمان بن عفان', 'جمع القران', 'ايه الرجم', 'رضاع', 'ضاع من القران', 'compilation of quran', 'uthman burned'],
  'quran-02': ['حفص وورش', 'قراءات عشر', 'احرف سبعه', 'تحريف القران', 'اختلاف المصاحف', 'qiraat', 'seven ahruf', 'hafs warsh'],
  'quran-03': ['ناسخ ومنسوخ', 'يعني ايه ناسخ ومنسوخ', 'ربنا غير كلامه ليه', 'النسخ', 'البداء', 'تغيير الاحكام', 'تبديل الايات', 'abrogation', 'naskh'],
  'quran-04': ['اخطاء نحويه', 'ان هذان لساحران', 'الصابئون', 'اخطاء لغويه', 'اخطاء بلاغيه', 'grammatical errors', 'quran grammar'],
  'quran-05': ['بحيرى', 'ورقه بن نوفل', 'اقتباس القران', 'مصدر القران', 'من التوراه والانجيل', 'النبي الف القران', 'bahira', 'waraqa', 'borrowed from bible'],
  'quran-06': ['حروف مقطعه', 'كهيعص', 'متشابه', 'محكم', 'معنى الم', 'حروف اوائل السور', 'muqattaat', 'ambiguous verses'],
  'quran-07': ['انشقاق القمر', 'اقتربت الساعه وانشق القمر', 'ناسا', 'القمر اتشق', 'moon splitting', 'splitting of the moon'],
  'quran-08': ['قصه الغرانيق', 'الايات الشيطانيه', 'سوره النجم', 'القاء الشيطان', 'satanic verses', 'gharaniq'],
  'quran-09': ['حفظ القران', 'الكتاب المقدس كلام الله', 'هل الكتاب المقدس كلام الله', 'العهد القديم', 'العهد الجديد', 'اظهار الحق', 'رحمه الله الهندي', 'منقذ السقار', 'النقد النصي', 'مخطوطات القران والانجيل', 'is the bible god word', 'textual criticism', 'bible manuscripts', 'new testament god word', 'old testament god word', 'izhar al haqq', 'deedat bible'],
  'quran-10': ['المسيح في الاسلام', 'السيده مريم', 'تاليه المسيح', 'هل المسيح هو الله', 'عيسى بن مريم', 'الاختيار بين الاسلام والنصرانيه', 'ابن الانسان', 'christ in islam', 'virgin mary in quran', 'is jesus god', 'jesus divinity', 'deification of jesus', 'son of man', 'the choice deedat'],
  'sunnah-01': ['حجيه السنه', 'القرانيون', 'القران بس', 'احنا مش محتاجين حديث كفايه القران', 'مش مقتنع بالسنه', 'تبيانا لكل شيء', 'كفايه القران', 'quran alone', 'reject hadith'],
  'sunnah-02': ['تدوين السنه', 'البخاري 200 سنه', 'البخاري اتكتب بعد النبي بميتين سنه', 'الاحاديث اتجمعت متاخر', 'روايه شفهيه', 'اسناد', 'اتكتبت متاخر', 'hadith 200 years', 'bukhari compiled'],
  'sunnah-03': ['حديث الذبابه', 'الدبانه', 'غمس الذباب', 'فليغمسه', 'دبانه في الشراب', 'fly hadith', 'wing of fly'],
  'sunnah-04': ['ابوال الابل', 'بول الابل', 'عرينه', 'camel urine'],
  'sunnah-05': ['ناقصات عقل ودين', 'كلب وحمار', 'يقطع الصلاه', 'deficient in intelligence', 'dog donkey woman'],
  'sunnah-06': ['سحر النبي', 'لبيد بن الاعصم', 'عصمه النبي', 'اتسحر', 'prophet bewitched', 'magic on prophet'],
  'sunnah-07': ['قتل الوزغ', 'البرص', 'كلاب سوداء', 'فواسق', 'gecko', 'black dogs'],
  'sunnah-08': ['عداله الصحابه', 'الفتنه الكبرى', 'الجمل وصفين', 'حروب الصحابه', 'companions fought', 'battle of camel'],
  'sunnah-09': ['الصحيح والضعيف', 'الاحاديث الموضوعه', 'الجرح والتعديل', 'نقد المتن', 'كذب على النبي', 'weak hadith', 'fabricated hadith', 'hadith grading'],
  'sunnah-10': ['السنه التشريعيه', 'الامور الدنيويه', 'انتم اعلم بامر دنياكم', 'تابير النخل', 'تشريع وجبله', 'non legislative sunnah', 'worldly affairs'],
  'seerah-01': ['السيده عائشه', '9 سنين', 'زواج عائشه', 'ليه النبي اتجوز عائشه وهي صغيره', 'ست سنين', 'aisha age', 'child marriage'],
  'seerah-02': ['تعدد زوجات النبي', '9 زوجات', '11 زوجه', 'امهات المؤمنين', 'اتجوز كتير', 'ليه النبي اتجوز نساء كتير', 'prophet wives', 'multiple marriages'],
  'seerah-03': ['زيد بن حارثه', 'زينب بنت جحش', 'التبني', 'zayd and zaynab', 'adoption'],
  'seerah-04': ['حد السيف', 'الفتوحات', 'استعمار', 'انتشار الاسلام', 'الاسلام انتشر بالسيف', 'spread by sword', 'conquests'],
  'seerah-05': ['بني قريظه', 'سعد بن معاذ', 'غزوه الخندق', 'يهود بني قريظه', 'banu qurayza'],
  'seerah-06': ['كعب بن الاشرف', 'عصماء بنت مروان', 'ابو رافع', 'اغتيال شعراء', 'kab ibn al ashraf', 'asma bint marwan'],
  'seerah-07': ['ابن ام مكتوم', 'عبس وتولى', 'اسرى بدر', 'تحريم العسل', 'blind man', 'abasa'],
  'seerah-08': ['الاسراء والمعراج', 'البراق', 'الصعود للسماء', 'المسجد الاقصى', 'isra miraj', 'night journey'],
  'seerah-09': ['صلح الحديبيه', 'فتح مبين', 'التنازل في الصلح', 'ابو جندل', 'treaty of hudaybiyyah', 'hudaybiyah'],
  'seerah-10': ['البشارات بمحمد', 'الفارقليط', 'تثنيه 18', 'قيدار', 'فاران', 'اشعيا 42', 'نبوءات الكتاب المقدس', 'ماذا يقول الكتاب المقدس عن محمد', 'سامي عامري', 'محمد في الكتب المقدسه', 'paraclete', 'deut 18', 'deuteronomy 18', 'kedar', 'mount paran', 'isaiah 42', 'muhammad in the bible', 'biblical prophecies', 'did bible foretell muhammad', 'faraklit', 'parakletos', 'paraclito'],
  'seerah-11': ['الصلب والفداء', 'الخطيئه الاصليه', 'الخطيئه الموروثه', 'هل افتدانا المسيح', 'صلب المسيح', 'شبه لهم', 'جثسيماني', 'ايه يونان', 'crucifixion', 'cruci fiction', 'atonement', 'original sin', 'inherited sin', 'did christ atone', 'gethsemane', 'sign of jonah', 'kreuzigung', 'kruisiging', 'carmih', 'penyaliban'],
  'women-01': ['الميراث', 'نص الولد', 'للذكر مثل حظ الانثيين', 'البنت بتورث نص', 'ليه البنت بتورث نص الولد', 'الاسلام ظلم الست في الميراث', 'inheritance', 'half share', 'hérite', 'moitié', 'erbrecht', 'erfenis', 'miras', 'warisan', 'herencia'],
  'women-02': ['شهاده المراه', 'نص شهاده الراجل', 'مداينه', 'ستتين', 'ليه شهاده الست بنص شهاده الراجل', 'woman witness', 'two women'],
  'women-03': ['القوامه', 'النشوز', 'واضربوهن', 'يعني ايه واضربوهن', 'ضرب الزوجه', 'ضرب الستات', 'هل الاسلام امر بضرب الزوجه', 'qiwamah', 'wife beating', 'wadribuhunna'],
  'women-04': ['الحجاب', 'النقاب', 'غض البصر', 'تتغطى', 'فرضيه الحجاب', 'ليه الحجاب فرض', 'hijab', 'niqab'],
  'women-05': ['تعدد الزوجات', 'اربع زوجات', 'مثنى وثلاث', 'يتجوز اربعه', 'ليه الراجل مسموح له يتجوز اربعه', 'polygamy', 'four wives'],
  'women-06': ['الطلاق', 'الخلع', 'العصمه بيد الرجل', 'تطليق', 'divorce', 'khula'],
  'women-07': ['عمل المراه', 'ولايه المراه', 'لن يفلح قوم', 'القضاء', 'شغل الست', 'women work', 'women leadership'],
  'women-08': ['النسويه', 'التكامل لا التماثل', 'المساواه الجندريه', 'عداله المراه في الاسلام', 'feminism', 'gender complementarity'],
  'women-09': ['الذمه الماليه للمراه', 'المهر', 'مال الزوجه', 'انفاق المراه', 'فلوس الزوجه', 'financial independence', 'dowry mahr'],
  'women-10': ['سفر المراه', 'بغير محرم', 'الامن في السفر', 'عله السفر', 'woman travel mahram', 'traveling alone'],
  'governance-01': ['حد الرده', 'من بدل دينه', 'ازاي لا اكراه في الدين وفي حد رده', 'حريه المعتقد', 'لا اكراه في الدين', 'قتل المرتد', 'apostasy', 'leave islam', 'apostasie'],
  'governance-02': ['الرق', 'العبيد', 'ملك اليمين', 'سبايا', 'العبوديه', 'ليه الاسلام محرمش الرق والعبيد مره واحده', 'slavery', 'concubines', 'esclavage', 'sklaverei'],
  'governance-03': ['الحدود', 'قطع يد السارق', 'رجم الزاني', 'قساوه الحدود', 'hudud', 'amputation', 'stoning'],
  'governance-04': ['الجزيه', 'الولاء والبراء', 'ايه السيف', 'قاتلوا المشركين', 'jizya', 'non muslims war'],
  'governance-05': ['الجهاد', 'الارهاب', 'هل الاسلام دين سيف وارهاب', 'جهاد الدفع', 'جهاد الطلب', 'مدنيين', 'jihad', 'terrorism'],
  'governance-06': ['الفن', 'الموسيقى', 'المزيكا', 'الرسم', 'التصوير', 'الاغاني', 'music', 'drawing', 'art'],
  'governance-07': ['المواطنه', 'حقوق غير المسلمين', 'وثيقه المدينه', 'اهل الذمه', 'citizenship', 'non muslim rights'],
  'governance-08': ['البيئه', 'الاحتباس الحراري', 'اعمار الارض', 'رفق بالحيوان', 'تلوث', 'environment', 'ecology climate'],
  'contemporary-01': ['المثليه', 'جندريه', 'ميول', 'شذوذ', 'homosexuality', 'lgbt', 'gender'],
  'contemporary-02': ['الاكتئاب', 'مرض نفسي', 'مس والجن', 'علاج نفسي', 'طب نفسي', 'depression', 'mental illness'],
  'contemporary-03': ['الحداثه', 'العولمه', 'صالح لكل زمان', 'العصر الحديث', 'modernity', 'every time and place'],
  'contemporary-04': ['سنه وشيعه', 'مذاهب', 'فرقه ناجيه', 'طائفيه', 'اختلاف المذاهب', 'sects', 'shia sunni', 'madhhabs'],
  'contemporary-05': ['تشدد', 'تطرف', 'داعش', 'خوارج', 'ارهابيون', 'التكفير', 'extremism', 'isis', 'khawarij'],
  'contemporary-06': ['السوشيال ميديا', 'الفتن الرقميه', 'تشكيك المراهقين', 'التيك توك والالحاد', 'social media doubts', 'online skepticism'],
  'contemporary-07': ['الغيبيات والخرافه', 'الجن والسحر والدجالين', 'العرافين', 'كل مشكله سحر', 'unseen vs superstition', 'jinn magic scams', 'fortune tellers'],
  'contemporary-08': ['التقدم الحضاري', 'تخلف المسلمين', 'ليه الغرب متقدم', 'سنن النهضه', 'civilizational progress', 'why west ahead', 'muslim countries lagging'],
};

// Bridge non-Arabic concepts beyond the curated entries into Arabic encyclopedia searches
const MULTILINGUAL_TOPIC_TO_ARABIC: Array<[RegExp, string]> = [
  [/\b(abdullah rushdy|rushdy|ashari)\b/i, 'عبد الله رشدي الأشاعرة من خلق الله الفتوحات المواريث'],
  [/\b(deedat|ahmed deedat|the choice|swaggart|shorrosh|pfander)\b/i, 'أحمد ديدات الاختيار المناظرة مقارنة الأديان'],
  [/\b(takhjil|hashimi|bahth sarih|nasb rasi|zaryuh|ruhayli|raysuni)\b/i, 'تخجيل الهاشمي البحث الصريح زريوح الرحيلي الريسوني'],
  [/\b(debates?|dialogue|munazara|q&a debate|interfaith|débat|streitgespräch|münazara|debat)\b/i, 'مناظرة حوار سؤال وجواب إظهار الحق تخجيل أسئلة الملحدة'],
  [/\b(izhar|rahmatullah|al-hindi|saqqar|munqidh|sami amiri|hidayat al-hayara|dasuqi)\b/i, 'إظهار الحق السقار سامي عامري هداية الحيارى'],
  [/\b(paraclete|deuteronomy|kedar|paran|isaiah 42|foretell muhammad|prophecies.*muhammad)\b/i, 'البشارات بمحمد الفارقليط التوراة والإنجيل قيدار فاران'],
  [/\b(crucifixion|cruci-fiction|atonement|original sin|gethsemane)\b/i, 'صلب المسيح الفداء الخطيئة الأصلية'],
  [/\b(trinity|three in one|nicene|is jesus god|divinity of jesus|is god one or three|trinité|dreieinigkeit|teslis)\b/i, 'التثليث التوحيد الله واحد أم ثلاثة هل المسيح هو الله'],
  [/\b(riba|interest|usury|bank|banking|mortgage|loan)\b/i, 'الربا فوائد البنوك المعاملات'],
  [/\b(jesus|isa|christianity|gospel|bible|old testament|new testament|évangile|bibel|incil)\b/i, 'عيسى المسيح النصرانية الكتاب المقدس أحمد ديدات إظهار الحق'],
  [/\b(tantawi|wasit|surah|tafsir|baqarah|fatihah|yasin|kahf)\b/i, 'التفسير الوسيط طنطاوي السورة'],
  [/\b(ghazali|ihya|tazkiyah|spirituality|heart)\b/i, 'إحياء علوم الدين الغزالي التزكية'],
  [/\b(sharawi|buti|ibn al-qayyim|ibn al-jawzi|madarij|sayd al-khatir|ighathat|jilaynad|maydani|baqillani|imara)\b/i, 'الشعراوي البوطي ابن القيم ابن الجوزي الجليند الميداني عمارة'],
  [/\b(atheism|atheist|secularism|liberalism|existentialism|nihilism|feminism|deism|agnostic|agnosticism|god of the gaps|omnipotence|athéisme|ateizm|atheismus)\b/i, 'الإلحاد الربوبية اللاأدرية العلمانية المذاهب الفكرية'],
  [/\b(waswas|ocd|intrusive|slump|dry prayer|relapse|despair|weak faith|khushu|vesvese)\b/i, 'ضعف الإيمان الفتور الوسوسة التوبة اليأس'],
  [/\b(dua|supplication|unanswered prayer|prière|gebet)\b/i, 'إجابة الدعاء تأخر الدعاء الابتلاء'],
  [/\b(quantum vacuum|nothingness|krauss|hawking|simulation|transhumanism|crispr|cloning|gene editing|aliens|extraterrestrial)\b/i, 'الخلق العدم الكمي الهندسة الوراثية الاستنساخ الروح الكون'],
  [/\b(evolution|darwin|evrim|evolutie|evolución)\b/i, 'التطور داروين خلق آدم'],
  [/\b(women|woman|inheritance|polygamy|femme|frau|kadın|vrouw|wanita|mujer)\b/i, 'المرأة الميراث القوامة تعدد الزوجات'],
  [/\b(resurrection|afterlife|paradise|satan|iblis|prophethood)\b/i, 'البعث النبوة الوحي إبليس الآخرة'],
  [/\b(moon split|splitting of the moon)\b/i, 'انشقاق القمر'],
  [/\b(satanic verses|gharaniq)\b/i, 'قصة الغرانيق'],
  [/\b(isra|miraj|night journey)\b/i, 'الإسراء والمعراج'],
  [/\b(alcohol|wine|intoxicant)\b/i, 'تحريم الخمر المسكرات'],
  [/\b(prayer|salah|five times|fasting|ramadan|zakat|charity|hajj)\b/i, 'الصلاة الصيام الزكاة الحج'],
  [/\b(secularism|democracy|shura|citizenship|human rights)\b/i, 'العلمانية الشورى المواطنة حقوق الإنسان'],
  [/\b(interfaith|tolerance|peace|coexistence|non muslim)\b/i, 'التسامح الحوار مع غير المسلمين التعايش'],
  [/\b(science|scientific|miracle|universe|creation|ai|artificial intelligence)\b/i, 'الإعجاز العلمي الخلق والكون الذكاء الاصطناعي'],
  [/\b(jinn|magic|witchcraft|evil eye|superstition)\b/i, 'الجن السحر الحسد الخرافة'],
  [/\b(stoning|rajm|punishment)\b/i, 'الرجم الحدود'],
  [/\b(hijab|veil|modesty)\b/i, 'الحجاب الزي الشرعي للمرأة'],
  [/\b(revelation|wahy|compilation|arabic quran)\b/i, 'الوحي جمع القرآن إعجاز القرآن'],
  [/\b(sharia|fiqh|ijtihad|fatwa)\b/i, 'الشريعة الإسلامية الاجتهاد المقاصد'],
  [/\b(repentance|sin|forgiveness|mercy|tawbah)\b/i, 'التوبة المغفرة الرحمة'],
  [/\b(bennabi|quranic phenomenon|quranic miracle)\b/i, 'الظاهرة القرآنية مالك بن نبي دراز'],
  [/\b(ali tantawi|samaluti|islamic society)\b/i, 'علي الطنطاوي نور وهداية بناء المجتمع الإسلامي'],
  [/\b(quiz|dialogue|calmly|qiwamah|jihad)\b/i, 'حوار هادئ قوامة ميراث جهاد سنة تطور'],
];

type TurnIntent =
  | 'greeting'
  | 'logic'
  | 'scriptural'
  | 'references'
  | 'summary'
  | 'encyclopedias'
  | 'search';

function hasAnyKeyword(norm: string, keywords: string[]): boolean {
  const padded = ` ${norm} `;
  return keywords.some((kw) => padded.includes(` ${normalizeText(kw)} `));
}

function detectIntent(rawText: string, hasContext: boolean): TurnIntent {
  const norm = normalizeText(rawText);
  const words = norm.split(' ').filter(Boolean);

  if (
    words.length <= 5 &&
    hasAnyKeyword(norm, [
      'السلام عليكم', 'سلام عليكم', 'اهلا', 'مرحبا', 'ازيك', 'صباح الخير', 'مساء الخير',
      'hello', 'hi', 'hey', 'salam', 'bonjour', 'salut', 'hallo', 'merhaba', 'halo', 'hola',
    ])
  ) {
    return 'greeting';
  }
  if (!hasContext || words.length > 14) return 'search';

  if (
    hasAnyKeyword(norm, [
      'الموسوعات', 'موسوعات', 'بيان الاسلام', 'دار الافتاء', 'فتوي', 'فتاوي', 'المزيد من الكتب',
      'ابحث في الكتب', 'توسع', 'من الكتب', 'في الموسوعات', 'موسوعه',
      'encyclopedias', 'encyclopedia', 'bayan', 'fatwa', 'more books',
    ])
  ) {
    return 'encyclopedias';
  }
  if (
    hasAnyKeyword(norm, [
      'دليل عقلي', 'العقلي', 'عقلي', 'منطقي', 'المنطقي', 'عقلاني', 'فلسفي', 'وضح', 'اشرح اكتر', 'بالتفصيل',
      'كمل', 'تفاصيل',
      'logic', 'logical', 'rational', 'reason', 'explain more', 'pourquoi', 'logique', 'warum',
    ])
  ) {
    return 'logic';
  }
  if (
    hasAnyKeyword(norm, [
      'الدليل القراني', 'دليل قراني', 'قراني', 'القران والسنه', 'الادله من القران', 'الدليل الشرعي', 'دليل شرعي',
      'القران', 'الحديث', 'حديث', 'ايه', 'والحديث', 'من السنه', 'من القران',
      'quran', 'hadith', 'verse', 'scriptural', 'evidence', 'preuve', 'koran',
    ])
  ) {
    return 'scriptural';
  }
  if (
    hasAnyKeyword(norm, [
      'المصادر', 'مصادر', 'المراجع', 'مراجع', 'الكتب', 'الازهر', 'ازهر', 'توثيق',
      'references', 'sources', 'books', 'azhar', 'quellen', 'kaynak',
    ])
  ) {
    return 'references';
  }
  if (
    hasAnyKeyword(norm, ['الخلاصه', 'خلاصه', 'باختصار', 'مختصر', 'تلخيص', 'tldr', 'summary', 'briefly', 'resume'])
  ) {
    return 'summary';
  }
  return 'search';
}

function normBookRefText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
    .toLowerCase()
    .replace(/\u06cc/g, 'ي')
    .replace(/\u06a9/g, 'ك')
    .replace(/[\u06c1\u06be]/g, 'ه')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
}

function resolveInternalBookId(refText: string, categoryId: string): string {
  const r = normBookRefText(refText);
  const has = (...terms: string[]) => terms.some((term) => r.includes(normBookRefText(term)));

  if (has('ديدات', 'deedat')) {
    if (has('هل الكتاب المقدس', 'bible god', 'parole de dieu', 'gottes wort', 'gods woord', 'tanri sozu', 'tanrı sozu', 'firman tuhan', 'palabra de dios', 'بائبل خدا')) {
      return 'deedat-bible-word';
    }
    if (has('معجزه المعجزات', 'miracle of miracles', 'miracles', 'wunder', 'mucize', 'milagro', 'معجزات كا معجزه')) {
      return 'deedat-miracle-quran';
    }
    if (has('المسيح عليه السلام في الاسلام', 'christ in islam', 'christ en islam', 'christus im islam', 'christus in de islam', 'islam’da hz. isa', 'cristo en el islam', 'مسيح اسلام')) {
      return 'deedat-christ-islam';
    }
    if (has('صلب', 'crucif', 'kreuzig', 'carmih', 'carmıh', 'صليب')) {
      return 'deedat-crucifixion';
    }
    if (has('الله في اليهوديه', 'judaism', 'judaisme', 'judentum', 'jodendom', 'yahudilik', 'yahudi', 'judaismo', 'يهوديت')) {
      return 'deedat-allah-religions';
    }
    if (has('ماذا يقول الكتاب', 'says about muhammad', 'dit de muhammad', 'uber muhammad', 'zegt over muhammad', 'hakkinda ne diyor', 'hakkında ne diyor', 'tentang muhammad', 'dice sobre muhammad', 'بائبل حضرت محمد')) {
      return 'deedat-bible-muhammad';
    }
    if (has('هل المسيح هو الله', 'is jesus god')) return 'deedat-is-jesus-god';
    if (has('مناظر', 'debates')) return 'deedat-debates';
    if (has('عتاد الجهاد', 'atad-jihad')) return 'deedat-atad-jihad';
    return 'deedat-choice';
  }
  if (has('إظهار الحق', 'رحمة الله الهندي', 'رحمت الله', 'izhar', 'rahmatullah', 'إظهار')) {
    return has('مناظرة', 'أجرة', 'آجرة', 'agra', 'debate', 'debat', 'debatte', 'munazara')
      ? 'turath-6546'
      : 'turath-22721';
  }
  if (has('السقار', 'سقار', 'saqqar', 'sakkar')) {
    if (has('العهد القديم', 'old testament')) return 'turath-38190';
    if (has('العهد الجديد', 'new testament', 'nouveau testament', 'nieuwe testament', 'yeni ahit', 'perjanjian baru', 'nuevo testamento', 'عهد جديد')) {
      return 'turath-38189';
    }
    if (has('افتدانا', 'صليب', 'atone', 'rachet', 'erlost', 'verlost', 'kurtardi', 'kurtardı', 'menebus', 'redimio', 'فدية')) {
      return 'turath-38188';
    }
    if (has('بشر', 'foretell', 'annonce', 'angekundigt', 'voorspelde', 'mujdeledi', 'menubuatkan', 'anuncio', 'بشارت')) {
      return 'turath-38191';
    }
    return 'turath-95570';
  }
  if (has('موريس بوكاي', 'بوكاي', 'bucaille')) return 'bucaille-science';
  if (has('إبراهيم خليل', 'في التوراة والإنجيل والقرآن', 'ibrahim khalil')) return 'turath-1074';
  if (has('سامي عامري', 'sami amiri')) return 'turath-23668';
  if (has('هداية الحيارى', 'هدايۃ الحيارى', 'هدايت الحيار', 'hidayat al-hayara', 'hidayetu')) return 'turath-5705';
  if (has('الإعلام', 'القرطبي', 'qurtubi', 'kurtubi')) return 'turath-6517';
  if (has('مناظرة بين الإسلام والنصرانية')) return 'turath-22397';
  if (has('أبو راس', 'الخطاب القرآني لأهل الكتاب', 'abu ras')) return 'turath-132385';
  if (has('الدسوقي', 'نقد الكتاب المقدس', 'dasuqi', 'desuki')) return 'turath-122258';
  if (has('شريف فياض', 'الهندي وفندر', 'fayyad')) return 'turath-132410';
  if (has('الجليند', 'الوحي والإنسان', 'jilaynad')) return 'turath-10903';
  if (has('صراع مع الملاحدة', 'mulhidin')) return 'turath-12725';
  if (has('الميداني', 'كواشف زيوف', 'maydani', 'exposing fallacies')) {
    return 'turath-12728';
  }
  if (has('باحو', 'العلمانيون العرب', 'bahu')) return 'turath-96927';
  if (has('الشعراوي', 'معجزة القرآن', 'sharawi')) return 'turath-1120';
  if (has('البوطي', 'روائع القرآن', 'buti')) return 'turath-38086';
  if (has('أعداء الإسلام', 'الشربيني', 'shirbini')) {
    return has('عصمة', 'infallib') ? 'turath-1824' : 'turath-1820';
  }
  if (has('الرد الجميل', 'صبح', 'subh')) return 'turath-7834';
  if (has('الوعلان', 'الدلالات العقدية', 'walan', 'cosmic signs')) {
    return 'turath-115127';
  }
  if (has('الانتصار للقرآن', 'intisar')) return 'turath-1397';
  if (has('ابن الجوزي', 'صيد الخاطر', 'jawzi', 'sayd al-khatir')) {
    return 'turath-12028';
  }
  if (has('مدارج السالكين', 'madarij')) return 'lib-madarij-salikin';
  if (has('إغاثة اللهفان', 'ighathat')) return 'lib-ighathat-lahfan';
  if (has('الداء والدواء', 'الجواب الكافي', 'da wal-dawa')) return 'lib-da-wal-dawa';
  if (has('محاسن الإسلام', 'زقزوق', 'الدريع', 'zaqzouq', 'beauties of islam')) {
    return 'turath-146418';
  }
  if (has('تخجيل', 'الجعفري الهاشمي', 'الأجوبة المسعدة', 'أسئلة الملحدة', 'takhjil', 'hashimi')) {
    return 'turath-12002';
  }
  if (has('البحث الصريح', 'النصب الراسي', 'bahth sarih', 'nasb rasi')) {
    return 'turath-7565';
  }
  if (has('زريوح', 'المعارضات الفكرية', 'أحاديث الصحيحين', 'zaryuh', 'intellectual objections')) {
    return 'turath-224';
  }
  if (has('الرحيلي', 'منهج القرآن الكريم في دعوة المشركين', 'ruhayli')) {
    return 'turath-7252';
  }
  if (has('الريسوني', 'فقه الدعوة الإسلامية', 'الحكمة والوسطية والاعتدال', 'raysuni')) {
    return 'turath-1203';
  }
  if (has('أبو زهرة', 'abu zahra')) {
    return has('نصران', 'مقارن', 'christian')
      ? 'turath-2280'
      : 'turath-37071';
  }
  if (has('دراز', 'draz')) return 'turath-18795';
  if (has('أبو شهبة', 'shahbah')) return 'turath-37593';
  if (has('شبهات حول القرآن', 'imara quran')) return 'turath-1414';
  if (has('عمارة', 'imara')) return 'turath-11398';
  if (has('الزرقاني', 'zurqani')) return 'turath-7249';
  if (has('المطعني', 'matani')) return 'turath-21785';
  if (has('الخضر', 'khidr')) return 'turath-14579';
  if (has('عبد الله رشدي', 'عبدالله رشدي', 'دكتور رشدي', 'رشدي', 'abdullah rushdy', 'rushdy')) {
    return 'rushdy-scholarly-library';
  }
  if (has('الباقلاني', 'baqillani')) return 'turath-953';
  if (has('الظاهرة القرآنية', 'مالك بن نبي', 'bennabi', 'quranic phenomenon', 'phenomene coranique', 'koranisches phanomen', 'fenomena al-quran')) {
    return 'turath-2910';
  }
  if (has('فصول في الدعوة', 'fusul fi dawah')) return 'turath-17361';
  if (has('نور وهداية', 'علي الطنطاوي', 'ali tantawi', 'ali al-tantawi', 'nur wa hidayah')) {
    return 'turath-1791';
  }
  if (has('السمالوطي', 'بناء المجتمع الإسلامي', 'samaluti', 'building islamic society')) {
    return 'turath-11075';
  }
  if (has('طنطاوي', 'الوسيط', 'tantawi')) return 'lib-tafsir-wasit';
  if (has('المنقذ من الضلال', 'عبد الحليم محمود', 'munqidh', 'deliverance from error')) {
    return 'turath-9246';
  }
  if (has('المستصفى', 'mustasfa')) return 'lib-al-mustasfa';
  if (has('عقيدة المسلم', 'محمد الغزالي', 'aqeedat al-muslim', 'creed of the muslim')) {
    return 'ghazali-aqeedah-muslim';
  }
  if (has('الآمدي', 'غاية المرام', 'amidi', 'ghayat al-maram')) return 'turath-6364';
  if (has('الغزالي', 'إحياء', 'ghazali')) return 'lib-ihya-ghazali';
  if (has('المذاهب الفكرية', 'الإلحاد الجديد', 'contemporary ideologies')) return 'turath-38726';
  if (has('الملل والأديان', 'world religions')) return 'turath-38219';
  if (has('الميسرة في الأديان', 'muyassarah')) return 'turath-9582';
  if (has('الطوفي', 'الانتصارات', 'tufi')) return 'turath-37713';
  if (has('مصطفى مسلم', 'مباحث في إعجاز', 'mustafa muslim')) return 'turath-9675';
  if (has('المفاهيم الإسلامية', 'concepts')) return 'turath-433';
  if (has('القرآنية المتخصصة', 'quranic encyclopedia')) return 'turath-96301';
  if (has('عطية صقر', 'saqr')) return 'turath-95667';
  if (has('دار الإفتاء', 'مرصد', 'observatory')) {
    return 'turath-432';
  }
  if (has('بيان الإسلام', 'bayan al-islam', 'beyanu')) {
    if (categoryId === 'science') return 'bayan-science';
    if (categoryId === 'sunnah') return 'bayan-sunnah';
    if (categoryId === 'seerah') return 'bayan-seerah';
    return 'bayan-quran';
  }
  if (categoryId === 'youth_faith') return 'lib-madarij-salikin';
  if (categoryId === 'sunnah') return 'bayan-sunnah';
  if (categoryId === 'seerah') return 'bayan-seerah';
  if (categoryId === 'science') return 'bayan-science';
  if (categoryId === 'women' || categoryId === 'contemporary') return 'turath-432';
  if (categoryId === 'existential' || categoryId === 'governance') return 'turath-146418';
  return 'bayan-quran';
}

function buildStructuredEntry(entry: DoubtEntry): AzharScholarlyResponse {
  return {
    question_id: entry.id,
    category: entry.category,
    formal_question: entry.question_title,
    youth_phrasings: entry.youth_phrasings,
    tldr_summary: entry.tldr_summary,
    deconstructing_fallacy: entry.tldr_summary,
    logical_and_historical_response: entry.logical_response,
    scriptural_evidence: [
      {
        type: 'القرآن الكريم والسنة الصحيحة',
        text: entry.scriptural_response,
        reference: entry.references[0] ?? 'موسوعة بيان الإسلام — الأزهر الشريف',
        explanation: entry.tldr_summary,
      },
    ],
    azhar_references: entry.references.map((ref) => ({
      book_title: ref,
      author: 'الأزهر الشريف',
      book_id: resolveInternalBookId(ref, entry.category_id),
    })),
    tags: entry.tags,
  };
}

function buildArabicQueryForKnowledge(rawQuery: string, fallbackArabicQuestion?: string): string {
  if (/[\u0600-\u06FF]/.test(rawQuery) && !fallbackArabicQuestion) {
    return rawQuery;
  }
  for (const [rx, arKeywords] of MULTILINGUAL_TOPIC_TO_ARABIC) {
    if (rx.test(rawQuery)) {
      return arKeywords;
    }
  }
  return fallbackArabicQuestion ?? rawQuery;
}

async function fetchEncyclopediaKnowledge(
  arabicQuery: string
): Promise<EncyclopediaKnowledgeHit[]> {
  try {
    const clean = arabicQuery.trim().slice(0, 120);
    if (clean.length < 2) return [];
    const res = await fetch(`/api/rafeeqy/knowledge?q=${encodeURIComponent(clean)}`);
    if (!res.ok) return [];
    const text = await res.text();
    const data = JSON.parse(text);
    return Array.isArray(data.hits) ? data.hits : [];
  } catch {
    return [];
  }
}

function scoreEntryAcrossLanguages(
  query: string,
  bundle: Record<LanguageCode, DoubtEntry[]>,
  entryId: string
): number {
  const normQuery = normalizeText(query);
  const tokens = tokenize(query);
  let score = 0;

  // 1. Direct concept/dialect/synonym matching (word-boundary guarded to avoid false substring collisions)
  const paddedQuery = ` ${normQuery} `;
  const concepts = CONCEPT_PATTERNS[entryId] ?? [];
  let bestConceptScore = 0;
  for (const phrase of concepts) {
    const normPhrase = normalizeText(phrase);
    if (!normPhrase) continue;
    if (paddedQuery.includes(` ${normPhrase} `)) {
      bestConceptScore = Math.max(bestConceptScore, 48);
    } else {
      const phraseWords = normPhrase.split(' ').filter((w) => w.length >= 2);
      if (phraseWords.length === 0) continue;
      const hits = phraseWords.filter((pw) =>
        tokens.some((tq) =>
          pw.length <= 3 || tq.length <= 3 ? tq === pw : tq.includes(pw) || pw.includes(tq)
        )
      );
      if (
        (phraseWords.length === 1 && hits.length === 1) ||
        (phraseWords.length >= 2 && hits.length >= 2)
      ) {
        const weighted = Math.round((hits.length / phraseWords.length) * 34);
        bestConceptScore = Math.max(bestConceptScore, weighted);
      }
    }
  }
  score += bestConceptScore;

  // 2. Multilingual corpus matching: score each language independently and take the strongest language match
  // (Prevents English loanwords inside translated titles/tags from multiplying scores 8x across languages)
  let bestLangScore = 0;
  for (const langEntries of Object.values(bundle)) {
    const entry = langEntries.find((e) => e.id === entryId);
    if (!entry) continue;

    let langScore = 0;
    const titleNorm = normalizeText(entry.question_title);
    const phrasingsNorm = entry.youth_phrasings.map(normalizeText).join(' ');
    const tagsNorm = entry.tags.map(normalizeText).join(' ');
    const summaryNorm = normalizeText(entry.tldr_summary);

    const titleWords = new Set(titleNorm.split(' '));
    const phrasingWords = new Set(phrasingsNorm.split(' '));
    const tagWords = new Set(tagsNorm.split(' '));
    const summaryWords = new Set(summaryNorm.split(' '));

    if (normQuery.length >= 4 && (titleNorm.includes(normQuery) || phrasingsNorm.includes(normQuery))) {
      langScore += 60;
    }

    for (const tok of tokens) {
      const hasTitle = titleWords.has(tok) || (tok.length >= 4 && titleNorm.includes(tok));
      const hasPhrase = phrasingWords.has(tok) || (tok.length >= 4 && phrasingsNorm.includes(tok));
      const hasTag = tagWords.has(tok) || (tok.length >= 4 && tagsNorm.includes(tok));
      const hasSummary = summaryWords.has(tok) || (tok.length >= 5 && summaryNorm.includes(tok));

      if (hasTitle) langScore += 16;
      if (hasPhrase) langScore += 14;
      if (hasTag) langScore += 12;
      if (hasSummary) langScore += 6;
    }

    if (langScore > bestLangScore) {
      bestLangScore = langScore;
    }
  }

  return score + bestLangScore;
}

const FOLLOWUP_TEMPLATES: Record<
  LanguageCode,
  { enc: string; angle: string; refs: string; openPage: string }
> = {
  ar: {
    enc: 'توسع أكثر من بيان الإسلام والموسوعات الأزهرية',
    angle: 'اذكر لي الأدلة من القرآن والسنة والمراجع الأزهرية لهذه المسألة',
    refs: 'اذكر لي المصادر والمراجع الكاملة لهذه المسألة',
    openPage: 'افتح الصفحة المرجعية في الموسوعة',
  },
  en: {
    enc: 'Search deeper in the full Al-Azhar Encyclopedias',
    angle: 'Show the scriptural evidence & Al-Azhar references',
    refs: 'Show the full scholarly references for this topic',
    openPage: 'Open the referenced encyclopedia page directly',
  },
  fr: {
    enc: 'Approfondir dans les encyclopédies complètes d’Al-Azhar',
    angle: 'Afficher les preuves du Coran, de la Sunna et les sources d’Al-Azhar',
    refs: 'Afficher toutes les références académiques de ce sujet',
    openPage: 'Ouvrir directement la page citée dans l’encyclopédie',
  },
  de: {
    enc: 'Tiefer in den vollständigen Al-Azhar-Enzyklopädien suchen',
    angle: 'Belege aus Koran, Sunna und Al-Azhar-Quellen zeigen',
    refs: 'Vollständige Quellenangaben zu diesem Thema anzeigen',
    openPage: 'Zitierte Enzyklopädieseite direkt öffnen',
  },
  nl: {
    enc: 'Verder zoeken in de volledige Al-Azhar-encyclopedieën',
    angle: 'Toon bewijs uit Koran, Soenna en Al-Azhar-bronnen',
    refs: 'Toon de volledige wetenschappelijke referenties',
    openPage: 'Open de geciteerde encyclopediepagina rechtstreeks',
  },
  tr: {
    enc: 'Tam El-Ezher ansiklopedilerinde daha derin ara',
    angle: 'Kur’an, Sünnet delillerini ve Ezher kaynaklarını göster',
    refs: 'Bu konunun tam ilmî kaynaklarını listele',
    openPage: 'Kaynak ansiklopedi sayfasını doğrudan aç',
  },
  id: {
    enc: 'Cari lebih dalam di seluruh Ensiklopedia Al-Azhar',
    angle: 'Tampilkan dalil Al-Qur’an, Sunnah, dan rujukan Al-Azhar',
    refs: 'Tampilkan daftar referensi ilmiah lengkapnya',
    openPage: 'Buka langsung halaman rujukan di ensiklopedia',
  },
  es: {
    enc: 'Profundizar en las enciclopedias completas de Al-Azhar',
    angle: 'Mostrar pruebas del Corán, la Sunna y fuentes de Al-Azhar',
    refs: 'Mostrar todas las referencias académicas de este tema',
    openPage: 'Abrir directamente la página citada en la enciclopedia',
  },
  ur: {
    enc: 'موسوعات اور دار الافتاء سے مزید تفصیل دکھائیں',
    angle: 'اس مسئلے کے قرآنی و حدیثی دلائل اور ازہری حوالہ جات بتائیں',
    refs: 'اس موضوع کے مکمل مستند حوالہ جات دکھائیں',
    openPage: 'موسوعے کا متعلقہ صفحہ براہِ راست کھولیں',
  },
};

function followupsForEntry(
  entry: DoubtEntry,
  allLangEntries: DoubtEntry[],
  responseLang: LanguageCode
): string[] {
  const samePillar = allLangEntries
    .filter((q) => q.category_id === entry.category_id && q.id !== entry.id)
    .slice(0, 1)
    .map((q) => q.question_title);

  const tpl = FOLLOWUP_TEMPLATES[responseLang] ?? FOLLOWUP_TEMPLATES.en;
  return [tpl.enc, tpl.angle, ...samePillar].slice(0, 3);
}

function buildLocalizedGreeting(
  lang: LanguageCode,
  encCount: number,
  bookCount: number
): string {
  const epCount = VISUAL_DEBATE_EPISODES.length;
  switch (lang) {
    case 'ar':
      return `وعليكم السلام ورحمة الله وبركاته. أهلاً بك في حوار «رفيقي» المتصل مباشرة بـ ${encCount.toLocaleString('ar-EG')} موسوعةً و${bookCount.toLocaleString('ar-EG')} مجلداً أزهرياً وسنياً كاملاً (بيان الإسلام، موسوعة أحمد ديدات، مقالات ودراسات د. عبد الله رشدي، إظهار الحق، الظاهرة القرآنية، علي الطنطاوي، المنقذ من الضلال، التفسير الوسيط، فتاوى دار الإفتاء)، و${epCount.toLocaleString('ar-EG')} مناظرة مرئية كاملة وريلز، ودليل الحوار الهادئ واختبار اليقين و١٠٠ سؤال محرر. اكتب سؤالك بأي لغة أو لهجة وسأجيبك مباشرة من النصوص الموثقة.`;
    case 'ur':
      return `وعلیکم السلام ورحمۃ اللہ! موسوعۃ الزاہد کے رفیقی علمی معاون میں خوش آمدید جو ${encCount} ازہری و تقابلی موسوعات (${bookCount} جلدوں)، ${epCount} بصری مناظرات و ریلز، پرسکون مکالمہ گائیڈ، یقین کوئز اور ۱۰۰ سوالات سے جڑا ہے۔ آپ کسی بھی زبان میں اپنا سوال پوچھ سکتے ہیں۔`;
    case 'fr':
      return `Paix sur vous ! Bienvenue sur Rafeeqy, relié directement à ${encCount} encyclopédies et ${bookCount} ouvrages complets (Bayan al-Islam, Ahmed Deedat, Dr. Abdullah Rushdy, Izhar al-Haqq, Malik Bennabi, Ali al-Tantawi, al-Ghazali, Dar al-Ifta), à ${epCount} débats vidéo et courtes réflexions et à 100 fiches vérifiées en 9 langues. Posez votre question librement.`;
    case 'de':
      return `Friede sei mit Ihnen! Willkommen bei Rafeeqy, direkt verbunden mit ${encCount} Enzyklopädien und ${bookCount} vollständigen Werken aus Al-Azhar und klassischer Gelehrsamkeit, ${epCount} Video-Debatten, dem Leitfaden für ruhigen Dialog und 100 geprüften Einträgen in 9 Sprachen.`;
    case 'nl':
      return `Vrede zij met u! Welkom bij Rafeeqy, rechtstreeks gekoppeld aan ${encCount} encyclopedieën en ${bookCount} volledige werken van Al-Azhar en soennitische geleerden, ${epCount} videodebatten, de Gids voor Rustig Gesprek en 100 geverifieerde artikelen in 9 talen.`;
    case 'tr':
      return `Selamünaleyküm! ${encCount} ansiklopedi ve ${bookCount} tam cilde (Beyânü’l-İslâm, Ahmed Deedat, Dr. Abdullah Rüşdî, İzhârü’l-Hak, Malik Bennabi, Ali et-Tantâvî, Gazzâlî, Dârü’l-İftâ), ${epCount} görüntülü münazaraya ve 9 dilde 100 tahkikli maddeye doğrudan bağlı Rafeeqy’ye hoş geldiniz.`;
    case 'id':
      return `Assalamu'alaikum! Selamat datang di Rafeeqy, terhubung langsung dengan ${encCount} ensiklopedia dan ${bookCount} kitab lengkap ulama Al-Azhar & Ahlussunnah, ${epCount} debat video & kajian, Panduan Dialog Tenang, serta 100 kajian terverifikasi dalam 9 bahasa.`;
    case 'es':
      return `¡La paz sea contigo! Bienvenido a Rafeeqy, conectado directamente con ${encCount} enciclopedias y ${bookCount} volúmenes completos de Al-Azhar y tradición suní, ${epCount} debates en video y 100 entradas verificadas en 9 idiomas.`;
    default:
      return `Peace be upon you! Welcome to Rafeeqy, connected directly to ${encCount} unified Al-Azhar & Sunni encyclopedias (${bookCount} full volumes including Shaykh Ahmed Deedat, Dr. Abdullah Rushdy, Izhar al-Haqq, Malik Bennabi, Ali al-Tantawi, Al-Munqidh min al-Dalal, Bayan al-Islam, Tantawi's Tafsir, Dar al-Ifta fatwas), ${epCount} full-length Visual Debates & Scholarly Clips, our Calm Dialogue Guide, Certainty Quiz, and 100 curated Q&As across 9 languages.`;
  }
}

const VIDEO_LANG_CODES: readonly LanguageCode[] = [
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

function scoreVisualDebatesAcrossLanguages(
  query: string
): Array<{ ep: VisualDebateEpisode; score: number }> {
  const normQuery = normalizeText(query);
  const tokens = tokenize(query);
  if (!normQuery && tokens.length === 0) return [];

  const results: Array<{ ep: VisualDebateEpisode; score: number }> = [];

  for (const ep of VISUAL_DEBATE_EPISODES) {
    let bestLangScore = 0;

    for (const langCode of VIDEO_LANG_CODES) {
      let langScore = 0;
      const titleNorm = normalizeText(ep.titleByLang[langCode] ?? '');
      const speakerNorm = normalizeText(ep.speakerByLang[langCode] ?? '');
      const summaryNorm = normalizeText(ep.summaryByLang[langCode] ?? '');
      const keyIdeasNorm = normalizeText((ep.keyIdeasByLang[langCode] ?? []).join(' '));
      const takeawayNorm = normalizeText(ep.takeawayByLang[langCode] ?? '');
      const segHeadingsNorm = normalizeText(
        ep.segments.map((s) => s.headingByLang[langCode] ?? '').join(' ')
      );
      const segScriptsNorm = normalizeText(
        ep.segments.map((s) => s.scriptByLang[langCode] ?? '').join(' ')
      );

      if (normQuery.length >= 4) {
        if (titleNorm.includes(normQuery)) langScore += 70;
        if (keyIdeasNorm.includes(normQuery)) langScore += 45;
        if (segHeadingsNorm.includes(normQuery)) langScore += 40;
        if (summaryNorm.includes(normQuery)) langScore += 32;
        if (segScriptsNorm.includes(normQuery)) langScore += 28;
      }

      const titleWords = new Set(titleNorm.split(' '));
      const speakerWords = new Set(speakerNorm.split(' '));
      const summaryWords = new Set(summaryNorm.split(' '));
      const keyIdeasWords = new Set(keyIdeasNorm.split(' '));
      const takeawayWords = new Set(takeawayNorm.split(' '));
      const segHeadingWords = new Set(segHeadingsNorm.split(' '));
      const segScriptWords = new Set(segScriptsNorm.split(' '));

      let matchedTokens = 0;
      for (const tok of tokens) {
        const hitTitle = titleWords.has(tok) || (tok.length >= 4 && titleNorm.includes(tok));
        const hitSpeaker =
          speakerWords.has(tok) || (tok.length >= 4 && speakerNorm.includes(tok));
        const hitIdeas =
          keyIdeasWords.has(tok) || (tok.length >= 4 && keyIdeasNorm.includes(tok));
        const hitHeadings =
          segHeadingWords.has(tok) || (tok.length >= 4 && segHeadingsNorm.includes(tok));
        const hitSummary =
          summaryWords.has(tok) || (tok.length >= 4 && summaryNorm.includes(tok));
        const hitScript =
          segScriptWords.has(tok) || (tok.length >= 4 && segScriptsNorm.includes(tok));
        const hitTakeaway =
          takeawayWords.has(tok) || (tok.length >= 4 && takeawayNorm.includes(tok));

        if (
          hitTitle ||
          hitSpeaker ||
          hitIdeas ||
          hitHeadings ||
          hitSummary ||
          hitScript ||
          hitTakeaway
        ) {
          matchedTokens += 1;
        }

        if (hitTitle) langScore += 18;
        if (hitIdeas) langScore += 14;
        if (hitHeadings) langScore += 12;
        if (hitSpeaker) langScore += 12;
        if (hitSummary) langScore += 10;
        if (hitScript) langScore += 8;
        if (hitTakeaway) langScore += 6;
      }

      if (tokens.length >= 2 && matchedTokens >= 2) {
        langScore += Math.round((matchedTokens / tokens.length) * 20);
      }

      if (langScore > bestLangScore) {
        bestLangScore = langScore;
      }
    }

    if (bestLangScore > 0) {
      results.push({ ep, score: bestLangScore });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}

function findRelatedAcademyLinks(
  questionId: string,
  pillarId: CategoryId,
  lang: LanguageCode,
  query?: string
): AcademyRecommendation[] {
  const exactEps = VISUAL_DEBATE_EPISODES.filter(
    (ep) => ep.relatedQuestionId === questionId
  );
  const queryRankedEps = query
    ? scoreVisualDebatesAcrossLanguages(query)
        .filter((item) => item.score >= 22)
        .map((item) => item.ep)
    : [];
  const pillarEps = VISUAL_DEBATE_EPISODES.filter(
    (ep) => ep.relatedQuestionId !== questionId && ep.pillarId === pillarId
  );

  const combined: VisualDebateEpisode[] = [];
  const seen = new Set<string>();
  for (const ep of [...exactEps, ...queryRankedEps, ...pillarEps]) {
    if (!seen.has(ep.id)) {
      seen.add(ep.id);
      combined.push(ep);
    }
  }

  return combined.slice(0, 3).map((ep) => ({
    kind: 'episode' as const,
    id: ep.id,
    title: ep.titleByLang[lang] ?? ep.titleByLang.ar,
    subtitle: ep.speakerByLang[lang] ?? ep.speakerByLang.ar,
    durationLabel: ep.durationLabel,
    format: ep.format,
  }));
}

function scoreMultilingualFields(
  query: string,
  primaryByLang: Array<Record<LanguageCode, string> | undefined>,
  secondaryByLang: Array<Record<LanguageCode, string> | undefined>,
  extraTerms?: string[]
): number {
  const normQuery = normalizeText(query);
  const tokens = tokenize(query);
  if (!normQuery && tokens.length === 0) return 0;

  let bestScore = 0;

  for (const langCode of VIDEO_LANG_CODES) {
    let langScore = 0;
    const primaryNorm = normalizeText(
      primaryByLang.map((m) => m?.[langCode] ?? '').join(' ')
    );
    const secondaryNorm = normalizeText(
      secondaryByLang.map((m) => m?.[langCode] ?? '').join(' ')
    );

    if (normQuery.length >= 4) {
      if (primaryNorm.includes(normQuery)) langScore += 65;
      if (secondaryNorm.includes(normQuery)) langScore += 32;
    }

    const pWords = new Set(primaryNorm.split(' '));
    const sWords = new Set(secondaryNorm.split(' '));
    let matchedToks = 0;
    for (const tok of tokens) {
      const hitP = pWords.has(tok) || (tok.length >= 4 && primaryNorm.includes(tok));
      const hitS = sWords.has(tok) || (tok.length >= 4 && secondaryNorm.includes(tok));
      if (hitP || hitS) matchedToks += 1;
      if (hitP) langScore += 18;
      if (hitS) langScore += 8;
    }
    if (tokens.length >= 2 && matchedToks >= 2) {
      langScore += Math.round((matchedToks / tokens.length) * 18);
    }

    if (langScore > bestScore) bestScore = langScore;
  }

  if (extraTerms && extraTerms.length > 0) {
    const extraNorm = normalizeText(extraTerms.join(' '));
    const extraWords = new Set(extraNorm.split(' '));
    let extraScore = 0;
    for (const tok of tokens) {
      if (extraWords.has(tok) || (tok.length >= 4 && extraNorm.includes(tok))) {
        extraScore += 14;
      }
    }
    bestScore += Math.min(28, extraScore);
  }

  return bestScore;
}

function localizedEncStudyHeader(lang: LanguageCode, title: string): string {
  const map: Record<LanguageCode, string> = {
    ar: `نتائج البحث المباشر في الموسوعات الأزهرية الكاملة لمسألة: «${title}»`,
    ur: `ازہری موسوعات میں «${title}» کے متعلق مستند مباحث:`,
    fr: `Études et extraits directs des encyclopédies d’Al-Azhar pour « ${title} » :`,
    de: `Direkte Treffer aus den vollständigen Al-Azhar-Enzyklopädien zu „${title}“:`,
    nl: `Rechtstreekse studies uit de volledige Al-Azhar-encyclopedieën voor "${title}":`,
    tr: `“${title}” hakkında El-Ezher ansiklopedilerinden doğrudan ilmî bölümler:`,
    id: `Kajian langsung dari seluruh Ensiklopedia Al-Azhar untuk "${title}":`,
    es: `Estudios y extractos directos de las enciclopedias de Al-Azhar sobre «${title}»:`,
    en: `Direct Al-Azhar Encyclopedia studies & excerpts for "${title}":`,
  };
  return map[lang] ?? map.en;
}

export async function runLocalRafeeqyTurn(
  userMessage: string,
  history: ChatMessage[],
  uiLang: LanguageCode
): Promise<AzharChatTurnResponse> {
  const bundle = await loadAllQuestionsBundle();
  const detectedLang = detectQueryLanguage(userMessage, uiLang);
  const targetLang: LanguageCode = bundle[detectedLang] ? detectedLang : uiLang;
  const targetEntries = bundle[targetLang] ?? bundle.ar;

  // Recover active conversation context from the latest structured assistant turn
  const lastAssistantWithEntry = [...history]
    .reverse()
    .find((m) => m.role === 'assistant' && m.data?.structured_entry?.question_id);
  const lastEntryId = lastAssistantWithEntry?.data?.structured_entry?.question_id ?? null;
  const activeEntry = lastEntryId
    ? targetEntries.find((e) => e.id === lastEntryId) ?? null
    : null;
  const activeArEntry = lastEntryId
    ? bundle.ar.find((e) => e.id === lastEntryId) ?? null
    : null;

  const intent = detectIntent(userMessage, Boolean(activeEntry));
  const t = UI_TRANSLATIONS[targetLang] ?? UI_TRANSLATIONS.ar;

  // 1. Greeting intent
  if (intent === 'greeting') {
    const encCount = AZHAR_ENCYCLOPEDIAS.length;
    const bookCount = AZHAR_BOOKS.length;
    const greeting = buildLocalizedGreeting(targetLang, encCount, bookCount);

    const youthSample = targetEntries.find((e) => e.id === 'youth-01');
    const deismSample = targetEntries.find((e) => e.id === 'existential-11');
    const quantumSample = targetEntries.find((e) => e.id === 'science-08');

    return {
      reply_mode: 'clarify',
      conversational_reply: greeting,
      clarifying_questions: [
        targetEntries[0]?.question_title,
        youthSample?.question_title,
        deismSample?.question_title ?? quantumSample?.question_title,
      ].filter((q): q is string => Boolean(q)),
      suggested_followups: [],
      include_structured_entry: false,
      structured_entry: buildStructuredEntry(targetEntries[0]),
    };
  }

  // 2. Context-aware deep search inside all full-text encyclopedias for active topic
  if (activeEntry && intent === 'encyclopedias') {
    const queryStr = activeArEntry
      ? `${activeArEntry.question_title} ${activeArEntry.tags.slice(0, 2).join(' ')}`
      : userMessage;
    const hits = await fetchEncyclopediaKnowledge(queryStr);

    const headerMsg = localizedEncStudyHeader(targetLang, activeEntry.question_title);

    const bodyText =
      hits.length > 0
        ? [
            headerMsg,
            '',
            ...hits.slice(0, 4).map(
              (h, idx) =>
                `${idx + 1}. ${h.title} (${h.bookTitle} — ${t.bookPageLabel} ${h.pageNumber})\n${h.snippet}`
            ),
          ].join('\n\n')
        : `${headerMsg}\n\n• ${activeEntry.references.join('\n• ')}`;

    return {
      reply_mode: 'follow_up',
      conversational_reply: bodyText,
      clarifying_questions: [],
      suggested_followups: followupsForEntry(activeEntry, targetEntries, targetLang),
      include_structured_entry: true,
      structured_entry: buildStructuredEntry(activeEntry),
      encyclopedia_hits: hits,
    };
  }

  // 3. Context-aware follow-up intents on the active question
  if (activeEntry && intent !== 'search') {
    let reply = activeEntry.tldr_summary;
    if (intent === 'logic') {
      reply = `${t.logicalResponseLabel}:\n\n${activeEntry.logical_response}`;
    } else if (intent === 'scriptural') {
      reply = `${t.scripturalResponseLabel}:\n\n${activeEntry.scriptural_response}\n\n${t.referencesLabel}:\n• ${activeEntry.references.join('\n• ')}`;
    } else if (intent === 'references') {
      reply = `${t.referencesLabel}:\n\n• ${activeEntry.references.join('\n• ')}`;
    } else if (intent === 'summary') {
      reply = `${t.tldrLabel}:\n\n${activeEntry.tldr_summary}`;
    }

    return {
      reply_mode: 'follow_up',
      conversational_reply: reply,
      clarifying_questions: [],
      suggested_followups: followupsForEntry(activeEntry, targetEntries, targetLang),
      include_structured_entry: true,
      structured_entry: buildStructuredEntry(activeEntry),
    };
  }

  // 3b. Direct Certainty Path or Scholarly Glossary Concept Routing
  const normUserMsg = normalizeText(userMessage);
  const matchedStep = CERTAINTY_PATH_STEPS.find((step) =>
    Object.values(step.titleByLang).some((title) => normalizeText(title) === normUserMsg)
  );
  const isOverviewPathQuery =
    !matchedStep &&
    [
      'منهج اليقين',
      'مسار اليقين',
      'خطوات اليقين',
      'من اين ابدا',
      'خريطه اليقين',
      'certainty path',
      'seven steps',
      '7 steps',
      'how to start',
      'منہج یقین',
      'سات مراحل',
    ].some((kw) => normUserMsg.includes(normalizeText(kw)));

  if (matchedStep || isOverviewPathQuery) {
    const step = matchedStep ?? CERTAINTY_PATH_STEPS[0];
    const bookMeta = getAzharBookById(step.recommendedBookId);
    const stepTitle = step.titleByLang[targetLang] ?? step.titleByLang.ar;
    const stepSummary = step.summaryByLang[targetLang] ?? step.summaryByLang.ar;
    const stepPrinciple = step.keyPrincipleByLang[targetLang] ?? step.keyPrincipleByLang.ar;
    const stepAction = step.practicalActionByLang[targetLang] ?? step.practicalActionByLang.ar;

    const overviewList = isOverviewPathQuery
      ? '\n\n' +
        CERTAINTY_PATH_STEPS.map(
          (s) => `${s.stepNumber}. ${s.titleByLang[targetLang] ?? s.titleByLang.ar}`
        ).join('\n')
      : '';

    const encHits = await fetchEncyclopediaKnowledge(
      step.titleByLang.ar
    );

    const card: AzharScholarlyResponse = {
      question_id: step.id,
      category: t.certaintyPathTitle,
      formal_question: isOverviewPathQuery ? t.certaintyPathTitle : stepTitle,
      youth_phrasings: [userMessage],
      tldr_summary: stepPrinciple,
      deconstructing_fallacy: stepPrinciple,
      logical_and_historical_response: `${stepSummary}\n\n${t.certaintyActionLabel}:\n${stepAction}${overviewList}`,
      scriptural_evidence: [
        {
          type: t.certaintyKeyPrincipleLabel,
          text: stepPrinciple,
          reference: bookMeta
            ? `${bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar} — ${bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar}`
            : 'الأزهر الشريف',
          explanation: stepAction,
        },
      ],
      azhar_references: [
        ...(bookMeta
          ? [
              {
                book_title: bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar,
                author: bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar,
                book_id: bookMeta.id,
                page_number: 1,
              },
            ]
          : []),
        ...encHits.slice(0, 2).map((h) => ({
          book_title: `${h.bookTitle}: ${h.title}`,
          author: h.author,
          book_id: h.bookId,
          page_number: h.pageNumber,
        })),
      ],
      tags: [],
    };

    const nextStep =
      CERTAINTY_PATH_STEPS.find((s) => s.stepNumber === step.stepNumber + 1) ??
      CERTAINTY_PATH_STEPS[1];

    return {
      reply_mode: 'scholarly_answer',
      conversational_reply: `${isOverviewPathQuery ? t.certaintyPathTitle : stepTitle}\n\n${stepSummary}\n\n${t.certaintyKeyPrincipleLabel}:\n${stepPrinciple}\n\n${t.certaintyActionLabel}:\n${stepAction}${overviewList}`,
      clarifying_questions: [],
      suggested_followups: [
        nextStep.titleByLang[targetLang] ?? nextStep.titleByLang.ar,
        bookMeta
          ? bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar
          : t.exploreAllCta,
      ],
      include_structured_entry: true,
      structured_entry: card,
      encyclopedia_hits: encHits.slice(0, 3),
    };
  }

  const matchedGlossary = SCHOLARLY_GLOSSARY.find((item) =>
    Object.values(item.termByLang).some((term) => {
      const nt = normalizeText(term);
      const baseNt = normalizeText(term.replace(/\s*\([^)]*\)\s*/g, ' ').trim());
      return (
        normUserMsg === nt ||
        (baseNt.length >= 4 &&
          (normUserMsg === baseNt ||
            normUserMsg === normalizeText(`ما معنى ${baseNt}`) ||
            normUserMsg === normalizeText(`ما هو ${baseNt}`) ||
            normUserMsg === normalizeText(`ما هي ${baseNt}`) ||
            normUserMsg === normalizeText(`تعريف ${baseNt}`) ||
            normUserMsg === normalizeText(`what is ${baseNt}`)))
      );
    })
  );

  if (matchedGlossary) {
    const gTerm = matchedGlossary.termByLang[targetLang] ?? matchedGlossary.termByLang.ar;
    const gDef =
      matchedGlossary.definitionByLang[targetLang] ??
      matchedGlossary.definitionByLang.ar;
    const gClar =
      matchedGlossary.azharClarificationByLang[targetLang] ??
      matchedGlossary.azharClarificationByLang.ar;
    const bookMeta = getAzharBookById(matchedGlossary.relatedBookId);
    const encHits = await fetchEncyclopediaKnowledge(
      matchedGlossary.termByLang.ar.replace(/\([^)]*\)/g, '').trim()
    );

    const card: AzharScholarlyResponse = {
      question_id: `glossary-${matchedGlossary.id}`,
      category: t.glossaryTitle,
      formal_question: gTerm,
      youth_phrasings: [userMessage],
      tldr_summary: gDef,
      deconstructing_fallacy: gClar,
      logical_and_historical_response: `${gDef}\n\n${t.glossaryAzharNoteLabel}:\n${gClar}`,
      scriptural_evidence: [
        {
          type: t.glossaryAzharNoteLabel,
          text: gClar,
          reference: bookMeta
            ? `${bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar}`
            : 'الأزهر الشريف',
          explanation: gDef,
        },
      ],
      azhar_references: [
        ...(bookMeta
          ? [
              {
                book_title: bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar,
                author: bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar,
                book_id: bookMeta.id,
                page_number: 1,
              },
            ]
          : []),
        ...encHits.slice(0, 2).map((h) => ({
          book_title: `${h.bookTitle}: ${h.title}`,
          author: h.author,
          book_id: h.bookId,
          page_number: h.pageNumber,
        })),
      ],
      tags: [],
    };

    const relatedQ = targetEntries.find(
      (q) => q.category_id === matchedGlossary.relatedAxis
    );

    return {
      reply_mode: 'scholarly_answer',
      conversational_reply: `${gTerm}\n\n${gDef}\n\n${t.glossaryAzharNoteLabel}:\n${gClar}`,
      clarifying_questions: [],
      suggested_followups: [
        relatedQ?.question_title ?? t.certaintyPathTitle,
        bookMeta?.titleByLang[targetLang] ?? bookMeta?.titleByLang.ar ?? t.exploreAllCta,
      ],
      include_structured_entry: true,
      structured_entry: card,
      encyclopedia_hits: encHits.slice(0, 3),
    };
  }

  // 3c. Youth Faith Practical Case Studies Routing (direct match OR struggle-keyword match)
  const struggleCueWords = [
    'حاسس', 'اشعر', 'عندي', 'بعاني', 'مش عارف اعمل ايه', 'انقذني', 'اساعد نفسي', 'حاله شبابيه',
    'feel', 'struggling', 'relapse', 'burnout', 'case study', 'je ressens', 'ich fuhle', 'ik voel', 'hissediyorum', 'merasa', 'siento', 'محسوس',
  ];
  const hasStruggleCue = struggleCueWords.some((c) => normUserMsg.includes(normalizeText(c)));
  const matchedYouthCase =
    YOUTH_CASE_STUDIES.find((cs) =>
      Object.values(cs.titleByLang).some((title) => normalizeText(title) === normUserMsg)
    ) ??
    (hasStruggleCue
      ? YOUTH_CASE_STUDIES.find(
          (cs) =>
            cs.keywords.filter((kw) => normUserMsg.includes(normalizeText(kw))).length >= 2
        )
      : undefined);

  if (matchedYouthCase) {
    const csTitle = matchedYouthCase.titleByLang[targetLang] ?? matchedYouthCase.titleByLang.ar;
    const csTag = matchedYouthCase.tagByLang[targetLang] ?? matchedYouthCase.tagByLang.ar;
    const csScenario =
      matchedYouthCase.scenarioByLang[targetLang] ?? matchedYouthCase.scenarioByLang.ar;
    const csDiagnosis =
      matchedYouthCase.diagnosisByLang[targetLang] ?? matchedYouthCase.diagnosisByLang.ar;
    const csSteps =
      matchedYouthCase.remedyStepsByLang[targetLang] ?? matchedYouthCase.remedyStepsByLang.ar;
    const bookMeta = getAzharBookById(matchedYouthCase.relatedBookId);
    const relatedQ = targetEntries.find((q) => q.id === matchedYouthCase.relatedQuestionId);
    const encHits = await fetchEncyclopediaKnowledge(
      matchedYouthCase.keywords.slice(0, 3).join(' ')
    );

    const stepsFormatted = csSteps.map((s, idx) => `${idx + 1}. ${s}`).join('\n');
    const fullReply = `${csTitle}\n\n${t.youthCaseScenarioLabel}:\n${csScenario}\n\n${t.youthCaseDiagnosisLabel}:\n${csDiagnosis}\n\n${t.youthCaseRemedyLabel}:\n${stepsFormatted}`;

    const card: AzharScholarlyResponse = {
      question_id: matchedYouthCase.id,
      category: `${t.youthCasesTitle} · ${csTag}`,
      formal_question: csTitle,
      youth_phrasings: [csScenario],
      tldr_summary: csDiagnosis,
      deconstructing_fallacy: csDiagnosis,
      logical_and_historical_response: `${t.youthCaseScenarioLabel}:\n${csScenario}\n\n${t.youthCaseRemedyLabel}:\n${stepsFormatted}`,
      scriptural_evidence: relatedQ
        ? [
            {
              type: t.scripturalResponseLabel,
              text: relatedQ.scriptural_response,
              reference: relatedQ.references[0] ?? 'الأزهر الشريف',
              explanation: csDiagnosis,
            },
          ]
        : [],
      azhar_references: [
        ...(bookMeta
          ? [
              {
                book_title: bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar,
                author: bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar,
                book_id: bookMeta.id,
                page_number: 1,
              },
            ]
          : []),
        ...encHits.slice(0, 2).map((h) => ({
          book_title: `${h.bookTitle}: ${h.title}`,
          author: h.author,
          book_id: h.bookId,
          page_number: h.pageNumber,
        })),
      ],
      tags: relatedQ?.tags ?? [],
    };

    return {
      reply_mode: 'scholarly_answer',
      conversational_reply: fullReply,
      clarifying_questions: [],
      suggested_followups: [
        relatedQ?.question_title ?? t.certaintyPathTitle,
        bookMeta?.titleByLang[targetLang] ?? bookMeta?.titleByLang.ar ?? t.exploreAllCta,
      ],
      include_structured_entry: true,
      structured_entry: card,
      encyclopedia_hits: encHits.slice(0, 3),
    };
  }

  // 3c-2. Calm 3-Step Dialogue Guides Routing (direct guide click OR "how to reply calmly...")
  const calmDialogueCue = [
    'بهدوء', 'حوار هادئ', 'ازاي ارد على', 'كيف ارد على', 'دليل الحوار',
    'calm dialogue', 'answer calmly', 'respond calmly', 'dialogue calm',
    'ruhig antwort', 'kalm gesprek', 'sakin cevap', 'dialog tenang', 'dialogo sereno', 'پرسکون جواب',
  ].some((kw) => normUserMsg.includes(normalizeText(kw)));

  const matchedDialogue =
    CALM_DIALOGUE_GUIDES.find((g) =>
      Object.values(g.titleByLang).some((title) => normalizeText(title) === normUserMsg)
    ) ??
    (calmDialogueCue
      ? CALM_DIALOGUE_GUIDES.find((g) => {
          const guideTokens = tokenize(g.titleByLang[targetLang] ?? g.titleByLang.ar);
          const uTokens = tokenize(userMessage);
          return guideTokens.filter((gt) => uTokens.includes(gt)).length >= 2;
        })
      : undefined);

  if (matchedDialogue) {
    const gTitle = matchedDialogue.titleByLang[targetLang] ?? matchedDialogue.titleByLang.ar;
    const gContext =
      matchedDialogue.whenRaisedByLang[targetLang] ?? matchedDialogue.whenRaisedByLang.ar;
    const gSteps = matchedDialogue.stepsByLang[targetLang] ?? matchedDialogue.stepsByLang.ar;
    const gProof =
      matchedDialogue.coreProofByLang[targetLang] ?? matchedDialogue.coreProofByLang.ar;
    const bookMeta = getAzharBookById(matchedDialogue.relatedBookId);
    const relatedQ = targetEntries.find((q) => q.id === matchedDialogue.relatedQuestionId);
    const encHits = await fetchEncyclopediaKnowledge(
      relatedQ?.question_title ?? matchedDialogue.titleByLang.ar
    );

    const stepsFormatted = gSteps.map((s, idx) => `${idx + 1}. ${s}`).join('\n');
    const replyBody = `${gTitle}\n\n${t.dialogueWhenRaisedLabel}\n${gContext}\n\n${t.dialogueStepsLabel}:\n${stepsFormatted}\n\n${t.dialogueCoreProofLabel}:\n${gProof}`;

    const card: AzharScholarlyResponse = {
      question_id: matchedDialogue.id,
      category: t.dialogueTabLabel,
      formal_question: gTitle,
      youth_phrasings: [gContext],
      tldr_summary: gProof,
      deconstructing_fallacy: gContext,
      logical_and_historical_response: `${t.dialogueStepsLabel}:\n${stepsFormatted}`,
      scriptural_evidence: [
        {
          type: t.dialogueCoreProofLabel,
          text: gProof,
          reference: bookMeta
            ? bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar
            : 'الأزهر الشريف',
          explanation: gContext,
        },
      ],
      azhar_references: [
        ...(bookMeta
          ? [
              {
                book_title: bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar,
                author: bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar,
                book_id: bookMeta.id,
                page_number: 1,
              },
            ]
          : []),
        ...encHits.slice(0, 2).map((h) => ({
          book_title: `${h.bookTitle}: ${h.title}`,
          author: h.author,
          book_id: h.bookId,
          page_number: h.pageNumber,
        })),
      ],
      tags: relatedQ?.tags ?? [],
    };

    return {
      reply_mode: 'scholarly_answer',
      conversational_reply: replyBody,
      clarifying_questions: [],
      suggested_followups: [
        relatedQ?.question_title ?? t.certaintyPathTitle,
        bookMeta?.titleByLang[targetLang] ?? bookMeta?.titleByLang.ar ?? t.exploreAllCta,
      ],
      include_structured_entry: true,
      structured_entry: card,
      encyclopedia_hits: encHits.slice(0, 3),
    };
  }

  // 3c-3. Certainty Quiz Question Routing (when user clicks "Ask Rafeeqy" from Certainty Quiz)
  const matchedQuiz = CERTAINTY_QUIZ_QUESTIONS.find((qq) =>
    Object.values(qq.questionByLang).some((qText) => normalizeText(qText) === normUserMsg)
  );

  if (matchedQuiz) {
    const qText = matchedQuiz.questionByLang[targetLang] ?? matchedQuiz.questionByLang.ar;
    const correctAnswer =
      (matchedQuiz.optionsByLang[targetLang] ?? matchedQuiz.optionsByLang.ar)[
        matchedQuiz.correctIndex
      ];
    const exp =
      matchedQuiz.explanationByLang[targetLang] ?? matchedQuiz.explanationByLang.ar;
    const bookMeta = getAzharBookById(matchedQuiz.relatedBookId);
    const relatedQ = targetEntries.find((q) => q.id === matchedQuiz.relatedQuestionId);
    const encHits = await fetchEncyclopediaKnowledge(
      relatedQ?.question_title ?? matchedQuiz.questionByLang.ar
    );

    const replyBody = `${qText}\n\n✅ ${t.quizCorrectLabel}:\n${correctAnswer}\n\n${t.quizExplanationLabel}:\n${exp}`;

    const card: AzharScholarlyResponse = {
      question_id: matchedQuiz.id,
      category: t.quizTabLabel,
      formal_question: qText,
      youth_phrasings: [correctAnswer],
      tldr_summary: correctAnswer,
      deconstructing_fallacy: exp,
      logical_and_historical_response: `${exp}${
        relatedQ ? `\n\n${relatedQ.logical_response}` : ''
      }`,
      scriptural_evidence: relatedQ
        ? [
            {
              type: t.scripturalResponseLabel,
              text: relatedQ.scriptural_response,
              reference: relatedQ.references[0] ?? 'الأزهر الشريف',
              explanation: exp,
            },
          ]
        : [],
      azhar_references: [
        ...(bookMeta
          ? [
              {
                book_title: bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar,
                author: bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar,
                book_id: bookMeta.id,
                page_number: 1,
              },
            ]
          : []),
        ...encHits.slice(0, 2).map((h) => ({
          book_title: `${h.bookTitle}: ${h.title}`,
          author: h.author,
          book_id: h.bookId,
          page_number: h.pageNumber,
        })),
      ],
      tags: relatedQ?.tags ?? [],
    };

    return {
      reply_mode: 'scholarly_answer',
      conversational_reply: replyBody,
      clarifying_questions: [],
      suggested_followups: [
        relatedQ?.question_title ?? t.certaintyPathTitle,
        bookMeta?.titleByLang[targetLang] ?? bookMeta?.titleByLang.ar ?? t.exploreAllCta,
      ],
      include_structured_entry: true,
      structured_entry: card,
      encyclopedia_hits: encHits.slice(0, 3),
    };
  }

  // 3d. Documented Q&A Debate Books Shelf Intent Routing
  const isExplicitDebatesCatalogQuery = [
    'مناظرات موثقه',
    'كتب مناظرات',
    'كتب للمناظرات',
    'مناظره سؤال وجواب',
    'مناظرات سؤال وجواب',
    'هاتلي مناظره',
    'هاتلي مناظرات',
    'اعطني مناظره',
    'سؤال وجواب مع الملحدين',
    'اجوبه مسعده',
    'اسئله الملحد',
    'تخجيل من حرف',
    'البحث الصريح',
    'documented debates',
    'debate books',
    'q&a debate',
    'interfaith debates',
    'debates on atheism',
    'livres de debat',
    'munazara',
    'tartisma kitaplari',
    'buku debat',
    'libros de debate',
  ].some((kw) => normUserMsg.includes(normalizeText(kw)));

  if (isExplicitDebatesCatalogQuery) {
    const debateBookIds = [
      'turath-12002',
      'turath-7565',
      'turath-6546',
      'turath-22397',
      'deedat-debates',
      'turath-5705',
      'turath-6517',
      'turath-12725',
    ];
    const debateBooks = debateBookIds
      .map((id) => getAzharBookById(id))
      .filter((b): b is NonNullable<typeof b> => Boolean(b));

    const encHits = await fetchEncyclopediaKnowledge(
      buildArabicQueryForKnowledge(userMessage, 'مناظرة سؤال وجواب أسئلة الملحدة إظهار الحق')
    );

    const isArUr = targetLang === 'ar' || targetLang === 'ur';
    const introHeader =
      targetLang === 'ar'
        ? `تضم المكتبة الموثقة في «الزاهد» ${DEBATE_ENCYCLOPEDIA_IDS.length} موسوعةً وكتاباً لمناظرات موثقة وحوارات بنظام السؤال والجواب مع الملاحدة وأهل الكتاب وفق المنهج الأزهري المنضبط:`
        : targetLang === 'ur'
        ? `موسوعۃ الزاہد میں الحاد اور تقابلی ادیان پر مستند سوال و جواب مناظروں کی ${DEBATE_ENCYCLOPEDIA_IDS.length} بنیادی کتب و موسوعات شامل ہیں:`
        : `Al-Zahid's library curates ${DEBATE_ENCYCLOPEDIA_IDS.length} verified documented Q&A debate volumes & comparative dialogues refuting atheism and scriptural objections:`;

    const bookLines = debateBooks
      .map((b, i) => {
        const title = b.titleByLang[targetLang] ?? b.titleByLang.ar;
        const author = b.authorByLang[targetLang] ?? b.authorByLang.ar;
        return `${i + 1}. ${title} — ${author}`;
      })
      .join('\n');

    const card: AzharScholarlyResponse = {
      question_id: 'debates-catalog',
      category: t.encFilterDebates,
      formal_question: t.encFilterDebates,
      youth_phrasings: [userMessage],
      tldr_summary: t.encDebatesIntro,
      deconstructing_fallacy: t.encDebatesIntro,
      logical_and_historical_response: `${introHeader}\n\n${bookLines}`,
      scriptural_evidence: [
        {
          type: t.encFilterDebates,
          text: isArUr
            ? '﴿ادْعُ إِلَىٰ سَبِيلِ رَبِّكَ بِالْحِكْمَةِ وَالْمَوْعِظَةِ الْحَسَنَةِ ۖ وَجَادِلْهُم بِالَّتِي هِيَ أَحْسَنُ﴾ [النحل: ١٢٥]'
            : '“Invite to the way of your Lord with wisdom and good instruction, and argue with them in a way that is best.” [Qur’an 16:125]',
          reference: t.encFilterDebates,
          explanation: t.encDebatesIntro,
        },
      ],
      azhar_references: debateBooks.map((b) => ({
        book_title: `${b.titleByLang[targetLang] ?? b.titleByLang.ar} — ${b.authorByLang[targetLang] ?? b.authorByLang.ar}`,
        author: b.authorByLang[targetLang] ?? b.authorByLang.ar,
        book_id: b.id,
        page_number: 1,
      })),
      tags: [],
    };

    const followups =
      targetLang === 'ar'
        ? [
            'ما رد الشيخ أحمد ديدات وإظهار الحق على قضية التثليث والصلب؟',
            'الأجوبة المسعدة عن أسئلة الملحدة في كتاب تخجيل الهاشمي',
            'منهج القرآن الكريم في دعوة المشركين والحوار بالتي هي أحسن',
          ]
        : [
            'What does Ahmed Deedat say on Trinity, Crucifixion & the Bible?',
            'Explain God, creation & the Problem of Evil',
            'What is the Certainty Path for young seekers?',
          ];

    return {
      reply_mode: 'scholarly_answer',
      conversational_reply: `${introHeader}\n\n${bookLines}`,
      clarifying_questions: [],
      suggested_followups: followups,
      include_structured_entry: true,
      structured_entry: card,
      encyclopedia_hits: encHits.slice(0, 4),
    };
  }

  // Pre-score all 38 visual debate episodes across all 9 languages (titles, summaries, key ideas, transcripts)
  const scoredVideos = scoreVisualDebatesAcrossLanguages(userMessage);
  const topVideoMatch = scoredVideos[0];

  const buildVisualDebateResponse = async (
    targetEp: VisualDebateEpisode,
    isExactOrDirectHit: boolean
  ): Promise<AzharChatTurnResponse> => {
    const epTitle = targetEp.titleByLang[targetLang] ?? targetEp.titleByLang.ar;
    const epSpeaker = targetEp.speakerByLang[targetLang] ?? targetEp.speakerByLang.ar;
    const epSummary = targetEp.summaryByLang[targetLang] ?? targetEp.summaryByLang.ar;
    const epKeyIdeas =
      targetEp.keyIdeasByLang[targetLang] ?? targetEp.keyIdeasByLang.ar;
    const epTakeaway = targetEp.takeawayByLang[targetLang] ?? targetEp.takeawayByLang.ar;
    const keyIdeasFormatted = epKeyIdeas.map((idea) => `• ${idea}`).join('\n');
    const segmentsText = targetEp.segments
      .map(
        (seg) =>
          `${seg.headingByLang[targetLang] ?? seg.headingByLang.ar}\n${seg.scriptByLang[targetLang] ?? seg.scriptByLang.ar}`
      )
      .join('\n\n');

    const bookMeta = getAzharBookById(targetEp.relatedBookId);
    const relatedQ = targetEntries.find((q) => q.id === targetEp.relatedQuestionId);
    const encHits = await fetchEncyclopediaKnowledge(
      targetEp.titleByLang.ar.replace(/[()«»—:0-9]/g, ' ').trim()
    );

    const catalogIntro = !isExactOrDirectHit
      ? (targetLang === 'ar'
          ? 'تتوفر داخل المكتبة المرئية سلسلة مناظرات ومحاضرات وحوارات شبابية مصنفة بأسماء المشايخ والعلماء مع الملخص والأفكار الرئيسية والتفريغ الصوتي الكامل. أبرزها الآن:'
          : targetLang === 'ur'
          ? 'بصری کتب خانے میں علماء کے اسماء کے تحت مرتب مناظرات اور نوجوانوں کے سوال و جواب خلاصے، بنیادی نکات اور مکمل صوتی تفریغ کے ساتھ دستیاب ہیں:'
          : 'Curated visual debates, lectures, and youth dialogues organized by scholar are available directly with executive summaries, key ideas, and full 9-language spoken transcripts. Featured episode:') +
        '\n\n'
      : '';

    const replyBody = [
      `${catalogIntro}${epTitle}`,
      epSpeaker,
      '',
      epSummary,
      '',
      `${t.playerKeyIdeasHeading}:`,
      keyIdeasFormatted,
      '',
      `${t.playerTranscriptTab}:`,
      segmentsText,
      '',
      `${t.playerTakeawayLabel}:`,
      epTakeaway,
    ].join('\n');

    const relatedCandidates = [
      ...scoredVideos.map((s) => s.ep).filter((ep) => ep.id !== targetEp.id),
      ...VISUAL_DEBATE_EPISODES.filter(
        (ep) => ep.id !== targetEp.id && ep.pillarId === targetEp.pillarId
      ),
      ...VISUAL_DEBATE_EPISODES.filter((ep) => ep.id !== targetEp.id),
    ];
    const otherEps: VisualDebateEpisode[] = [];
    const seenOther = new Set<string>();
    for (const candidate of relatedCandidates) {
      if (!seenOther.has(candidate.id)) {
        seenOther.add(candidate.id);
        otherEps.push(candidate);
        if (otherEps.length >= 2) break;
      }
    }

    const academyLinks: AcademyRecommendation[] = [
      {
        kind: 'episode',
        id: targetEp.id,
        title: epTitle,
        subtitle: epSpeaker,
        durationLabel: targetEp.durationLabel,
        format: targetEp.format,
      },
      ...otherEps.map((ep) => ({
        kind: 'episode' as const,
        id: ep.id,
        title: ep.titleByLang[targetLang] ?? ep.titleByLang.ar,
        subtitle: ep.speakerByLang[targetLang] ?? ep.speakerByLang.ar,
        durationLabel: ep.durationLabel,
        format: ep.format,
      })),
    ];

    const card: AzharScholarlyResponse = {
      question_id: targetEp.id,
      category: t.debatesTabLabel,
      formal_question: epTitle,
      youth_phrasings: [epSpeaker, ...epKeyIdeas],
      tldr_summary: epSummary,
      deconstructing_fallacy: `${epSummary}\n\n${t.playerKeyIdeasHeading}:\n${keyIdeasFormatted}`,
      logical_and_historical_response: `${t.playerTranscriptTab}:\n${segmentsText}`,
      scriptural_evidence: [
        {
          type: t.playerTakeawayLabel,
          text: epTakeaway,
          reference: `${epSpeaker} · ${targetEp.durationLabel}`,
          explanation: epSummary,
        },
      ],
      azhar_references: [
        ...(bookMeta
          ? [
              {
                book_title: bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar,
                author: bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar,
                book_id: bookMeta.id,
                page_number: 1,
              },
            ]
          : []),
        ...encHits.slice(0, 2).map((h) => ({
          book_title: `${h.bookTitle}: ${h.title}`,
          author: h.author,
          book_id: h.bookId,
          page_number: h.pageNumber,
        })),
      ],
      tags: relatedQ?.tags ?? [],
    };

    return {
      reply_mode: 'scholarly_answer',
      conversational_reply: replyBody,
      clarifying_questions: [],
      suggested_followups: [
        relatedQ?.question_title ?? t.certaintyPathTitle,
        otherEps[0]?.titleByLang[targetLang] ?? otherEps[0]?.titleByLang.ar ?? t.debatesTabLabel,
      ],
      include_structured_entry: true,
      structured_entry: card,
      encyclopedia_hits: encHits.slice(0, 3),
      academy_links: academyLinks,
    };
  };

  // 3e. Visual Debates & 9:16 Reels Theater Routing (exact episode match OR explicit video/scholar request)
  const exactMatchedEpisode = VISUAL_DEBATE_EPISODES.find((ep) =>
    Object.values(ep.titleByLang).some((title) => normalizeText(title) === normUserMsg)
  );

  const isVisualDebatesQuery =
    Boolean(exactMatchedEpisode) ||
    [
      'المناظرات المرئية',
      'مناظرات مرئية',
      'مناظره مرئيه',
      'ريلز ازهري',
      'الريلز الازهرية',
      'فيديوهات الازهر',
      'فيديوهات مناظرات',
      'شورتس',
      'اسامه الازهري',
      'عبد الله رشدي',
      'هيثم طلعت',
      'النابلسي',
      'احمد الطيب',
      'احمد ديدات فيديو',
      'مناظرة ديدات',
      'الشعراوي فيديو',
      'مناظرة عبد الله رشدي',
      'طريق نور',
      'تساؤلات ايمانية',
      'شاب لا ديني',
      'تكوين',
      'زكريا اوزون',
      'خالد منتصر',
      'احمد عبده ماهر',
      'visual debates',
      'video debates',
      'tariq nour',
      'azhar reels',
      'debats video',
      'video-debatten',
      'video debatten',
      'goruntulu munazara',
      'debat video',
      'debates en video',
      'بصری مناظرات',
    ].some((kw) => normUserMsg.includes(normalizeText(kw)));

  if (isVisualDebatesQuery) {
    const targetEp =
      exactMatchedEpisode ?? topVideoMatch?.ep ?? VISUAL_DEBATE_EPISODES[0];
    return buildVisualDebateResponse(targetEp, Boolean(exactMatchedEpisode));
  }

  // 4. Semantic + Multilingual Scoring across the 100 curated Q&A entries
  const arEntries = bundle.ar;
  const queryTokens = tokenize(userMessage);
  const minScore = queryTokens.length <= 1 ? 12 : 20;
  const scored = arEntries
    .map((e) => ({
      id: e.id,
      score: scoreEntryAcrossLanguages(userMessage, bundle, e.id),
    }))
    .filter((item) => item.score >= minScore)
    .sort((a, b) => b.score - a.score);

  // Pre-score curated Azhar books catalog so explicit book/author requests aren't shadowed by weak Q&A or video keyword overlaps
  const bestBook = AZHAR_BOOKS.map((b) => ({
    b,
    score: scoreMultilingualFields(
      userMessage,
      [b.titleByLang, b.authorByLang],
      [b.descriptionByLang, b.subtitleByLang]
    ),
  })).sort((a, b) => b.score - a.score)[0];

  const buildAzharBookResponse = async (
    b: (typeof AZHAR_BOOKS)[number]
  ): Promise<AzharChatTurnResponse> => {
    const bTitle = b.titleByLang[targetLang] ?? b.titleByLang.ar;
    const bAuthor = b.authorByLang[targetLang] ?? b.authorByLang.ar;
    const bDesc = b.descriptionByLang[targetLang] ?? b.descriptionByLang.ar;
    const bSub = b.subtitleByLang[targetLang] ?? b.subtitleByLang.ar;
    const encHits = await fetchEncyclopediaKnowledge(
      `${b.titleByLang.ar} ${b.authorByLang.ar}`
    );
    const excerpts =
      encHits.length > 0
        ? '\n\n' +
          encHits
            .slice(0, 2)
            .map(
              (h, idx) =>
                `${idx + 1}. ${h.title} (${h.bookTitle} — ${t.bookPageLabel} ${h.pageNumber})\n${h.snippet}`
            )
            .join('\n\n')
        : '';

    return {
      reply_mode: 'scholarly_answer',
      conversational_reply: `${bTitle}\n${bAuthor}\n\n${bDesc}${excerpts}`,
      clarifying_questions: [],
      suggested_followups: [t.certaintyPathTitle, t.debatesTabLabel],
      include_structured_entry: true,
      structured_entry: {
        question_id: `book-${b.id}`,
        category: t.encyclopediasTitle,
        formal_question: bTitle,
        youth_phrasings: [bAuthor, bSub],
        tldr_summary: bDesc,
        deconstructing_fallacy: bSub,
        logical_and_historical_response: `${bDesc}${excerpts}`,
        scriptural_evidence: [
          {
            type: bAuthor,
            text: bDesc,
            reference: `${bTitle}`,
            explanation: bSub,
          },
        ],
        azhar_references: [
          {
            book_title: bTitle,
            author: bAuthor,
            book_id: b.id,
            page_number: 1,
          },
          ...encHits.slice(0, 2).map((h) => ({
            book_title: `${h.bookTitle}: ${h.title}`,
            author: h.author,
            book_id: h.bookId,
            page_number: h.pageNumber,
          })),
        ],
        tags: [],
      },
      encyclopedia_hits: encHits.slice(0, 3),
      academy_links: findRelatedAcademyLinks(
        '',
        b.relatedCategories[0] ?? 'existential',
        targetLang,
        userMessage
      ),
    };
  };

  // If the user's question directly matches a rich video's key ideas or spoken transcript strongly enough to outrank weak Q&A and books
  if (
    topVideoMatch &&
    topVideoMatch.score >= 55 &&
    topVideoMatch.score >= (bestBook?.score ?? 0) &&
    (scored.length === 0 || (scored[0].score < 70 && topVideoMatch.score > scored[0].score * 1.25))
  ) {
    return buildVisualDebateResponse(topVideoMatch.ep, true);
  }

  // If the user explicitly asks about an encyclopedia volume or scholar book and it outranks Q&A
  if (
    bestBook &&
    bestBook.score >= 55 &&
    (scored.length === 0 || (scored[0].score < 70 && bestBook.score > scored[0].score * 1.25))
  ) {
    return buildAzharBookResponse(bestBook.b);
  }

  // 5. No strong match in curated Q&A -> Score all study modules & catalog, then route to the genuinely highest-scoring match!
  if (scored.length === 0) {

    const bestGlossary = SCHOLARLY_GLOSSARY.map((item) => ({
      item,
      score: scoreMultilingualFields(
        userMessage,
        [item.termByLang],
        [item.definitionByLang, item.azharClarificationByLang]
      ),
    })).sort((a, b) => b.score - a.score)[0];

    const bestYouthCase = YOUTH_CASE_STUDIES.map((cs) => ({
      cs,
      score: scoreMultilingualFields(
        userMessage,
        [cs.titleByLang, cs.tagByLang],
        [cs.scenarioByLang, cs.diagnosisByLang],
        cs.keywords
      ),
    })).sort((a, b) => b.score - a.score)[0];

    const bestDialogue = CALM_DIALOGUE_GUIDES.map((g) => ({
      g,
      score: scoreMultilingualFields(
        userMessage,
        [g.titleByLang],
        [g.whenRaisedByLang, g.coreProofByLang]
      ),
    })).sort((a, b) => b.score - a.score)[0];

    const bestStep = CERTAINTY_PATH_STEPS.map((st) => ({
      st,
      score: scoreMultilingualFields(
        userMessage,
        [st.titleByLang],
        [st.summaryByLang, st.keyPrincipleByLang, st.practicalActionByLang]
      ),
    })).sort((a, b) => b.score - a.score)[0];

    const bestQuiz = CERTAINTY_QUIZ_QUESTIONS.map((qq) => ({
      qq,
      score: scoreMultilingualFields(
        userMessage,
        [qq.questionByLang],
        [qq.explanationByLang]
      ),
    })).sort((a, b) => b.score - a.score)[0];

    const bestAuxScore = Math.max(
      bestGlossary?.score ?? 0,
      bestYouthCase?.score ?? 0,
      bestDialogue?.score ?? 0,
      bestStep?.score ?? 0,
      bestQuiz?.score ?? 0
    );

    if (
      topVideoMatch &&
      topVideoMatch.score >= 28 &&
      topVideoMatch.score >= (bestBook?.score ?? 0) &&
      topVideoMatch.score >= bestAuxScore
    ) {
      return buildVisualDebateResponse(topVideoMatch.ep, true);
    }

    if (bestAuxScore >= 32 && bestAuxScore >= (bestBook?.score ?? 0)) {
      if (bestGlossary && bestGlossary.score === bestAuxScore) {
        const g = bestGlossary.item;
        const gTerm = g.termByLang[targetLang] ?? g.termByLang.ar;
        const gDef = g.definitionByLang[targetLang] ?? g.definitionByLang.ar;
        const gClar =
          g.azharClarificationByLang[targetLang] ?? g.azharClarificationByLang.ar;
        const bookMeta = getAzharBookById(g.relatedBookId);
        const encHits = await fetchEncyclopediaKnowledge(
          g.termByLang.ar.replace(/\([^)]*\)/g, '').trim()
        );
        const relatedQ = targetEntries.find((q) => q.category_id === g.relatedAxis);

        return {
          reply_mode: 'scholarly_answer',
          conversational_reply: `${gTerm}\n\n${gDef}\n\n${t.glossaryAzharNoteLabel}:\n${gClar}`,
          clarifying_questions: [],
          suggested_followups: [
            relatedQ?.question_title ?? t.certaintyPathTitle,
            bookMeta?.titleByLang[targetLang] ?? bookMeta?.titleByLang.ar ?? t.exploreAllCta,
          ],
          include_structured_entry: true,
          structured_entry: {
            question_id: `glossary-${g.id}`,
            category: t.glossaryTitle,
            formal_question: gTerm,
            youth_phrasings: [userMessage],
            tldr_summary: gDef,
            deconstructing_fallacy: gClar,
            logical_and_historical_response: `${gDef}\n\n${t.glossaryAzharNoteLabel}:\n${gClar}`,
            scriptural_evidence: [
              {
                type: t.glossaryAzharNoteLabel,
                text: gClar,
                reference: bookMeta
                  ? `${bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar}`
                  : 'الأزهر الشريف',
                explanation: gDef,
              },
            ],
            azhar_references: [
              ...(bookMeta
                ? [
                    {
                      book_title: bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar,
                      author: bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar,
                      book_id: bookMeta.id,
                      page_number: 1,
                    },
                  ]
                : []),
              ...encHits.slice(0, 2).map((h) => ({
                book_title: `${h.bookTitle}: ${h.title}`,
                author: h.author,
                book_id: h.bookId,
                page_number: h.pageNumber,
              })),
            ],
            tags: [],
          },
          encyclopedia_hits: encHits.slice(0, 3),
          academy_links: findRelatedAcademyLinks(
            relatedQ?.id ?? '',
            g.relatedAxis,
            targetLang,
            userMessage
          ),
        };
      }

      if (bestDialogue && bestDialogue.score === bestAuxScore) {
        const g = bestDialogue.g;
        const gTitle = g.titleByLang[targetLang] ?? g.titleByLang.ar;
        const gContext = g.whenRaisedByLang[targetLang] ?? g.whenRaisedByLang.ar;
        const gSteps = g.stepsByLang[targetLang] ?? g.stepsByLang.ar;
        const gProof = g.coreProofByLang[targetLang] ?? g.coreProofByLang.ar;
        const bookMeta = getAzharBookById(g.relatedBookId);
        const relatedQ = targetEntries.find((q) => q.id === g.relatedQuestionId);
        const encHits = await fetchEncyclopediaKnowledge(
          relatedQ?.question_title ?? g.titleByLang.ar
        );
        const stepsFormatted = gSteps.map((s, idx) => `${idx + 1}. ${s}`).join('\n');

        return {
          reply_mode: 'scholarly_answer',
          conversational_reply: `${gTitle}\n\n${t.dialogueWhenRaisedLabel}\n${gContext}\n\n${t.dialogueStepsLabel}:\n${stepsFormatted}\n\n${t.dialogueCoreProofLabel}:\n${gProof}`,
          clarifying_questions: [],
          suggested_followups: [
            relatedQ?.question_title ?? t.certaintyPathTitle,
            bookMeta?.titleByLang[targetLang] ?? bookMeta?.titleByLang.ar ?? t.exploreAllCta,
          ],
          include_structured_entry: true,
          structured_entry: {
            question_id: g.id,
            category: t.dialogueTabLabel,
            formal_question: gTitle,
            youth_phrasings: [gContext],
            tldr_summary: gProof,
            deconstructing_fallacy: gContext,
            logical_and_historical_response: `${t.dialogueStepsLabel}:\n${stepsFormatted}`,
            scriptural_evidence: [
              {
                type: t.dialogueCoreProofLabel,
                text: gProof,
                reference: bookMeta
                  ? bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar
                  : 'الأزهر الشريف',
                explanation: gContext,
              },
            ],
            azhar_references: [
              ...(bookMeta
                ? [
                    {
                      book_title: bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar,
                      author: bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar,
                      book_id: bookMeta.id,
                      page_number: 1,
                    },
                  ]
                : []),
              ...encHits.slice(0, 2).map((h) => ({
                book_title: `${h.bookTitle}: ${h.title}`,
                author: h.author,
                book_id: h.bookId,
                page_number: h.pageNumber,
              })),
            ],
            tags: relatedQ?.tags ?? [],
          },
          encyclopedia_hits: encHits.slice(0, 3),
          academy_links: findRelatedAcademyLinks(
            g.relatedQuestionId,
            g.pillarId,
            targetLang,
            userMessage
          ),
        };
      }

      if (bestYouthCase && bestYouthCase.score === bestAuxScore) {
        const cs = bestYouthCase.cs;
        const csTitle = cs.titleByLang[targetLang] ?? cs.titleByLang.ar;
        const csTag = cs.tagByLang[targetLang] ?? cs.tagByLang.ar;
        const csScenario = cs.scenarioByLang[targetLang] ?? cs.scenarioByLang.ar;
        const csDiagnosis = cs.diagnosisByLang[targetLang] ?? cs.diagnosisByLang.ar;
        const csSteps = cs.remedyStepsByLang[targetLang] ?? cs.remedyStepsByLang.ar;
        const bookMeta = getAzharBookById(cs.relatedBookId);
        const relatedQ = targetEntries.find((q) => q.id === cs.relatedQuestionId);
        const encHits = await fetchEncyclopediaKnowledge(cs.keywords.slice(0, 3).join(' '));
        const stepsFormatted = csSteps.map((s, idx) => `${idx + 1}. ${s}`).join('\n');

        return {
          reply_mode: 'scholarly_answer',
          conversational_reply: `${csTitle}\n\n${t.youthCaseScenarioLabel}:\n${csScenario}\n\n${t.youthCaseDiagnosisLabel}:\n${csDiagnosis}\n\n${t.youthCaseRemedyLabel}:\n${stepsFormatted}`,
          clarifying_questions: [],
          suggested_followups: [
            relatedQ?.question_title ?? t.certaintyPathTitle,
            bookMeta?.titleByLang[targetLang] ?? bookMeta?.titleByLang.ar ?? t.exploreAllCta,
          ],
          include_structured_entry: true,
          structured_entry: {
            question_id: cs.id,
            category: `${t.youthCasesTitle} · ${csTag}`,
            formal_question: csTitle,
            youth_phrasings: [csScenario],
            tldr_summary: csDiagnosis,
            deconstructing_fallacy: csDiagnosis,
            logical_and_historical_response: `${t.youthCaseScenarioLabel}:\n${csScenario}\n\n${t.youthCaseRemedyLabel}:\n${stepsFormatted}`,
            scriptural_evidence: relatedQ
              ? [
                  {
                    type: t.scripturalResponseLabel,
                    text: relatedQ.scriptural_response,
                    reference: relatedQ.references[0] ?? 'الأزهر الشريف',
                    explanation: csDiagnosis,
                  },
                ]
              : [],
            azhar_references: [
              ...(bookMeta
                ? [
                    {
                      book_title: bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar,
                      author: bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar,
                      book_id: bookMeta.id,
                      page_number: 1,
                    },
                  ]
                : []),
              ...encHits.slice(0, 2).map((h) => ({
                book_title: `${h.bookTitle}: ${h.title}`,
                author: h.author,
                book_id: h.bookId,
                page_number: h.pageNumber,
              })),
            ],
            tags: relatedQ?.tags ?? [],
          },
          encyclopedia_hits: encHits.slice(0, 3),
          academy_links: findRelatedAcademyLinks(
            cs.relatedQuestionId,
            relatedQ?.category_id ?? 'youth_faith',
            targetLang,
            userMessage
          ),
        };
      }

      if (bestStep && bestStep.score === bestAuxScore) {
        const st = bestStep.st;
        const bookMeta = getAzharBookById(st.recommendedBookId);
        const stepTitle = st.titleByLang[targetLang] ?? st.titleByLang.ar;
        const stepSummary = st.summaryByLang[targetLang] ?? st.summaryByLang.ar;
        const stepPrinciple = st.keyPrincipleByLang[targetLang] ?? st.keyPrincipleByLang.ar;
        const stepAction = st.practicalActionByLang[targetLang] ?? st.practicalActionByLang.ar;
        const encHits = await fetchEncyclopediaKnowledge(st.titleByLang.ar);

        return {
          reply_mode: 'scholarly_answer',
          conversational_reply: `${stepTitle}\n\n${stepSummary}\n\n${t.certaintyKeyPrincipleLabel}:\n${stepPrinciple}\n\n${t.certaintyActionLabel}:\n${stepAction}`,
          clarifying_questions: [],
          suggested_followups: [
            bookMeta?.titleByLang[targetLang] ?? bookMeta?.titleByLang.ar ?? t.exploreAllCta,
            t.certaintyPathTitle,
          ],
          include_structured_entry: true,
          structured_entry: {
            question_id: st.id,
            category: t.certaintyPathTitle,
            formal_question: stepTitle,
            youth_phrasings: [userMessage],
            tldr_summary: stepPrinciple,
            deconstructing_fallacy: stepPrinciple,
            logical_and_historical_response: `${stepSummary}\n\n${t.certaintyActionLabel}:\n${stepAction}`,
            scriptural_evidence: [
              {
                type: t.certaintyKeyPrincipleLabel,
                text: stepPrinciple,
                reference: bookMeta
                  ? `${bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar} — ${bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar}`
                  : 'الأزهر الشريف',
                explanation: stepAction,
              },
            ],
            azhar_references: [
              ...(bookMeta
                ? [
                    {
                      book_title: bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar,
                      author: bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar,
                      book_id: bookMeta.id,
                      page_number: 1,
                    },
                  ]
                : []),
              ...encHits.slice(0, 2).map((h) => ({
                book_title: `${h.bookTitle}: ${h.title}`,
                author: h.author,
                book_id: h.bookId,
                page_number: h.pageNumber,
              })),
            ],
            tags: [],
          },
          encyclopedia_hits: encHits.slice(0, 3),
          academy_links: findRelatedAcademyLinks(
            '',
            st.recommendedAxis,
            targetLang,
            userMessage
          ),
        };
      }

      if (bestQuiz && bestQuiz.score === bestAuxScore) {
        const qq = bestQuiz.qq;
        const qText = qq.questionByLang[targetLang] ?? qq.questionByLang.ar;
        const correctAnswer =
          (qq.optionsByLang[targetLang] ?? qq.optionsByLang.ar)[qq.correctIndex];
        const exp = qq.explanationByLang[targetLang] ?? qq.explanationByLang.ar;
        const bookMeta = getAzharBookById(qq.relatedBookId);
        const relatedQ = targetEntries.find((q) => q.id === qq.relatedQuestionId);
        const encHits = await fetchEncyclopediaKnowledge(
          relatedQ?.question_title ?? qq.questionByLang.ar
        );

        return {
          reply_mode: 'scholarly_answer',
          conversational_reply: `${qText}\n\n✅ ${t.quizCorrectLabel}:\n${correctAnswer}\n\n${t.quizExplanationLabel}:\n${exp}`,
          clarifying_questions: [],
          suggested_followups: [
            relatedQ?.question_title ?? t.certaintyPathTitle,
            bookMeta?.titleByLang[targetLang] ?? bookMeta?.titleByLang.ar ?? t.exploreAllCta,
          ],
          include_structured_entry: true,
          structured_entry: {
            question_id: qq.id,
            category: t.quizTabLabel,
            formal_question: qText,
            youth_phrasings: [correctAnswer],
            tldr_summary: correctAnswer,
            deconstructing_fallacy: exp,
            logical_and_historical_response: `${exp}${relatedQ ? `\n\n${relatedQ.logical_response}` : ''}`,
            scriptural_evidence: relatedQ
              ? [
                  {
                    type: t.scripturalResponseLabel,
                    text: relatedQ.scriptural_response,
                    reference: relatedQ.references[0] ?? 'الأزهر الشريف',
                    explanation: exp,
                  },
                ]
              : [],
            azhar_references: [
              ...(bookMeta
                ? [
                    {
                      book_title: bookMeta.titleByLang[targetLang] ?? bookMeta.titleByLang.ar,
                      author: bookMeta.authorByLang[targetLang] ?? bookMeta.authorByLang.ar,
                      book_id: bookMeta.id,
                      page_number: 1,
                    },
                  ]
                : []),
              ...encHits.slice(0, 2).map((h) => ({
                book_title: `${h.bookTitle}: ${h.title}`,
                author: h.author,
                book_id: h.bookId,
                page_number: h.pageNumber,
              })),
            ],
            tags: relatedQ?.tags ?? [],
          },
          encyclopedia_hits: encHits.slice(0, 3),
          academy_links: findRelatedAcademyLinks(
            qq.relatedQuestionId,
            qq.categoryId,
            targetLang,
            userMessage
          ),
        };
      }
    }

    if (bestBook && bestBook.score >= 34) {
      return buildAzharBookResponse(bestBook.b);
    }

    const knowledgeQuery = buildArabicQueryForKnowledge(userMessage);
    const encHits = await fetchEncyclopediaKnowledge(knowledgeQuery);

    const encIntroByLang: Record<LanguageCode, string> = {
      ar: 'هذه المسألة ليست ضمن البطاقات المختصرة المحررة، لكنني وجدت لها ردوداً موثقة مباشرةً داخل الموسوعات الأزهرية الكاملة:',
      ur: 'اس موضوع پر مستند ازہری موسوعات سے براہِ راست تفصیلات پیش ہیں:',
      fr: 'J’ai trouvé des réponses documentées directement dans les encyclopédies complètes d’Al-Azhar (sources arabes liées ci-dessous) :',
      de: 'Hierzu liegen dokumentierte Beiträge direkt in den vollständigen Al-Azhar-Enzyklopädien vor (Originalquellen unten verlinkt):',
      nl: 'Ik heb gedocumenteerde antwoorden gevonden rechtstreeks in de volledige Al-Azhar-encyclopedieën (bronnen hieronder gekoppeld):',
      tr: 'Bu konuda tam El-Ezher ansiklopedileri ve fetva arşivlerinde doğrudan belgeli cevaplar bulundu (kaynaklar aşağıda):',
      id: 'Ditemukan kajian terdokumentasi langsung di dalam Ensiklopedia Al-Azhar lengkap dan arsip fatwa (rujukan tertaut di bawah):',
      es: 'Se hallaron respuestas documentadas directamente en las enciclopedias completas de Al-Azhar (fuentes enlazadas abajo):',
      en: "I found documented answers directly inside the full Al-Azhar Encyclopedias, Tantawi's Tafsir & Fatwa archives (Arabic scholarly originals linked below):",
    };

    if (encHits.length > 0) {
      const lead = encHits[0];
      const introLine = encIntroByLang[targetLang] ?? encIntroByLang.en;

      const replyLines = [
        introLine,
        '',
        ...encHits.slice(0, 3).map(
          (h, i) =>
            `${i + 1}. ${h.title}\n${h.bookTitle}${h.sectionOrVolume ? ` (${h.sectionOrVolume})` : ''} — ${t.bookPageLabel} ${h.pageNumber}\n${h.snippet}`
        ),
      ].join('\n\n');

      const synthesizedCard: AzharScholarlyResponse = {
        question_id: `enc-${lead.bookId}-${lead.pageNumber}`,
        category: lead.bookTitle,
        formal_question: lead.title,
        youth_phrasings: [userMessage],
        tldr_summary: lead.snippet,
        deconstructing_fallacy: lead.snippet,
        logical_and_historical_response: encHits
          .slice(0, 3)
          .map((h) => `• ${h.title} (${h.bookTitle}):\n${h.snippet}`)
          .join('\n\n'),
        scriptural_evidence: [
          {
            type: lead.bookTitle,
            text: lead.snippet,
            reference: `${lead.author} — ${t.bookPageLabel} ${lead.pageNumber}`,
            explanation: lead.title,
          },
        ],
        azhar_references: encHits.map((h) => ({
          book_title: `${h.bookTitle}: ${h.title} (${t.bookPageLabel} ${h.pageNumber})`,
          author: h.author,
          book_id: h.bookId,
          page_number: h.pageNumber,
        })),
        tags: [],
      };

      const tpl = FOLLOWUP_TEMPLATES[targetLang] ?? FOLLOWUP_TEMPLATES.en;

      return {
        reply_mode: 'scholarly_answer',
        conversational_reply: replyLines,
        clarifying_questions: [],
        suggested_followups: [tpl.openPage, tpl.refs],
        include_structured_entry: true,
        structured_entry: synthesizedCard,
        encyclopedia_hits: encHits,
      };
    }

    // Honest no-match fallback natively localized in all 9 languages
    const noMatchByLang: Record<LanguageCode, string> = {
      ar: 'لم أجد تطابقاً دقيقاً لسؤالك داخل البطاقات المحررة أو الموسوعات الأزهرية الموثقة حالياً (حرصاً على عدم اختلاق أي فتوى أو معلومة غير محررة). يمكنك كتابة الكلمة المفتاحية الرئيسية أو اختيار أحد الموضوعات القريبة أدناه:',
      ur: 'آپ کے سوال کا براہِ راست مستند جواب موجودہ مدون ابواب یا ازہری موسوعات میں نہیں ملا۔ ازہری توثیق کے پابند رہتے ہوئے ہم غیر مصدقہ بات شامل نہیں کرتے۔ براہِ کرم بنیادی لفظ لکھیں یا قریبی عنوانات میں سے منتخب کریں:',
      fr: 'Aucune fiche ni étude d’Al-Azhar ne correspond exactement à votre formulation. Pour garantir la rigueur scientifique sans inventer de réponse, saisissez un mot-clé précis ou choisissez un thème proche ci-dessous :',
      de: 'Kein geprüfter Al-Azhar-Eintrag passte genau zu Ihrer Formulierung. Um streng dokumentiert zu bleiben, geben Sie bitte ein zentrales Stichwort ein oder wählen Sie unten ein Thema:',
      nl: 'Er is geen exacte overeenkomst gevonden in onze geverifieerde Al-Azhar-bronnen. Om strikt betrouwbaar te blijven zonder ongeverifieerde antwoorden, kiest u een kernwoord of een van de thema’s hieronder:',
      tr: 'Sorunuzla doğrudan eşleşen onaylı bir Ezher kaydı bulunamadı. İlmî emanet gereği doğrulanmamış bilgi üretilmemektedir; lütfen anahtar kelime yazın veya aşağıdan yakın bir başlık seçin:',
      id: 'Belum ditemukan entri Al-Azhar terverifikasi yang persis cocok. Demi menjaga amanah ilmiah tanpa mengarang fatwa, silakan tulis kata kunci utama atau pilih topik terdekat di bawah:',
      es: 'No se encontró una coincidencia exacta en nuestras fichas ni enciclopedias verificadas de Al-Azhar. Por rigor académico, escribe una palabra clave o elige un tema cercano abajo:',
      en: 'No exact vetted Al-Azhar entry or encyclopedia essay matched your phrasing. To preserve strict scholarly accuracy without fabricating unverified claims, please enter a core keyword or pick a topic below:',
    };

    return {
      reply_mode: 'clarify',
      conversational_reply: noMatchByLang[targetLang] ?? noMatchByLang.en,
      clarifying_questions: [
        targetEntries[0]?.question_title,
        targetEntries.find((e) => e.id === 'youth-01')?.question_title ?? targetEntries[8]?.question_title,
        targetEntries.find((e) => e.id === 'existential-11')?.question_title ?? targetEntries[34]?.question_title,
      ].filter((q): q is string => Boolean(q)),
      suggested_followups: [],
      include_structured_entry: false,
      structured_entry: buildStructuredEntry(targetEntries[0]),
    };
  }

  const top = scored[0];
  const second = scored[1];
  const matchedEntry = targetEntries.find((e) => e.id === top.id) ?? targetEntries[0];
  const matchedArEntry = arEntries.find((e) => e.id === top.id) ?? arEntries[0];

  // Check if query is broad / ambiguous (very short 1-2 word topic touching multiple entries)
  const wordCount = normalizeText(userMessage).split(' ').filter(Boolean).length;
  const isAmbiguous =
    Boolean(second) &&
    ((wordCount <= 2 && scored.length >= 2 && second.score >= top.score * 0.5) ||
      (wordCount <= 3 && top.score - second.score <= 22 && top.score < 80));

  if (isAmbiguous) {
    const topMatches = scored
      .slice(0, 3)
      .map((s) => targetEntries.find((e) => e.id === s.id))
      .filter((x): x is DoubtEntry => Boolean(x));

    const clarifyByLang: Record<LanguageCode, string> = {
      ar: `سؤالك يتصل بأكثر من مسألة محررة في «${matchedEntry.category}». أي زاوية تقصدها تحديداً لأعرض لك ردها الموثق؟`,
      ur: `آپ کا سوال ایک سے زیادہ موضوعات سے جڑا ہے۔ براہِ کرم واضح کریں کہ آپ کس پہلو کا جواب چاہتے ہیں:`,
      fr: `Votre question touche plusieurs fiches dans « ${matchedEntry.category} ». Quel aspect précis souhaitez-vous explorer ?`,
      de: `Ihre Frage berührt mehrere Einträge im Bereich „${matchedEntry.category}“. Welchen Aspekt möchten Sie genau klären?`,
      nl: `Uw vraag raakt meerdere onderwerpen binnen "${matchedEntry.category}". Welke specifieke invalshoek bedoelt u?`,
      tr: `Sorunuz “${matchedEntry.category}” başlığında birden fazla meseleye temas ediyor. Hangi açıdan cevaplamamı istersiniz?`,
      id: `Pertanyaan Anda menyentuh beberapa kajian dalam "${matchedEntry.category}". Sudut pandang mana yang ingin Anda bahas?`,
      es: `Tu pregunta abarca varios temas en «${matchedEntry.category}». ¿Qué enfoque concreto prefieres explorar?`,
      en: `Your question touches multiple curated topics in "${matchedEntry.category}". Which specific angle would you like me to answer?`,
    };

    return {
      reply_mode: 'clarify',
      conversational_reply: clarifyByLang[targetLang] ?? clarifyByLang.en,
      clarifying_questions: topMatches.map((m) => m.question_title),
      suggested_followups: [],
      include_structured_entry: false,
      structured_entry: buildStructuredEntry(matchedEntry),
    };
  }

  // Full scholarly answer from vetted Q&A entry + live matching encyclopedia citations
  const encHitsPromise = fetchEncyclopediaKnowledge(
    buildArabicQueryForKnowledge(userMessage, matchedArEntry.question_title)
  );

  const replyBody = [
    matchedEntry.question_title,
    '',
    `${t.tldrLabel}: ${matchedEntry.tldr_summary}`,
    '',
    `${t.logicalResponseLabel}:`,
    matchedEntry.logical_response,
    '',
    `${t.scripturalResponseLabel}:`,
    matchedEntry.scriptural_response,
  ].join('\n');

  const encHits = await encHitsPromise;

  return {
    reply_mode: 'scholarly_answer',
    conversational_reply: replyBody,
    clarifying_questions: [],
    suggested_followups: followupsForEntry(matchedEntry, targetEntries, targetLang),
    include_structured_entry: true,
    structured_entry: buildStructuredEntry(matchedEntry),
    encyclopedia_hits: encHits.slice(0, 3),
    academy_links: findRelatedAcademyLinks(
      matchedEntry.id,
      matchedEntry.category_id,
      targetLang,
      userMessage
    ),
  };
}

export interface YaqeenRafeeqyKnowledgeManifest {
  moduleId: 'yaqeen-doubts-rebuttals';
  languages: LanguageCode[];
  questionsByLang: Record<LanguageCode, DoubtEntry[]>;
  scholars: typeof SCHOLAR_TABS;
  visualDebates: VisualDebateEpisode[];
  encyclopedias: typeof AZHAR_ENCYCLOPEDIAS;
  books: typeof AZHAR_BOOKS;
  certaintyPath: typeof CERTAINTY_PATH_STEPS;
  glossary: typeof SCHOLARLY_GLOSSARY;
  youthCases: typeof YOUTH_CASE_STUDIES;
  dialogueGuides: typeof CALM_DIALOGUE_GUIDES;
  quizQuestions: typeof CERTAINTY_QUIZ_QUESTIONS;
}

/**
 * Unified knowledge feed exposing all 100 Q&As across 9 languages, scholar debates &
 * youth Q&A transcripts, Azhar encyclopedias, and study modules so the parent
 * Al-Zahid Islamic Encyclopedia's central Rafeeqy assistant can ingest them seamlessly.
 */
export async function getYaqeenRafeeqyKnowledgeManifest(): Promise<YaqeenRafeeqyKnowledgeManifest> {
  const bundle = await loadAllQuestionsBundle();
  return {
    moduleId: 'yaqeen-doubts-rebuttals',
    languages: Object.keys(UI_TRANSLATIONS) as LanguageCode[],
    questionsByLang: bundle,
    scholars: SCHOLAR_TABS,
    visualDebates: VISUAL_DEBATE_EPISODES,
    encyclopedias: AZHAR_ENCYCLOPEDIAS,
    books: AZHAR_BOOKS,
    certaintyPath: CERTAINTY_PATH_STEPS,
    glossary: SCHOLARLY_GLOSSARY,
    youthCases: YOUTH_CASE_STUDIES,
    dialogueGuides: CALM_DIALOGUE_GUIDES,
    quizQuestions: CERTAINTY_QUIZ_QUESTIONS,
  };
}

