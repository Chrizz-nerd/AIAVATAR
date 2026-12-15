import type { BoardCue } from "./LessonSequence";

// Default to teaching, even for a bare topic or an unfamiliar subject.
export function fullLesson(topic: string) {
  const q = topic.trim().replace(/\s+/g," ");
  if (!q || /^(?:hello|hi|hey|thanks?(?: you)?|thank you|bye|good (?:morning|evening|night)|ok(?:ay)?|yes|no|how are you)[.?! ]*$/i.test(q)) return false;
  if (/\b(?:brief(?:ly)?|concise|summari[sz]e|in short|short (?:answer|explanation|summary)|(?:just|only) (?:give (?:me )?)?(?:the )?(?:answer|result|formula|code|output)|(?:answer|formula|code|output) only|under \d+ words|(?:one|two|three|\d+)[ -](?:sentences?|words?|lines?|points?|steps?)|without (?:an? )?(?:example|proof|explanation)|no (?:examples?|proof|explanation))\b/i.test(q)) return false;
  if (/\b(?:teach|explain|why|how|solve|derive|prove|step.by.step|in detail)\b/i.test(q)) return true;
  return !/^(?:who (?:is|was|invented|discovered|wrote)|when (?:is|was|did)|(?:what is |what's )?(?:the )?(?:capital of|full form of|formula for)|what does .+ stand for|translate|define .+ in one|state (?:the )?formula|give me a hint|quiz me|repeat that|what is your name)\b/i.test(q);
}

export function lessonGuidance(topic: string) {
  if (!fullLesson(topic)) return "";
  return "\nTreat this as a full lesson, including a bare topic or accepted follow-up. Use 3 to 5 connected steps unless the learner requests another length. " +
    "Answer directly and define unfamiliar terms. Start with a concrete problem. Carry the SAME example through the lesson. " +
    "At each step explain what changed, WHY it follows from the previous step and how we can tell. Put the matching work on the board as you speak. Even for nontechnical lessons, show the example as short board text, such as a timeline, a sentence being revised or a cause and its effect. " +
    "For math, identify givens, assumptions and symbols, justify the rule or prove the theorem, then show substitution, intermediate results and units on separate lines. A numerical check alone cannot prove a theorem. " +
    "For code, trace the input through decisions to output. For debugging, reproduce the symptom, isolate its cause, show the fix and test it. " +
    "For concepts, trace causes and effects in a real situation. For comparisons apply both ideas to the same case. For skills model an attempt and improve it. " +
    "End by checking the result or applying the idea to a new case. Explain a likely mistake. Keep follow-ups focused on the missing link, using the previous values. If essential details are missing, ask one clarifying question instead.\n";
}

export function needsWalkthrough(topic: string, code: string, paragraphs: string[], cues: (BoardCue | undefined)[]) {
  if (!fullLesson(topic)) return false;
  const steps = new Set(paragraphs.map(p=>p.trim().toLowerCase()).filter(Boolean));
  const text = [...steps].join(" ");
  if (steps.size === 1 && /\?$/.test(text) && /^(?:which|could you|can you|what .+ (?:do you|are you)|please (?:share|provide))\b/.test(text)) return false;
  if (steps.size < 3 || (text.split(/\s+/).length < 60 && !/[\u3040-\u30ff\u3400-\u9fff]/.test(text))) return true;
  const lines = code.split("\n").filter(l => l.trim()).length;
  if (/\b(?:formula|equation|derive|derivation|solve for|calculate)\b/i.test(topic) &&
      (lines < 3 || !/[=<>+\-*/^]/.test(code))) return true;
  if (/\b(?:implement|debug|write (?:a |an )?(?:program|function|script)|fix (?:this|my) code)\b/i.test(topic) && !lines) return true;
  if (/\b(?:theorem|prove|proof|dry.run|derivation|derive)\b/i.test(topic) &&
      (lines < 3 || (cues.some(c => c && c.last - c.first >= 4) && text.split(/\s+/).length < 160))) return true;
  return !lines && /^[\x00-\x7f\u2000-\u206f]*$/.test(text) && !/\b(example|suppose|imagine|consider|instance|say we|let's try|picture|if you|when you|such as|\d+)\b/.test(text);
}

// Recover section boundaries when a provider flattens a multi-note lesson.
export function recoverParagraphs(topic: string, speech: string, notes: string[]) {
  if (!fullLesson(topic) || notes.length < 3 || /\n\n/.test(speech) ||
      speech.split(/\s+/).length < 75 || typeof Intl.Segmenter !== "function") return;
  const sentences = Array.from(new Intl.Segmenter(undefined, {granularity:"sentence"}).segment(speech),
    part => part.segment.trim()).filter(Boolean);
  const count = Math.min(notes.length, 5);
  if (sentences.length < count) return;
  const parts: string[] = [];
  let start = 0;
  for (let i=1; i<count; i++) {
    const terms = String(notes[i]).toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? [];
    let best = -Infinity, boundary = start + 1;
    const target = i * sentences.length / count;
    for (let j=start+1; j<=sentences.length-(count-i); j++) {
      const sentence = sentences[j].toLowerCase();
      const shared = terms.filter(term=>sentence.includes(term)).length;
      const score = shared + Number(/^(first|next|then|finally|for example|to check)\b/.test(sentence)) - Math.abs(target-j)*0.6;
      if (score > best) { best = score; boundary = j; }
    }
    parts.push(sentences.slice(start,boundary).join(" "));
    start = boundary;
  }
  parts.push(sentences.slice(start).join(" "));
  return parts.join("\n\n");
}
