import {
  BookOpen,
  Check,
  Copy,
  Loader2,
  MessageCircleHeart,
  PlayCircle,
  RotateCcw,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  AzharScholarlyResponse,
  ChatMessage,
  DoubtEntry,
  LanguageCode,
  UITranslations,
} from '../types/encyclopedia';
import { detectQueryLanguage, runLocalRafeeqyTurn } from '../utils/rafeeqyEngine';
import { AudioReadButton } from './AudioReadButton';
import { ShareCardModal } from './ShareCardModal';

interface RafeeqyChatProps {
  t: UITranslations;
  lang: LanguageCode;
  questions: DoubtEntry[];
  messages: ChatMessage[];
  pendingPrompt?: string | null;
  onConsumePendingPrompt?: () => void;
  onUpdateMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void;
  onOpenBook?: (bookId: string, pageIndex?: number) => void;
  onOpenEpisode?: (episodeId: string) => void;
  onCloseDrawer?: () => void;
  isDrawer?: boolean;
}

const STARTER_PROMPTS_BY_LANG: Record<LanguageCode, string[]> = {
  ar: [
    'صاحبي بيسأل: لو ربنا رحيم ليه في شر وألم في الدنيا؟',
    'اعرض لي المناظرات المرئية والريلز الأزهرية للرد على الإلحاد داخل الموقع',
    'أريد مناظرة مرئية للدكتور عبد الله رشدي أو الدكتور هيثم طلعت حول حجية السنة والإلحاد',
    'هاتلي مناظرات موثقة بنظام السؤال والجواب في الرد على الملحدة والمشككين',
    'لو قال صديقك: «أنا أؤمن بوجود خالق، فلماذا أحتاج إلى دين ونبوة؟» (الربوبية)',
    'ما رد الشيخ أحمد ديدات وإظهار الحق على قضية التثليث والصلب؟',
  ],
  en: [
    'A friend asks: Why does God allow suffering if He is Merciful?',
    'Show me the Al-Azhar Visual Debates & short scholarly clips',
    'Show me full-length debates by Shaykh Ahmed Deedat and Dr. Abdullah Rushdy',
    'Show me documented Q&A debate books refuting atheism & scriptural claims',
    'When a friend says: "I believe in a Creator—why do I need religion or prophets?"',
    'What does Ahmed Deedat say on Trinity, Crucifixion & the Bible?',
  ],
  fr: [
    'Un ami demande : Pourquoi Dieu permet-Il la souffrance s’Il est Miséricordieux ?',
    'Affiche les débats vidéo et courtes réflexions d’Al-Azhar sur le site',
    'Montre-moi les grands débats d’Ahmed Deedat et du Dr Abdullah Rushdy',
    'Montrez-moi des livres de débats documentés (Questions-Réponses)',
    'Quand un ami dit : « Je crois en un Créateur, pourquoi aurais-je besoin d’une religion ? »',
    'Que répond Ahmed Deedat sur la Trinité et la Bible ?',
  ],
  de: [
    'Ein Freund fragt: Warum lässt Gott Leid zu, wenn Er barmherzig ist?',
    'Zeige mir die Video-Debatten und wissenschaftlichen Clips von Al-Azhar',
    'Zeige mir ausführliche Debatten von Scheich Ahmed Deedat und Dr. Abdullah Rushdy',
    'Zeige mir dokumentierte Streitgespräche (Frage & Antwort) zu Atheismus',
    'Wenn ein Freund sagt: „Ich glaube an einen Schöpfer – wozu brauche ich Religion?“',
    'Was antwortet Ahmed Deedat zu Trinität und Kreuzigung?',
  ],
  nl: [
    'Een vriend vraagt: Waarom laat God lijden toe als Hij Barmhartig is?',
    'Toon de video-debatten en korte clips van Al-Azhar direct binnen de site',
    'Toon volledige video-debatten van Sheikh Ahmed Deedat en Dr. Abdullah Rushdy',
    'Toon gedocumenteerde debatboeken (Vraag & Antwoord) over atheïsme',
    'Als een vriend zegt: "Ik geloof in een Schepper—waarom heb ik religie nodig?"',
    'Wat zegt Ahmed Deedat over de Drie-eenheid en de Bijbel?',
  ],
  tr: [
    'Bir arkadaşım soruyor: Allah rahmetliyse dünyada neden acı ve kötülük var?',
    'Site içindeki El-Ezher görüntülü münazara ve kısa video serilerini göster',
    'Şeyh Ahmed Didat ve Dr. Abdullah Rüşdî’nin tam münazaralarını göster',
    'Ateizme karşı belgeli soru-cevap münazara kitaplarını göster',
    'Bir arkadaş "Yaratıcıya inanıyorum, dine ve peygamberliğe ne gerek var?" derse',
    'Ahmed Didat Teslis ve İncil metinleri hakkında ne diyor?',
  ],
  id: [
    'Teman bertanya: Mengapa Tuhan membiarkan derita padahal Dia Maha Penyayang?',
    'Tampilkan debat video dan kajian ilmiah Al-Azhar langsung di dalam situs',
    'Tampilkan debat penuh Syekh Ahmed Deedat dan Dr. Abdullah Rushdy',
    'Tunjukkan kitab debat terdokumentasi (Tanya-Jawab) menghadapi ateisme',
    'Saat teman berkata: "Saya percaya Tuhan ada, mengapa saya perlu agama dan nabi?"',
    'Bagaimana jawaban Ahmed Deedat tentang Trinitas dan Alkitab?',
  ],
  es: [
    'Un amigo pregunta: ¿Por qué Dios permite el sufrimiento si es Misericordioso?',
    'Muéstrame los debates en video y breves reflexiones de Al-Azhar',
    'Muéstrame debates completos de Ahmed Deedat y el Dr. Abdullah Rushdy',
    'Muéstrame libros de debate documentados (Pregunta y Respuesta)',
    'Cuando un amigo dice: «Creo en un Creador, ¿por qué necesito religión o profetas?»',
    '¿Qué responde Ahmed Deedat sobre la Trinidad y la Biblia?',
  ],
  ur: [
    'ایک دوست پوچھتا ہے: اگر اللہ رحیم ہے تو دنیا میں تکلیف اور شر کیوں ہے؟',
    'ویب سائٹ کے اندر ازہری بصری مناظرات اور مختصر علمی بیانات دکھائیں',
    'شیخ احمد دیدات اور ڈاکٹر عبداللہ رشدی کے مکمل بصری مناظرات دکھائیں',
    'الحاد کے رد میں سوال و جواب پر مبنی مستند مناظرات کی کتابیں دکھائیں',
    'جب کوئی دوست کہے: "میں خالق کو مانتا ہوں، مجھے مذہب اور نبوت کی کیا ضرورت ہے؟"',
    'تثلیث اور بائبل کے حوالے سے شیخ احمد دیدات اور اظہار الحق کا کیا موقف ہے؟',
  ],
};

const ENC_HITS_HEADER_BY_LANG: Record<LanguageCode, string> = {
  ar: 'مباحث مطابقة داخل الموسوعات الكاملة (اضغط لفتح الصفحة):',
  ur: 'ازہری موسوعات میں متعلقہ ابواب (صفحہ کھولنے کے لیے کلک کریں):',
  fr: 'Études directes dans les encyclopédies complètes d’Al-Azhar :',
  de: 'Direkte Beiträge aus den vollständigen Al-Azhar-Enzyklopädien:',
  nl: 'Rechtstreekse studies uit de volledige Al-Azhar-encyclopedieën:',
  tr: 'Tam El-Ezher ansiklopedilerinden doğrudan eşleşen bölümler:',
  id: 'Kajian langsung dari seluruh Ensiklopedia Al-Azhar:',
  es: 'Estudios directos en las enciclopedias completas de Al-Azhar:',
  en: 'Direct studies from the full Al-Azhar Encyclopedias:',
};

const ACADEMY_HITS_HEADER_BY_LANG: Record<LanguageCode, string> = {
  ar: 'مناظرات مرئية وريلز ذات صلة (تفتح داخل الموقع):',
  ur: 'متعلقہ بصری مناظرات اور ریلز (اسی ویب سائٹ میں کھولیں):',
  fr: 'Débats vidéo et Reels liés (dans le site) :',
  de: 'Passende Video-Debatten & Reels (direkt in der App):',
  nl: 'Gerelateerde video-debatten en Reels (binnen de site):',
  tr: 'İlgili görüntülü münazaralar ve Reels (site içinde açılır):',
  id: 'Debat video & Reels terkait (dibuka langsung di dalam situs):',
  es: 'Debates en video y Reels relacionados (en el sitio):',
  en: 'Related Visual Debates & Reels (opens inside the app):',
};

function StructuredAzharCard({
  entry,
  t,
  onOpenBook,
}: {
  entry: AzharScholarlyResponse;
  t: UITranslations;
  onOpenBook?: (bookId: string, pageIndex?: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [copiedAnswer, setCopiedAnswer] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const handleCopyAnswer = async () => {
    const text = [
      entry.formal_question,
      '',
      `${t.tldrLabel}: ${entry.tldr_summary}`,
      '',
      `${t.logicalResponseLabel}:`,
      entry.logical_and_historical_response,
      '',
      `${t.scripturalResponseLabel}:`,
      ...entry.scriptural_evidence.map(
        (ev) => `- (${ev.type}) ${ev.text} [${ev.reference}]`
      ),
      '',
      `${t.scholarAzharRefsLabel}:`,
      ...entry.azhar_references.map((r) => `- ${r.book_title}`),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedAnswer(true);
      window.setTimeout(() => setCopiedAnswer(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="mt-3 rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] overflow-hidden">
      <div className="px-4 py-2.5 flex items-center justify-between gap-2 border-b border-[#E3DDD1] dark:border-[#1E343D]">
        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          className="text-start text-xs font-bold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
        >
          {entry.category} · {entry.formal_question}
        </button>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[11px] font-medium cursor-pointer"
          >
            <Share2 className="h-3 w-3 text-[#9A6616] dark:text-[#E5B254]" />
            <span>{t.shareCardButton}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyAnswer}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[11px] font-medium cursor-pointer"
          >
            {copiedAnswer ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copiedAnswer ? t.copied : t.copyAnswer}</span>
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-4 space-y-4 text-xs sm:text-sm">
          <div className="rounded bg-[#F1ECE1]/70 dark:bg-[#13262E] p-3 space-y-1">
            <p className="text-[11px] font-bold text-[#0D414F] dark:text-[#E5B254]">
              {t.tldrLabel}
            </p>
            <p className="leading-relaxed">{entry.tldr_summary}</p>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] font-bold text-[#0D414F] dark:text-[#E5B254]">
              {t.logicalResponseLabel}
            </p>
            <p className="leading-relaxed text-[#0F1F24]/90 dark:text-[#F2EDE2]/90 whitespace-pre-line">
              {entry.logical_and_historical_response}
            </p>
          </div>

          {entry.scriptural_evidence?.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#E3DDD1] dark:border-[#1E343D]">
              <p className="text-[11px] font-bold text-[#9A6616] dark:text-[#E5B254]">
                {t.scripturalResponseLabel}
              </p>
              {entry.scriptural_evidence.map((ev, i) => (
                <div
                  key={i}
                  className="rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-3 space-y-1"
                >
                  <p className="font-editorial text-base leading-loose text-[#0D414F] dark:text-[#E5B254]">
                    {ev.text}
                  </p>
                </div>
              ))}
            </div>
          )}

          {entry.azhar_references?.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-[#E3DDD1] dark:border-[#1E343D]">
              <p className="text-[11px] font-bold text-[#0D414F] dark:text-[#E5B254]">
                {t.scholarAzharRefsLabel}
              </p>
              {entry.azhar_references.map((ref, i) => (
                <div key={i} className="flex items-center gap-1.5 flex-wrap text-xs">
                  <BookOpen className="h-3.5 w-3.5 text-[#9A6616] dark:text-[#E5B254] shrink-0" />
                  {ref.book_id && onOpenBook ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenBook(ref.book_id!, ref.page_number ? Math.max(0, ref.page_number - 1) : 0)
                      }
                      className="text-start font-semibold text-[#0D414F] dark:text-[#E5B254] hover:underline cursor-pointer"
                    >
                      {ref.book_title}
                    </button>
                  ) : (
                    <span className="font-semibold">{ref.book_title}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!expanded && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="w-full py-2 text-[11px] font-semibold text-center text-[#0D414F] dark:text-[#E5B254] hover:bg-[#F1ECE1]/60 dark:hover:bg-[#13262E] transition-colors cursor-pointer"
        >
          {t.browseAxis}
        </button>
      )}

      <ShareCardModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        title={entry.formal_question}
        tldr={entry.tldr_summary}
        proofExcerpt={
          entry.scriptural_evidence?.[0]?.text ?? entry.logical_and_historical_response
        }
        references={entry.azhar_references?.map((r) => r.book_title) ?? []}
        categoryLabel={entry.category}
        t={t}
      />
    </div>
  );
}

export function RafeeqyChat({
  t,
  lang,
  messages,
  pendingPrompt,
  onConsumePendingPrompt,
  onUpdateMessages,
  onOpenBook,
  onOpenEpisode,
  onCloseDrawer,
  isDrawer = false,
}: RafeeqyChatProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const starters = STARTER_PROMPTS_BY_LANG[lang] ?? STARTER_PROMPTS_BY_LANG.en;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (content.length < 2 || loading) return;
    if (!textToSend) setInput('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content,
    };

    onUpdateMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const data = await runLocalRafeeqyTurn(content, messages, lang);
      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.conversational_reply.replace(/\*\*/g, ''),
        data,
      };
      onUpdateMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `e-${Date.now()}`,
        role: 'assistant',
        content: '',
        error: err instanceof Error ? err.message : 'Unexpected error occurred.',
      };
      onUpdateMessages((prev) => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pendingPrompt) {
      sendMessage(pendingPrompt);
      onConsumePendingPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  return (
    <div
      className={
        isDrawer
          ? 'flex flex-col h-full bg-[#F8F6F1] dark:bg-[#081216]'
          : 'max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex flex-col gap-5'
      }
    >
      {/* Header */}
      <div
        className={
          isDrawer
            ? 'px-4 py-3.5 border-b border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] flex items-center justify-between gap-3 shrink-0'
            : 'border-b border-[#E3DDD1] dark:border-[#1E343D] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3'
        }
      >
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-full bg-[#0D414F] dark:bg-[#E5B254] text-[#F8F6F1] dark:text-[#081216] flex items-center justify-center shrink-0">
            <MessageCircleHeart className="h-5 w-5" />
          </div>
          <div>
            <h1
              className={
                isDrawer
                  ? 'font-editorial text-lg font-bold text-[#0D414F] dark:text-[#F2EDE2]'
                  : 'font-editorial text-2xl sm:text-3xl font-bold text-[#0D414F] dark:text-[#F2EDE2]'
              }
            >
              {t.scholarTitle}
            </h1>
            {!isDrawer && (
              <p className="text-xs sm:text-sm text-[#4B5E63] dark:text-[#A4B7BD] mt-1">
                {t.scholarSubtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => onUpdateMessages(() => [])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-xs font-medium hover:border-[#0D414F] dark:hover:border-[#E5B254] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.scholarNewChat}</span>
            </button>
          )}
          {isDrawer && onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close"
              className="p-2 rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Thread */}
      <div
        className={
          isDrawer
            ? 'flex-1 overflow-y-auto p-4 space-y-4'
            : 'rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-4 sm:p-6 min-h-[420px] max-h-[65vh] overflow-y-auto space-y-4'
        }
      >
        {messages.length === 0 && (
          <div className="py-6 text-center space-y-5 max-w-xl mx-auto">
            <p className="text-sm text-[#4B5E63] dark:text-[#A4B7BD] leading-relaxed">
              {t.scholarSubtitle}
            </p>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#9A6616] dark:text-[#E5B254]">
                {t.scholarExamplesLabel}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {starters.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="text-start text-xs px-3 py-2 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[92%] sm:max-w-[85%] rounded-lg px-4 py-3 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[#0D414F] text-[#F8F6F1] dark:bg-[#E5B254] dark:text-[#081216]'
                  : 'border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-[#0F1F24] dark:text-[#F2EDE2]'
              }`}
            >
              {msg.error ? (
                <p className="text-red-600 dark:text-red-400 text-xs sm:text-sm">{msg.error}</p>
              ) : (
                <>
                  <p className="whitespace-pre-line">{msg.content}</p>

                  {msg.role === 'assistant' && msg.content.trim().length > 0 && (
                    <div className="mt-2.5 flex items-center justify-end">
                      <AudioReadButton
                        playerKey={`rafeeqy-msg-${msg.id}`}
                        text={msg.content}
                        lang={detectQueryLanguage(msg.content, lang)}
                        t={t}
                        compact
                      />
                    </div>
                  )}

                  {/* Clarifying Questions (if ambiguous or nuanced) */}
                  {msg.data?.clarifying_questions &&
                    msg.data.clarifying_questions.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] space-y-2">
                        <p className="text-xs font-bold text-[#9A6616] dark:text-[#E5B254]">
                          {t.scholarClarifyLabel}:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.data.clarifying_questions.map((cq, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => sendMessage(cq)}
                              className="text-start text-xs px-3 py-1.5 rounded border border-[#0D414F]/30 dark:border-[#E5B254]/40 bg-[#F8F6F1] dark:bg-[#081216] hover:border-[#0D414F] dark:hover:border-[#E5B254] cursor-pointer"
                            >
                              {cq}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Full Structured Al-Azhar Card */}
                  {msg.data?.include_structured_entry && msg.data?.structured_entry && (
                    <StructuredAzharCard
                      entry={msg.data.structured_entry}
                      t={t}
                      onOpenBook={onOpenBook}
                    />
                  )}

                  {/* Direct Visual Debate Episodes & Reels Links */}
                  {msg.data?.academy_links &&
                    msg.data.academy_links.length > 0 &&
                    onOpenEpisode && (
                      <div className="mt-3 pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] space-y-2">
                        <p className="text-[11px] font-bold text-[#0D414F] dark:text-[#E5B254]">
                          {ACADEMY_HITS_HEADER_BY_LANG[lang] ?? ACADEMY_HITS_HEADER_BY_LANG.en}
                        </p>
                        <div className="space-y-1.5">
                          {msg.data.academy_links.map((item, ai) => (
                            <button
                              key={`${item.kind}-${item.id}-${ai}`}
                              type="button"
                              onClick={() => onOpenEpisode(item.id)}
                              className="w-full text-start rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] px-3 py-2 hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer space-y-0.5"
                            >
                              <div className="flex items-center gap-2 text-[11px] font-bold text-[#0D414F] dark:text-[#E5B254]">
                                <PlayCircle className="h-3.5 w-3.5 shrink-0 text-[#9A6616] dark:text-[#E5B254]" />
                                <span className="truncate">{item.title}</span>
                              </div>
                              <p className="text-[11px] text-[#4B5E63] dark:text-[#A4B7BD] truncate">
                                {item.subtitle}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Direct Matching Pages Across Full Al-Azhar Encyclopedias */}
                  {msg.data?.encyclopedia_hits && msg.data.encyclopedia_hits.length > 0 && onOpenBook && (
                    <div className="mt-3 pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] space-y-2">
                      <p className="text-[11px] font-bold text-[#9A6616] dark:text-[#E5B254]">
                        {ENC_HITS_HEADER_BY_LANG[lang] ?? ENC_HITS_HEADER_BY_LANG.en}
                      </p>
                      <div className="space-y-1.5">
                        {msg.data.encyclopedia_hits.map((hit, hi) => (
                          <button
                            key={`${hit.bookId}-${hit.pageNumber}-${hi}`}
                            type="button"
                            onClick={() =>
                              onOpenBook(hit.bookId, Math.max(0, hit.pageNumber - 1))
                            }
                            className="w-full text-start rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] px-3 py-2 hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer space-y-0.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#0D414F] dark:text-[#E5B254]">
                              <span className="truncate">{hit.title}</span>
                              <span className="shrink-0 tabular-nums">
                                {t.bookPageLabel} {hit.pageNumber}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#4B5E63] dark:text-[#A4B7BD] truncate">
                              {hit.bookTitle}
                              {hit.sectionOrVolume ? ` · ${hit.sectionOrVolume}` : ''}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Context Follow-up Chips */}
                  {msg.data?.suggested_followups &&
                    msg.data.suggested_followups.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-[#E3DDD1] dark:border-[#1E343D] space-y-1.5">
                        <p className="text-[11px] font-semibold text-[#4B5E63] dark:text-[#A4B7BD]">
                          {t.scholarFollowupsLabel}:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.data.suggested_followups.map((fq, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => sendMessage(fq)}
                              className="text-start text-xs px-2.5 py-1 rounded border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] hover:border-[#0D414F] dark:hover:border-[#E5B254] cursor-pointer"
                            >
                              {fq}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                </>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] px-4 py-3 flex items-center gap-2 text-xs text-[#4B5E63] dark:text-[#A4B7BD]">
              <Loader2 className="h-4 w-4 animate-spin text-[#0D414F] dark:text-[#E5B254]" />
              <span>{t.scholarLoading}</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Chat Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className={
          isDrawer
            ? 'p-3 border-t border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] flex items-center gap-2 shrink-0'
            : 'flex items-center gap-2'
        }
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t.scholarInputPlaceholder}
          aria-label={t.scholarInputPlaceholder}
          className="flex-1 min-h-[46px] px-4 py-2 rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-sm text-[#0F1F24] dark:text-[#F2EDE2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D414F] dark:focus-visible:ring-[#E5B254]"
        />
        <button
          type="submit"
          disabled={loading || input.trim().length < 2}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[46px] rounded-md text-sm font-semibold bg-[#0D414F] text-[#F8F6F1] hover:bg-[#0A3440] disabled:opacity-50 dark:bg-[#E5B254] dark:text-[#081216] dark:hover:bg-[#D4A042] transition-colors cursor-pointer shrink-0"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">{t.scholarSubmit}</span>
        </button>
      </form>
    </div>
  );
}
