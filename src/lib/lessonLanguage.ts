type Turn = { role: "user" | "assistant"; content: string };

export function memoryText(answer: string, example = "") {
  const text = answer.length <= 4000 ? answer : answer.slice(0, 2950) + "\n…\n" + answer.slice(-1000);
  return text + (example ? "\nBoard example:\n" + example.slice(0, 2000) : "");
}

export function nextLesson(input: string, history: Turn[]) {
  const plain = input.toLowerCase().replace(/[.,!?'’]/g, "").replace(/\s+/g, " ").trim();
  const last = history.at(-1);
  if (last?.role !== "assistant") return;
  const answer = last.content.split("\nBoard example:")[0].trim();
  const explicit = /^(?:yes |ok |okay )?(?:please )?(?:go (?:ahead|on)|carry on|continue|proceed|do (?:it|that|so)|go (?:with )?(?:as |what )?(?:u|you) (?:said|suggested|recommended)|as (?:u|you) said|next)(?: please)?$/.test(plain);
  const offered = /\b(?:would you like|shall (?:i|we)|should (?:i|we)|want (?:me )?to|can (?:i|we)|we (?:can|could)|next up|follow up)\b/i.test(answer.slice(-500));
  if (!explicit && !(offered && /^(?:yes|yeah|yep|ok|okay|sure|yup|please)(?: please)?$/.test(plain))) return;
  const prior = history.slice(0,-1).reverse().find(turn => turn.role === "user");
  const topic = prior?.content || "Previous lesson";
  return {
    topic,
    request: "Continue the lesson on the previous topic. The student accepts your latest suggestion. " +
      "Teach the proposed next steps now in two or more connected sections, including a worked example and its result. " +
      "If no explicit suggestion was made, build on the last point. Do not just acknowledge or repeat the overview. " +
      "Use the following dialogue as context only. " + JSON.stringify({topic, ending: answer.slice(-900), reply: input})
  };
}

// Only transform narration. The board retains source code and formula syntax.
function sayFormula(value: string) {
  return value.replace(/\\\\(?=[a-z])/gi, "\\")
    .replace(/(?<![a-zA-Z\\])(\d*)([a-z])([a-z])\b/g, (word,n,x,y) =>
      ["pi","of","to","in","is","or","by","an","at","as","on"].includes(word) ? word : (n ? n + " times " : "") + x + " times " + y)
    .replace(/\\(?:left|right)\b/g, "")
    .replace(/\\(?:d?frac)\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, "($1) over ($2)")
    .replace(/\\sqrt\{([^{}]+)\}/g, "the square root of ($1)")
    .replace(/\\(?:times|cdot)(?![a-z])|\times(?=\s*[\da-z])|[×·*]/gi, " times ")
    .replace(/\\div(?![a-z])|÷/gi, " divided by ")
    .replace(/\\pm(?![a-z])|±/gi, " plus or minus ")
    .replace(/\\pi\b/g, " pi ")
    .replace(/\^\s*\{(-?\d+)\}/g, "^$1")
    .replace(/²|\^\s*2(?!\d)/g, " squared")
    .replace(/³|\^\s*3(?!\d)/g, " cubed")
    .replace(/\^\s*(-?\d+|[a-z])/gi, " to the power of $1")
    .replace(/_\{?(\d+)\}?/g, " subscript $1")
    .replace(/\(([^()]+)\)\s+(squared|cubed)/g, "($1) all $2")
    .replace(/(\d)(?=[a-z]\b|[a-z]{2}\b)/gi, "$1 times ")
    .replace(/\+/g, " plus ").replace(/[−-]/g, " minus ").replace(/=/g, " equals ")
    .replace(/\s+/g," ").trim();
}

export function narration(text: string) {
  return text.replace(/\\{1,2}(?:begin|end)\{(?:equation|align)\*?\}/g, "")
    .replace(/\\{1,2}\((.*?)\\{1,2}\)|\\{1,2}\[(.*?)\\{1,2}\]|\${1,2}([^$\n]+)\${1,2}/g,
    (_, inline, block, dollars) => sayFormula(inline ?? block ?? dollars))
    .replace(/(?:\([^()\n]+\)|\b[a-zA-Z0-9]+)(?:\^\{?-?\d+\}?|[²³])/g, sayFormula)
    .replace(/\\(?:times|cdot)(?![a-z])|\times(?=\s*[\da-z])|×/gi, " times ")
    .replace(/\b(\d+)([a-z])([a-z])(?=\s*[+=-])/g, "$1 times $2 times $3")
    .replace(/(\b[a-zA-Z]|\d|\))\s*([+=])\s*(?=[a-zA-Z]\b|\d|\()/g, (_,left,op) => left + (op === "+" ? " plus " : " equals "))
    .replace(/(squared|cubed)\s*([+=])\s*/g, (_,power,op) => power + (op === "+" ? " plus " : " equals "))
    .replace(/ {2,}/g," ").trim();
}

export function continuationSteps(value: unknown, allowPartial = false) {
  if (!Array.isArray(value) || value.length < (allowPartial ? 1 : 2) || value.length > 12) return;
  const steps: {note: string; example: string; speech: string}[] = [];
  for (const item of value) {
    if (typeof item?.note !== "string" || !item.note.trim() || typeof item.speech !== "string") return;
    const speech = narration(item.speech).replace(/\s+/g, " ");
    if (!speech || steps.some(s => s.speech === speech)) return;
    const label = item.note.trim();
    const instruction = /^(?:define|show|explain|describe|state|introduce|locate|summari[sz]e|demonstrate)\b/i.test(label);
    const note = instruction ? speech.split(/(?<=[.!?])\s+/)[0] : label;
    let example = typeof item.example === "string" ? item.example.trim() : "";
    if (instruction && example.startsWith("[[")) {
      try {
        const rows = JSON.parse(example);
        if (Array.isArray(rows) && rows.every((r,i) => Array.isArray(r) && r.length === 2 && r[0] === i+1 && typeof r[1] === "string")) {
          example = rows.map(r => r[1]).join("\n");
        }
      } catch { /* Keep ordinary source text intact. */ }
    }
    steps.push({note, example, speech});
  }
  if (allowPartial || steps.some(step => step.example)) return steps;
}
