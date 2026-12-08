import { defineConfig } from "vite";

// Relative base so the same build runs as a website, PWA, browser-extension
// popup, Capacitor mobile app and Electron desktop app (file:// included).
export default defineConfig({ base: "./" });
