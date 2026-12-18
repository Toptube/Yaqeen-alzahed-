import { useEffect, useState } from 'react';
import type { LanguageCode } from '../types/encyclopedia';

export type AzharAudioStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface AzharAudioSnapshot {
  activeKey: string | null;
  status: AzharAudioStatus;
  rate: number;
  activeSegmentIndex: number;
}

interface RawAudioUnit {
  kind: 'tts' | 'quran';
  text: string;
  lang: LanguageCode;
  trackIndex: number;
}

interface PreparedAudioUnit {
  urls: string[];
  trackIndex: number;
  isQuran: boolean;
}

class AzharContinuousAudioController {
  private audioEl: HTMLAudioElement | null = null;
  private activeKey: string | null = null;
  private status: AzharAudioStatus = 'idle';
  private rate = 1;
  private activeSegmentIndex = 0;
  private sessionSeq = 0;
  private units: RawAudioUnit[] = [];
  private preparedPromises = new Map<number, Promise<string[]>>();
  private objectUrlsToRevoke = new Set<string>();
  private currentUnitIndex = 0;
  private currentSubIndex = 0;
  private onTrackChangeCb: ((trackIndex: number) => void) | null = null;
  private onFinishCb: (() => void) | null = null;
  private listeners = new Set<(snap: AzharAudioSnapshot) => void>();

  public getSnapshot(): AzharAudioSnapshot {
    return {
      activeKey: this.activeKey,
      status: this.status,
      rate: this.rate,
      activeSegmentIndex: this.activeSegmentIndex,
    };
  }

  public subscribe(fn: (snap: AzharAudioSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  private cleanupAudioElement() {
    if (this.audioEl) {
      this.audioEl.onended = null;
      this.audioEl.onerror = null;
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
    }
    this.objectUrlsToRevoke.forEach((url) => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore cleanup errors
      }
    });
    this.objectUrlsToRevoke.clear();
    this.preparedPromises.clear();
  }

  public stop() {
    this.sessionSeq += 1;
    this.cleanupAudioElement();
    this.units = [];
    this.activeKey = null;
    this.status = 'idle';
    this.activeSegmentIndex = 0;
    this.currentUnitIndex = 0;
    this.currentSubIndex = 0;
    this.onTrackChangeCb = null;
    this.onFinishCb = null;
    this.emit();
  }

  public pause() {
    if (this.audioEl && this.status === 'playing') {
      this.audioEl.pause();
      this.status = 'paused';
      this.emit();
    }
  }

  public async resume() {
    if (this.audioEl && this.status === 'paused') {
      try {
        await this.audioEl.play();
        this.status = 'playing';
        this.emit();
      } catch {
        this.stop();
      }
    }
  }

  public setRate(nextRate: number) {
    this.rate = nextRate;
    if (this.audioEl) {
      this.audioEl.playbackRate = nextRate;
      this.audioEl.preservesPitch = true;
    }
    this.emit();
  }

  private splitTextIntoSpeechChunks(text: string, maxChars = 210): string[] {
    const cleaned = text
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/[*_`#>~]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return [];

    const out: string[] = [];
    let rest = cleaned;
    while (rest.length > maxChars) {
      let cut = -1;
      const slice = rest.slice(0, maxChars);
      for (const delim of ['. ', '؟ ', '! ', '؛ ', '، ', ': ', ', ']) {
        const idx = slice.lastIndexOf(delim);
        if (idx > maxChars * 0.35 && idx + delim.length > cut) {
          cut = idx + delim.length;
        }
      }
      if (cut <= 0) {
        const sp = slice.lastIndexOf(' ');
        cut = sp > maxChars * 0.35 ? sp + 1 : maxChars;
      }
      const part = rest.slice(0, cut).trim();
      if (part) out.push(part);
      rest = rest.slice(cut).trim();
    }
    if (rest) out.push(rest);
    return out;
  }

  private parseMixedContentUnits(
    text: string,
    lang: LanguageCode,
    trackIndex: number
  ): RawAudioUnit[] {
    const units: RawAudioUnit[] = [];
    const versePattern = /﴿([^﴾]{4,600})﴾|(?:قال تعالى|قوله تعالى|لقوله تعالى)[:\s]*«([^»]{8,400})»/g;

    let lastIdx = 0;
    let m: RegExpExecArray | null;
    while ((m = versePattern.exec(text)) !== null) {
      const pre = text.slice(lastIdx, m.index).trim();
      if (pre) {
        for (const chunk of this.splitTextIntoSpeechChunks(pre)) {
          units.push({ kind: 'tts', text: chunk, lang, trackIndex });
        }
      }
      const quranCandidate = (m[1] || m[2] || '').trim();
      if (quranCandidate) {
        units.push({ kind: 'quran', text: quranCandidate, lang, trackIndex });
      }
      lastIdx = m.index + m[0].length;
    }

    const tail = text.slice(lastIdx).trim();
    if (tail) {
      for (const chunk of this.splitTextIntoSpeechChunks(tail)) {
        units.push({ kind: 'tts', text: chunk, lang, trackIndex });
      }
    }

    return units;
  }

  private async fetchBlobUrl(url: string, sessionId: number): Promise<string> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Audio fetch failed (${res.status})`);
    const blob = await res.blob();
    if (sessionId !== this.sessionSeq) return '';
    const objUrl = URL.createObjectURL(blob);
    this.objectUrlsToRevoke.add(objUrl);
    return objUrl;
  }

  private async resolveUnitUrls(index: number, sessionId: number): Promise<string[]> {
    if (index < 0 || index >= this.units.length || sessionId !== this.sessionSeq) {
      return [];
    }
    const existing = this.preparedPromises.get(index);
    if (existing) return existing;

    const unit = this.units[index];
    const promise = (async (): Promise<string[]> => {
      try {
        if (unit.kind === 'quran') {
          const qRes = await fetch(`/api/quran-audio?q=${encodeURIComponent(unit.text)}`);
          if (qRes.ok) {
            const payload = (await qRes.json()) as {
              matched?: boolean;
              ayahs?: Array<{ audioUrl: string }>;
            };
            if (payload.matched && Array.isArray(payload.ayahs) && payload.ayahs.length > 0) {
              const resolvedUrls: string[] = [];
              for (const ay of payload.ayahs) {
                if (sessionId !== this.sessionSeq) return [];
                try {
                  const blobUrl = await this.fetchBlobUrl(ay.audioUrl, sessionId);
                  if (blobUrl) resolvedUrls.push(blobUrl);
                } catch {
                  // Continue next ayah or fallback
                }
              }
              if (resolvedUrls.length > 0) return resolvedUrls;
            }
          }
          // Fallback to Arabic neural reading if excerpt was paraphrased/unmatched
          const fallbackTtsUrl = `/api/tts?lang=ar&text=${encodeURIComponent(unit.text)}`;
          const blobUrl = await this.fetchBlobUrl(fallbackTtsUrl, sessionId);
          return blobUrl ? [blobUrl] : [];
        }

        const ttsUrl = `/api/tts?lang=${encodeURIComponent(unit.lang)}&text=${encodeURIComponent(
          unit.text
        )}`;
        const blobUrl = await this.fetchBlobUrl(ttsUrl, sessionId);
        return blobUrl ? [blobUrl] : [];
      } catch {
        return [];
      }
    })();

    this.preparedPromises.set(index, promise);
    return promise;
  }

  private prebufferUpcoming(fromIndex: number, sessionId: number) {
    if (sessionId !== this.sessionSeq) return;
    if (fromIndex + 1 < this.units.length) {
      void this.resolveUnitUrls(fromIndex + 1, sessionId);
    }
    if (fromIndex + 2 < this.units.length) {
      void this.resolveUnitUrls(fromIndex + 2, sessionId);
    }
  }

  private async playAt(unitIdx: number, subIdx: number, sessionId: number) {
    if (sessionId !== this.sessionSeq) return;

    while (unitIdx < this.units.length) {
      if (sessionId !== this.sessionSeq) return;
      const unit = this.units[unitIdx];
      if (this.activeSegmentIndex !== unit.trackIndex) {
        this.activeSegmentIndex = unit.trackIndex;
        this.onTrackChangeCb?.(unit.trackIndex);
        this.emit();
      }

      this.prebufferUpcoming(unitIdx, sessionId);
      const urls = await this.resolveUnitUrls(unitIdx, sessionId);
      if (sessionId !== this.sessionSeq) return;

      if (urls.length === 0 || subIdx >= urls.length) {
        unitIdx += 1;
        subIdx = 0;
        continue;
      }

      this.currentUnitIndex = unitIdx;
      this.currentSubIndex = subIdx;

      if (!this.audioEl) {
        this.audioEl = new Audio();
      }
      const el = this.audioEl;
      el.onended = null;
      el.onerror = null;
      el.src = urls[subIdx];
      el.playbackRate = unit.kind === 'quran' ? 1 : this.rate;
      el.preservesPitch = true;

      el.onended = () => {
        if (sessionId !== this.sessionSeq) return;
        const nextSub = subIdx + 1;
        if (nextSub < urls.length) {
          void this.playAt(unitIdx, nextSub, sessionId);
        } else {
          void this.playAt(unitIdx + 1, 0, sessionId);
        }
      };

      el.onerror = () => {
        if (sessionId !== this.sessionSeq) return;
        const nextSub = subIdx + 1;
        if (nextSub < urls.length) {
          void this.playAt(unitIdx, nextSub, sessionId);
        } else {
          void this.playAt(unitIdx + 1, 0, sessionId);
        }
      };

      try {
        await el.play();
        if (sessionId !== this.sessionSeq) return;
        this.status = 'playing';
        this.emit();
        return;
      } catch {
        unitIdx += 1;
        subIdx = 0;
      }
    }

    if (sessionId === this.sessionSeq) {
      const doneCb = this.onFinishCb;
      this.stop();
      doneCb?.();
    }
  }

  public async toggleOrPlayText(
    key: string,
    text: string,
    lang: LanguageCode,
    rate = this.rate
  ) {
    if (this.activeKey === key) {
      if (this.status === 'playing') {
        this.pause();
        return;
      }
      if (this.status === 'paused') {
        await this.resume();
        return;
      }
    }
    await this.playSegmentTracks(key, [{ text }], lang, rate, 0);
  }

  public async playSegmentTracks(
    key: string,
    tracks: Array<{ text: string }>,
    lang: LanguageCode,
    rate = 1,
    startTrackIndex = 0,
    callbacks?: {
      onTrackChange?: (trackIndex: number) => void;
      onFinish?: () => void;
    }
  ) {
    this.stop();
    const sessionId = ++this.sessionSeq;
    this.activeKey = key;
    this.rate = rate;
    this.activeSegmentIndex = startTrackIndex;
    this.onTrackChangeCb = callbacks?.onTrackChange ?? null;
    this.onFinishCb = callbacks?.onFinish ?? null;
    this.status = 'loading';
    this.emit();

    const collected: RawAudioUnit[] = [];
    for (let i = startTrackIndex; i < tracks.length; i++) {
      const segText = tracks[i]?.text ?? '';
      if (!segText.trim()) continue;
      collected.push(...this.parseMixedContentUnits(segText, lang, i));
    }

    if (collected.length === 0) {
      this.stop();
      return;
    }

    this.units = collected;
    await this.playAt(0, 0, sessionId);
  }
}

export const azharAudioPlayer = new AzharContinuousAudioController();

export function useAzharAudioSnapshot(): AzharAudioSnapshot {
  const [snap, setSnap] = useState<AzharAudioSnapshot>(() => azharAudioPlayer.getSnapshot());

  useEffect(() => {
    return azharAudioPlayer.subscribe(setSnap);
  }, []);

  return snap;
}
