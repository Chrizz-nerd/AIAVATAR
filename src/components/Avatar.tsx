import React, { useEffect, useRef, useState } from "react";
import { FacialExpression, Teacher, VisemeType } from "../types";
import { streamingAudioPlayer } from "../lib/StreamingAudioPlayer";
// @ts-ignore SDK subpath may not ship TypeScript declarations
import { SceneRendererSimplified, GpuContext, writeCollageContainer } from "@flexatar/scene-runtime/scene-renderer";
// @ts-ignore SDK subpath may not ship TypeScript declarations
import { createLipSyncWorkerClient } from "@flexatar/scene-runtime/audio-engine";

// Bundle the model with the scene so Flexatar owns and releases its avatar slot.
const portraitScene = (model: ArrayBuffer) => writeCollageContainer({
  format: "flexatar-collage-bundle",
  version: 1,
  images: {},
  scene: {
    width: 512,
    height: 512,
    duration: 12,
    background: "#153D40",
    elements: [],
    avatars: [{
      id: "avatar",
      dataRef: "teacher.p",
      zIndex: 1,
      keyframes: [{ time: 0, placement: { center: { x: 0.5, y: 0.52 }, scale: 1.08 } }]
    }]
  }
}, { "teacher.p": new Uint8Array(model) });

interface AvatarProps {
  teacher: Teacher;
  expression: FacialExpression;
  viseme: VisemeType;
  isSpeaking: boolean;
  volumeLevel?: number;
}
async function bytes(path: string) {
  const response = await fetch(path);
  if (!response.ok || response.headers.get("content-type")?.includes("text/html"))
    throw new Error(`Missing ${path}. Run npm run setup:avatar.`);
  return response.arrayBuffer();
}
function teacherFrame(speech: number[], isCharles: boolean, timeMs: number) {
  const headMotion = Array(19).fill(0);
  headMotion[0] = 0.5;
  headMotion[1] = 0.56;
  const blink = timeMs % 1750;
  headMotion[18] = blink < 165 ? Math.sin(Math.PI * blink / 165) ** 2 : 0;
  if (isCharles) headMotion[12] = 0.18; // Lower the brows slightly.
  const speechState = speech.slice();
  // Flexatar channel 1 controls mouth corners independently of jaw opening and lip stretch.
  speechState[1] = isCharles ? -0.09 : 0.16;
  return { headMotion, speechState };
}

function AvatarComponent({teacher}: AvatarProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    let renderer: any, worker: any;
    let loop: { start(): void; pause(): void } | undefined;
    let detach: (() => void) | undefined;
    const cleanup = () => {
      for (const release of [
        () => loop?.pause(),
        () => detach?.(),
        () => worker?.destroy(),
        () => renderer?.destroy()
      ]) {
        try { release(); } catch (error) { console.warn("Avatar cleanup failed", error); }
      }
    };
    setStatus("loading"); setError("");
    const run = async () => {
      const isCharles = teacher.id === "charles";
      const avatar = await bytes(isCharles ? "/assets/charles.p" : "/assets/sophia.p");
      if (cancelled || !canvas.current) return;
      renderer = new SceneRendererSimplified({gpuContext: new GpuContext()});
      renderer.renderTo(canvas.current);
      await renderer.setScene(portraitScene(avatar));
      if (cancelled) return;
      worker = createLipSyncWorkerClient({nnPath: location.origin + "/models", forceEconomyMode: false});
      detach = streamingAudioPlayer.attachLipSync(worker);
      const animation = renderer.animationLoop((timeMs: number) => {
        const speechState = streamingAudioPlayer.speechFrame();
        renderer.driveAvatar(teacherFrame(speechState, isCharles, timeMs));
        renderer.render(timeMs);
      }, {fps: 60});
      loop = animation;
      animation.start();
      await worker.ready;
      if (!cancelled) setStatus("ready");
    };
    void run().catch(e => { if (!cancelled) {setError(String(e));setStatus("failed");} });
    return () => {cancelled = true; void cleanup();};
  }, [teacher.id]);
  return <div id="avatar-module-box" className="w-full h-full relative overflow-hidden bg-slate-950">
    <canvas width={512} height={512} role="img" aria-label={teacher.name} ref={canvas} className="w-full h-full object-contain absolute inset-0" />
    {status !== "ready" && <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-slate-950/90 text-slate-200">
      <p className="text-sm font-bold">Flexatar: {status}</p>
      <p className="text-xs mt-2">{error || "Loading teacher..."}</p>
    </div>}

  </div>;
}
export const Avatar = React.memo(AvatarComponent);
export default Avatar;
