export type BoardCue = { first: number; last: number; note: number };

// Repair twice-escaped separators after JSON decoding. Keep literals in strings,
// regexes, paths and common TeX commands intact.
export function normalizeExample(text: string) {
  return text.replace(/\r\n?/g, "\n").replace(
    /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\x60(?:\\.|[^\x60\\])*\x60|\/(?![/*\s])(?:\\.|[^/\\\n])+\/[gimsuy]*|\b[A-Z]:\\[^\s]+|\\\\|\\(?:nabla|neq?|notin|nu|neg|newcommand|newline|times|theta|tau|to|text|tan)\b|(?:\\r)?\\n|\\t/g,
    token => token === "\\n" || token === "\\r\\n" ? "\n" : token === "\\t" ? "\t" : token
  );
}

export class LessonSequence {
  readonly paragraphs: string[] = [];
  readonly examples: string[] = [];
  readonly cues: (BoardCue | undefined)[] = [];
  private nextLine = 0;
  private firstPending = 0;

  private spokenNotes = new Set<number>();

  hasNarration() {
    return this.paragraphs.some(text => text.trim().length > 0);
  }

  missingNotes(notes: string[]) {
    const missing = notes.flatMap((_, i) => this.spokenNotes.has(i) ? [] : [i]);
    if (this.nextLine > this.firstPending) {
      const last = notes.length - 1;
      if (!missing.includes(last)) missing.push(last);
    }
    return missing;
  }

  addExample(text: string) {
    const code = normalizeExample(text).trimEnd();
    if (!code.trim()) return;
    this.examples.push(code);
    this.nextLine += code.split("\n").length;
  }

  narrate(text: string, walkthrough: unknown, note: number) {
    const concept = text.trim();
    const demo = typeof walkthrough === "string" ? walkthrough.trim() : "";
    const paragraph = [concept, demo && !concept.endsWith(demo) ? demo : ""]
      .filter(Boolean).join(" ").replace(/\s+/g, " ");
    if (!paragraph) return "";
    this.spokenNotes.add(note);
    this.paragraphs.push(paragraph);
    this.cues.push(this.nextLine > this.firstPending
      ? {first: this.firstPending, last: this.nextLine - 1, note}
      : { first: -1, last: -1, note });
    this.firstPending = this.nextLine;
    return paragraph;
  }
}

export function alignBoard(speech: string, code: string, steps: unknown) {
  const paragraphs = speech.split(/\n\n+/).map(p => p.trim()).filter(Boolean);
  const cues: (BoardCue | undefined)[] = [];
  if (Array.isArray(steps)) {
    for (const step of steps) {
      const i = step?.paragraph - 1;
      if (!Number.isInteger(i) || !paragraphs[i]) continue;
      const demo = typeof step.walkthrough === "string" ? step.walkthrough.trim() : "";
      if (demo && !paragraphs[i].includes(demo)) paragraphs[i] += " " + demo.replace(/\s+/g, " ");
      const first = step.firstLine - 1, last = step.lastLine - 1;
      if (Number.isInteger(first) && Number.isInteger(last) && first >= 0 && last >= first && last < code.split("\n").length) {
        cues[i] = {first, last, note: Number.isInteger(step.note) ? step.note - 1 : -1};
      }
    }
  }
  return {speech: paragraphs.join("\n\n"), cues};
}
