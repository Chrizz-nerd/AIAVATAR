import { lessonEvents, type LessonStep } from "./lib/lessonEvents";
import { memoryText, narration, nextLesson } from "./lib/lessonLanguage";
import { lessonPdf } from "./lib/lessonPdf";
import { boardAt } from "./lib/boardAt";
import type { Bookmark } from "./hooks/useVoice";
import { LessonSequence, type BoardCue } from "./lib/LessonSequence";
import React, { useState, useEffect, useRef } from "react";
import { 
  Send, 
  Play, 
  Square, 
  RefreshCw, 
  Compass, 
  GraduationCap, 
  HelpCircle as QuestionIcon,
  Mic,
  MicOff,
  Award,
  Download,
  Github,
  ArrowUpRight
} from "lucide-react";
import { TEACHERS, SUGGESTED_TOPICS } from "./data/teachers";
import Avatar from "./components/Avatar";
import useVoice from "./hooks/useVoice";
import { Teacher } from "./types";


function highlightSpeech(text: string, sentence: string) {
  const start = sentence ? text.indexOf(sentence) : -1;
  if (start < 0) return text;
  return <>{text.slice(0, start)}<mark className="bg-amber-200 text-slate-950 rounded">{sentence}</mark>{text.slice(start + sentence.length)}</>;
}

export default function App() {
  const session = useRef(0);
  const isValidSession = (id: number) => session.current === id;
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher>(TEACHERS[0]);
  const [topicInput, setTopicInput] = useState("");
  const [currentTopic, setCurrentTopic] = useState("");
  const [blackboardNotes, setBlackboardNotes] = useState<string[]>([
    "Select a topic below",
    "Or write your own question",
    "Observe real-time lip synchronization!"
  ]);
  const [boardCode, setBoardCode] = useState<string>(
    `MS. SOPHIA'S GENTLE TUTORIAL STATION\nPatient step-by-step teaching mode active.\n\nAsk any subject, algorithm, or math question below.`
  );
  const [lessonText, setLessonText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [history, setHistory] = useState<{role: "user" | "assistant"; content: string}[]>([]);
  const remember = (question: string, answer: string, example = "") => {
    const content = memoryText(answer, example);
    setHistory(previous => [...previous.slice(-6),
      {role: "user", content: question.slice(0, 1500)}, {role: "assistant", content}]);
  };

  const playback = useRef<{paragraphs:string[]; pending:boolean; index?:number; paused?:boolean; restart?:boolean; wake?:()=>void}>({paragraphs:[], pending:false});
  const requestController = useRef<AbortController | null>(null);
  useEffect(() => () => { requestController.current?.abort(); session.current++; }, []);
  const [quotaExhausted, setQuotaExhausted] = useState(false);
  const [retryTopic, setRetryTopic] = useState("");
  const [retrySeconds, setRetrySeconds] = useState(0);
  useEffect(() => {
    if (retrySeconds <= 0) return;
    const tick = setTimeout(() => setRetrySeconds(n => Math.max(0,n-1)), 1000);
    return () => clearTimeout(tick);
  }, [retrySeconds]);

  // Progressive Interactive Doubt-Clearing Speech Engine state
  const isInterruptedRef = useRef<boolean>(false);
  const [lectureParagraphs, setLectureParagraphs] = useState<string[]>([]);
  const lectureParagraphsRef = useRef<string[]>([]);

  useEffect(() => {
    lectureParagraphsRef.current = lectureParagraphs;
  }, [lectureParagraphs]);

  const [progress, setProgress] = useState(0);
  const [outcome, setOutcome] = useState("Ready");
  const [preparing, setPreparing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const interruption = useRef<Bookmark | undefined>(undefined);
  const questionId = useRef(0);
  const [currentParaIndex, setCurrentParaIndex] = useState<number>(0);
  const [isLectureActive, setIsLectureActive] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  // Doubt panels
  const [isDoubtActive, setIsDoubtActive] = useState<boolean>(false);
  const [doubtText, setDoubtText] = useState<string>("");
  const [doubtAnswer, setDoubtAnswer] = useState<string>("");
  const [isDoubtLoading, setIsDoubtLoading] = useState<boolean>(false);

  const [boardCues, setBoardCues] = useState<(BoardCue | undefined)[]>([]);
  const notesPanel = useRef<HTMLDivElement>(null);
  const transcriptPanel = useRef<HTMLDivElement>(null);
  const boardPanel = useRef<HTMLDivElement>(null);
  const writing = !showAll && (isLectureActive || isDoubtActive);
  const visibleBoard = preparing && !showAll ? {notes: ["Preparing your lesson..."], code: ""}
    : writing ? boardAt(blackboardNotes, boardCode, boardCues, currentParaIndex, lectureParagraphs.length, progress)
    : {notes: blackboardNotes, code: boardCode};
  useEffect(() => {
    const panel = notesPanel.current;
    if (panel && writing) panel.scrollTop = panel.scrollHeight;
  }, [visibleBoard.notes.length, writing, currentParaIndex]);
  const activeCue = isLectureActive && !isDoubtActive ? boardCues[currentParaIndex] : undefined;
  useEffect(() => {
    const panel = boardPanel.current;
    if (!panel || !writing || !isLectureActive) return;
    const row = panel.querySelector<HTMLElement>("[data-board-line]:last-child");
    if (row && row.offsetTop + row.offsetHeight > panel.scrollTop + panel.clientHeight) {
      panel.scrollTo({top: row.offsetTop + row.offsetHeight - panel.clientHeight + 18, behavior: "smooth"});
    }
  }, [writing, isLectureActive, visibleBoard.code]);

  const [spokenSentence, setSpokenSentence] = useState<string>("");

  // Live Interactive Quiz States
  const [isQuizActive, setIsQuizActive] = useState<boolean>(false);
  const [isQuizLoading, setIsQuizLoading] = useState<boolean>(false);
  const [quizData, setQuizData] = useState<{
    question: string;
    options: string[];
    correctAnswer: number;
    explanation: string;
    selectedAnswer: number | null;
    submitted: boolean;
  } | null>(null);

  // Speech Recognition Microphone controls
  const [isListening, setIsListening] = useState<boolean>(false);
  const recognitionRef = useRef<any>(null);

  const {
    isSpeaking,
    speakServerTTS, preloadVoice,
    stopSpeech,
    speechError,
    bookmark, resumeAudio, pauseSpeech, resumeSpeech, activeSentence
  } = useVoice();

  const status = preparing ? "Preparing lesson" : speechError ? "Audio interrupted" :
    isDoubtActive ? (isSpeaking ? "Answering question" : "Paused for question") :
    isPaused ? "Paused" : isLectureActive ? (isSpeaking ? "Speaking" : "Preparing audio") :
    isSpeaking ? "Speaking" : outcome;

  useEffect(() => {
    if (!activeSentence || !isLectureActive) return;
    for (const panel of [transcriptPanel.current, boardPanel.current]) {
      const target = panel?.querySelector<HTMLElement>("mark, [data-speaking=true]");
      if (!panel || !target) continue;
      const offset = target.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      if (offset < 0 || offset + target.offsetHeight > panel.clientHeight) {
        panel.scrollBy({top: offset - 12, behavior: "smooth"});
      }
    }
  }, [activeSentence, isLectureActive, currentParaIndex]);

  // Synchronously resume AudioContext on first user gesture
  useEffect(() => {
    const handleFirstInteraction = () => {
      try {
        resumeAudio();
      } catch (e) {
        console.warn("Could not resume AudioContext on interaction:", e);
      }

      window.removeEventListener("click", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
      window.removeEventListener("pointerdown", handleFirstInteraction);
    };

    window.addEventListener("click", handleFirstInteraction);
    window.addEventListener("keydown", handleFirstInteraction);
    window.addEventListener("pointerdown", handleFirstInteraction);

    return () => {
      window.removeEventListener("click", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
      window.removeEventListener("pointerdown", handleFirstInteraction);
    };
  }, []);

  // Draggable Avatar State
  const [avatarPos, setAvatarPos] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const avatarStartRef = useRef({ x: 0, y: 0 });
  const boardRef = useRef<HTMLDivElement>(null);
  const avatarWindowRef = useRef<HTMLDivElement>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isQuizActive || !window.matchMedia("(min-width: 64rem)").matches) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    avatarStartRef.current = { x: avatarPos.x, y: avatarPos.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;

    let targetX = avatarStartRef.current.x + dx;
    let targetY = avatarStartRef.current.y + dy;

    // Keep avatar spotlight perfectly bounded inside the chalk classroom board
    if (boardRef.current && avatarWindowRef.current) {
      const boardRect = boardRef.current.getBoundingClientRect();
      const avatarRect = avatarWindowRef.current.getBoundingClientRect();

      const padding = 12;
      const borderSize = 8;
      const boundPadding = padding + borderSize;

      // Translate-offset subtraction to find layout origin
      const untranslatedLeft = avatarRect.left - avatarPos.x;
      const untranslatedTop = avatarRect.top - avatarPos.y;

      const minX = boardRect.left + boundPadding - untranslatedLeft;
      const maxX = boardRect.right - boundPadding - untranslatedLeft - avatarRect.width;

      const minY = boardRect.top + boundPadding - untranslatedTop;
      const maxY = boardRect.bottom - boundPadding - untranslatedTop - avatarRect.height;

      targetX = Math.max(minX, Math.min(maxX, targetX));
      targetY = Math.max(minY, Math.min(maxY, targetY));
    }

    setAvatarPos({ x: targetX, y: targetY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      setIsDragging(false);
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const [micMessage, setMicMessage] = useState("");
  const [handsFree, setHandsFree] = useState(false);
  const liveQuestion = useRef<() => void>(() => {});
  const liveSubmit = useRef<(question: string) => void>(() => {});

  const endListening = () => {
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    rec?.abort();
    setIsListening(false);
    setHandsFree(false);
    setMicMessage("");
  };
  useEffect(() => () => { recognitionRef.current?.abort(); }, []);

  const toggleListening = (wake = false) => {
    if (recognitionRef.current) { endListening(); return; }
    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Recognition) {
      setMicMessage("Voice input is unavailable here. Use Chrome or type your question.");
      return;
    }
    const rec = new Recognition();
    const duringLesson = isLectureActive || isDoubtActive;
    let waiting = wake;
    let submitted = false;
    let failed = false;
    recognitionRef.current = rec;
    rec.continuous = wake;
    rec.interimResults = true;
    rec.lang = "en-IN";
    setHandsFree(wake);
    setIsListening(true);
    setMicMessage(wake ? "Listening for \u201cHey teacher\u201d" : "Listening...");
    if (isLectureActive && !wake) liveQuestion.current();
    rec.onresult = (event: any) => {
      if (recognitionRef.current !== rec || submitted) return;
      const result = event.results[event.results.length - 1];
      let text = result[0].transcript.trim();
      const command = /\bhey\s+teacher\b[,.!? ]*/i;
      if (waiting) {
        if (!command.test(text)) return;
        waiting = false;
        setHandsFree(false);
        liveQuestion.current();
        setMicMessage("Listening for your question...");
      }
      if (wake) text = text.split(command).pop()!.trim();
      if (!text) return;
      if (duringLesson) setDoubtText(text);
      else setTopicInput(text);
      if (!result.isFinal) return;
      submitted = true;
      endListening();
      if (duringLesson) liveSubmit.current(text);
    };
    rec.onerror = (event: any) => {
      if (recognitionRef.current !== rec) return;
      failed = true;
      setMicMessage(event.error === "not-allowed" ? "Microphone access denied. You can type instead." : "Voice input stopped. Try again or type your question.");
    };
    rec.onend = () => {
      if (recognitionRef.current !== rec) return;
      recognitionRef.current = null;
      setIsListening(false);
      setHandsFree(false);
      if (!failed) setMicMessage("Listening ended. Tap the microphone to try again.");
    };
    try { rec.start(); } catch {
      endListening();
      setMicMessage("Could not start the microphone. Try again or type instead.");
    }
  };

  const interruptLesson = () => {
    requestController.current?.abort();
    playback.current = {paragraphs:[], pending:false};
    session.current++;
    stopSpeech();
  };

  // Greet user on teacher change
  useEffect(() => {
    interruptLesson();
    isInterruptedRef.current = true;
    setIsLectureActive(false);
    setIsLoading(false);
    setIsDoubtActive(false);
    setIsPaused(false);
    setDoubtText("");
    setDoubtAnswer("");
    setPreparing(false);
    setShowAll(false);
    setOutcome("Ready");
    if (!retrySeconds) setQuotaExhausted(false);
    setRetryTopic("");
    setCurrentTopic("");
    quizRequest.current++;
    setIsQuizActive(false);
    setQuizData(null);
    questionId.current++;
    endListening();
    setIsDoubtLoading(false);
    setLessonText(selectedTeacher.greeting);
    setBoardCues([]);
    setLectureParagraphs([selectedTeacher.greeting]);
    setCurrentParaIndex(0);
    setBlackboardNotes([
      `Teacher: ${selectedTeacher.name}`,
      `Spec: Comprehensive Multi-Subject Mastery`,
      "Enter any math model or coding algorithm!"
    ]);

    // Provide illustrative initial board representation reflecting characters
    if (selectedTeacher.id === "sophia") {
      setBoardCode(
        `MS. SOPHIA'S GENTLE TUTORIAL STATION\nPatient step-by-step teaching mode active.\n\nWe can learn anything together, without stress.`
      );
    } else {
      setBoardCode(
        `PROF. BRADLEY'S RIGOROUS TUTORIAL BOARD\nStrict logical precision and step-by-step mastery active.\n\nAsk any advanced math, proof, or algorithm question below.`
      );
    }
    setSpokenSentence(selectedTeacher.greeting);
  }, [selectedTeacher]);

  const playParagraphSequence = (paragraphsList: string[], index: number, teacher: Teacher, from?: Bookmark) => {
    const queue = playback.current;
    queue.index = index;
    queue.paused = queue.restart = false;
    setPreparing(false);
    if (!from) setProgress(0);
    if (index >= paragraphsList.length) {
      setIsLectureActive(false);
      setIsPaused(false);
      return;
    }

    setCurrentParaIndex(index);
    setSpokenSentence(paragraphsList[index]);
    setIsPaused(false);

    const onParaComplete = () => {
      if (queue !== playback.current || isInterruptedRef.current) return;
      const nextIndex = index + 1;
      const available = queue.paragraphs.length ? queue.paragraphs : paragraphsList;
      if (nextIndex < available.length) {
        playParagraphSequence(available, nextIndex, teacher);
      } else if (queue.pending) {
        queue.wake = onParaComplete;
      } else {
        endListening();
        setOutcome("Lecture completed");
        setIsLectureActive(false);
        setIsPaused(false);
      }
    };

    speakServerTTS(paragraphsList[index], teacher, onParaComplete, paragraphsList[index + 1], from, setProgress);
  };

  const raiseHandForDoubt = () => {
    interruption.current = bookmark();
    setIsPaused(false);
    isInterruptedRef.current = true;
    playback.current.wake = undefined;
    stopSpeech();
    setIsLectureActive(false);
    setIsDoubtActive(true);
    setDoubtText("");
    setDoubtAnswer("");
  };

  const submitDoubtQuery = async (question: string, spoken = false) => {
    if (!question.trim()) return;
    endListening();
    const request = ++questionId.current;

    setIsDoubtLoading(true);
    setDoubtAnswer("");

    try {
      const interruptedSegment = lectureParagraphs[currentParaIndex] || "";
      const res = await fetch("/api/clear-doubt", {
        signal: AbortSignal.timeout(30000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: currentTopic,
          teacherName: selectedTeacher.name,
          teacherId: selectedTeacher.id,
          conversationHistory: history,
          doubt: question,
          interruptedParagraph: interruptedSegment,
          previousParagraph: lectureParagraphs[currentParaIndex - 1] || "",
          boardCode: boardCode,
          gender: selectedTeacher.gender
        })
      });

      if (!res.ok) {
        throw new Error("Doubt clearance request failed.");
      }

      const doubtData = await res.json();
      if (request !== questionId.current) return;

      // Defensively coerce and extract string response from doubtData to prevent rendering objects in React
      let responseText = "";
      if (doubtData) {
        const rawText = doubtData.text || doubtData.speech;
        if (typeof rawText === "object" && rawText !== null) {
          responseText = rawText.text || rawText.speech || JSON.stringify(rawText);
        } else {
          responseText = String(rawText || "");
        }
      }
      if (!responseText) {
        responseText = "I apologize, but I could not formulate a clear response. Let's try again.";
      }

      responseText = narration(responseText);
      setDoubtAnswer(responseText);

      // Set conversation log
      remember(question, responseText);

      setSpokenSentence(responseText);
      const onDoubtComplete = () => {
        if (request !== questionId.current) return;
        if (spoken) { resumeLecture(); return; }
      };

      speakServerTTS(responseText, selectedTeacher, onDoubtComplete);

    } catch (err) {
      if (request !== questionId.current) return;
      console.error(err);
      setDoubtAnswer("I apologize, dear. My neural connections wavered. Could you ask me your question again?");
    } finally {
      if (request === questionId.current) setIsDoubtLoading(false);
    }
  };

  liveQuestion.current = raiseHandForDoubt;
  liveSubmit.current = text => { void submitDoubtQuery(text, true); };

  const resumeLecture = () => {
    questionId.current++;
    endListening();
    setIsDoubtLoading(false);
    setIsDoubtActive(false);
    setDoubtText("");
    setDoubtAnswer("");
    isInterruptedRef.current = false;
    setIsLectureActive(true);
    setIsPaused(false);

    const queue = playback.current;
    playParagraphSequence(queue.paragraphs.length ? queue.paragraphs : lectureParagraphs,
      queue.restart ? 0 : currentParaIndex, selectedTeacher, queue.restart ? undefined : interruption.current);
    interruption.current = undefined;
  };

  const quizRequest = useRef(0);
  const triggerQuickQuiz = async () => {
    const request = ++quizRequest.current;
    if (!currentTopic && !topicInput) return;
    setIsQuizLoading(true);
    setIsQuizActive(true);
    setQuizData(null);
    try {
      const res = await fetch("/api/generate-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: currentTopic || topicInput || "React and TypeScript state rendering",
          boardCode: boardCode
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (request !== quizRequest.current) return;
        setQuizData({
          question: data.question,
          options: data.options || [],
          correctAnswer: data.correctAnswer !== undefined ? data.correctAnswer : 0,
          explanation: data.explanation || "",
          selectedAnswer: null,
          submitted: false
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      if (request === quizRequest.current) setIsQuizLoading(false);
    }
  };

  const triggerTeachSession = async (input: string) => {
    const topic = input.trim();
    if (!topic || retrySeconds > 0 || preparing) return;
    endListening();
    questionId.current++;
    quizRequest.current++;
    interruptLesson();
    const id = session.current;
    const controller = new AbortController();
    requestController.current = controller;
    const timeout = setTimeout(() => controller.abort(), 92000);
    isInterruptedRef.current = true;
    setIsLectureActive(false);
    setIsPaused(false);
    setIsDoubtActive(false);
    setIsDoubtLoading(false);
    setIsQuizActive(false);
    setShowAll(false);
    setIsLoading(true);
    setPreparing(true);
    setRetryTopic("");
    setQuotaExhausted(false);
    const follow = nextLesson(topic,history);
    const subject = follow?.topic ?? topic;
    let received: LessonStep[] = [];

    try {
      const res = await fetch("/api/lesson", {
        method:"POST", headers:{"Content-Type":"application/json", Accept:"application/x-ndjson"}, signal:controller.signal,
        body: JSON.stringify({topic,teacherId:selectedTeacher.id,conversationHistory:history})
      });
      if (!isValidSession(id)) return;
      if (!res.ok) {
        const data = await res.json();
        if (!isValidSession(id)) return;
        if (res.status === 429 && !data.daily) setRetrySeconds(Math.max(1, Number(res.headers.get("Retry-After")) || 60));
        setQuotaExhausted(res.status === 429 && data.daily === true);
        throw Error("Unavailable lesson");
      }
      for await (const event of lessonEvents(res)) {
        if (!isValidSession(id)) return;
        if (event.failed) {
          if (event.daily) setQuotaExhausted(true);
          else if (event.retryAfter !== undefined) setRetrySeconds(event.retryAfter || 60);
          throw Error("Interrupted lesson");
        }
        const steps = event.done ? event.steps : event.step && [...received,event.step];
        if (!Array.isArray(steps) || !steps.length) throw Error("Missing steps");
        const sequence = new LessonSequence();
        const notes: string[] = [];
        for (const step of steps) {
          if (!step.speech?.trim() || !step.note?.trim()) throw Error("Incomplete step");
          if (step.example) sequence.addExample(step.example);
          notes.push(step.note);
          sequence.narrate(step.speech, "", notes.length - 1);
        }
        // A repaired lesson can replace an already spoken draft.
        const replaced = received.some((step,i) => step.speech !== steps[i]?.speech ||
          step.note !== steps[i]?.note || step.example !== steps[i]?.example);
        const start = !received.length || replaced;
        const deferRestart = replaced && (playback.current.paused || isInterruptedRef.current);
        if (start) playback.current = {paragraphs:[],pending:true,restart:deferRestart};
        const queue = playback.current;
        queue.paragraphs = sequence.paragraphs;
        queue.pending = !event.done;
        const speech = sequence.paragraphs.join("\n\n");
        const code = sequence.examples.join("\n");
        setCurrentTopic(subject);
        setBlackboardNotes(notes);
        setBoardCode(code);
        setBoardCues(sequence.cues);
        setLectureParagraphs(sequence.paragraphs);
        setLessonText(speech);
        if (event.done) remember(subject, speech, code);
        if (deferRestart) {
          setCurrentParaIndex(0);
          setProgress(0);
          if (!isInterruptedRef.current) stopSpeech();
        } else if (start) {
          isInterruptedRef.current = false;
          setIsLectureActive(true);
          playParagraphSequence(sequence.paragraphs,0,selectedTeacher);
        } else if (queue.wake) {
          const wake = queue.wake;
          queue.wake = undefined;
          wake();
        } else if (event.step && steps.length === (queue.index ?? 0) + 2) {
          // Only the very next clip should compete with the current audio request.
          void preloadVoice(event.step.speech, selectedTeacher.id);
        }
        received = steps;
      }
    } catch {
      if (!isValidSession(id)) return;
      if (received.length) {
        playback.current.pending = false;
        playback.current.wake = undefined;
        if (!isInterruptedRef.current) stopSpeech();
        setIsLectureActive(false);
        setIsPaused(false);
      }
      setRetryTopic(topic);
      setOutcome("Generation failed");
    } finally {
      clearTimeout(timeout);
      if (isValidSession(id)) {
        requestController.current=null;
        setPreparing(false);
        setIsLoading(false);
      }
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (preparing || retrySeconds > 0 || !topicInput.trim()) return;
    triggerTeachSession(topicInput);
    setTopicInput("");
  };

  const downloadNotes = (format: "pdf" | "md") => {
    if (!currentTopic && !lessonText) return;

    const notesContent = `# Lecture Notes: ${currentTopic || "AI Lesson"}\n` +
      `Instructor: ${selectedTeacher.name} (${selectedTeacher.role})\n` +
      `Date: ${new Date().toLocaleDateString()}\n\n` +
      `## Learning Summary\n` +
      blackboardNotes.map(note => `- ${note}`).join("\n") + "\n\n" +
      `## Detailed Lecture Transcription\n${lessonText}\n\n` +
      `## Whiteboard Code & Formulas\n\`\`\`\n${boardCode}\n\`\`\`\n`;

    const blob = format === "pdf" ? lessonPdf({
      title: currentTopic || "Lecture notes", teacher: selectedTeacher.name,
      notes: blackboardNotes, paragraphs: lectureParagraphs, code: boardCode
    }) : new Blob([notesContent], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;

    const safeTitle = (currentTopic || "lecture")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    link.setAttribute("download", `lecture-notes-${safeTitle || "ai"}.${format}`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  return (
    <div className="w-full min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans overflow-x-hidden antialiased selection:bg-indigo-500/20">

      {/* 1. HEADER SECTION (Professional Polish branding) */}
      <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 shadow-sm z-10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-indigo-100">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-800 flex items-center gap-1.5 leading-none">
              PersonaLearn <span className="text-indigo-600 font-extrabold text-sm px-1.5 py-0.5 bg-indigo-50 rounded">AI</span>
            </h1>
            <p className="text-[10px] text-slate-500 font-medium tracking-wide mt-0.5">Interactive Multi-Avatar Academic Portal</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Active Status Ring */}
          <div className="flex items-center gap-2 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-100 shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-[10px] font-semibold text-emerald-700 uppercase tracking-widest font-mono">System Ready</span>
          </div>
        </div>
      </header>

      {/* 2. MAIN GRID LAYOUT */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-4 md:p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 overflow-y-auto">

        {/* LEFT COLUMN: CLASSROOM AND TEACHER CONTAINER (Span 12) */}
        <div className="xl:col-span-12 flex flex-col gap-6">

          {/* TEACHER CONTROLS MAIN ROW */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-indigo-500" />
              Select your personal instructor or scholar
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {TEACHERS.map((cur) => {
                const isCurrent = cur.id === selectedTeacher.id;
                return (
                  <button
                    key={cur.id}
                    onClick={() => setSelectedTeacher(cur)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isCurrent
                        ? "bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-900/10 scale-[1.02]"
                        : "bg-slate-50 text-slate-700 border-slate-200/80 hover:bg-slate-100 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <div 
                        className="w-3.5 h-3.5 rounded-full border border-white/20" 
                        style={{ backgroundColor: cur.color }}
                      />
                      <span className="text-xs font-bold truncate leading-none">{cur.name.split(" ")[1] || cur.name}</span>
                    </div>
                    <p className={`text-[10px] truncate leading-tight ${isCurrent ? "text-indigo-300 font-bold" : "text-slate-400"}`}>
                      {cur.specialty}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* VIRTUAL LEADING STAGE WITH CENTERED BIG BLACKBOARD & SMALL CORNER OVERLAY AVATAR */}
          <div className="relative w-full">

            {/* CLASSROOM BLACKBOARD LESSONS - FULL WIDTH & CENTERED */}
            <div 
              ref={boardRef} 
              className="w-full bg-emerald-950 border-8 border-amber-900 shadow-2xl flex flex-col justify-between text-white relative transition-all duration-300 rounded-3xl p-5 md:p-6 h-[700px] lg:h-[540px] max-sm:p-3 overflow-hidden"
            >

              {/* Blackboard Heading */}
              <div className={"flex flex-wrap items-center justify-between gap-2 border-b border-emerald-900 pb-2 mb-2 select-none min-h-24 pr-24 " + (isQuizActive ? "lg:pr-32 lg:min-h-32" : "lg:min-h-0 lg:pr-0")}>
                <span className="text-xs font-bold text-emerald-300 uppercase tracking-widest font-mono flex items-center gap-1 block">
                  <span className="w-2.5 h-2.5 bg-yellow-400 rounded-sm inline-block"></span>
                  Lecture Blackboard Stage
                </span>
                <span role="status" className="rounded-full bg-emerald-900 px-3 py-1 text-xs font-semibold text-emerald-100">
                  {status}
                </span>
                {quotaExhausted && <span role="status" className="text-sm text-amber-200">Daily quota exhausted. Try again after it resets.</span>}
                {retrySeconds > 0 && !retryTopic && <span className="text-amber-200">Try again in {retrySeconds}s</span>}
                {retryTopic && !preparing && (
                  <button type="button" disabled={retrySeconds>0} className="rounded-full bg-amber-200 px-3 py-1 text-xs font-bold text-emerald-950 disabled:opacity-60" onClick={() => triggerTeachSession(retryTopic)}>
                    {retrySeconds ? "Retry in " + retrySeconds + "s" : "Retry lesson"}
                  </button>
                )}

                <div className="flex flex-wrap items-center gap-2">

                  {currentTopic && (isLectureActive || isDoubtActive) && (
                    <button type="button" className="text-xs font-mono text-emerald-200 hover:text-white" onClick={() => setShowAll(!showAll)}>
                      {showAll ? "Follow teacher" : "Show full board"}
                    </button>
                  )}
                  {!preparing && (currentTopic || topicInput) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isQuizActive) {
                          quizRequest.current++;
                          setIsQuizActive(false);
                        } else {
                          triggerQuickQuiz();
                        }
                      }}
                      className={`px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase transition-all flex items-center gap-1 shrink-0 ${
                        isQuizActive
                          ? "bg-yellow-400 text-slate-900 shadow animate-pulse"
                          : "bg-emerald-900 text-emerald-300 hover:bg-emerald-800"
                      }`}
                    >
                      <Award className="w-3 h-3" />
                      <span>{isQuizActive ? "View Drafts" : "Class Quiz"}</span>
                    </button>
                  )}
                  <span className="text-[10px] text-emerald-450 font-mono italic hidden lg:inline-block shrink-0 max-w-[150px] md:max-w-xs truncate">
                    {currentTopic ? `Active: ${currentTopic}` : "Interactive Board Active"}
                  </span>
                </div>
              </div>

              {/* DUAL-PANEL CHALK GRID */}
              <div className="flex-1 grid grid-cols-1 grid-rows-[2fr_3fr] lg:grid-rows-1 lg:grid-cols-12 gap-3 py-2 min-h-0">

                {/* Left Panel: Notes Generated by AI (5-cols) */}
                <div ref={notesPanel} className="lg:col-span-5 min-w-0 overflow-x-hidden [overflow-wrap:anywhere] flex flex-col justify-start gap-3.5 pr-2 border-emerald-900/60 lg:border-r overflow-y-auto max-h-[350px] scrollbar-thin scrollbar-thumb-emerald-800">
                  <div className="flex items-center justify-between select-none">
                    <p className="text-[11px] text-emerald-400/80 font-mono tracking-wider uppercase">
                      // Notes Generated by AI:
                    </p>
                    {currentTopic && !preparing && lectureParagraphs.length > 0 && (
                      <div className="flex items-center gap-2 text-xs font-mono">
                        <button type="button" onClick={() => downloadNotes("pdf")} title="Download PDF notes with the full interactive lecture transcript"
                          className="flex items-center gap-1 rounded-md bg-emerald-800 px-2 py-1 text-emerald-50 hover:bg-emerald-700">
                          <Download className="w-3.5 h-3.5" /> PDF
                        </button>
                        <button type="button" onClick={() => downloadNotes("md")} title="Download Markdown notes" className="text-emerald-300 hover:text-white">MD</button>
                      </div>
                    )}
                  </div>
                  <div className="space-y-4">
                    {(() => {
                      // Extract significant keywords from currently spoken sentence
                      const stopwords = ["the", "and", "for", "with", "from", "that", "this", "your", "what", "then", "have", "would", "about", "there", "their", "they", "here", "will", "shall", "greetings", "active"];
                      const spokenWords = (activeSentence || spokenSentence || "")
                        .toLowerCase()
                        .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"']/g, " ")
                        .split(/\s+/)
                        .filter(w => w.length >= 4 && !stopwords.includes(w));

                      const activeFlags = visibleBoard.notes.map((note, index) => {
                        if (activeCue && activeCue.note >= 0) return index === activeCue.note;
                        if (!isSpeaking) return false;
                        const noteLower = note.toLowerCase();

                        // Check if any significant keyword matches
                        const hasKeywordMatch = spokenWords.some(w => noteLower.includes(w));

                        return hasKeywordMatch;
                      });

                      const isAnyActive = activeFlags.some(v => v === true);

                      return visibleBoard.notes.map((note, index) => {
                        const isNoteActive = activeFlags[index];
                        return (
                          <div 
                            key={index} 
                            className={`flex items-start gap-2.5 p-1.5 rounded-lg transition-all duration-300 ${
                              isNoteActive 
                                ? "bg-yellow-400/15 border-l-4 border-yellow-400 shadow-[0_0_10px_rgba(234,179,8,0.25)] font-bold animate-pulse text-yellow-105"
                                : isSpeaking && isAnyActive
                                  ? "border-l-4 border-transparent opacity-40 transition-opacity duration-300"
                                  : "border-l-4 border-transparent opacity-90"
                            }`}
                          >
                            <span className={`${isNoteActive ? "text-yellow-300 scale-125" : "text-emerald-400"} font-mono text-xs mt-0.5 select-none`}>★</span>
                            <p className={`min-w-0 flex-1 text-xs md:text-sm font-mono tracking-tight leading-snug ${isNoteActive ? "text-yellow-250 font-bold" : "text-emerald-100"}`}>
                              {note}
                            </p>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>

                {/* Right Panel: Advanced Calculations / Pop Quizzes (7-cols) */}
                <div className="lg:col-span-7 min-w-0 flex flex-col h-full justify-start min-h-0">
                  {isQuizActive ? (
                    <div className="flex-1 min-h-0 overflow-y-auto [overflow-wrap:anywhere] flex flex-col justify-between pr-1">
                      {isQuizLoading ? (
                        <div className="flex-1 flex flex-col items-center justify-center gap-2.5 text-emerald-400 py-6">
                          <RefreshCw className="w-6 h-6 animate-spin" />
                          <span className="text-xs font-mono font-bold uppercase tracking-wider animate-pulse">Generating classroom quiz...</span>
                        </div>
                      ) : quizData ? (
                        <div className="space-y-3 font-mono">
                          {/* Top row */}
                          <div className="flex items-center justify-between border-b border-emerald-900/60 pb-1 flex-wrap gap-1">
                            <span className="text-[10px] font-bold text-emerald-300 uppercase tracking-widest flex items-center gap-1 leading-none">
                              <Award className="w-3.5 h-3.5 text-yellow-400" />
                              Chalkboard Pop Quiz
                            </span>
                            <button
                              type="button"
                              onClick={() => setIsQuizActive(false)}
                              className="text-[9px] bg-emerald-900 text-emerald-300 hover:bg-emerald-800 px-1.5 py-0.5 rounded transition uppercase font-bold"
                            >
                              Exit quiz
                            </button>
                          </div>

                          <p className="text-xs md:text-sm font-bold text-emerald-100 leading-snug select-text">
                            Q: {quizData.question}
                          </p>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {quizData.options.map((opt, oIdx) => {
                              const isSelected = quizData.selectedAnswer === oIdx;
                              const isCorrect = quizData.correctAnswer === oIdx;
                              const showFeedback = quizData.submitted;

                              let btnStyle = "border-emerald-900/60 bg-emerald-990/40 text-emerald-100 hover:bg-emerald-900/50";
                              if (isSelected && !showFeedback) {
                                btnStyle = "bg-yellow-400/15 border-yellow-400 text-yellow-300 font-bold shadow-[0_0_8px_rgba(234,179,8,0.2)] scale-[1.01]";
                              } else if (showFeedback) {
                                if (isCorrect) {
                                  btnStyle = "bg-emerald-500/25 border-emerald-400 text-emerald-300 font-bold scale-[1.01]";
                                } else if (isSelected) {
                                  btnStyle = "bg-rose-500/25 border-rose-500 text-rose-300 font-bold";
                                } else {
                                  btnStyle = "opacity-40 border-emerald-950 text-emerald-250/20";
                                }
                              }

                              return (
                                <button
                                  key={oIdx}
                                  type="button"
                                  disabled={quizData.submitted}
                                  onClick={() => setQuizData({ ...quizData, selectedAnswer: oIdx })}
                                  className={`p-2.5 rounded-xl text-left border text-xs transition-all flex items-start gap-2 ${btnStyle}`}
                                >
                                  <span className="font-bold text-yellow-400/80">{String.fromCharCode(65 + oIdx)}.</span>
                                  <span className="leading-tight flex-1">{opt}</span>
                                </button>
                              );
                            })}
                          </div>

                          {/* Submit / Evaluation row */}
                          <div className="flex items-center justify-between pt-1 border-t border-emerald-900/40 flex-wrap gap-2">
                            <div className="flex-1 min-w-0 pr-2">
                              {quizData.submitted ? (
                                <div className="text-[10px] text-emerald-300 leading-tight select-text">
                                  {quizData.selectedAnswer === quizData.correctAnswer ? (
                                    <span className="text-emerald-400 font-bold uppercase tracking-wider block">✓ Correct! Excellent work!</span>
                                  ) : (
                                    <span className="text-rose-400 font-bold uppercase tracking-wider block">✗ Incorrect. Try again next time.</span>
                                  )}
                                  <p className="text-emerald-100/90 text-[10px] mt-0.5 line-clamp-2" title={quizData.explanation}>
                                    {quizData.explanation}
                                  </p>
                                </div>
                              ) : (
                                <span className="text-[10px] text-emerald-500 italic">// Choose your option then click Submit</span>
                              )}
                            </div>

                            {!quizData.submitted ? (
                              <button
                                type="button"
                                disabled={quizData.selectedAnswer === null}
                                onClick={() => {
                                  if (quizData.selectedAnswer === null) return;
                                  const isCorrect = quizData.selectedAnswer === quizData.correctAnswer;
                                  setQuizData({ ...quizData, submitted: true });
                                  const explanationSentence = (isCorrect ? "Excellent! That answer is correct. " : "That is not quite right. ") + quizData.explanation;
                                  if (!isLectureActive && !isDoubtActive) void speakServerTTS(explanationSentence, selectedTeacher, () => {});
                                }}
                                className="px-3.5 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:bg-emerald-900/40 disabled:text-emerald-600 text-slate-950 font-bold rounded-lg text-[10px] transition uppercase tracking-wider font-mono self-end shrink-0"
                              >
                                Submit Answer
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={triggerQuickQuiz}
                                className="px-3 py-2 bg-emerald-900 hover:bg-emerald-800 text-emerald-300 font-semibold rounded-lg text-[10px] transition uppercase tracking-wider font-mono self-end shrink-0"
                              >
                                Next Question
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex-1 flex flex-col items-center justify-center gap-2 text-emerald-500 py-8">
                          <span className="text-xs font-mono select-none">No active quiz content loaded.</span>
                          <button
                            type="button"
                            onClick={triggerQuickQuiz}
                            className="px-3.5 py-2 rounded-xl text-xs bg-yellow-400 hover:bg-yellow-500 text-slate-950 font-bold transition scale-95"
                          >
                            Trigger pop quiz
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <p className="text-[11px] text-emerald-400/80 font-mono tracking-wider uppercase mb-1.5 flex items-center justify-between">
                        <span>// Interactive Board Draft:</span>
                        <span className="text-[9px] bg-emerald-900 px-1.5 py-0.5 rounded text-emerald-300 uppercase">Monospace Mode</span>
                      </p>

                      <div ref={boardPanel} className="min-w-0 overflow-x-hidden [overflow-wrap:anywhere] flex-1 bg-emerald-990/60 border border-emerald-900/80 rounded-xl p-3 font-mono text-xs overflow-y-auto leading-relaxed shadow-inner whitespace-pre-wrap relative scrollbar-thin scrollbar-thumb-emerald-800 h-[280px] md:h-[350px] max-h-[350px]">
                        {/* Realistic faint chalk-dust drawing layers */}
                        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-white/[0.02] via-transparent to-transparent pointer-events-none" />

                        {visibleBoard.code ? (
                          <div className="space-y-1.5 font-mono select-text">
                            {(() => {
                              const codeLines = String(visibleBoard.code || "").split("\n");
                              const stopwords = ["the", "and", "for", "with", "from", "that", "this", "your", "what", "then", "have", "would", "about", "there", "their", "they", "here", "will", "shall", "let", "var", "const", "function", "return"];
                              const spokenWords = (activeSentence || spokenSentence || "")
                                .toLowerCase()
                                .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"']/g, " ")
                                .split(/\s+/)
                                .filter(w => w.length >= 4 && !stopwords.includes(w));

                              const scores = codeLines.map((line, index) => {
                                if (!activeCue || index < activeCue.first || index > activeCue.last) return 0;
                                const tokens = line.toLowerCase().split(/[^a-z0-9]+/);
                                return spokenWords.filter(word => tokens.includes(word)).length;
                              });
                              const best = Math.max(0, ...scores);
                              const lineActiveFlags = codeLines.map((line, index) => {
                                if (activeCue && activeCue.first >= 0) return best ? scores[index] === best : index >= activeCue.first && index <= activeCue.last;
                                if (!isSpeaking) return false;
                                const lineLower = line.toLowerCase();

                                // Highlight if line comments or structures match keywords
                                const hasKeywordMatch = spokenWords.some(w => lineLower.includes(w));

                                return hasKeywordMatch;
                              });

                              const isAnyLineActive = lineActiveFlags.some(v => v === true);

                              return codeLines.map((line, lIdx) => {
                                const isLineHighlight = lineActiveFlags[lIdx];

                                return (
                                  <div 
                                    key={lIdx} data-board-line={lIdx} data-speaking={isLineHighlight} 
                                    className={`px-2 py-0.5 rounded transition-all duration-200 min-w-0 flex items-start gap-2 ${
                                      isLineHighlight 
                                        ? "bg-yellow-400/10 text-yellow-300 font-bold border-l-2 border-yellow-400 shadow-[0_0_8px_rgba(234,179,8,0.3)] select-all" 
                                        : isSpeaking && isAnyLineActive
                                          ? "text-emerald-205/45 opacity-40 transition-opacity duration-200"
                                          : "text-emerald-100/90"
                                    }`}
                                  >
                                    {isLineHighlight ? (
                                      <span className="text-yellow-400 animate-pulse text-[10px] shrink-0 select-none">&#9656;</span>
                                    ) : (
                                      isSpeaking && isAnyLineActive && <span className="w-2.5 shrink-0" />
                                    )}
                                    <span className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{line}</span>
                                  </div>
                                );
                              });
                            })()}
                          </div>
                        ) : (
                          <span className="text-emerald-500/50 italic font-mono">{writing || preparing ? "Waiting for the next example..." : "Ask a question to explore an example."}</span>
                        )}
                      </div>
                    </>
                  )}
                </div>

              </div>

              {/* SYSTEM PIPELINE BANNER STRIP */}
              <div className="mt-3 pt-2 border-t border-emerald-900/60 flex items-center justify-between text-[10px] text-emerald-400/90 font-mono">
                <div className="flex items-center gap-2 overflow-hidden">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span className="truncate">Instructor: {selectedTeacher.name} • {selectedTeacher.specialty}</span>
                </div>
              </div>

              <div 
                ref={avatarWindowRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                style={{ "--avatar-x": avatarPos.x + "px", "--avatar-y": avatarPos.y + "px" } as React.CSSProperties}
                className={"absolute top-4 right-4 md:top-6 md:right-6 w-20 h-20 rounded-full border-4 border-amber-900 bg-slate-900 overflow-hidden shadow-2xl z-20 flex items-center justify-center select-none " + (isQuizActive ? "lg:w-28 lg:h-28" : "lg:top-auto lg:bottom-6 lg:w-48 lg:h-48 lg:touch-none lg:cursor-grab lg:active:cursor-grabbing lg:translate-x-[var(--avatar-x)] lg:translate-y-[var(--avatar-y)]")}
                title={isQuizActive ? selectedTeacher.name : "Drag to reposition on desktop"}
              >
                <div className="w-full h-full flex items-center justify-center relative pointer-events-none">
                  <Avatar teacher={selectedTeacher} />
                </div>
              </div>

            </div>

            {/* INTERACTIVE LECTURE TRANSCRIPT BELOW THE BOARD */}
            {lectureParagraphs.length > 0 && (
              <div className="mt-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3 select-none">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                    Interactive Lecture Transcript
                  </span>
                  <span className="text-[10px] text-indigo-600 font-mono font-semibold px-2 py-0.5 bg-indigo-50 rounded-full">
                    {preparing ? "Generating" : "Block " + (currentParaIndex + 1) + " of " + lectureParagraphs.length}
                  </span>
                </div>

                <div ref={transcriptPanel} className="space-y-2.5 h-[160px] min-h-[100px] max-h-[1000px] resize-y overflow-y-auto scrollbar-thin scrollbar-thumb-slate-250 pr-1 select-text">
                  {lectureParagraphs.map((para, idx) => {
                    const isParaActive = idx === currentParaIndex && (isSpeaking || isPaused) && !isDoubtActive;
                    return (
                      <p 
                        key={idx} 
                        className={`text-xs md:text-sm leading-relaxed p-2.5 rounded-xl transition-all duration-300 border ${
                          isParaActive 
                            ? "bg-yellow-50/70 border-yellow-250 text-slate-900 font-medium scale-[1.005] shadow-sm"
                            : "text-slate-600 border-transparent hover:bg-slate-50/50"
                        }`}
                      >
                        {isParaActive && (
                          <span className="inline-block mr-2 w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
                        )}
                        "{isParaActive ? highlightSpeech(para, activeSentence) : para}"
                      </p>
                    );
                  })}
                </div>
              </div>
            )}

          </div>

          {/* DYNAMIC TEXT INTERACTION AREA & QUICK FEEDBAR */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">

            {isDoubtActive ? (
              /* DUAL INTERACTIVE INTERRUPTED MODE PANELS */
              <div className="bg-slate-900 border-2 border-yellow-400 rounded-2xl p-5 text-white space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse inline-block" />
                    <span className="text-xs font-mono font-bold tracking-widest text-yellow-400 uppercase">
                      MID-LECTURE DOUBT ZONE WITH {selectedTeacher.name.toUpperCase()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={resumeLecture}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-lg text-xs font-semibold transition"
                  >
                    Resume lesson
                  </button>
                </div>

                <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
                  <span className="text-[10px] text-slate-400 font-mono block">Paused here</span>
                  <p className="text-xs italic text-slate-200 leading-relaxed font-sans">
                    "{lectureParagraphs[currentParaIndex] || "Explanation paragraph."}"
                  </p>
                </div>

                {doubtAnswer ? (
                  <div className="space-y-3">
                    <div className="p-4 bg-indigo-950/40 border border-indigo-900 rounded-xl space-y-1">
                      <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider block font-mono">
                        {selectedTeacher.name}'s Response:
                      </span>
                      <p className="text-xs md:text-sm text-indigo-100 leading-relaxed font-sans font-medium">
                        {doubtAnswer}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={resumeLecture}
                      className="w-full h-11 bg-yellow-400 hover:bg-yellow-500 text-slate-950 font-bold rounded-xl flex items-center justify-center gap-2 transition text-xs"
                    >
                      <Play className="w-3.5 h-3.5" /> Resume lesson now
                    </button>
                  </div>
                ) : (
                  <form onSubmit={e => { e.preventDefault(); void submitDoubtQuery(doubtText); }} className="space-y-3">
                    <div className="text-xs text-slate-300">
                      Got stuck? Ask {selectedTeacher.name} anything about this mathematical formula or coding chunk. They will answer directly.
                    </div>

                    <button type="button" disabled={isDoubtLoading} onClick={() => toggleListening()} className="text-emerald-300 text-xs font-bold">
                      {isListening ? "Stop listening" : "Ask by voice"}
                    </button>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={doubtText}
                        onChange={(e) => setDoubtText(e.target.value)}
                        placeholder={`State your doubt to ${selectedTeacher.name}... (e.g. "What does that operator do?")`}
                        disabled={isDoubtLoading}
                        className="flex-1 bg-slate-950 border border-slate-800 focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400 outline-none p-3 rounded-xl text-xs text-slate-100 placeholder:text-slate-600 transition"
                      />
                      <button
                        type="submit"
                        disabled={isDoubtLoading || !doubtText.trim()}
                        className="h-11 px-4 bg-yellow-400 hover:bg-yellow-500 disabled:bg-slate-800 disabled:text-slate-650 text-slate-950 font-bold rounded-xl transition flex items-center justify-center gap-1.5 shrink-0 text-xs"
                      >
                        {isDoubtLoading ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-slate-950" />
                        ) : (
                          <span>Clarify Doubt</span>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              /* STANDARD LECTURE FORM */
              <>
                {/* INSTRUCTOR RECOMMENDATION PILLS */}
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
                    Click a recommended topic to instantly trigger:
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTED_TOPICS.map((suggested, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={preparing || retrySeconds > 0}
                        onClick={() => {
                          triggerTeachSession(suggested.title);
                        }}
                        className="px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium hover:bg-slate-100 hover:border-slate-300 hover:text-slate-900 transition flex items-center gap-1.5"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        <span>{suggested.title}</span>
                        <span className="text-[10px] text-slate-400 font-semibold px-1 rounded bg-slate-200/50">
                          {suggested.category}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* MAIN LESSON INPUT FIELD BAR */}
                <form onSubmit={handleCustomSubmit} className="flex flex-col sm:flex-row gap-3 items-stretch">
                  <div className="flex-1 relative flex items-center">
                    <input
                      type="text"
                      value={topicInput}
                      onChange={(e) => setTopicInput(e.target.value)}
                      placeholder="Tell me a topic you want me to teach... (e.g. How does Newton's law of cooling work?)"
                      disabled={isLoading}
                      className="w-full text-slate-800 text-sm md:text-base outline-none bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white focus:ring-1 focus:ring-indigo-500 p-4 rounded-xl font-medium tracking-tight h-14 pr-24 transition-all"
                    />

                    {/* Floating tools inside input */}
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 z-10">
                      <button
                        type="button"
                        onClick={() => toggleListening()} disabled={preparing}
                        title={isListening ? "Stop listening" : isLectureActive ? "Pause and ask a question by voice" : "Dictate a topic"}
                        className={`p-2 rounded-lg transition-all ${
                          isListening
                            ? "bg-rose-500 text-white animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.4)]"
                            : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {isListening ? (
                          <Mic className="w-5 h-5" />
                        ) : (
                          <MicOff className="w-5 h-5 text-slate-400" />
                        )}
                      </button>

                      {isLoading && (
                        <RefreshCw className="w-5 h-5 text-indigo-500 animate-spin" />
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {/* Relocated Doubt Query Button beside Send button */}
                    <button
                      type="button"
                      onClick={() => { endListening(); raiseHandForDoubt(); }}
                      disabled={!isSpeaking || isDoubtActive}
                      title={isSpeaking ? "Ask active doubt or raise query" : "Doubt mode is active when teacher is speaking"}
                      className={`h-14 px-3 sm:px-4 rounded-xl border font-bold flex items-center justify-center gap-1.5 text-xs transition-all ${
                        isSpeaking && !isDoubtActive
                          ? "bg-amber-400 hover:bg-amber-500 text-slate-950 border-amber-300 shadow active:scale-95 animate-pulse cursor-pointer"
                          : "bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed opacity-60"
                      }`}
                    >
                      <QuestionIcon className="w-4 h-4 text-current" />
                      <span className="hidden leading-none xs:inline font-sans">Ask Doubt</span>
                    </button>

                    {/* Submit Send Button */}
                    <button
                      type="submit"
                      disabled={isLoading || retrySeconds > 0 || !topicInput.trim()}
                      title="Send Lesson Prompt"
                      className="w-14 h-14 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl shadow-lg shadow-indigo-100 flex items-center justify-center transition shrink-0 cursor-pointer active:scale-95"
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  </div>
                </form>
              </>
            )}

            {speechError && (
              <div role="alert" className="flex items-center gap-3 text-sm text-amber-900 bg-amber-50 p-3 rounded-lg">
                {speechError}
                <button type="button" className="underline font-semibold" onClick={() => {
                  setIsPaused(false);
                  resumeSpeech();
                }}>Retry audio</button>
              </div>
            )}
            {micMessage && <p role="status" className="text-xs font-semibold text-indigo-700">{micMessage}</p>}
            {isLectureActive && !isPaused && !isDoubtActive && (
              <button type="button" aria-pressed={handsFree} onClick={() => toggleListening(true)}
                className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800">
                {handsFree ? "Stop listening" : "Enable mic for one question \u00b7 Say \u201cHey teacher\u201d"}
              </button>
            )}
            {/* LESSON CONTROL BUTTONS */}
            {(lessonText || preparing) && (
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-slate-400 font-mono">Lecture Controls:</span>
                  <button
                    type="button"
                    onClick={() => {
                      endListening();
                      isInterruptedRef.current = false;
                      setIsLectureActive(true);
                      setIsDoubtActive(false);
                      playParagraphSequence(lectureParagraphs, 0, selectedTeacher);
                    }}
                    disabled={isLoading || isSpeaking || isDoubtActive || !lectureParagraphs.length}
                    className="p-1 px-3 text-[10px] font-bold bg-indigo-50 text-indigo-600 border border-indigo-200 rounded-md hover:bg-indigo-100 disabled:opacity-50 transition flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" /> Replay Whole Lesson
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      endListening();
                      playback.current.paused = true;
                      pauseSpeech();
                      setIsPaused(true);
                    }}
                    disabled={isPaused || !isSpeaking || !!speechError || !isLectureActive || isDoubtActive}
                    className="p-1 px-3 text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-200 rounded-md hover:bg-rose-100 disabled:opacity-50 transition flex items-center gap-1"
                  >
                    Pause
                  </button>

                  <button type="button" disabled={!preparing && !isLectureActive && !isSpeaking}
                    className="p-1 px-3 text-[10px] font-bold bg-slate-100 text-slate-700 border rounded-md disabled:opacity-50 flex items-center gap-1"
                    onClick={() => {
                      isInterruptedRef.current = true;
                      questionId.current++;
                      endListening();
                      interruptLesson();
                      setPreparing(false);
                      setIsLoading(false);
                      setOutcome("Stopped");
                      setIsLectureActive(false);
                      setIsPaused(false);
                    }}>
                    <Square className="w-3 h-3" /> Stop
                  </button>
                  {isPaused && !isSpeaking && !isDoubtActive && currentParaIndex < lectureParagraphs.length && (
                    <button
                      type="button"
                      onClick={() => {
                        const queue = playback.current;
                        queue.paused = false;
                        if (queue.restart) playParagraphSequence(queue.paragraphs, 0, selectedTeacher);
                        else resumeSpeech();
                        setIsPaused(false);
                      }}
                      className="p-1 px-3 text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-200 rounded-md hover:bg-emerald-100 transition flex items-center gap-1 animate-pulse"
                    >
                      <Play className="w-3 h-3 animate-none" /> Resume
                    </button>
                  )}
                </div>

                <span className="text-[10px] text-slate-400 font-mono">
                  Paragraphs: {lectureParagraphs.length}
                </span>
              </div>
            )}

          </div>

        </div>

      </main>

      {/* 3. FOOTER */}
      <footer className="min-h-12 border-t border-slate-200 bg-white px-4 sm:px-8 flex items-center justify-between gap-3 shrink-0 select-none z-10 text-[10px] text-slate-400 font-mono">
        <div>
          &copy; {new Date().getFullYear()} PersonaLearn AI Classroom
        </div>
        <a
          href="https://github.com/Chrizz-nerd/AIAVATAR"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="PersonaLearn on GitHub (opens in a new tab)"
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md font-sans text-xs font-medium text-slate-600 transition-colors hover:text-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          <Github size={16} aria-hidden="true" />
          GitHub
          <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </footer>
    </div>
  );
}
