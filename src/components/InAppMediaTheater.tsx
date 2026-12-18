import {
  CheckCircle2,
  FileText,
  ListChecks,
  Maximize2,
  Minimize2,
  Volume2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { VisualDebateEpisode } from '../data/visualDebates';
import type { LanguageCode, UITranslations } from '../types/encyclopedia';
import { azharAudioPlayer, useAzharAudioSnapshot } from '../utils/azharAudioPlayer';
import { AudioReadButton } from './AudioReadButton';

interface InAppMediaTheaterProps {
  episode: VisualDebateEpisode;
  lang: LanguageCode;
  t: UITranslations;
}

export function InAppMediaTheater({
  episode,
  lang,
  t,
}: InAppMediaTheaterProps) {
  const stageRootRef = useRef<HTMLDivElement>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeTab, setActiveTab] = useState<'summary' | 'transcript'>('summary');
  const [segmentIndex, setSegmentIndex] = useState(0);

  const audioSnap = useAzharAudioSnapshot();
  const episodeAudioKey = `episode-track:${episode.id}:${lang}`;
  const isEpisodeAudioActive = audioSnap.activeKey === episodeAudioKey;

  const segments = episode.segments;
  const isReels = episode.format === 'reels';
  const summaryText = episode.summaryByLang[lang] ?? episode.summaryByLang.ar;
  const keyIdeas = episode.keyIdeasByLang[lang] ?? episode.keyIdeasByLang.ar;

  const fullTranscriptText = useMemo(() => {
    const title = episode.titleByLang[lang] ?? episode.titleByLang.ar;
    const ideasBlock =
      keyIdeas.length > 0 ? `${t.playerKeyIdeasHeading}: ${keyIdeas.join('. ')}.` : '';
    const segs = segments
      .map(
        (s) =>
          `${s.headingByLang[lang] ?? s.headingByLang.ar}. ${s.scriptByLang[lang] ?? s.scriptByLang.ar}`
      )
      .join(' ');
    const takeaway = episode.takeawayByLang[lang] ?? episode.takeawayByLang.ar;
    return `${title}. ${summaryText} ${ideasBlock} ${segs} ${takeaway}`;
  }, [episode, segments, keyIdeas, summaryText, t.playerKeyIdeasHeading, lang]);

  // Reset theater state when episode or language switches
  useEffect(() => {
    setSegmentIndex(0);
    setActiveTab('summary');
    azharAudioPlayer.stop();
  }, [episode.id, episode.youtubeId, lang]);

  // Sync fullscreen exit via Esc
  useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      azharAudioPlayer.stop();
    };
  }, []);

  const handleToggleFullscreen = async () => {
    const el = stageRootRef.current;
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (el && el.requestFullscreen && !document.fullscreenElement) {
          await el.requestFullscreen();
        }
      } catch {
        // Fallback CSS fullscreen overlay still activates cleanly
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore
      }
    }
  };

  const handleSelectSegment = (idx: number) => {
    const clamped = Math.max(0, Math.min(segments.length - 1, idx));
    setSegmentIndex(clamped);
    const tracks = segments.map((s) => ({
      text: `${s.headingByLang[lang] ?? s.headingByLang.ar}. ${s.scriptByLang[lang] ?? s.scriptByLang.ar}`,
    }));
    void azharAudioPlayer.playSegmentTracks(episodeAudioKey, tracks, lang, 1, clamped, {
      onTrackChange: (trackIdx) => {
        setSegmentIndex(trackIdx);
      },
    });
  };

  const embedUrl = `https://www.youtube-nocookie.com/embed/${episode.youtubeId}?rel=0&modestbranding=1&playsinline=1`;

  const stageWrapperClass = isFullscreen
    ? 'fixed inset-0 z-50 bg-[#081216] text-[#F2EDE2] overflow-y-auto p-4 sm:p-8 flex flex-col justify-center'
    : 'rounded-lg border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] p-4 sm:p-6 space-y-5';

  const mediaFrameContainerClass = isReels
    ? isFullscreen
      ? 'mx-auto w-full max-w-[400px] aspect-[9/16]'
      : 'mx-auto w-full max-w-[320px] sm:max-w-[340px] aspect-[9/16]'
    : isFullscreen
      ? 'w-full aspect-video'
      : 'mx-auto w-full max-w-4xl aspect-video';

  return (
    <div ref={stageRootRef} className={stageWrapperClass}>
      {/* Adaptive Stage: Automatically fits Reels or Landscape without size/aspect buttons */}
      <div
        className={
          isReels ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start' : 'space-y-6'
        }
      >
        <div className={isReels ? 'lg:col-span-5' : ''}>
          <div
            className={`${mediaFrameContainerClass} rounded-lg overflow-hidden border border-[#1E343D] bg-[#081216] shadow-lg`}
          >
            <iframe
              key={embedUrl}
              src={embedUrl}
              title={episode.titleByLang[lang] ?? episode.titleByLang.ar}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>
        </div>

        {/* Synchronized Multilingual Summary, Key Ideas, Transcript & Audio Narration Panel */}
        <div className={isReels ? 'lg:col-span-7 space-y-4' : 'space-y-4'}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3DDD1] dark:border-[#1E343D] pb-3">
            <div
              role="tablist"
              aria-label={t.playerTranscriptTitle}
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'summary'}
                onClick={() => setActiveTab('summary')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md text-xs sm:text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'summary'
                    ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                    : 'border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254]'
                }`}
              >
                <ListChecks className="h-3.5 w-3.5 shrink-0" />
                <span>{t.playerSummaryAndIdeasTab}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'transcript'}
                onClick={() => setActiveTab('transcript')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md text-xs sm:text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'transcript'
                    ? 'border-[#0D414F] bg-[#0D414F] text-[#F8F6F1] dark:border-[#E5B254] dark:bg-[#E5B254] dark:text-[#081216]'
                    : 'border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-[#0F1F24] dark:text-[#F2EDE2] hover:border-[#0D414F] dark:hover:border-[#E5B254]'
                }`}
              >
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span>{t.playerTranscriptTab}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <AudioReadButton
                playerKey={`episode-full:${episode.id}:${lang}`}
                text={fullTranscriptText}
                lang={lang}
                t={t}
                compact
              />
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFullscreen ? t.playerExitFullscreen : t.playerFullscreen}
                title={isFullscreen ? t.playerExitFullscreen : t.playerFullscreen}
                className="inline-flex items-center justify-center p-2 min-h-[34px] min-w-[34px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] text-[#0D414F] dark:text-[#E5B254] hover:border-[#0D414F] dark:hover:border-[#E5B254] cursor-pointer shrink-0"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                )}
              </button>
            </div>
          </div>

          {activeTab === 'summary' ? (
            <div className="space-y-4">
              <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] p-4 sm:p-5 space-y-2">
                <p className="text-sm sm:text-base leading-relaxed text-[#0F1F24] dark:text-[#F2EDE2]">
                  {summaryText}
                </p>
              </div>

              <div className="rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] p-4 sm:p-5 space-y-3">
                <h4 className="text-xs sm:text-sm font-bold text-[#9A6616] dark:text-[#E5B254]">
                  {t.playerKeyIdeasHeading}
                </h4>
                <ul className="space-y-2.5">
                  {keyIdeas.map((idea, idx) => (
                    <li
                      key={`${episode.id}-idea-${idx}`}
                      className="flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed text-[#0F1F24] dark:text-[#F2EDE2]"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#0D414F] dark:text-[#E5B254]" />
                      <span>{idea}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveTab('transcript')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-md border border-[#E3DDD1] dark:border-[#1E343D] bg-white dark:bg-[#0E1C22] text-xs font-semibold text-[#0D414F] dark:text-[#E5B254] hover:border-[#0D414F] dark:hover:border-[#E5B254] transition-colors cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.playerTranscriptTab}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pe-1">
              {segments.map((seg, idx) => {
                const isCurrent = idx === segmentIndex;
                const isSpeakingThis =
                  isEpisodeAudioActive && isCurrent && audioSnap.status === 'playing';
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => handleSelectSegment(idx)}
                    className={`w-full text-start rounded-md border p-4 space-y-1.5 transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-[#0D414F] bg-[#0D414F]/5 dark:border-[#E5B254] dark:bg-[#E5B254]/10'
                        : 'border-[#E3DDD1] dark:border-[#1E343D] bg-[#F8F6F1] dark:bg-[#081216] hover:border-[#0D414F] dark:hover:border-[#E5B254]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#9A6616] dark:text-[#E5B254]">
                      {isSpeakingThis && <Volume2 className="h-3.5 w-3.5 shrink-0" />}
                      <span>{seg.headingByLang[lang] ?? seg.headingByLang.ar}</span>
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed text-[#0F1F24] dark:text-[#F2EDE2]">
                      {seg.scriptByLang[lang] ?? seg.scriptByLang.ar}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
