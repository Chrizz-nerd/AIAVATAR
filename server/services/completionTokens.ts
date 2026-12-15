export async function* completionTokens(reader: ReadableStreamDefaultReader<Uint8Array>) {
  const decoder = new TextDecoder();
  let buffer = "";
  let stopped = false;
  try {
    while (true) {
      const {value, done} = await reader.read();
      buffer += decoder.decode(value, {stream: !done});
      const lines = buffer.split("\n");
      buffer = done ? "" : lines.pop()!;
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") return;
        if (!data) continue;
        const event = JSON.parse(data);
        const choice = event.choices?.[0];
        if (event.error || (choice?.finish_reason && choice.finish_reason !== "stop")) {
          throw new Error("Lesson generation interrupted: " + (choice?.finish_reason || "provider error"));
        }
        if (choice?.finish_reason === "stop") stopped = true;
        if (choice?.delta?.content) yield choice.delta.content as string;
      }
      if (done) {
        if (!stopped) throw new Error("Incomplete provider stream");
        return;
      }
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
