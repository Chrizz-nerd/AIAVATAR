export type LessonStep = {note: string; example: string; speech: string};
type Event = {step?: LessonStep; done?: boolean; steps?: LessonStep[]; failed?: boolean; daily?: boolean; retryAfter?: number};

export async function* lessonEvents(response: Response): AsyncGenerator<Event> {
  if (!response.headers.get("content-type")?.includes("application/x-ndjson")) {
    yield {done: true, steps: (await response.json()).steps};
    return;
  }
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) throw Error("Lesson stream ended early");
      const lines = (pending + value).split("\n");
      pending = lines.pop()!;
      for (const line of lines) {
        if (!line.trim()) continue;
        const event: Event = JSON.parse(line);
        yield event;
        if (event.done || event.failed) return;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
