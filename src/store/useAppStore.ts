import { create } from "zustand";
import { Teacher, Message, EmotionState } from "../types";
import { TEACHERS } from "../data/teachers";

interface AppState {
  // State
  selectedTeacher: Teacher;
  topicInput: string;
  currentTopic: string;
  activeExpression: EmotionState;
  blackboardNotes: string[];
  boardCode: string;
  lessonText: string;
  isLoading: boolean;
  history: Message[];
  useServerAudio: boolean;
  lectureParagraphs: string[];
  currentParaIndex: number;
  isLectureActive: boolean;
  isDoubtActive: boolean;
  doubtText: string;
  doubtAnswer: string;
  isDoubtLoading: boolean;
  spokenSentence: string;
  sentenceQueue: string[];
  userPlaybackSpeed: number;
  isBoardFullscreen: boolean;
  adaptiveStyle: "pragmatic" | "socratic" | "rigorous";
  isQuizActive: boolean;
  isQuizLoading: boolean;
  quizData: {
    question: string;
    options: string[];
    correctAnswer: number;
    explanation: string;
  } | null;
  isListening: boolean;

  // Setters/Actions
  setSelectedTeacher: (teacher: Teacher) => void;
  setTopicInput: (input: string) => void;
  setCurrentTopic: (topic: string) => void;
  setActiveExpression: (expr: EmotionState) => void;
  setBlackboardNotes: (notes: string[]) => void;
  setBoardCode: (code: string) => void;
  setLessonText: (text: string) => void;
  setIsLoading: (loading: boolean) => void;
  setHistory: (history: Message[] | ((prev: Message[]) => Message[])) => void;
  addHistoryMessage: (msg: Message) => void;
  setUseServerAudio: (val: boolean) => void;
  setLectureParagraphs: (paras: string[]) => void;
  setCurrentParaIndex: (index: number) => void;
  setIsLectureActive: (val: boolean) => void;
  setIsDoubtActive: (val: boolean) => void;
  setDoubtText: (text: string) => void;
  setDoubtAnswer: (answer: string) => void;
  setIsDoubtLoading: (loading: boolean) => void;
  setSpokenSentence: (sentence: string) => void;
  setSentenceQueue: (queue: string[]) => void;
  setUserPlaybackSpeed: (speed: number) => void;
  setIsBoardFullscreen: (fullscreen: boolean) => void;
  setAdaptiveStyle: (style: "pragmatic" | "socratic" | "rigorous") => void;
  setIsQuizActive: (val: boolean) => void;
  setIsQuizLoading: (val: boolean) => void;
  setQuizData: (data: { question: string; options: string[]; correctAnswer: number; explanation: string; } | null) => void;
  setIsListening: (listening: boolean) => void;
  resetAll: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  // Defaults
  selectedTeacher: TEACHERS[0],
  topicInput: "",
  currentTopic: "",
  activeExpression: "happy",
  blackboardNotes: [
    "Select or type an academic query above.",
    "Click 'Begin Lecture' to start the high-fidelity lesson.",
    "Observe real-time interactive subtitle syncing below."
  ],
  boardCode: `// Classical Euler Identity Derivation Setup\n// e^(i * pi) + 1 = 0`,
  lessonText: "",
  isLoading: false,
  history: [],
  useServerAudio: false,
  lectureParagraphs: [],
  currentParaIndex: 0,
  isLectureActive: false,
  isDoubtActive: false,
  doubtText: "",
  doubtAnswer: "",
  isDoubtLoading: false,
  spokenSentence: "",
  sentenceQueue: [],
  userPlaybackSpeed: 1.0,
  isBoardFullscreen: false,
  adaptiveStyle: "pragmatic",
  isQuizActive: false,
  isQuizLoading: false,
  quizData: null,
  isListening: false,

  // Setters
  setSelectedTeacher: (selectedTeacher) => set({ selectedTeacher }),
  setTopicInput: (topicInput) => set({ topicInput }),
  setCurrentTopic: (currentTopic) => set({ currentTopic }),
  setActiveExpression: (activeExpression) => set({ activeExpression }),
  setBlackboardNotes: (blackboardNotes) => set({ blackboardNotes }),
  setBoardCode: (boardCode) => set({ boardCode }),
  setLessonText: (lessonText) => set({ lessonText }),
  setIsLoading: (isLoading) => set({ isLoading }),
  setHistory: (historyUpdater) => set((state) => ({ 
    history: typeof historyUpdater === "function" ? historyUpdater(state.history) : historyUpdater 
  })),
  addHistoryMessage: (msg) => set((state) => ({ history: [...state.history, msg] })),
  setUseServerAudio: (useServerAudio) => set({ useServerAudio }),
  setLectureParagraphs: (lectureParagraphs) => set({ lectureParagraphs }),
  setCurrentParaIndex: (currentParaIndex) => set({ currentParaIndex }),
  setIsLectureActive: (isLectureActive) => set({ isLectureActive }),
  setIsDoubtActive: (isDoubtActive) => set({ isDoubtActive }),
  setDoubtText: (doubtText) => set({ doubtText }),
  setDoubtAnswer: (doubtAnswer) => set({ doubtAnswer }),
  setIsDoubtLoading: (isDoubtLoading) => set({ isDoubtLoading }),
  setSpokenSentence: (spokenSentence) => set({ spokenSentence }),
  setSentenceQueue: (sentenceQueue) => set({ sentenceQueue }),
  setUserPlaybackSpeed: (userPlaybackSpeed) => set({ userPlaybackSpeed }),
  setIsBoardFullscreen: (isBoardFullscreen) => set({ isBoardFullscreen }),
  setAdaptiveStyle: (adaptiveStyle) => set({ adaptiveStyle }),
  setIsQuizActive: (isQuizActive) => set({ isQuizActive }),
  setIsQuizLoading: (isQuizLoading) => set({ isQuizLoading }),
  setQuizData: (quizData) => set({ quizData }),
  setIsListening: (isListening) => set({ isListening }),

  resetAll: () => set({
    currentTopic: "",
    lessonText: "",
    lectureParagraphs: [],
    currentParaIndex: 0,
    isLectureActive: false,
    isDoubtActive: false,
    doubtText: "",
    doubtAnswer: "",
    isDoubtLoading: false,
    spokenSentence: "",
    sentenceQueue: [],
    isQuizActive: false,
    isQuizLoading: false,
    quizData: null,
    isListening: false
  })
}));
