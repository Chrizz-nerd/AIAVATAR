export interface Teacher {
  id: string;
  name: string;
  role: string;
  specialty: string;
  voiceName: string; // Browser Web Speech API voice name search key
  pitch: number; // Pitch offset (0.5 to 2.0)
  rate: number; // Speaking rate offset (0.5 to 2.0)
  gender: "female" | "male" | "neutral";
  greeting: string;
  color: string;
}
