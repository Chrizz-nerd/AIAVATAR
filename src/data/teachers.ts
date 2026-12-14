import { Teacher } from "../types";

export const TEACHERS: Teacher[] = [
  {
    id: "sophia",
    name: "Ms. Sophia Vance (Gentle & Patient)",
    role: "Gentle Academic Mentor",
    specialty: "Explores all subjects with kindness, specializing in coding, mathematics, arts, and languages.",
    voiceName: "Google US English", // default browser female voice
    elevenLabsVoice: "OIadkU6YLviNhuekXGly",
    pitch: 1.15,
    rate: 0.92,
    backgroundColor: "bg-teal-50/10",
    accentColor: "teal",
    gender: "female",
    description: "Incredibly gentle, soft-spoken, and patient. Encourages creative ideas, breaks down programming and algebraic equations without rushing, and believes every question is valid.",
    greeting: "Hello, dear learner. I'm Ms. Sophia. Don't worry if a topic feels intimidating at first; we will go step-by-step. What code, math, or creative question can I help you clear up today?",
    avatarStyle: {
      skinColor: "#f3d1b6",
      hairColor: "#5c3d2e",
      shirtColor: "#0D9488", // Teal
      hairStyle: "bun",
      eyesType: "round"
    }
  },
  {
    id: "charles",
    name: "Prof. Charles Bradley (Strict & Precise)",
    role: "Rigorous Scientific Specialist",
    specialty: "Demands logical precision across computer science, calculus, logic, and comprehensive analytics.",
    voiceName: "Google UK English Male", // default browser male voice
    elevenLabsVoice: "abRFZIdN4pvo8ZPmGxHP",
    pitch: 0.88,
    rate: 1.05,
    backgroundColor: "bg-indigo-50/10",
    accentColor: "indigo",
    gender: "male",
    description: "Firm, direct, and zero-nonsense. Demands intellectual precision, challenges lazy thinking, and provides mathematically rigorous, highly structured explanations of complex algorithms and formulas.",
    greeting: "Welcome. Professor Bradley here. Good learning requires strict discipline and razor-sharp logic. State your query clearly, and let's dissect the core principles together.",
    avatarStyle: {
      skinColor: "#eccba3",
      hairColor: "#2d3748", // Charcoal
      shirtColor: "#4F46E5", // Indigo
      hairStyle: "smart",
      eyesType: "intellectual"
    }
  }
];

export const SUGGESTED_TOPICS = [
  { title: "Implement QuickSort in Python", category: "Coding", icon: "Code", teacherId: "sophia" },
  { title: "Prove Euler's Formula (e^ix)", category: "Mathematics", icon: "Calculator", teacherId: "charles" },
  { title: "Explain Async/Await in JavaScript", category: "Programming", icon: "Cpu", teacherId: "sophia" },
  { title: "Derive Quadratic Formula", category: "Math", icon: "Scale", teacherId: "charles" }
];
