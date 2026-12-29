import { defineConfig, loadEnv } from "vite"
import react from "@vitejs/plugin-react"

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "INTERNQ_")
  return {
    plugins: [react()],
    // changeOrigin must stay false: Django compares Origin with Host for CSRF protection.
    server: { proxy: { "/api": { target: env.INTERNQ_API_URL || "http://127.0.0.1:" + (env.INTERNQ_API_PORT || "18765"), changeOrigin: false } } },
    test: { include: ["src/**/*.test.{ts,tsx}"], environment: "jsdom", globals: true, setupFiles: ["./src/test-setup.ts"] }
  }
})
