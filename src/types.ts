export type FacialExpression = "happy" | "explaining" | "thoughtful" | "excited" | "quiet" | "listening";

export interface Teacher {
  id: string;
  name: string;
  role: string;
  specialty: string;
  voiceName: string; // Browser Web Speech API voice name search key
  elevenLabsVoice: string; // ElevenLabs Voice ID
  pitch: number; // Pitch offset (0.5 to 2.0)
  rate: number; // Speaking rate offset (0.5 to 2.0)
  backgroundColor: string; // TailWind color code for avatar background
  accentColor: string; // Tailwind accent color code
  gender: "female" | "male" | "neutral";
  description: string;
  greeting: string;
  avatarStyle: {
    skinColor: string;
    hairColor: string;
    shirtColor: string;
    hairStyle: "long" | "short" | " curly" | "bun" | "smart" | "science" | "ponytail" | "dreadlocks" | "afro";
    eyesType: "round" | "intellectual" | "focused";
    accessoryStyle?: "none" | "headphones" | "goggles" | "cyber" | "shades";
    shirtStyle?: "suit" | "hoodie" | "lab_coat" | "academic" | "casual";
  };
}

export interface Message {
  id: string;
  role: "user" | "teacher" | "system";
  content: string;
  timestamp: string;
  timestampMs: number;
}

export type VisemeType = "resting" | "ah" | "oh" | "ee" | "oo" | "fv" | "mst";

export interface VisemeConfig {
  mouthHeight: number;
  mouthWidth: number;
  mouthRadiusKnob: number; // 0 for flat, 1 for round circle
  teethVisible: boolean;
  tongueVisible: boolean;
}

export interface VisemeMap {
  [key: string]: VisemeConfig;
}

export type AudioSyncMode = "onboundary" | "audiomicrophone" | "waveform";

// STRICT SYSTEM TYPES
export type EmotionState = "happy" | "explaining" | "thoughtful" | "excited" | "quiet" | "listening";

export interface TeacherResponse {
  speech: string;
  emotion: EmotionState;
  gesture?: "none" | "nod" | "wave" | "point_left" | "point_right";
  boardNotes: string[];
  keywords?: string[];
  boardCode: string;
}

export interface SpeechChunk {
  text: string;
  timestamp: number;
  index: number;
}

export interface BoardUpdate {
  notes: string[];
  code: string;
}

export interface StreamingPayload {
  chunk: string;
  done: boolean;
}

export interface VisemeFrame {
  viseme: VisemeType;
  timestamp: number;
  duration: number;
}

