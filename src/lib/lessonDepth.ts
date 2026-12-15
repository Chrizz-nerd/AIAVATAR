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

// Match only the general introduction. Specific measurements, language,
// length or proof-method requests still go to the model.
export function pythagorasLesson(topic: string, strict: boolean) {
  const request = topic.toLowerCase().trim().replace(/['\u2019]/g, "").replace(/\s+/g, " ");
  if (!/^(?:(?:can|could|would) (?:you|u) )?(?:please )?(?:(?:teach|explain|show|prove|derive)(?: me)? (?:about )?|what is )?(?:the )?pythagor(?:ean|eam|ian|as|ass) theorem(?: (?:step by step|in detail|please))?[.!?]*$/.test(request)) return;
  const steps = [
    ["Find the right angle before choosing the sides.", "a, b: legs meeting at 90 degrees\nc: hypotenuse opposite the right angle",
      (strict ? "First identify the right angle. Which side lies opposite it? " : "Imagine walking east, then turning left and walking north. Could you take a shortcut home? ") +
      "Your two paths meet at a right angle. Call their lengths a and b. The straight path back to the start is the longest side. We call it the hypotenuse, and label its length c."],
    ["The squares represent areas, not distances.", "a^2 + b^2 = c^2",
      "Draw a square on each side of the triangle. A square with side a has area a times a, or a squared. The Pythagorean theorem says the areas of the two smaller squares add up to the area of the largest one. That's why the formula is a squared plus b squared equals c squared. It applies to right triangles."],
    ["Why it works: count the same area two ways.", "Outer square: (a + b)^2\nFour triangles: 4(ab/2) = 2ab",
      "Let's see why those areas match. Make four copies of the triangle. Put one right angle at each corner of a large square. Along each edge, place a leg of length a followed by a leg of length b, so each edge measures a plus b. Each triangle covers half of a rectangle with sides a and b. Together the four triangles cover twice a times b."],
    ["The uncovered middle is a square of side c.", "Middle area = (a + b)^2 - 2ab\n             = a^2 + 2ab + b^2 - 2ab\n             = a^2 + b^2 = c^2",
      "The four sloping sides form the boundary of the gap. Each measures c. At each corner of the gap, the two pointed angles of the triangles add to ninety degrees, leaving another ninety degrees along the straight edge. So the gap really is a square. Its area is c squared. Subtract the triangles from the outer square. When you expand the outer area, the two middle terms are each a times b. Together they exactly match the area of the four triangles. Subtracting leaves a squared plus b squared."],
    ["Work out the shortcut for a 3 m by 4 m walk.", "a = 3 m, b = 4 m\nc^2 = 3^2 + 4^2 = 9 + 16 = 25 m^2",
      "Now walk three metres east and four metres north. The two little squares cover nine and sixteen square metres. Together that's twenty five square metres. Have we found the length of the shortcut yet? We've found the area of its square."],
    ["Take the positive square root to get a length.", "c = sqrt(25) = 5 m\nCheck: 5^2 = 25 and 4 < 5 < 7",
      "What positive length multiplied by itself gives twenty five? Five. Taking the square root converts the area back to a length. We choose the positive root because a distance cannot be negative. Five metres is longer than either leg and shorter than the seven metres we walked. The shortcut saves two metres."],
    ["Find a missing leg by subtracting its partner's square.", "c = 13 m, a = 5 m\nb^2 = 13^2 - 5^2 = 169 - 25 = 144\nb = 12 m     Check: 25 + 144 = 169",
      (strict ? "Test your choice of operation. " : "Let's try it the other way around. ") +
      "Suppose the shortcut is thirteen metres and one leg is five. Should we add or subtract? The large square already includes both small areas, so take away the known one. One hundred and sixty nine minus twenty five leaves one hundred and forty four. Its square root is twelve metres. Check by adding the two smaller areas back together. They give one hundred and sixty nine, exactly as required."]
  ];
  let line = 0;
  return {notes: steps.map(s => s[0]), code: steps.map(s => s[1]).join("\n"),
    paragraphs: steps.map(s => s[2]), cues: steps.map((step, note) => {
      const first = line;
      line += step[1].split("\n").length;
      return {first, last:line - 1, note};
    })};
}

function limited(topic: string) {
  return /\b(brief(?:ly)?|short|concise|summary|summari[sz]e|quick(?:ly)?|only|just|under \d+|(?:one|two|three|\d+)[ -](?:sentences?|words?|lines?|points?|steps?)|without (?:an? )?(?:example|proof)|no (?:examples?|proof))\b/i.test(topic);
}

export function fullLesson(topic: string) {
  if (limited(topic)) return false;
  return /\b(teach|tutor|walk me through|help me understand|from scratch|in depth|in detail|step.by.step|how .+ works?|explain(?! (?:why|this line|that line)\b)|prove|derive)\b/i.test(topic) ||
    /\b(theorem|theory|principle|law)\b/i.test(topic) && !/\b(who|when|which|name|state|formula for)\b/i.test(topic);
}

export function lessonGuidance(topic: string) {
  if (!fullLesson(topic)) return "";
  return "\nThis is a teaching request. Use 3 to 5 connected sections. " +
    "Start with a concrete problem and identify what the learner needs to find. Define the idea and when it applies. " +
    "Explain WHY it works by tracing cause and effect, or give a valid argument for a theorem. Distinguish proof from checking one example. " +
    "For a formula, explain every symbol, assumption, operation and unit. Show the formula, substitution, intermediate steps and result on separate board lines. " +
    "For other topics show a worked application or a trace. Explain each choice in your own words like a tutor. " +
    "Let the student predict a step, resolve it and check the answer. Explain one likely mistake. Avoid a list of facts or a string of equations read aloud.";
}

export function needsWalkthrough(topic: string, code: string, paragraphs: string[], cues: (BoardCue | undefined)[]) {
  if (limited(topic)) return false;
  if (fullLesson(topic)) {
    const text = paragraphs.join(" ");
    const formula = /\b(theorem|formula|equation|derive|derivation)\b/i.test(topic);
    if (paragraphs.length < 3 || text.trim().split(/\s+/).length < 65) return true;
    if (formula && (code.split("\n").filter(l => l.trim()).length < 3 || !/[=<>+\-*/^]/.test(code))) return true;
    if (!code.trim() && !/\b(example|suppose|imagine|consider|instance|say we|let's try)\b/i.test(text)) return true;
  }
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
