# PersonaLearn | AI Avatar Teacher

Learn a topic with Sophia or Charles. The teacher explains each idea aloud as the board reveals notes, examples and equations. Pause to ask a follow-up, resume the lesson, or export the transcript for revision.

## Try a lesson

Choose **Derive Quadratic Formula** for an eight-step guided example. For a generated lesson, try "Teach me Python loops using a running total of 2, 5 and 3." Ask why the total changes, take the class quiz, then download the notes as PDF or Markdown.

## Run locally

Use Git, Node.js 22.12+ or 24, and npm. From a fresh checkout in PowerShell, run

```powershell
npm ci
Copy-Item .env.example .env
```

Set either `OPENROUTER_API_KEY` or `GROQ_API_KEY` in the local `.env` file. OpenRouter takes priority when both are configured. The optional `OPENROUTER_MODEL` defaults to `openrouter/free`. Keep credentials out of Git.

```powershell
npm run dev
```

Open [localhost:3000](http://localhost:3000). If the server is already running, use the existing instance. A microphone is optional for voice questions. Internet access is needed for generated lessons and Edge speech. Check important AI-generated results before relying on them.

## How it works

- React, TypeScript and Tailwind CSS render the classroom, transcript and quiz.
- Express streams lessons from OpenRouter or Groq and handles follow-up questions and speech.
- Flexatar animates the teachers in the browser using speech timing and local model assets. See [avatar setup](FLEXATAR_SETUP.md).

## Checks and production build

```powershell
npm run lint
node scripts/check-classroom.cjs
node scripts/check-playback.cjs
node scripts/check-teaching.cjs
npm run build
$env:NODE_ENV = "production"
npm start
```

The production app requires a Node server. Review access controls, provider limits and asset permissions before opening it to the public.
