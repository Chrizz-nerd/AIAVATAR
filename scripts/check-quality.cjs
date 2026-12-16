const assert = require("node:assert/strict");
require("tsx/cjs");
process.env.OPENROUTER_API_KEY = "mock-only";
process.env.OPENROUTER_MODEL = "openrouter/free";
const app = require("../api/index.ts").default;
const {validateLesson, LessonRejected} = require("../server/services/lesson.ts");
const request = global.fetch;
const correct = [
  {note:"Net force changes velocity.",example:"m = 2 kg",speech:"The cart has a mass of two kilograms. We want to know the total force required to change its velocity."},
  {note:"Use Newton's second law.",example:"F = ma",speech:"Multiply the mass by the acceleration because doubling the mass requires twice as much force for the same acceleration."},
  {note:"The net force is six newtons.",example:"2 * 3 = 6",speech:"Two times three is six. We can check by dividing six newtons by two kilograms to recover the original acceleration."}
];
for (const [topic,example] of [
 ["quadratic formula","x = (-b ± √(b² - ac)) / 2a"],
 ["quadratic formula","b squared minus a c"],
 ["Photosynthesis","The Calvin cycle directly makes glucose."],
 ["seasons","Northern Hemisphere tilted away in June"],
 ["Salt March","Salt Act of 1930"],
 ["one point perspective","Equal spacing creates depth."],
 ["Rust","fn main() {}\nfn main() {}"],
 ["arithmetic","12 / 4 = 5"]
]) {
  for(const field of ["note","example","speech"]) {
    const bad=structuredClone(correct);
    bad[1][field]=example;
    assert.throws(()=>validateLesson(topic,bad,true),LessonRejected,topic+" "+field);
  }
}
assert.throws(()=>validateLesson("mean",[{note:"Calculate the mean",example:"mean = 6",speech:"Mean equals 8."}],false),LessonRejected);
assert.equal(validateLesson("mean",[{note:"Calculate the mean",example:"mean = 6",speech:"Mean equals 6."}],false).length,1);
assert.equal(validateLesson("Photosynthesis",[{note:"Calvin cycle", example:"G3P", speech:"The Calvin cycle does not directly make glucose."}],false).length,1);
let queue=[],calls=[];
global.fetch=async (_,options)=>{
  const payload=JSON.parse(options.body);
  calls.push(payload);
  const next=queue.shift();
  if (!next) throw Error("unexpected provider call");
  if (next instanceof Response) return next;
  return Response.json({choices:[{message:{content:JSON.stringify(next)}}]});
};
const server=app.listen(0,"127.0.0.1",async()=>{
 const post=async (teacherId,topic="Teach me force",history=[])=>{
  calls=[];
  return request("http://127.0.0.1:"+server.address().port+"/api/lesson",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({topic,teacherId,conversationHistory:history})});
 };
 try {
  delete process.env.LESSON_AI_REVIEW;
  for (const teacher of ["sophia","charles"]) {
    queue=[{steps:correct}];
    const lesson=await (await post(teacher)).json();
    assert.deepEqual(lesson.steps,correct);
    assert.equal(lesson.reviewed,false);
    assert.equal(calls.length,1);
  }
  queue=[{steps:correct.slice(0,1)},{steps:correct}];
  assert.equal((await post("charles")).status,200);
  assert.equal(calls.length,2);
  assert.match(calls[1].messages[0].content,/Previous attempt/);
  process.env.LESSON_AI_REVIEW="true";
  for (const teacher of ["sophia","charles"]) {
    queue=[{steps:correct.slice(0,1)},{steps:correct},{ok:true}];
    const lesson=await (await post(teacher,"Teach force in under 150 words")).json();
    assert.equal(lesson.reviewed,true);
    assert.equal(lesson.steps.length,3);
    assert.match(calls[0].messages[0].content,teacher==="sophia"?/Sophia/:/Charles/);
    for (const call of calls) assert.equal(call.model,"nvidia/nemotron-3.5-lightning:free");
    assert.match(calls[1].messages[0].content,/Previous attempt/);
    assert.equal(calls.length,3);
  }
  queue=[{steps:correct},{steps:correct.map((x,i)=>i?x:{...x,example:"2 + 2 = 5"})}];
  assert.equal((await post("sophia")).status,422);
  queue=[{steps:correct},new Response("",{status:503})];
  assert.equal((await (await post("charles")).json()).reviewed,false);
  queue=[new Response("temporarily busy",{status:503}),{steps:correct},{ok:true}];
  assert.equal((await post("sophia")).status,200);
  assert.equal(calls.length,3);
  queue=[new Response("daily quota",{status:429})];
  const limited=await post("charles");
  assert.equal(limited.status,429);
  assert.match((await limited.json()).error,/daily/);
  assert.equal(calls.length,1);
  queue=[new Response("slow down",{status:429,headers:{"retry-after":"25"}})];
  const retry=await post("sophia");
  assert.equal(retry.headers.get("retry-after"),"25");
  assert.equal(calls.length,1);
  queue=[{steps:correct},{ok:true}];
  await post("charles","go with as u said",[{role:"user",content:"force"},{role:"assistant",content:"Should we calculate acceleration?"}]);
  assert.match(calls[0].messages.at(-1).content,/calculate acceleration/);
  queue=[{steps:correct.slice(0,1)},{ok:true}];
  assert.equal((await (await post("sophia","Just the answer")).json()).steps.length,1);
  assert.equal(queue.length,0);
  console.log("Lesson checks passed for both teachers, content repairs, board consistency, follow-up, brevity, review outages and rate limits");
 } finally {server.close();global.fetch=request}
});
