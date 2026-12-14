import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({ command }) => {
  return {
    plugins: [react(), tailwindcss(), {
      name: "flexatar-worker-asset",
      apply: "build",
      // The SDK wraps a complete worker in a string and eagerly builds a Blob.
      // Keep its classic worker code intact in a separately cached, hashed file.
      transform(code, id) {
        if (!id.endsWith("/@flexatar/scene-runtime/dist/audio-engine.js")) return;
        const {body} = this.parse(code);
        const [embedded, factory] = body as (typeof body[number] & {start: number; end: number})[];
        const literal = embedded.type === "VariableDeclaration" && embedded.declarations[0].init;
        if (!literal || literal.type !== "Literal" || typeof literal.value !== "string" ||
            !literal.value.includes("FtarLipSync") || factory.type !== "FunctionDeclaration" ||
            !factory.id || !code.slice(factory.start, factory.end).includes("new Worker")) {
          this.warn("SDK packaging changed. Keeping Flexatar's inline worker.");
          return;
        }
        const ref = this.emitFile({type: "asset", name: "lip-sync.worker.js", source: literal.value});
        return "function " + factory.id.name + "(options) { return new Worker(import.meta.ROLLUP_FILE_URL_" +
          ref + ", {name: options?.name}); }\n" + code.slice(factory.end);
      }
    }],
    resolve: {
      // Avoid realpath failures on Windows OneDrive folders during production builds.
      preserveSymlinks: command === "build" && process.platform === "win32",
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
