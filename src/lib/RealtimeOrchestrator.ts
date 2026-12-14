import { FacialExpression, VisemeType } from "../types";

export type OrchestratorEventType =
  | "speech_start"
  | "speech_word"
  | "speech_viseme"
  | "speech_end"
  | "stream_text"
  | "stream_notes"
  | "stream_code"
  | "stream_emotion"
  | "interruption"
  | "status_change";

export interface OrchestratorEventMap {
  speech_start: { text: string };
  speech_word: { word: string };
  speech_viseme: { viseme: VisemeType; volume: number };
  speech_end: undefined;
  stream_text: { text: string };
  stream_notes: { notes: string[] };
  stream_code: { code: string };
  stream_emotion: { emotion: FacialExpression };
  interruption: undefined;
  status_change: { isSpeaking: boolean; isPlaying: boolean; isLectureActive: boolean };
}

export type OrchestratorHandler<T extends OrchestratorEventType> = (
  payload: OrchestratorEventMap[T]
) => void;

export interface DebugEvent {
  id: string;
  timestamp: number;
  event: OrchestratorEventType;
  payloadString: string;
}

export interface ActiveAsyncTask {
  id: string;
  name: string;
  startedAt: number;
}

export interface EmotionTransition {
  timestamp: number;
  from: FacialExpression;
  to: FacialExpression;
}

export interface BoardRenderEvent {
  timestamp: number;
  type: "notes" | "code" | "board_init";
  summary: string;
}

class RealtimeOrchestrator {
  private static instance: RealtimeOrchestrator | null = null;
  private currentSessionId: number = 0;
  private listeners: { [K in OrchestratorEventType]?: Array<any> } = {};

  private isSpeaking: boolean = false;
  private isPlaying: boolean = false;
  private isLectureActive: boolean = false;

  // Realtime observability metrics state
  private eventLogs: DebugEvent[] = [];
  private activeTasks: Map<string, ActiveAsyncTask> = new Map();
  private emotionHistory: EmotionTransition[] = [];
  private lastEmotion: FacialExpression = "happy";
  private boardHistory: BoardRenderEvent[] = [];
  
  // Audio / Stream Performance Timing
  public totalCharsStreamed: number = 0;
  public sseStartTime: number = 0;
  public sseFinishTime: number = 0;
  public initialVoicePlayDelayMs: number = 0;
  public audioFetchLatencies: number[] = [];

  private constructor() {}

  public static getInstance(): RealtimeOrchestrator {
    if (!RealtimeOrchestrator.instance) {
      RealtimeOrchestrator.instance = new RealtimeOrchestrator();
    }
    return RealtimeOrchestrator.instance;
  }

  /**
   * Safe Session Lifecycle Manager
   * Increments and registers a new active session ID to seamlessly invalidate
   * stale asynchronous triggers, background fetch promises, and stream queue processing loops.
   */
  public startNewSession(): number {
    this.currentSessionId += 1;
    this.addEventLog("status_change" as any, `New Session Initiated: ID ${this.currentSessionId}`);
    return this.currentSessionId;
  }

  public getCurrentSessionId(): number {
    return this.currentSessionId;
  }

  public isValidSession(id: number): boolean {
    return this.currentSessionId === id;
  }

  /**
   * Logger & Observer Instrumentation API
   */
  public addEventLog(event: OrchestratorEventType, payload: any): void {
    const payloadString = payload === undefined ? "" : JSON.stringify(payload);
    this.eventLogs.unshift({
      id: Math.random().toString(36).substring(2, 9),
      timestamp: Date.now(),
      event,
      payloadString,
    });
    // Keep bounded history lengths to prevent leakage
    if (this.eventLogs.length > 100) {
      this.eventLogs.pop();
    }
  }

  public getEventLogs(): DebugEvent[] {
    return this.eventLogs;
  }

  public clearEventLogs(): void {
    this.eventLogs = [];
  }

  /**
   * Async Connection Tracking
   */
  public registerAsyncTask(id: string, name: string): void {
    this.activeTasks.set(id, {
      id,
      name,
      startedAt: Date.now(),
    });
  }

  public resolveAsyncTask(id: string): void {
    this.activeTasks.delete(id);
  }

  public getActiveTasks(): ActiveAsyncTask[] {
    return Array.from(this.activeTasks.values());
  }

  /**
   * Dynamic timing tracking for stream throughput
   */
  public recordStreamChars(count: number): void {
    this.totalCharsStreamed += count;
  }

  public trackAudioLatency(latencyMs: number): void {
    this.audioFetchLatencies.push(latencyMs);
    if (this.audioFetchLatencies.length > 50) {
      this.audioFetchLatencies.shift();
    }
  }

  public trackEmotionTransition(to: FacialExpression): void {
    if (this.lastEmotion === to) return;
    this.emotionHistory.unshift({
      timestamp: Date.now(),
      from: this.lastEmotion,
      to,
    });
    this.lastEmotion = to;
    if (this.emotionHistory.length > 30) {
      this.emotionHistory.pop();
    }
  }

  public getEmotionTransitions(): EmotionTransition[] {
    return this.emotionHistory;
  }

  public trackBoardRender(type: "notes" | "code" | "board_init", summary: string): void {
    this.boardHistory.unshift({
      timestamp: Date.now(),
      type,
      summary,
    });
    if (this.boardHistory.length > 30) {
      this.boardHistory.pop();
    }
  }

  public getBoardHistory(): BoardRenderEvent[] {
    return this.boardHistory;
  }

  /**
   * Listener verification to identify unbound subscription handles
   */
  public getListenerCounts(): Record<OrchestratorEventType, number> {
    const counts: any = {};
    (Object.keys(this.listeners) as OrchestratorEventType[]).forEach((event) => {
      counts[event] = this.listeners[event]?.length || 0;
    });
    return counts;
  }

  /**
   * Event Subscription Interface
   */
  public on<T extends OrchestratorEventType>(
    event: T,
    handler: OrchestratorHandler<T>
  ): void {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event]!.push(handler);
    this.addEventLog(event, `+ Subscribe (${this.listeners[event]!.length} listeners active)`);
  }

  public off<T extends OrchestratorEventType>(
    event: T,
    handler: OrchestratorHandler<T>
  ): void {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event]!.filter((h) => h !== handler);
    this.addEventLog(event, `- Unsubscribe (${this.listeners[event]!.length} listeners active)`);
  }

  public emit<T extends OrchestratorEventType>(
    event: T,
    payload: OrchestratorEventMap[T]
  ): void {
    this.addEventLog(event, payload);

    if (event === "stream_emotion" && payload) {
      const p = payload as OrchestratorEventMap["stream_emotion"];
      this.trackEmotionTransition(p.emotion);
    }

    if (!this.listeners[event]) return;
    this.listeners[event]!.forEach((handler) => {
      try {
        handler(payload);
      } catch (err) {
        console.error(`Error in event handler '${event}':`, err);
      }
    });
  }

  /**
   * Triggers an immediate clean state-level interruption.
   * Invalidates any active sequences instantly and notifies all listeners.
   */
  public interrupt(): void {
    this.startNewSession(); // Invalidate past callbacks instantly
    this.isSpeaking = false;
    this.isPlaying = false;
    this.isLectureActive = false;
    
    // Clear timing indicators upon interruption
    this.totalCharsStreamed = 0;
    this.sseStartTime = 0;
    this.sseFinishTime = 0;
    this.initialVoicePlayDelayMs = 0;

    this.emit("interruption", undefined);
    this.emit("status_change", {
      isSpeaking: this.isSpeaking,
      isPlaying: this.isPlaying,
      isLectureActive: this.isLectureActive,
    });
  }

  /**
   * Clean updating of state variables with typed status change propagation.
   */
  public setStatus(updates: {
    isSpeaking?: boolean;
    isPlaying?: boolean;
    isLectureActive?: boolean;
  }): void {
    let changed = false;
    if (updates.isSpeaking !== undefined && updates.isSpeaking !== this.isSpeaking) {
      this.isSpeaking = updates.isSpeaking;
      changed = true;
    }
    if (updates.isPlaying !== undefined && updates.isPlaying !== this.isPlaying) {
      this.isPlaying = updates.isPlaying;
      changed = true;
    }
    if (updates.isLectureActive !== undefined && updates.isLectureActive !== this.isLectureActive) {
      this.isLectureActive = updates.isLectureActive;
      changed = true;
    }

    if (changed) {
      this.emit("status_change", {
        isSpeaking: this.isSpeaking,
        isPlaying: this.isPlaying,
        isLectureActive: this.isLectureActive,
      });
    }
  }

  public getStatus() {
    return {
      isSpeaking: this.isSpeaking,
      isPlaying: this.isPlaying,
      isLectureActive: this.isLectureActive,
    };
  }

  /**
   * Production-grade comprehensive system-level teardown.
   */
  public teardown(): void {
    this.interrupt();
    this.listeners = {};
    this.activeTasks.clear();
    this.audioFetchLatencies = [];
    this.emotionHistory = [];
    this.boardHistory = [];
  }
}

export const orchestrator = RealtimeOrchestrator.getInstance();
