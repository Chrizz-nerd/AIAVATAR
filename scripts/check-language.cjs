const assert = require("node:assert/strict");
require("tsx/cjs");
const {memoryText, nextLesson, narration, continuationSteps} = require("../src/lib/lessonLanguage.ts");
const offer = "Should I follow this up with Rust syntax and variables?";
const history = [
  {role:"user", content:"what is Rust language"},
  {role:"assistant", content:memoryText("Rust ".repeat(1100) + offer, "fn main() {}".repeat(300))}
];
assert.ok(history[1].content.length <= 6100);
for (const reply of ["go with as u said", "yes please", "go ahead", "continue", "ok", "as you said"]) {
  const follow = nextLesson(reply, history);
  assert.equal(follow.topic, history[0].content);
  assert.ok(follow.request.includes(offer));
}
assert.equal(nextLesson("yes", []), undefined);
assert.equal(nextLesson("Explain Python", history), undefined);
assert.equal(nextLesson("ok", [{role:"assistant",content:"That is the final result."}]), undefined);
const rust = [{note:"Bindings",example:"fn main() { let x = 3; println!(\"{x}\"); }",speech:"Let binds x to three."},
  {note:"Output",speech:"The program prints three."}];
assert.equal(continuationSteps(rust.slice(0,1)), undefined);
assert.equal(continuationSteps(rust)[0].example,rust[0].example);
assert.equal(narration("\\(a^2 + 2ab + b^2\\)"),"a squared plus 2 times a times b plus b squared");
assert.equal(narration("a^2 + 2ab + b^2"),"a squared plus 2 times a times b plus b squared");
assert.equal(narration("\\\\(a^{2}\\\\)"),"a squared");
assert.equal(narration("\\(a_2\\)"),"a subscript 2");
assert.equal(narration("a\u00b2"),"a squared");
assert.equal(narration("\\((3+4)^2 = 7^2 = 49\\)"),"(3 plus 4) all squared equals 7 squared equals 49");
assert.equal(narration("\\(3^2 + 2\\times3\\times4 + 4^2 = 9 + 24 + 16 = 49\\)"),"3 squared plus 2 times 3 times 4 plus 4 squared equals 9 plus 24 plus 16 equals 49");
assert.equal(narration("\\(2\times3\\)"),"2 times 3");
assert.equal(narration("C++ and A+ grades"),"C++ and A+ grades");
console.log("Follow-up context, incomplete steps, board code and math narration passed");

const expanded = continuationSteps([
  {note:"Show the outputs", example:'[[1,"glucose"],[2,"oxygen"]]',speech:"Plants make sugar and release oxygen. We can test this."},
  {note:"A list of pairs",example:'[[1,"apple"]]',speech:"The first item is a pair."}
]);
assert.equal(expanded[0].note,"Plants make sugar and release oxygen.");
assert.equal(expanded[0].example,"glucose\noxygen");
assert.equal(expanded[1].example,'[[1,"apple"]]');
assert.equal(continuationSteps([rust[1]],true)[0].speech,rust[1].speech);
