import type { BoardCue } from "./LessonSequence";

export function boardAt(notes: string[], code: string, cues: (BoardCue | undefined)[],
  index: number, count: number, progress: number) {
  const p = Math.min(1, Math.max(0, progress));
  const lines = code ? code.split("\n") : [];
  const cue = cues[index];
  const through = cues.slice(0, index + 1);
  const mapped = cues.some(c => c && c.last >= 0);
  const byTime = (index + p) / Math.max(1, count);
  const noteIndex = cue && cue.note >= 0 ? cue.note :
    Math.min(notes.length - 1, Math.floor(byTime * notes.length));
  const previous = through.slice(0, -1).some(c => c?.note === noteIndex);
  const visible = notes.slice(0, noteIndex + 1);
  // The opening note is useful immediately, even while its voice clip loads.
  if (index > 0 && !previous && visible[noteIndex]) {
    const words = visible[noteIndex].split(/\s+/);
    visible[noteIndex] = words.slice(0, Math.max(1, Math.ceil(words.length * p / 0.42))).join(" ");
  }
  let end = Math.ceil(lines.length * byTime);
  if (mapped) {
    end = through.slice(0, -1).reduce((n, c) => Math.max(n, (c?.last ?? -1) + 1), 0);
    if (cue && cue.first >= 0) {
      const fraction = Math.max(0, Math.min(1, (p - 0.16) / 0.68));
      end = Math.max(end, cue.first + Math.ceil((cue.last - cue.first + 1) * fraction));
    }
  }
  return {notes: visible, code: lines.slice(0, end).join("\n")};
}
