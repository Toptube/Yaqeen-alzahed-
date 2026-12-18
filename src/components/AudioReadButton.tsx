import React from 'react';
import { Loader2, Pause, Play, Square, Volume2 } from 'lucide-react';
import type { LanguageCode, UITranslations } from '../types/encyclopedia';
import { azharAudioPlayer, useAzharAudioSnapshot } from '../utils/azharAudioPlayer';

interface AudioReadButtonProps {
  playerKey: string;
  text: string;
  lang: LanguageCode;
  t: UITranslations;
  compact?: boolean;
  className?: string;
}

export const AudioReadButton: React.FC<AudioReadButtonProps> = ({
  playerKey,
  text,
  lang,
  t,
  compact = false,
  className = '',
}) => {
  const snap = useAzharAudioSnapshot();
  const isMine = snap.activeKey === playerKey;
  const isLoading = isMine && snap.status === 'loading';
  const isPlaying = isMine && snap.status === 'playing';
  const isPaused = isMine && snap.status === 'paused';

  const handlePrimaryClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    void azharAudioPlayer.toggleOrPlayText(playerKey, text, lang, snap.rate);
  };

  const handleStopClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    azharAudioPlayer.stop();
  };

  const primaryLabel = isLoading
    ? t.audioLoading
    : isPlaying
    ? t.audioPause
    : isPaused
    ? t.audioResume
    : t.audioListen;

  return (
    <div className={`inline-flex items-center gap-1.5 shrink-0 ${className}`}>
      <button
        type="button"
        onClick={handlePrimaryClick}
        aria-label={primaryLabel}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border font-medium transition-colors cursor-pointer ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-1.5 text-xs sm:text-sm'
        } ${
          isPlaying || isLoading
            ? 'border-emerald-600/40 bg-emerald-600 text-white hover:bg-emerald-700'
            : isPaused
            ? 'border-amber-600/40 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-700/60 hover:bg-amber-100'
            : 'border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800'
        }`}
      >
        {isLoading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : isPlaying ? (
          <Pause className="w-3.5 h-3.5 shrink-0" />
        ) : isPaused ? (
          <Play className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{primaryLabel}</span>
      </button>

      {(isPlaying || isPaused || isLoading) && (
        <button
          type="button"
          onClick={handleStopClick}
          aria-label={t.audioStop}
          title={t.audioStop}
          className="inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-stone-600 dark:text-zinc-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-zinc-800 p-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Square className="w-3.5 h-3.5 fill-current" />
        </button>
      )}
    </div>
  );
};
