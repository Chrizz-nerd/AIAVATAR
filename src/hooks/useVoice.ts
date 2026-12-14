import { useState, useEffect, useRef } from "react";
import { Teacher } from "../types";
import { streamingAudioPlayer } from "../lib/StreamingAudioPlayer";

export type Bookmark = { chunk: number; offset: number; browserPart: number };
type Clip = { audio: string; marks?: { start: number; text: string }[] };
const clipKey = (voice: string, text: string) => JSON.stringify([voice, text.trim()]);

function voiceChunks(text: string) {
  const chunks: string[] = [];
  for (const sentence of text.split(/(?<=[.!?])\s+/).filter(Boolean)) {
    const last = chunks.length - 1;
    if (last >= 0 && chunks[last].length + sentence.length < 420) {
      chunks[last] += " " + sentence;
    } else {
      chunks.push(sentence);
    }
  }
  return chunks;
}

export default function useVoice() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const activePlaybackIdRef = useRef<number>(0);
  const activeFetchesRef = useRef<Map<string, Promise<Clip>>>(new Map());

  // Streaming prefetch cache
  const audioCacheRef = useRef<Map<string, Clip>>(new Map());

  useEffect(() => () => stopSpeechInternal(), []);

  const chunkIndex = useRef(0);
  const browserPart = useRef(0);
  const pendingOffset = useRef(0);
  const bookmark = (): Bookmark => ({
    chunk: chunkIndex.current,
    offset: streamingAudioPlayer.position() || pendingOffset.current,
    browserPart: browserPart.current
  });
  const paused = useRef(false);
  const deferred = useRef<(() => void) | null>(null);
  const [activeSentence, setActiveSentence] = useState("");
  const pauseSpeech = () => {
    paused.current = true;
    streamingAudioPlayer.pause();
    if (window.speechSynthesis?.speaking) window.speechSynthesis.pause();
    setIsSpeaking(false);
  };
  const resumeSpeech = () => {
    paused.current = false;
    setSpeechError(null);
    streamingAudioPlayer.resume();
    window.speechSynthesis?.resume();
    setIsSpeaking(true);
    const run = deferred.current;
    deferred.current = null;
    run?.();
  };
  const stopSpeechInternal = (clear = true) => {
    deferred.current = null;
    paused.current = false;
    setActiveSentence("");
    setSpeechError(null);
    activePlaybackIdRef.current++;
    // Stop precise audio source node playback
    streamingAudioPlayer.stop(clear);


    // Stop any active browser speechSynthesis fallback
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      } catch {
        // Ignore browser speech cancel errors
      }
    }

    setIsSpeaking(false);
  };

  const stopSpeech = () => {
    stopSpeechInternal();
  };

  /**
   * Helper to perform a deduplicated fetch request for TTS audio.
   * If a fetch for the same text is already in progress, returns the existing promise.
   */
  const fetchTTS = (text: string, voiceId: string): Promise<Clip> => {
    const cleanText = text.trim();
    const key = clipKey(voiceId, cleanText);
    const cached = audioCacheRef.current.get(key);
    if (cached) return Promise.resolve(cached);
    if (activeFetchesRef.current.has(key)) {
      return activeFetchesRef.current.get(key)!;
    }

    const promise = (async () => {
      try {
        const response = await fetch("/api/tts", {
          signal: AbortSignal.timeout(30000),
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: cleanText,
            voiceName: voiceId
          })
        });

        if (!response.ok) {
          throw new Error("NETWORK");
        }

        const { chunks, speechFailed } = await response.json();
        if (speechFailed) {
          throw new Error("SPEECH_FAILED");
        }

        if (!chunks || chunks.length === 0 || !chunks[0].audio) {
          throw new Error("NETWORK");
        }

        const cache = audioCacheRef.current;
        if (cache.size >= 60) cache.delete(cache.keys().next().value!);
        const clip: Clip = chunks[0];
        cache.set(key, clip);
        return clip;
      } finally {
        activeFetchesRef.current.delete(key);
      }
    })();

    activeFetchesRef.current.set(key, promise);
    return promise;
  };

  /**
   * Pre-loads / pre-fetches TTS audio in the background asynchronously
   * to eliminate network round-trip delays during stream queue playback.
   */
  const preloadVoice = async (text: string, voiceId: string) => {
    const cleanText = stripMarkdown(text).trim();
    const sentences = voiceChunks(cleanText);

    if (!sentences.length) return;
    try {
      await fetchTTS(sentences[0], voiceId);
    } catch { /* Playback retries and can use browser speech. */ }
  };

  const speakServerTTS = async (
    text: string,
    teacher: Teacher,
    onComplete: () => void,
    nextParagraph?: string,
    from?: Bookmark,
    onProgress?: (fraction: number) => void
  ) => {
    stopSpeechInternal(false);
    // Track unique playback ID to support clean asynchronous interruptions
    const myPlaybackId = activePlaybackIdRef.current;

    const cleanText = stripMarkdown(text).trim();
    
    const sentences = voiceChunks(cleanText);

    if (sentences.length === 0) {
      setIsSpeaking(false);
      onComplete();
      return;
    }

    let sentenceIndex = from?.chunk ?? 0;
    const total = sentences.reduce((sum, part) => sum + part.length, 0);

    const playNextSentence = async () => {
      // Abort playback chain if cancelled or superseded by another speech event
      if (myPlaybackId !== activePlaybackIdRef.current) {
        return;
      }

      if (paused.current) { deferred.current = playNextSentence; return; }
      if (sentenceIndex >= sentences.length) {
        setActiveSentence("");
        setIsSpeaking(false);
        onComplete();
        return;
      }

      const currentSentence = sentences[sentenceIndex];
      chunkIndex.current = sentenceIndex;
      const restoring = sentenceIndex === from?.chunk;
      pendingOffset.current = restoring ? from.offset : 0;
      browserPart.current = restoring ? from.browserPart : 0;
      const before = sentences.slice(0, sentenceIndex).reduce((sum, part) => sum + part.length, 0);
      let lastProgress = -1;
      const report = (fraction: number) => {
        if (fraction - lastProgress < 0.005) return;
        lastProgress = fraction;
        if (myPlaybackId === activePlaybackIdRef.current && !paused.current) {
          onProgress?.((before + currentSentence.length * fraction) / total);
        }
      };
      const offerRetry = () => {
        if (myPlaybackId !== activePlaybackIdRef.current) return;
        paused.current = true;
        setIsSpeaking(false);
        audioCacheRef.current.delete(clipKey(teacher.id, currentSentence));
        deferred.current = playNextSentence;
        setSpeechError("Audio stopped. Retry from this part of the lesson.");
      };

      const next = sentences[sentenceIndex + 1] || (nextParagraph && voiceChunks(stripMarkdown(nextParagraph).trim())[0]);
      const currentOptions = {
        offset: pendingOffset.current,
        onProgress: report,
        onSentence: setActiveSentence,
        onEnd: () => {
          if (myPlaybackId === activePlaybackIdRef.current) {
            sentenceIndex++;
            playNextSentence();
          }
        }
      };

      try {
        const request = fetchTTS(currentSentence, teacher.id);
        const upcoming = next ? fetchTTS(next, teacher.id).catch(() => null) : null;
        const clip = await request;
        if (myPlaybackId !== activePlaybackIdRef.current) return;
        if (paused.current) { deferred.current = playNextSentence; return; }
        setSpeechError(null);
        const play = async () => {
          if (myPlaybackId !== activePlaybackIdRef.current) return;
          if (!paused.current) setIsSpeaking(true);
          await streamingAudioPlayer.play(clip.audio, currentSentence, {...currentOptions, marks:clip.marks});
          const future = await upcoming;
          if (future && myPlaybackId === activePlaybackIdRef.current) {
            void streamingAudioPlayer.prepare(future.audio).catch(() => {});
          }
        };
        await play();

      } catch (e: any) {
        if (myPlaybackId !== activePlaybackIdRef.current) return;
        console.warn("Server TTS failed, falling back to browser speechSynthesis:", e);

        if (
          myPlaybackId === activePlaybackIdRef.current &&
          typeof window !== "undefined" &&
          "speechSynthesis" in window
        ) {
          setSpeechError(null);
          setIsSpeaking(!paused.current);

          // Keep browser fallback utterances short, even when server audio is grouped.
          const parts = currentSentence.match(/.{1,150}(?:\s+|$)|\S+/g) || [currentSentence];
          let part = Math.min(browserPart.current, parts.length - 1);
          const speakPart = () => {
            if (myPlaybackId !== activePlaybackIdRef.current) return;
            if (paused.current) { deferred.current = speakPart; return; }
            browserPart.current = part;
            report(part / parts.length);
            setActiveSentence(parts[part].trim());
            const utterance = new SpeechSynthesisUtterance(parts[part].trim());
            utterance.onboundary = event => report((part + event.charIndex / parts[part].length) / parts.length);
            const voices = window.speechSynthesis.getVoices();
            const preferredVoice =
              voices.find(v => v.name === teacher.voiceName) ||
              voices.find(v =>
                teacher.gender === "female"
                  ? v.lang.startsWith("en") && /aria|jenny|samantha|zira|female|google us/i.test(v.name)
                  : v.lang.startsWith("en") && /ryan|guy|daniel|david|\bmale\b|google uk english male/i.test(v.name)
              ) ||
              voices.find(v => v.lang.startsWith("en"));

            if (preferredVoice) utterance.voice = preferredVoice;
            utterance.pitch = teacher.pitch || 1;
            utterance.rate = Math.min(2, Math.max(0.5, teacher.rate || 1));

            let finished = false;
            const finishUtterance = () => {
              if (finished) return;
              finished = true;
              currentOptions.onEnd();
            };
            utterance.onend = () => {
              if (finished) return;
              if (++part === parts.length) return finishUtterance();
              finished = true;
              speakPart();
            };
            utterance.onerror = () => {
              if (myPlaybackId !== activePlaybackIdRef.current) return;
              if (finished) return;
              finished = true;
              offerRetry();
            };

            try { window.speechSynthesis.speak(utterance); } catch { offerRetry(); }
          };
          speakPart();
          return;
        }

        offerRetry();
      }
    };

    // Start playing the sentence queue
    playNextSentence();
  };

  const stripMarkdown = (raw: string): string => {
    return raw
      .replace(/(\*\*|__)(.*?)\1/g, "$2") // bold
      .replace(/(\*|_)(.*?)\1/g, "$2")   // italics
      .replace(/`([^`]+)`/g, "$1")         // code inline
      .replace(/^#{1,6}\s+/gm, "")               // headers
      .replace(/^-\s+/gm, "")                // bullet lists
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"); // links
  };

  const resumeAudio = () => {
    try {
      streamingAudioPlayer.initCtx();
    } catch (e) {
      console.warn("Failed to initialize AudioContext:", e);
    }
  };

  return {
    isSpeaking,
    speakServerTTS,
    stopSpeech,
    preloadVoice,
    speechError,
    bookmark, resumeAudio, pauseSpeech, resumeSpeech, activeSentence
  };
}
