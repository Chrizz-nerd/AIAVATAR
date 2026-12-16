<div align="center">

# 🎓 PersonaLearn

**An AI classroom where you can interrupt the teacher.**

Watch the board fill in as your teacher speaks. Ask about a step you missed, then pick up where you left off.

[**Watch the classroom demo (0:50)**](docs/classroom-demo.mp4) · [**Download MP4**](https://github.com/Chrizz-nerd/AIAVATAR/raw/refs/heads/main/docs/classroom-demo.mp4) · [**Open the live classroom**](https://aiavatar-neon.vercel.app/)

[![Sophia explains Rust borrowing with notes and highlighted code on the classroom board](docs/classroom-demo.jpg)](docs/classroom-demo.mp4)

*Sophia explains why a Rust string is still usable after a function borrows it. Recorded in an earlier version of the classroom.*

[**Try a lesson**](#try-a-lesson)　·　[**Meet the teachers**](#meet-the-teachers)　·　[**Run locally**](#run-locally)　·　[**Explore the code**](#explore-the-code)

</div>

---

## Try a lesson

**🟢  Python classroom**　 /　 Running totals　 /　 **Step 2 of 3**

<table>
<tr><th align="left">📗 Sophia’s notes</th><th align="left">🖥️ Interactive board</th></tr>
<tr><td valign="top" width="45%">

A running total remembers what you’ve added so far.

The first number was **2**. The loop just added **5**, so `total` is now **7**.

**What will the last line print?**

</td><td valign="top">

```python
total = 0
for number in [2, 5, 3]:
    total += number

print(total)
```

</td></tr>
</table>

*Pick an answer to reveal the feedback.*

<details>
<summary><kbd>A</kbd>　3</summary>

That’s the **last number** in the list. If the loop used `total = number`, each new number would replace the old one. The plus sign makes the difference here.

</details>

<details>
<summary><kbd>B</kbd>　7</summary>

That’s the total **after the second pass**. The loop still has one number left. Add 3 to 7 and try again.

</details>

<details>
<summary><kbd>C</kbd>　10</summary>

**Correct!** The loop updates the total three times. The print statement sits outside the loop, so it runs just once.

| Pass | Previous total | Add | New total |
| :--: | --: | --: | --: |
| 1 | 0 | 2 | 2 |
| 2 | 2 | 5 | 7 |
| 3 | 7 | 3 | **10** |

</details>

<details>
<summary>🎙️　Interrupt the lesson · “What if the last number were negative?”</summary>

**Sophia**　Imagine you’ve saved ₹7. If you spend ₹4, you have ₹3 left. A negative number works the same way. Adding −4 to 7 gives 3.

**Charles**　The total after two iterations is 7. Replace the final 3 with −4. The update is now `7 + (-4)`, so the final value is 3. What would change if you moved `print(total)` inside the loop?

<details>
<summary>Reveal Charles’s follow-up answer</summary>

With `[2, 5, -4]`, the program prints **2**, **7** and **3** on separate lines because it prints after every update.

</details>
</details>

> [!TIP]
> This is a sample lesson you can explore on GitHub. [Run the classroom](#run-locally) for live voice, animated teachers and your own questions.

## Meet the teachers

| 🟢 Ms. Sophia Vance | 🟣 Prof. Charles Bradley |
| :--- | :--- |
| **Build intuition** | **Test your reasoning** |
| Everyday analogies, patient explanations and small steps. | Precise definitions, logical challenges and edge cases. |
| *“Teach me recursion using a stack of boxes.”* | *“When can binary search miss a value? Trace a counterexample.”* |

### Choose your next lesson

<details>
<summary>📐　Math · Where does the quadratic formula come from?</summary>

Select **Derive Quadratic Formula** for an eight-step guided lesson. Follow the board as the teacher completes the square and checks both roots.

$$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}, \qquad a \ne 0$$

**Try asking** “Why do we halve the coefficient of x before squaring it?”

</details>

<details>
<summary>💻　Programming · How does QuickSort split a list?</summary>

Copy this prompt into the classroom.

```text
Teach me QuickSort in Python using [6, 2, 8, 3].
Use the last element as the pivot. Show each partition and explain why it works.
```

**Try asking** “What happens if the list is already sorted?”

</details>

<details>
<summary>🧪　Science · Why does a metal spoon feel colder than wood?</summary>

```text
Explain heat transfer using a metal spoon and a wooden spoon in the same room.
Give me a prediction to make before explaining what happens.
```

**Try asking** “Could both spoons be at the same temperature?”

</details>

### Inside the live classroom

| During the lesson | What you can do |
| :--- | :--- |
| **Follow** | Watch notes, code and equations appear alongside the spoken explanation. |
| **Interrupt** | Pause to type a question or use voice input, then resume from the interrupted step. |
| **Practise** | Open **Class Quiz**, choose an answer and read the explanation. |
| **Revise** | Download PDF or Markdown notes. The PDF includes the numbered transcript and board examples. |

## Run locally

Use Git, npm and Node.js 22.12+ or 24. Choose your terminal below.

<details>
<summary>🪟　Windows · PowerShell</summary>

```powershell
git clone https://github.com/Chrizz-nerd/AIAVATAR.git
Set-Location AIAVATAR
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

</details>

<details>
<summary>🐧　macOS or Linux · Terminal</summary>

```bash
git clone https://github.com/Chrizz-nerd/AIAVATAR.git
cd AIAVATAR
npm ci
test -f .env || cp .env.example .env
```

</details>

**Configure OpenRouter** in your local `.env` file.

| Variable | Purpose |
| :--- | :--- |
| `OPENROUTER_API_KEY` | Required for generated lessons, questions and quizzes. |
| `OPENROUTER_MODEL` | An empty value, `openrouter/free` or the unavailable `meta/muse-ember-1.1:free` selects `nvidia/nemotron-3.5-lightning:free`. Other specific IDs override the default. A lesson can retry once using free routing if the model endpoint fails. Authentication and quota errors stop immediately. |

Lessons use one structured response for the board, speech and notes. The server checks the steps and requests an AI review before playback. A lesson can use up to two generation attempts and one review, which count against the provider quota. A notice appears if review is unavailable for a multi-step lesson. Checks catch specific errors and cannot guarantee factual accuracy. The previous lesson stays available if generation fails.

Keep your keys out of Git. Start the classroom with the following command.

```bash
npm run dev
```

**[Open PersonaLearn on localhost:3000 →](http://localhost:3000)**

<details>
<summary>🛠️　Troubleshooting · Port, voice and avatar issues</summary>

- **Port 3000 in use** — Check whether the classroom is already running before starting another server.
- **Avatar missing** — Use a WebGL-capable browser and check the [Flexatar setup guide](FLEXATAR_SETUP.md).
- **Voice input unavailable** — Allow microphone access in a supported browser or type your question instead.
- **Lesson generation unavailable** — Check the provider key and quota. Generated lessons and Edge speech need internet access.

</details>

## Explore the code

| Layer | Implementation |
| :--- | :--- |
| Classroom | [React and TypeScript interface](src/App.tsx) · [Progressive board](src/lib/boardAt.ts) |
| Teaching | [Express routes](server/routes/teach.ts) · [Teacher prompts](server/prompts/teacherPrompts.ts) |
| Animation and speech | [Flexatar avatar](src/components/Avatar.tsx) · [Audio playback](src/lib/StreamingAudioPlayer.ts) |
| Revision | [Lesson sequencing](src/lib/LessonSequence.ts) · [PDF export](src/lib/lessonPdf.ts) |

<details>
<summary>✅　Run the checks and production build</summary>

```bash
npm run lint
node scripts/check-classroom.cjs
node scripts/check-playback.cjs
node scripts/check-teaching.cjs
npm run build
```

Start the production server in PowerShell.

```powershell
$env:NODE_ENV = "production"
npm start
```

On macOS or Linux, use `NODE_ENV=production npm start`. Stop the development server first if it is using port 3000.

</details>

AI-generated answers can contain mistakes. Verify important results. Before public deployment, review access controls, provider limits and permissions for the avatar and model files.

<div align="center">

[**↑ Back to the lesson**](#try-a-lesson)

</div>
