// Serve MediaPipe's WASM from our own origin (no CDN at runtime): node_modules → public/mediapipe.
import { cpSync } from "node:fs";
cpSync("node_modules/@mediapipe/tasks-vision/wasm", "public/mediapipe", { recursive: true });
