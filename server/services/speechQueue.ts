import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

export interface SynthesizeResult {
  chunks: Array<{ text: string; audio: string; marks: {start: number; text: string}[] }>;
  elevenLabsFailed: boolean;
  errorType?: "AUTH" | "QUOTA" | "NETWORK";
}

const MAX_CACHE_ENTRIES = 200;

export class SpeechQueueService {
  private static ttsCache: Map<string, SynthesizeResult> = new Map();

  private static resolveEdgeVoice(voiceName: string): string {
    const voiceNameStr = voiceName || "";
    const isCharles =
      voiceNameStr.toLowerCase().includes("charles") ||
      voiceNameStr === "abRFZIdN4pvo8ZPmGxHP" ||
      (!!process.env.ELEVENLABS_VOICE_ID_CHARLES &&
        voiceNameStr === process.env.ELEVENLABS_VOICE_ID_CHARLES);

    return isCharles ? "en-GB-RyanNeural" : "en-US-AriaNeural";
  }

  public static async synthesizeSpeech(
    text: string,
    voiceName: string
  ): Promise<SynthesizeResult> {
    const cleanText = text.trim();
    if (!cleanText) {
      return { chunks: [], elevenLabsFailed: false };
    }

    const edgeVoice = this.resolveEdgeVoice(voiceName);
    const cacheKey = `${edgeVoice}:${cleanText}`;

    const cached = this.ttsCache.get(cacheKey);
    if (cached) return cached;

    const tts = new MsEdgeTTS({
      connectionTimeoutMs: 10000,
      synthesisTimeoutMs: 20000,
    });

    try {
      await tts.setMetadata(
        edgeVoice,
        OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, { sentenceBoundaryEnabled: true, wordBoundaryEnabled: false }
      );

      const { audioStream, metadataStream } = tts.toStream(cleanText);
      const marks: {start: number; text: string}[] = [];
      metadataStream?.on("error", error => console.warn("Speech timing unavailable", error));
      metadataStream?.on("data", chunk => {
        try {
          for (const {Type, Data} of JSON.parse(chunk.toString()).Metadata) {
            if (Type === "SentenceBoundary" && Data.text?.Text && Number.isFinite(Data.Offset)) {
              marks.push({start: Data.Offset / 10_000_000, text: Data.text.Text.trim()});
            }
          }
        } catch { /* Audio can still play without timing metadata. */ }
      });
      const audioChunks: Buffer[] = [];

      for await (const chunk of audioStream) {
        audioChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }

      const audioBuffer = Buffer.concat(audioChunks);
      if (audioBuffer.length === 0) {
        throw new Error("Edge TTS returned empty audio buffer");
      }

      const result: SynthesizeResult = {
        chunks: [{ text: cleanText, audio: audioBuffer.toString("base64"), marks }],
        elevenLabsFailed: false,
      };

      if (this.ttsCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = this.ttsCache.keys().next().value;
        if (oldestKey) this.ttsCache.delete(oldestKey);
      }
      this.ttsCache.set(cacheKey, result);

      return result;
    } catch (err: any) {
      console.error("[EdgeTTS] Speech synthesis failed:", err?.message || err);
      return {
        chunks: [],
        elevenLabsFailed: true,
        errorType: "NETWORK",
      };
    } finally {
      try {
        tts.close();
      } catch {
        // Ignore close errors
      }
    }
  }
}
