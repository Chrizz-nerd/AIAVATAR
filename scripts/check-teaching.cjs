// Exercise the real routes without calling an external model.
const assert = require("node:assert/strict");
const express = require("express");
require("tsx/cjs");
process.env.OPENROUTER_API_KEY = "test-only";
const {teachRouter} = require("../server/routes/teach.ts");
const {getAdaptiveStreamPrompt} = require("../server/prompts/teacherPrompts.ts");
const app = express();
app.use(express.json(), teachRouter);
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
      const response = await request("http://127.0.0.1:" + server.address().port + "/" + path, {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({
          topic: "Explain running sums", conversationHistory,
          teacherName: "Charles", teacherId: "charles",
          previousParagraph: "Start at zero", interruptedParagraph: "Add five",
          doubt: "Why seven?", boardCode: "total += 5",
          systemPrompt: path === "teach-stream" ? getAdaptiveStreamPrompt("Charles", "charles") : undefined
        })
      });
      await response.text();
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
    console.log("Teacher selection, recent board history and interruption context passed");
  } finally {
    global.fetch = request;
    server.close();
  }
});
