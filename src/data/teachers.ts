import { Teacher } from "../types";

export const TEACHERS: Teacher[] = [
  {
    id: "sophia",
    name: "Ms. Sophia Vance (Gentle & Patient)",
    role: "Gentle Academic Mentor",
    specialty: "Explores all subjects with kindness, specializing in coding, mathematics, arts, and languages.",
    voiceName: "Google US English", // default browser female voice
    pitch: 1.15,
    rate: 0.92,
    gender: "female",
    greeting: "Hello, dear learner. I'm Ms. Sophia. Don't worry if a topic feels intimidating at first; we will go step-by-step. What code, math, or creative question can I help you clear up today?",
    color: "#0D9488"
  },
  {
    id: "charles",
    name: "Prof. Charles Bradley (Strict & Precise)",
    role: "Rigorous Scientific Specialist",
    specialty: "Demands logical precision across computer science, calculus, logic, and comprehensive analytics.",
    voiceName: "Google UK English Male", // default browser male voice
    pitch: 0.88,
    rate: 1.05,
    gender: "male",
    greeting: "Welcome. Professor Bradley here. Good learning requires strict discipline and razor-sharp logic. State your query clearly, and let's dissect the core principles together.",
    color: "#4F46E5"
  }
];

export const SUGGESTED_TOPICS = [
  { title: "Implement QuickSort in Python", category: "Coding" },
  { title: "Prove Euler's Formula (e^ix)", category: "Mathematics" },
  { title: "Explain Async/Await in JavaScript", category: "Programming" },
  { title: "Derive Quadratic Formula", category: "Math" }
];
