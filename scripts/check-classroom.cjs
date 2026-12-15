const assert = require("node:assert/strict");
const fs = require("node:fs");
const {transformSync} = require("esbuild");
function load(name) {
  const module = {};
  const js = transformSync(fs.readFileSync("src/lib/"+name+".ts","utf8"), {loader:"ts",format:"cjs"}).code;
  Function("module",js)(module);
  return module.exports;
}
const {normalizeExample,LessonSequence}=load("LessonSequence");
const sequence=new LessonSequence();
sequence.addExample("items = [1,2]\\nprint(items[0])\\r\\nprint('a\\nb')");
sequence.narrate("Indexing","Example",0);
assert.equal(sequence.examples[0],"items = [1,2]\nprint(items[0])\nprint('a\\nb')");
assert.equal(sequence.cues[0].last,2);
assert.equal(normalizeExample("a\r\nb\\n\\tc"),"a\nb\n\tc");
for (const literal of ['"C:\\new\\test"', '/\\n/g', '\\nabla', '\\theta', "print('\\n')"]) assert.equal(normalizeExample(literal),literal);
assert.equal(normalizeExample("for x in items:\\n\\tprint(x)"),"for x in items:\n\tprint(x)");
const {boardAt} = load("boardAt");
const notes = ["A B C D E F","Another note"], code = "first\nsecond\nthird\nlast";
const cues = [{note:0,first:0,last:2},{note:1,first:3,last:3}];
const view = (i,p)=>boardAt(notes,code,cues,i,2,p);
assert.deepEqual(view(0,0),{notes:[notes[0]],code:""});
assert.equal(view(0,0.45).code,"first\nsecond");
assert.deepEqual(view(1,0).notes,[notes[0],"Another"]);
assert.equal(view(1,0).code,"first\nsecond\nthird");
assert.deepEqual(view(1,.99),{notes,code});
const {lessonPdf}=load("lessonPdf");
global.document={createElement:()=>({getContext:()=>({measureText:t=>({width:t.length*6})})})};
async function testPdf(){
  const blob=lessonPdf({title:"Rust",teacher:"Sophia",notes,
    paragraphs:Array.from({length:80},(_,i)=>"Spoken passage "+(i+1)+". Ownership transfers the value."),
    code:'fn main() { println!("Hi"); }\n'+"x".repeat(300)+"\nlast_line"});
  const pdf=Buffer.from(await blob.arrayBuffer()).toString("latin1");
  assert.equal(blob.type,"application/pdf");
  assert.ok(pdf.startsWith("%PDF-1.4"));
  let position=pdf.indexOf("Interactive Lecture Transcript");
  for(let i=1;i<=80;i++){
    const label="(Block "+i+" of 80)";
    const passage="Spoken passage "+i+".";
    const labelAt=pdf.indexOf(label), textAt=pdf.indexOf(passage);
    assert.ok(labelAt>position && textAt>labelAt);
    assert.equal(pdf.lastIndexOf(passage),textAt);
    position=textAt;
  }
  assert.ok(pdf.indexOf("Board examples")>position);
  const xref=Number(pdf.split("startxref\n")[1].split("\n")[0]);
  assert.equal(pdf.slice(xref,xref+4),"xref");
  const entries=pdf.slice(xref).split("\n");
  const count=Number(entries[1].split(" ")[1]);
  for(let i=1;i<count;i++)assert.ok(pdf.slice(Number(entries[i+2].slice(0,10))).startsWith(i+" 0 obj"));
  assert.ok((pdf.match(/\/Type \/Page /g)||[]).length>2);
  for(const text of ["Key concepts","Interactive Lecture Transcript","Board examples","last_line","println"]) assert.ok(pdf.includes(text));
}
testPdf().then(()=>console.log("Progressive board and multipage PDF structure passed"));

const {lessonGuidance, needsWalkthrough} = load("lessonDepth");
for (const topic of [
  "Rust", "what is rust language", "go with as u said", "why does that happen?",
  "Explain photosynthesis", "Teach pythagoream theorem", "derive quadratic formula",
  "solve 2x + 4 = 10", "write a python program to count vowels", "compare TCP and UDP",
  "Causes of the French Revolution", "How can I improve this paragraph?", "short circuit evaluation",
  "debug my code", "I still don't get the last line", "only explain the second step"
]) {
  assert.match(lessonGuidance(topic), /WHY/, topic);
  assert.equal(needsWalkthrough(topic,"one line",["A summary."],[]), true, topic);
}
for (const topic of ["hello","thanks!", "Briefly explain the proof", "Pythagorean theorem formula only",
  "Teach me Rust in two sentences", "just the answer", "Who invented the telephone?", "What is the capital of France?"]) {
  assert.equal(lessonGuidance(topic),"",topic);
  assert.equal(needsWalkthrough(topic,"",["short answer"],[]),false,topic);
}
assert.equal(needsWalkthrough("fix this", "", ["Could you share the code and the exact error?"], []),false);
const lesson = new LessonSequence();
const work = ["2x + 4 = 10","2x = 6","x = 3\n2(3) + 4 = 10"];
const explanation = [
  "Our goal is to find the unknown number. The same value must appear on both sides of the equals sign.",
  "Subtract four from both sides to undo the addition. This keeps the equation balanced and leaves twice our number equal to six.",
  "Divide both sides by two to get three. Check by replacing the unknown with three. Twice three plus four gives ten."
];
work.forEach((line,i)=>{ lesson.addExample(line); lesson.narrate(explanation[i],"",i); });
const board = work.join("\n");
assert.equal(needsWalkthrough("solve the equation",board,lesson.paragraphs,lesson.cues),false);
assert.equal(needsWalkthrough("solve the equation","x=3",lesson.paragraphs,lesson.cues),true);
assert.equal(needsWalkthrough("solve the equation",board,Array(3).fill(explanation[0]),[]),true);
for (let i=0;i<3;i++) {
  const frame=boardAt(explanation,board,lesson.cues,i,3,1);
  assert.equal(frame.notes.length,i+1);
  assert.equal(frame.code,work.slice(0,i+1).join("\n"));
}
console.log("Cross-subject lessons, follow-ups, brevity, missing work and step timing passed");
const {recoverParagraphs} = load("lessonDepth");
const flat = explanation.join(" ");
const recovered = recoverParagraphs("Solve the equation",flat+" Now try another example on your own and check your result using the same substitution.",explanation);
assert.equal(recovered.split("\n\n").length,3);
assert.ok(recovered.replace(/\n\n/g," ").startsWith(flat));
assert.equal(recoverParagraphs("briefly explain",flat,explanation),undefined);
assert.equal(recoverParagraphs("Rust","A single sentence.",explanation),undefined);
