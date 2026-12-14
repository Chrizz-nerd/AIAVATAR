import { VisemeType } from "../types";

export interface PhonemeKeyframe {
  timeMs: number;
  viseme: VisemeType;
  weight: number; // For coarticulation blending
}

/**
 * Predictively estimates phoneme schedules based on text and duration.
 * Generates structured keyframes aligned with the vocal duration.
 */
export function extractPhonemeTimeline(
  text: string,
  totalDurationMs: number
): PhonemeKeyframe[] {
  const words = text
    .split(/\s+/)
    .map((w) => w.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"']/g, "").trim().toLowerCase())
    .filter((w) => w.length > 0);

  if (words.length === 0) {
    return [{ timeMs: 0, viseme: "resting", weight: 1 }];
  }

  const timeline: PhonemeKeyframe[] = [];
  const durationPerWord = totalDurationMs / words.length;

  // Predictive mouth opening (onset delay) right before the sound begins (predictive mouth shaping)
  timeline.push({ timeMs: 0, viseme: "resting", weight: 0.2 });
  
  // Predict beginning phoneme of the first word slightly early
  const firstWordPhonemes = getWordPhonemes(words[0]);
  if (firstWordPhonemes.length > 0) {
    timeline.push({ 
      timeMs: Math.max(0, durationPerWord * 0.05 - 80), 
      viseme: firstWordPhonemes[0], 
      weight: 0.5 
    });
  }

  words.forEach((word, wordIdx) => {
    const wordStartTime = wordIdx * durationPerWord;
    const phonemes = getWordPhonemes(word);
    
    if (phonemes.length === 0) {
      timeline.push({
        timeMs: wordStartTime + durationPerWord * 0.5,
        viseme: "resting",
        weight: 0.8,
      });
      return;
    }

    const durationPerPhoneme = durationPerWord / phonemes.length;
    phonemes.forEach((viseme, phoIdx) => {
      const timeMs = wordStartTime + (phoIdx * durationPerPhoneme);
      
      // Coarticulation weights: stressed in transition centers, smooth blend at boundaries
      const isBoundary = phoIdx === 0 || phoIdx === phonemes.length - 1;
      const weight = isBoundary ? 0.75 : 1.0;

      timeline.push({
        timeMs,
        viseme,
        weight,
      });
    });
  });

  // End closure
  timeline.push({
    timeMs: totalDurationMs,
    viseme: "resting",
    weight: 1.0,
  });

  // Sort timeline by scheduled timestamp
  return timeline.sort((a, b) => a.timeMs - b.timeMs);
}

/**
 * Fallback phonetic mapping of English graphemes to viseme categories
 */
function getWordPhonemes(word: string): VisemeType[] {
  const visemes: VisemeType[] = [];
  let i = 0;

  while (i < word.length) {
    const char = word[i];
    const nextChar = word[i + 1] || "";
    const combo = char + nextChar;

    // Map digraphs
    if (combo === "th" || combo === "sh" || combo === "ch" || combo === "st") {
      visemes.push("mst");
      i += 2;
      continue;
    }
    if (combo === "ee" || combo === "ea") {
      visemes.push("ee");
      i += 2;
      continue;
    }
    if (combo === "oo" || combo === "ou") {
      visemes.push("oo");
      i += 2;
      continue;
    }
    if (combo === "ow" || combo === "oa") {
      visemes.push("oh");
      i += 2;
      continue;
    }

    // Map single characters
    if ("aeiouy".includes(char)) {
      if ("ae".includes(char)) {
        visemes.push("ah");
      } else if ("iy".includes(char)) {
        visemes.push("ee");
      } else if (char === "o") {
        visemes.push("oh");
      } else if (char === "u") {
        visemes.push("oo");
      }
    } else if ("fv".includes(char)) {
      visemes.push("fv");
    } else if ("mpb".includes(char)) {
      // Bilabial consonants (closed or slight resting compression)
      visemes.push("resting");
    } else if ("stdnzcgjkrqxlh".includes(char)) {
      visemes.push("mst");
    } else {
      visemes.push("resting");
    }

    i++;
  }

  // Deduplicate consecutive identical visemes to avoid jitter
  return visemes.filter((v, idx) => idx === 0 || v !== visemes[idx - 1]);
}
