import { makeLesson, LessonRejected } from "../services/lesson.js";
import { ProviderFailure } from "../services/openrouter.js";
import { nextLesson } from "../../src/lib/lessonLanguage.js";

import { Router, Request, Response } from "express";
import { hasValidOpenRouterKey, generateOpenRouterCompletion, generateOpenRouterStream } from "../services/openrouter.js";
import { SpeechQueueService } from "../services/speechQueue.js";
import { DEFAULT_SYSTEM_INSTRUCTION, DEFAULT_STREAM_NDJSON_INSTRUCTION, getDoubtSystemInstruction, QUIZ_SYSTEM_INSTRUCTION } from "../prompts/teacherPrompts.js";


export const teachRouter = Router();

function isQuotaError(error: any): boolean {
  const msg = error?.message?.toLowerCase() || "";
  return (
    msg.includes("429") ||
    msg.includes("quota") ||
    msg.includes("limit") ||
    msg.includes("exhausted") ||
    msg.includes("billing")
  );
}

function isCasualGreeting(input: string): boolean {
  const normalized = input
    .toLowerCase()
    .replace(/[^\w\s']/g, "")
    .trim();
  if (!normalized) return false;
  return /^(h+i+|h+e+l+o+|h+e+y+|y+o+|sup|hola|namaste|greetings|good\s+(morning|afternoon|evening|night)|how\s+are\s+you(\s+doing)?|what'?s\s+up|who\s+are\s+you|thanks|thank\s+you|ok|okay|bye|goodbye)(\s+(there|teacher|prof|professor|sophia|charles|bradley|bro|buddy|friend))?$/.test(
    normalized
  );
}

function buildLessonUserPrompt(topic: string, isStream: boolean): string {
  if (isCasualGreeting(topic)) {
    return isStream
      ? `User message: "${topic}". This is a casual greeting or short chat—NOT an academic topic. Reply warmly in 1-2 short sentences (15-35 words) and ask what they would like to learn. Output 1 short welcoming 'note' line, and 1 'speech' line. Do NOT emit 'code' lines or a lecture.`
      : `User message: "${topic}". This is a casual greeting or short chat—NOT an academic topic. Reply warmly in 1-2 short sentences inside 'speech', 'boardNotes' to 1-3 brief welcoming prompts, and keep 'boardCode' empty "".`;
  }

  return "Student request: " + topic + "\nAddress every requested part directly. Verify any example before presenting it. Follow the requested length across all spoken fields.";
}

function buildLessonContents(conversationHistory: any, userPrompt: string): any[] {
  const contents: any[] = [];
  if (conversationHistory && Array.isArray(conversationHistory)) {
    conversationHistory.slice(-8).forEach((msg: any) => {
      if (typeof msg?.content !== "string" || !["user", "assistant", "model"].includes(msg.role)) return;
      contents.push({
        role: msg.role === "user" ? "user" : "assistant",
        content: msg.content.slice(0, 6100)
      });
    });
  }
  contents.push({ role: "user", content: userPrompt });
  return contents;
}

// 1. API route: Teach (Synchronous output)
teachRouter.post("/teach", async (req: Request, res: Response) => {
  const { topic, systemPrompt, conversationHistory } = req.body;

  try {
    if (!topic) {
      return res.status(400).json({ error: "Topic is required" });
    }

    if (!hasValidOpenRouterKey()) {
      return res.status(400).json({
        keyExhausted: true,
        keyName: "OPENROUTER_API_KEY",
        error: `OpenRouter API Key is missing or invalid`
      });
    }

    const contents = buildLessonContents(
      conversationHistory,
      buildLessonUserPrompt(topic, false)
    );

    const systemInstruction = systemPrompt || DEFAULT_SYSTEM_INSTRUCTION;

    const payload = await generateOpenRouterCompletion(contents, systemInstruction, true);
    return res.json(payload);

  } catch (error: any) {
    console.error(`OpenRouter teaching API failed. Error:`, error.message);
    return res.status(500).json({
      keyExhausted: true,
      keyName: "OPENROUTER_API_KEY",
      error: isQuotaError(error) ? "Quota/Rate Limit Exceeded (429)" : error.message || "Request failed"
    });
  }
});

// 2. API route: Teach in Streaming Mode (Real-time NDJSON SSE chunks)
teachRouter.post("/teach-stream", async (req: Request, res: Response) => {
  const { topic, systemPrompt, conversationHistory } = req.body;

  try {
    if (!topic) {
      return res.status(400).json({ error: "Topic is required" });
    }

    // Connect Server-Sent Events Header
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    if (!hasValidOpenRouterKey()) {
      res.write(`data: ${JSON.stringify({
        keyExhausted: true,
        keyName: "OPENROUTER_API_KEY",
        error: `OpenRouter API Key is missing or invalid`
      })}\n\n`);
      res.write("data: [DONE]\n\n");
      return res.end();
    }

    const contents = buildLessonContents(
      conversationHistory,
      buildLessonUserPrompt(topic, true)
    );

    const systemInstruction = systemPrompt || DEFAULT_STREAM_NDJSON_INSTRUCTION;

    // NDJSON emits multiple JSON objects separated by newlines, so disable single-object jsonMode
    const stream = await generateOpenRouterStream(contents, systemInstruction, false);

    for await (const chunk of stream) {
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
    }

    res.write("data: [DONE]\n\n");
    res.end();

  } catch (error: any) {
    console.error(`OpenRouter teaching stream error:`, error);
    res.write(`data: ${JSON.stringify({
      keyExhausted: true,
      keyName: "OPENROUTER_API_KEY",
      error: isQuotaError(error) ? "Quota/Rate Limit Exceeded (429)" : error.message || "Request failed"
    })}\n\n`);
    res.write("data: [DONE]\n\n");
    res.end();
  }
});

// 3. API route: Clear doubts interactively mid-explanation and resume
teachRouter.post("/clear-doubt", async (req: Request, res: Response) => {
  const { topic, teacherName, doubt, interruptedParagraph, boardCode, gender } = req.body;

  try {
    if (!doubt) {
      return res.status(400).json({ error: "Doubt is required" });
    }

    if (!hasValidOpenRouterKey()) {
      return res.status(400).json({ error: `OpenRouter API Key is missing or invalid` });
    }

    const systemInstruction = getDoubtSystemInstruction(teacherName, req.body.teacherId || (gender === "male" ? "charles" : "sophia"));

    const contents = buildLessonContents(req.body.conversationHistory, JSON.stringify({
      topic, previousStep: req.body.previousParagraph, interruptedStep: interruptedParagraph,
      board: boardCode, studentQuestion: doubt
    }));

    const payload = await generateOpenRouterCompletion(contents, systemInstruction, true);
    return res.json(payload);

  } catch (error: any) {
    console.error(`OpenRouter clear-doubt API failed. Error:`, error.message);
    return res.status(500).json({ error: error.message || "Request failed" });
  }
});

// Edge speech synthesis with sentence timing.
teachRouter.post("/tts", async (req: Request, res: Response) => {
  const { text, voiceName } = req.body;

  try {
    if (typeof text !== "string" || !text.trim() || text.length > 5000) {
      return res.status(400).json({ error: "Speech requires between 1 and 5000 characters" });
    }

    const result = await SpeechQueueService.synthesizeSpeech(text, voiceName);
    return res.json(result);

  } catch (error: any) {
    const errMsg = error.message || "";
    console.error("Error in /api/tts:", errMsg);
    return res.status(500).json({ error: "Failed to synthesize speech", details: errMsg });
  }
});

// 5. API route: Live quiz generation based on active blackboard Notes/Code
teachRouter.post("/generate-quiz", async (req: Request, res: Response) => {
  const { topic, boardCode } = req.body;

  try {
    if (!hasValidOpenRouterKey()) {
      return res.status(400).json({ error: `OpenRouter API Key is missing or invalid` });
    }

    const contents = [{
      role: "user",
      content: `Please generate a quiz question about the topic: "${topic}".\n` +
               `The blackboard context is:\n${boardCode}\n\n` +
               `Create a challenging multiple choice question. Return JSON matching the schema.`
    }];

    const payload = await generateOpenRouterCompletion(contents, QUIZ_SYSTEM_INSTRUCTION, true);
    return res.json(payload);

  } catch (err: any) {
    console.error("Quiz generation failed:", err);
    return res.status(500).json({ error: err.message || "Request failed" });
  }
});

teachRouter.post("/lesson", async (req: Request, res: Response) => {
  const {topic,teacherId,conversationHistory}=req.body;
  if (typeof topic!=="string" || !topic.trim() || topic.length>6000 || !["sophia","charles"].includes(teacherId))
    return res.status(400).json({error:"Enter a lesson question of up to 6,000 characters."});
  if (!hasValidOpenRouterKey()) return res.status(503).json({error:"Lesson generation is not configured."});
  const history = Array.isArray(conversationHistory) ? conversationHistory.slice(-8).filter(m =>
    m && ["user","assistant"].includes(m.role) && typeof m.content==="string") : [];
  const follow = nextLesson(topic,history);
  const messages = buildLessonContents(history, follow?.request ?? topic);
  const controller = new AbortController();
  res.on("close", () => { if (!res.writableEnded) controller.abort(); });
  const streaming = req.get("accept") === "application/x-ndjson";
  const send = (event: unknown) => {
    if (!res.headersSent) {
      // Small steps should reach the browser without waiting for a compression buffer.
      res.setHeader("Cache-Control", "no-store, no-transform");
      res.setHeader("Content-Encoding", "identity");
      res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
      res.setHeader("X-Accel-Buffering", "no");
    }
    res.write(JSON.stringify(event) + "\n");
  };
  try {
    const result = await makeLesson(follow?.topic ?? topic,teacherId,messages,!!follow,{
      signal: controller.signal,
      onStep: streaming ? step => send({step}) : undefined
    });
    if (controller.signal.aborted) return;
    if (!streaming) return res.json(result);
    send({done:true, steps:result.steps});
    return res.end();
  } catch (error) {
    if (controller.signal.aborted) return;
    console.warn("Lesson failed", error instanceof ProviderFailure ? error.status : error instanceof LessonRejected ? "consistency check" : error instanceof Error ? error.name : "unknown");
    if (res.headersSent) {
      const limit = error instanceof ProviderFailure && error.status === 429 ? error : undefined;
      send({failed:true, daily:limit?.daily, retryAfter:limit?.retryAfter});
      return res.end();
    }
    if (error instanceof ProviderFailure) {
      if (error.status===429) {
        if (error.retryAfter) res.setHeader("Retry-After",String(error.retryAfter));
        return res.status(429).json({daily:error.daily, error:error.daily ? "The free daily lesson quota has been reached. Try again after it resets." :
          "The lesson service is busy. Please try again shortly."});
      }
      if ([401,402,403].includes(error.status)) return res.status(503).json({error:"The AI account needs attention. Check provider access and credits."});
    }
    if (error instanceof LessonRejected) return res.status(422).json({error:"The lesson failed a consistency check. Retry to generate a new explanation."});
    return res.status(502).json({error:"The lesson provider did not return a usable answer. Please retry."});
  }
});
