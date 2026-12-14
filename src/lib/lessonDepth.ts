import type { BoardCue } from "./LessonSequence";

export function quadraticLesson(topic: string, strict: boolean) {
  if (!/^(?:please\s+)?derive\s+(?:the\s+)?quadratic formula[.!?]*$/i.test(topic.trim())) return;
  const steps = [
    ["Start with a nonzero leading coefficient.", "ax^2 + bx + c = 0,  a != 0",
      (strict ? "First, identify the restriction on a. " : "Let's build the formula one small step at a time. ") +
      "We start with a times x squared, plus b times x, plus c, equal to zero. The coefficient a cannot be zero. Otherwise the squared term disappears and the equation is no longer quadratic."],
    ["Divide every term by a.", "x^2 + (b/a)x + c/a = 0",
      "We want a perfect square that starts with x squared. Divide both sides by a. The leading coefficient becomes one, the coefficient of x becomes b over a, and the constant becomes c over a. Zero divided by a stays zero."],
    ["Move the constant to the right.", "x^2 + (b/a)x = -c/a",
      "Subtract c over a from both sides. On the left it cancels. On the right we get negative c over a. Now we can concentrate on turning the two terms on the left into a square."],
    ["Halve the coefficient of x.", "(x + h)^2 = x^2 + 2hx + h^2,  h = b/(2a)",
      "Expand the square of x plus h. The middle term is twice h times x. To match b over a times x, twice h must equal b over a. So h is b divided by two a. The missing term is h squared."],
    ["Add the same square to both sides.", "x^2 + (b/a)x + b^2/(4a^2) = -c/a + b^2/(4a^2)",
      "Squaring b divided by two a gives b squared over four a squared. Add that quantity to both sides to keep the equation balanced. The left side now has exactly the three terms of a perfect square."],
    ["Factor the left and combine the fractions.", "(x + b/(2a))^2 = (b^2 - 4ac)/(4a^2)",
      "The left becomes the square of x plus b divided by two a. On the right, multiply the numerator and denominator of negative c over a by four a. This gives negative four a c over four a squared. Adding the numerators gives b squared minus four a c."],
    ["Take both square roots.", "x + b/(2a) = +/- sqrt(b^2 - 4ac)/(2a)",
      "Taking a square root gives two signs because opposite numbers have the same square. The denominator's square root is twice the absolute value of a. Since we take both signs, we can use two a in the denominator. A negative quantity under the root means there are no real solutions."],
    ["Isolate x to obtain the quadratic formula.", "x = (-b +/- sqrt(b^2 - 4ac))/(2a)",
      "Subtract b divided by two a from both sides. The denominators already match, so the quadratic formula is x equals negative b plus or minus the square root of b squared minus four a c, all divided by two a. Check it with x squared minus nine equals zero. We get plus or minus six divided by two, giving three and negative three. Both square to nine."]
  ];
  return {notes: steps.map(s => s[0]), code: steps.map(s => s[1]).join("\n"),
    paragraphs: steps.map(s => s[2]), cues: steps.map((_, i) => ({first:i, last:i, note:i}))};
}

export function needsWalkthrough(topic: string, code: string, paragraphs: string[], cues: (BoardCue | undefined)[]) {
  if (/\b(brief(?:ly)?|short|concise|summary|summari[sz]e|quick|only|just|one sentence|under \d+)\b/i.test(topic)) return false;
  const lines = code.split("\n").filter(line => line.trim()).length;
  const derivation = /\b(derive|derivation|prove|proof|step.by.step|dry.run|walk.through)\b/i.test(topic);
  if (lines < 3 && !derivation) return false;
  const words = paragraphs.join(" ").trim().split(/\s+/).length;
  return (derivation && paragraphs.length < 2 && words < 150) ||
    (lines >= 5 && paragraphs.length < 2 && words < 120) ||
    (derivation && cues.some(c => c && c.last - c.first >= 4) && words < 160);
}

// Accept a continuation only when it covers the existing board in order.
export function readWalkthrough(value: unknown, code: string, noteCount: number) {
  if (!Array.isArray(value) || value.length < 2 || value.length > 32) return;
  const lines = code ? code.split("\n").length : 0;
  let next = 1;
  const paragraphs: string[] = [];
  const cues: BoardCue[] = [];
  for (const part of value) {
    const text = typeof part?.speech === "string" ? part.speech.trim().replace(/\s+/g, " ") : "";
    if (!text || paragraphs.includes(text)) return;
    const last = part.lastLine;
    if (lines && (!Number.isInteger(last) || last < next || last > lines)) return;
    const note = Math.max(-1, Math.min(noteCount - 1, Math.floor(paragraphs.length * noteCount / value.length)));
    cues.push({first: lines ? next - 1 : -1, last: lines ? last - 1 : -1, note});
    if (lines) next = last + 1;
    paragraphs.push(text);
  }
  if (next === lines + 1) return {paragraphs, cues};
}
