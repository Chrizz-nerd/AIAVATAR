// Exercise the real routes without calling an external model.
const assert = require("node:assert/strict");

require("tsx/cjs");
process.env.OPENROUTER_API_KEY = "test-only";
const app = require("../api/index.ts").default;
const {getAdaptiveStreamPrompt} = require("../server/prompts/teacherPrompts.ts");

const request = global.fetch;
let messages;
global.fetch = async (_, options) => {
  const payload = JSON.parse(options.body);
  messages = payload.messages;
  if (payload.stream) return new Response("data: [DONE]\n\n");
  return Response.json({choices:[{message:{content:'{"text":"OK"}'}}]});
};

const server = app.listen(0, "127.0.0.1", async () => {
  try {
    const conversationHistory = Array.from({length: 10}, (_, i) => ({
      role: i % 2 ? "assistant" : "user", content: "turn " + i
    }));
    conversationHistory[9].content = "Board example:\ntotal = 7";
    for (const path of ["teach", "teach-stream", "clear-doubt"]) {
      const response = await request("http://127.0.0.1:" + server.address().port + "/api/" + path, {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({
          topic: "Explain running sums", conversationHistory,
          teacherName: "Charles", teacherId: "charles",
          previousParagraph: "Start at zero", interruptedParagraph: "Add five",
          doubt: "Why seven?", boardCode: "total += 5",
          systemPrompt: path === "teach-stream" ? getAdaptiveStreamPrompt("Charles", "charles") : undefined
        })
      });
      const output = await response.text();
      if (path === "teach-stream") assert.match(output, /data: \[DONE\]/);
      assert.equal(response.status, 200);
      assert.deepEqual(messages.slice(1,-1), conversationHistory.slice(-8));
      assert.equal(messages[0].role, "system");
      assert.equal(messages.at(-1).role, "user");
      if (path === "clear-doubt") {
        const step = JSON.parse(messages.at(-1).content);
        assert.equal(step.previousStep, "Start at zero");
        assert.equal(step.interruptedStep, "Add five");
        assert.equal(step.studentQuestion, "Why seven?");
        assert.equal(step.board, "total += 5");
      }
      assert.match(messages[0].content, path === "teach" ? /Sophia/ : /Charles/);
    }
    const post = (route, data) => request("http://127.0.0.1:" + server.address().port + "/api/" + route, {
      method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(data)
    });
    assert.equal((await post("generate-quiz", {topic:"Addition", boardCode:"2+2"})).status, 200);
    assert.equal((await post("tts", {text:" "})).status, 400);
    for (let i = 0; i < 16; i++) assert.equal((await post("teach", {})).status, 400);
    assert.equal((await post("teach", {})).status, 429);
    assert.equal((await post("tts", {text:"x".repeat(5001)})).status, 400);
    console.log("Quiz routing, speech input checks and separate rate limits passed");
    console.log("Teacher selection, recent board history and interruption context passed");
  } finally {
    global.fetch = request;
    server.close();
  }
});
