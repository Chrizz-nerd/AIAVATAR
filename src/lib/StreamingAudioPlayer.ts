// src/lib/StreamingAudioPlayer.ts


export class StreamingAudioPlayer {
  private audioCtx: AudioContext | null = null;
  private worker: any;
  private waiting = new Set<() => void>();
  private generation = 0;
  private jobs = new Set<() => void>();
  private paused = false;
  private prepared = new Map<string, ReturnType<StreamingAudioPlayer["decode"]>>();
  private clock?: ReturnType<typeof setInterval>;
  private timeline?: { start: number; step: number; frames: number[][]; source: AudioBufferSourceNode };

  public attachLipSync(worker: any) {
    this.worker = worker;
    for (const wake of this.waiting) wake();
    return () => {
      if (this.worker !== worker) return;
      this.worker = undefined;
      this.clearPrepared();
    };
  }

  // Use the same audible position for mouth motion, subtitles and bookmarks.
  private audibleTime(ctx: AudioContext) {
    const stamp = ctx.getOutputTimestamp?.();
    if (!stamp?.performanceTime) return ctx.currentTime;
    const sinceSample = Math.max(0, performance.now() - stamp.performanceTime) / 1000;
    return Math.min(ctx.currentTime, stamp.contextTime + sinceSample);
  }

  public speechFrame() {
    const clip = this.timeline;
    const ctx = this.audioCtx;
    const idle = [0, 0, 0, 0, 0, 1];
    if (this.paused || !clip || !ctx || ctx.state !== "running") return idle;
    const now = this.audibleTime(ctx);
    const position = (now - clip.start) / clip.step;
    const index = Math.floor(position);
    const a = clip.frames[index];
    if (!a) return idle;
    const b = clip.frames[index + 1] ?? a;
    return a.map((value, i) => i >= 5 ? value : value + (b[i] - value) * (position - index));
  }

  private async analyze(audio: ArrayBuffer) {
    const frames: number[][] = [];
    let step = 0.05;
    // A lesson can arrive while the portrait is still loading.
    if (!this.worker && typeof document !== "undefined") {
      await new Promise<void>(resolve => {
        const wake = () => {
          clearTimeout(timeout);
          this.waiting.delete(wake);
          resolve();
        };
        const timeout = setTimeout(wake, 1800);
        this.waiting.add(wake);
      });
    }
    if (!this.worker) return { frames, step };
    const job = this.worker.processAudioFile(audio, {
      onStart: (data: { frameDuration: number }) => { step = data.frameDuration || step; },
      onBatch: ({ frames: values, startFrame, frameCount, vectorSize }: {
        frames: Float32Array; startFrame: number; frameCount: number; vectorSize: number;
      }) => {
        for (let i = 0; i < frameCount; i++) {
          frames[startFrame + i] = Array.from(values.subarray(i * vectorSize, (i + 1) * vectorSize));
        }
      }
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancel!: () => void;
    const abort = new Promise<void>(resolve => {
      cancel = () => { resolve(); job.cancel(); };
      this.jobs.add(cancel);
      timer = setTimeout(cancel, 8000);
    });
    try {
      await Promise.race([job.done, abort]);
    } finally {
      clearTimeout(timer);
      this.jobs.delete(cancel);
    }
    return { frames, step };
  }


  private clearPrepared() {
    for (const cancel of this.jobs) cancel();
    this.jobs.clear();
    for (const wake of this.waiting) wake();
    this.prepared.clear();
  }

  public initCtx() {
    const ctx = this.audioCtx ??= new AudioContext();
    if (!this.paused && ctx.state === "suspended") void ctx.resume();
    return ctx;
  }

  public pause() {
    this.paused = true;
    if (this.audioCtx) void this.audioCtx.suspend();
  }

  public resume() {
    this.paused = false;
    if (this.audioCtx) void this.audioCtx.resume();
  }

  private async decode(audio: string) {
    const ctx = this.initCtx();
    const bytes = Uint8Array.from(atob(audio), c => c.charCodeAt(0));
    const [buffer, motion] = await Promise.all([
      ctx.decodeAudioData(bytes.buffer.slice(0)),
      this.analyze(bytes.buffer).catch(error => {
        console.warn("Lip sync analysis failed", error);
        return {frames: [], step: 0.05};
      })
    ]);
    return {buffer, motion};
  }

  public prepare(audio: string) {
    const existing = this.prepared.get(audio);
    if (existing) return existing;
    const pending = this.decode(audio);
    if (this.prepared.size >= 3) this.prepared.delete(this.prepared.keys().next().value!);
    this.prepared.set(audio, pending);
    pending.catch(() => {
      if (this.prepared.get(audio) === pending) this.prepared.delete(audio);
    });
    return pending;
  }

  public position() {
    const clip = this.timeline;
    if (!clip || !this.audioCtx) return 0;
    return Math.max(0, this.paused ? this.audioCtx.currentTime - clip.start : this.audibleTime(this.audioCtx) - clip.start);
  }

  public async play(audio: string, text: string, options: {
    offset?: number;
    onProgress?: (fraction: number) => void;
    onEnd: () => void;
    onSentence: (text: string) => void;
    marks?: {start: number; text: string}[];
  }) {
    const generation = this.generation;
    const {buffer, motion} = await this.prepare(audio);
    if (generation !== this.generation) return;
    const ctx = this.initCtx();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    const offset = Math.min(options.offset ?? 0, Math.max(0, buffer.duration - 0.01));
    const when = ctx.currentTime;
    const start = when - offset;
    const marks = options.marks || [];
    let index = -1;
    const update = () => {
      if (this.paused || generation !== this.generation) return;
      const elapsed = (this.audibleTime(ctx)) - start;
      options.onProgress?.(Math.min(1, Math.max(0, elapsed / buffer.duration)));
      while (index + 1 < marks.length && elapsed >= marks[index + 1].start) {
        options.onSentence(marks[++index].text);
      }
    };
    source.onended = () => {
      if (generation !== this.generation || this.timeline?.source !== source) return;
      clearInterval(this.clock);
      this.timeline = undefined;
      source.disconnect();
      options.onEnd();
    };
    source.start(when, offset);
    this.timeline = {...motion, start, source};
    if (!marks.length) options.onSentence(text);
    update();
    if (marks.length || options.onProgress) this.clock = setInterval(update, 40);
  }

  public stop(clear = true) {
    this.generation++;
    clearInterval(this.clock);
    if (clear) this.clearPrepared();
    const source = this.timeline?.source;
    this.timeline = undefined;
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.paused = false;
  }
}
export const streamingAudioPlayer = new StreamingAudioPlayer();
