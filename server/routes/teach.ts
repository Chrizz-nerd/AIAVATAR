import { Router, Request, Response } from "express";
import { hasValidGroqKey, generateGroqCompletion, generateGroqStream } from "../services/groq";
import { hasValidOpenRouterKey, generateOpenRouterCompletion, generateOpenRouterStream } from "../services/openrouter";
import { SpeechQueueService } from "../services/speechQueue";
import { DEFAULT_SYSTEM_INSTRUCTION, DEFAULT_STREAM_NDJSON_INSTRUCTION, getDoubtSystemInstruction, QUIZ_SYSTEM_INSTRUCTION } from "../prompts/teacherPrompts";


export const teachRouter = Router();

function getLlmProvider() {
  if (hasValidOpenRouterKey()) {
    return {
      keyName: "OPENROUTER_API_KEY",
      label: "OpenRouter",
      hasValidKey: true,
      generateCompletion: generateOpenRouterCompletion,
      generateStream: generateOpenRouterStream,
    };
  }
  return {
    keyName: "GROQ_API_KEY",
    label: "Groq",
    hasValidKey: hasValidGroqKey(),
    generateCompletion: generateGroqCompletion,
    generateStream: generateGroqStream,
  };
}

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
      ? `User message: "${topic}". This is a casual greeting or short chat—NOT an academic topic. Reply warmly in 1-2 short sentences (15-35 words) and ask what they would like to learn. Output 1 'meta' line (emotion:'happy', gesture:'wave'), 1 short welcoming 'note' line, and 1 'speech' line. Do NOT emit 'code' lines or a lecture.`
      : `User message: "${topic}". This is a casual greeting or short chat—NOT an academic topic. Reply warmly in 1-2 short sentences inside 'speech', set 'emotion' to 'happy', 'gesture' to 'wave', 'boardNotes' to 1-3 brief welcoming prompts, and keep 'boardCode' empty "".`;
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
  const { topic, teacherStyle, systemPrompt, conversationHistory } = req.body;
  const llm = getLlmProvider();
  
  try {
    if (!topic) {
      return res.status(400).json({ error: "Topic is required" });
    }

    if (!llm.hasValidKey) {
      return res.status(400).json({
        keyExhausted: true,
        keyName: llm.keyName,
        error: `${llm.label} API Key is missing or invalid`
      });
    }

    const contents = buildLessonContents(
      conversationHistory,
      buildLessonUserPrompt(topic, false)
    );

    const systemInstruction = systemPrompt || DEFAULT_SYSTEM_INSTRUCTION;

    const payload = await llm.generateCompletion(contents, systemInstruction, true);
    return res.json(payload);

  } catch (error: any) {
    console.error(`${llm.label} teaching API failed. Error:`, error.message);
    return res.status(500).json({
      keyExhausted: true,
      keyName: llm.keyName,
      error: isQuotaError(error) ? "Quota/Rate Limit Exceeded (429)" : error.message || "Request failed"
    });
  }
});

// 2. API route: Teach in Streaming Mode (Real-time NDJSON SSE chunks)
teachRouter.post("/teach-stream", async (req: Request, res: Response) => {
  const { topic, teacherStyle, systemPrompt, conversationHistory } = req.body;
  const llm = getLlmProvider();
  
  try {
    if (!topic) {
      return res.status(400).json({ error: "Topic is required" });
    }

    // Connect Server-Sent Events Header
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    if (!llm.hasValidKey) {
      res.write(`data: ${JSON.stringify({
        keyExhausted: true,
        keyName: llm.keyName,
        error: `${llm.label} API Key is missing or invalid`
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
    const stream = await llm.generateStream(contents, systemInstruction, false);

    for await (const chunk of stream) {
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
    }

    res.write("data: [DONE]\n\n");
    res.end();

  } catch (error: any) {
    console.error(`${llm.label} teaching stream error:`, error);
    res.write(`data: ${JSON.stringify({
      keyExhausted: true,
      keyName: llm.keyName,
      error: isQuotaError(error) ? "Quota/Rate Limit Exceeded (429)" : error.message || "Request failed"
    })}\n\n`);
    res.write("data: [DONE]\n\n");
    res.end();
  }
});

// 3. API route: Clear doubts interactively mid-explanation and resume
teachRouter.post("/clear-doubt", async (req: Request, res: Response) => {
  const { topic, teacherName, teacherStyle, doubt, interruptedParagraph, boardCode, gender } = req.body;
  const llm = getLlmProvider();
  
  try {
    if (!doubt) {
      return res.status(400).json({ error: "Doubt is required" });
    }

    if (!llm.hasValidKey) {
      return res.status(400).json({ error: `${llm.label} API Key is missing or invalid` });
    }

    const systemInstruction = getDoubtSystemInstruction(teacherName, req.body.teacherId || (gender === "male" ? "charles" : "sophia"));

    const contents = buildLessonContents(req.body.conversationHistory, JSON.stringify({
      topic, previousStep: req.body.previousParagraph, interruptedStep: interruptedParagraph,
      board: boardCode, studentQuestion: doubt
    }));

    const payload = await llm.generateCompletion(contents, systemInstruction, true);
    return res.json(payload);

  } catch (error: any) {
    console.error(`${llm.label} clear-doubt API failed. Error:`, error.message);
    return res.status(500).json({ error: error.message || "Request failed" });
  }
});

// 4b. API route: Low-latency Progressive Text-to-Speech Stream (Gemini TTS)
teachRouter.post("/tts-stream", async (req: Request, res: Response) => {
  const { text, voiceName } = req.body;
  
  try {
    if (!text) {
      return res.status(400).json({ error: "Text is required for streaming speech synthesis" });
    }

    // Set streaming headers
    res.setHeader("Content-Type", "application/x-ndjson");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    // Track network client disconnection
    let isClientDisconnected = false;
    req.on("close", () => {
      isClientDisconnected = true;
    });

    if (isClientDisconnected) {
      return res.end();
    }

    try {
      const result = await SpeechQueueService.synthesizeSpeech(text, voiceName);
      if (!isClientDisconnected) {
        for (let i = 0; i < result.chunks.length; i++) {
          if (isClientDisconnected) break;
          res.write(JSON.stringify({
            status: "chunk",
            index: i,
            text: result.chunks[i].text,
            audio: result.chunks[i].audio,
            elevenLabsFailed: result.elevenLabsFailed,
            errorType: result.errorType
          }) + "\n");
        }
        res.write(JSON.stringify({ status: "done" }) + "\n");
      }
    } catch (err: any) {
      const errMsg = err.message || "";
      console.warn(`[tts-stream] Failed synthesis on paragraph:`, errMsg);
      if (!isClientDisconnected) {
        res.write(JSON.stringify({
          status: "failed-chunk",
          error: errMsg || "Synthesis failed",
          text: text,
        }) + "\n");
      }
    }

    return res.end();

  } catch (error: any) {
    console.error("Error in /api/tts-stream:", error);
    if (!res.headersSent) {
      return res.status(500).json({ error: "Failed to stream progressive speech", details: error.message });
    }
    return res.end();
  }
});

// 4. API route: High-fidelity Server-side Text-to-Speech proxy (Gemini TTS)
teachRouter.post("/tts", async (req: Request, res: Response) => {
  const { text, voiceName } = req.body;
  
  try {
    if (!text) {
      return res.status(400).json({ error: "Text is required for speech synthesis" });
    }

    const result = await SpeechQueueService.synthesizeSpeech(text, voiceName);
    return res.json({ 
      chunks: result.chunks,
      elevenLabsFailed: result.elevenLabsFailed,
      errorType: result.errorType
    });

  } catch (error: any) {
    const errMsg = error.message || "";
    console.error("Error in /api/tts:", errMsg);
    return res.status(500).json({ error: "Failed to synthesize speech", details: errMsg });
  }
});

// 5. API route: Live quiz generation based on active blackboard Notes/Code
teachRouter.post("/generate-quiz", async (req: Request, res: Response) => {
  const { topic, teacherStyle, boardCode } = req.body;
  const llm = getLlmProvider();
  
  try {
    if (!llm.hasValidKey) {
      return res.status(400).json({ error: `${llm.label} API Key is missing or invalid` });
    }

    const contents = [{
      role: "user",
      content: `Please generate a quiz question about the topic: "${topic}".\n` +
               `The blackboard context is:\n${boardCode}\n\n` +
               `Create a challenging multiple choice question. Return JSON matching the schema.`
    }];

    const payload = await llm.generateCompletion(contents, QUIZ_SYSTEM_INSTRUCTION, true);
    return res.json(payload);

  } catch (err: any) {
    console.error("Quiz generation failed:", err);
    return res.status(500).json({ error: err.message || "Request failed" });
  }
});

