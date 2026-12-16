const assert = require("node:assert/strict");
require("tsx/cjs");
process.env.OPENROUTER_API_KEY = "mock-only";
process.env.LESSON_AI_REVIEW = "false";
process.env.OPENROUTER_MODEL = "meta/muse-ember-1.1:free";
const {teachRouter} = require("../server/routes/teach.ts");
const {lessonEvents} = require("../src/lib/lessonEvents.ts");
const handle = teachRouter.stack.find(r=>r.route?.path==="/lesson").route.stack[0].handle;
const steps = [
  {note:"Start with a cart.", example:'print("}")',speech:"Imagine a cart with a mass of two kilograms standing still on a level floor. We want to move it."},
  {note:"Apply a force.",example:"F = ma",speech:"Multiply the mass by the acceleration to find the net force that must act on the cart."},
  {note:"Check the units.",example:"2 * 3 = 6",speech:"Two times three gives six newtons. Divide the force by the mass to get the acceleration again."}
];
const encode = text => new TextEncoder().encode(text);
const token = content => encode("data: "+JSON.stringify({choices:[{delta:{content}}]})+"\n\n");
async function run() {
  let provider, client, calls=0;
  global.fetch = async (_,opts) => {
    calls++;
    assert.equal(JSON.parse(opts.body).model,"nvidia/nemotron-3.5-lightning:free");
    assert.match(JSON.parse(opts.body).messages[0].content,/at least 3 separate/);
    assert.equal(JSON.parse(opts.body).stream,true);
    return new Response(new ReadableStream({start(c){provider=c;}}));
  };
  const mime="application/x-ndjson";
  const events=lessonEvents(new Response(new ReadableStream({start(c){client=c;}}),{headers:{"Content-Type":mime}}));
  const req={body:{teacherId:"sophia",topic:"Teach me force"},get:()=>mime};
  const res={on(){},setHeader(){},write(line){
    this.headersSent=true;
    for(const byte of encode(line)) client.enqueue(Uint8Array.of(byte));
  },end(){client.close();}};
  const pending=handle(req,res);
  const first='{"steps":['+JSON.stringify(steps[0]);
  for(const ch of first) provider.enqueue(token(ch));
  // The provider has not yet produced the rest of the answer.
  assert.deepEqual((await events.next()).value.step,steps[0]);
  provider.enqueue(token(","+steps.slice(1).map(s=>JSON.stringify(s)).join(",")+"]}"));
  provider.enqueue(encode("data: [DONE]\n\n"));
  provider.close();
  await pending;
  assert.deepEqual((await events.next()).value.step,steps[1]);
  assert.deepEqual((await events.next()).value.step,steps[2]);
  assert.deepEqual((await events.next()).value,{done:true,steps});
  assert.equal((await events.next()).done,true);
  assert.equal(calls,1);
  await assert.rejects(lessonEvents(new Response("",{headers:{"Content-Type":mime}})).next(),/ended early/);
  const models=[];
  global.fetch=async (_,options)=>{
    const payload=JSON.parse(options.body);
    assert.equal(payload.stream,true);
    models.push(payload.model);
    if(models.length===1) return new Response("No endpoints",{status:404});
    return new Response(new ReadableStream({start(c){
      c.enqueue(token(JSON.stringify({steps})));
      c.enqueue(encode("data: [DONE]\n\n"));
      c.close();
    }}));
  };
  const sent=[];
  await handle(req,{on(){},setHeader(){},write(line){sent.push(JSON.parse(line));},end(){}});
  assert.deepEqual(models,["nvidia/nemotron-3.5-lightning:free","openrouter/free"]);
  assert.deepEqual(sent.map(e=>e.step).filter(Boolean),steps);
  assert.deepEqual(sent.at(-1),{done:true,steps});
  let disconnect;
  let cancelled = false;
  global.fetch = async (_,opts) => new Response(new ReadableStream({
    start(c) {
      c.enqueue(token(first));
      opts.signal.addEventListener("abort", () => {
        cancelled = true;
        c.error(opts.signal.reason);
      });
    }
  }));
  await handle(req,{
    on(_,cb){disconnect=cb;},setHeader(){},
    write(){disconnect();},
    end(){assert.fail("Client already disconnected");}
  });
  assert.equal(cancelled,true);
  console.log("First step arrived before remaining tokens. Fragmentation, final steps and truncation passed.");
}
const timeout=setTimeout(()=>{throw Error("Streaming stalled");},4000);
run().finally(()=>clearTimeout(timeout));
