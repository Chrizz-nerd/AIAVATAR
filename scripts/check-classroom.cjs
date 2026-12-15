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
assert.deepEqual(view(0,0),{notes:["A"],code:""});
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

const {pythagorasLesson, lessonGuidance, quadraticLesson, needsWalkthrough, readWalkthrough} = load("lessonDepth");
for (const strict of [true,false]) {
  const lesson = quadraticLesson("Derive Quadratic Formula",strict);
  assert.equal(lesson.paragraphs.length,8);
  for (let i=0;i<8;i++) {
    const frame = boardAt(lesson.notes,lesson.code,lesson.cues,i,8,1);
    assert.equal(frame.notes.length,i+1);
    assert.equal(frame.code.split("\n").length,i+1);
    assert.ok(lesson.paragraphs[i].length>100);
  }
  assert.match(lesson.paragraphs[7],/negative b plus or minus/);
  assert.equal(needsWalkthrough("derive quadratic formula",lesson.code,lesson.paragraphs,lesson.cues),false);
}
assert.equal(quadraticLesson("Briefly derive quadratic formula",false),undefined);
const lines = "a\nb\nc\nd\ne";
assert.equal(needsWalkthrough("Explain the proof",lines,["Summary"],[]),true);
assert.equal(needsWalkthrough("Briefly explain the proof",lines,["Summary"],[]),false);
const steps = [{speech:"Start here",lastLine:2},{speech:"Finish here",lastLine:5}];
assert.deepEqual(readWalkthrough(steps,lines,2).cues,[{first:0,last:1,note:0},{first:2,last:4,note:1}]);
assert.equal(readWalkthrough(steps.slice(0,1),lines,2),undefined);
assert.equal(readWalkthrough(steps.slice().reverse(),lines,2),undefined);
assert.equal(readWalkthrough(steps,lines+"\nf",2),undefined);
console.log("Eight aligned derivation steps, brevity and incomplete coverage checks passed");

for (const strict of [true,false]) {
  for (const topic of ["teach me pythagorean theorem", "teach pythagoream theorem", "Explain Pythagoras' theorem."]) {
    const lesson = pythagorasLesson(topic, strict);
    assert.equal(lesson.paragraphs.length,7);
    assert.match(lesson.code,/a\^2 \+ b\^2 = c\^2/);
    assert.match(lesson.code,/4\(ab\/2\) = 2ab/);
    assert.match(lesson.code,/sqrt\(25\) = 5 m/);
    assert.match(lesson.code,/169 - 25 = 144/);
    assert.match(lesson.paragraphs.join(" "),/positive root/);
    assert.equal(needsWalkthrough(topic,lesson.code,lesson.paragraphs,lesson.cues),false);
    let first = 0;
    lesson.cues.forEach(({last,first:start},i) => {
      assert.equal(start, first);
      const visible = boardAt(lesson.notes,lesson.code,lesson.cues,i,7,1);
      assert.equal(visible.notes.length,i+1);
      assert.equal(visible.code.split("\n").length,last+1);
      first = last+1;
    });
    assert.equal(first,lesson.code.split("\n").length);
  }
}
for (const topic of ["Briefly explain Pythagorean theorem","Pythagorean theorem formula only","Teach me Pythagorean theorem in two sentences"]) {
  assert.equal(pythagorasLesson(topic,false),undefined);
  assert.equal(lessonGuidance(topic),"");
  assert.equal(needsWalkthrough(topic,"a^2 + b^2 = c^2",["A summary"],[]),false);
}
assert.equal(pythagorasLesson("Teach me Pythagorean theorem using 8 and 15",false),undefined);
for (const topic of ["Teach me Python loops","Explain photosynthesis","Teach me Bayes theorem","Teach me Pythagorean theorem"]) {
  assert.match(lessonGuidance(topic),/WHY/);
  assert.equal(needsWalkthrough(topic,"one line",["Just a summary."],[]),true);
}
assert.equal(needsWalkthrough("Teach me Bayes theorem","P(A|B) = ...",["a ".repeat(40),"b ".repeat(40),"c ".repeat(40)],[]),true);
console.log("Theorem proof, examples, progressive cues, broad lessons and short requests passed");
