# Flexatar setup

The classroom loads Sophia and Charles from `public/assets/sophia.p` and `public/assets/charles.p`. The lip-sync worker reads the neural models under `public/models`. These files are included for local use.

If runtime files are missing, run `npm run setup:avatar` from the project root with Git installed. This fetches the upstream Flexatar demo and copies its model and scene files. It does not restore teacher portraits. Keep a separate backup of both portraits.

Use a WebGL-capable browser and start a lesson with each teacher. Check that the portrait loads, the mouth moves during narration and playback pauses and resumes. Microphone permission is only needed for voice input.

Files under `public` are served to visitors. Review permissions for the portraits, SDK and model assets before public distribution.
