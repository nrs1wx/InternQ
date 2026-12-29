import { defineConfig, loadEnv } from "vite"
import react from "@vitejs/plugin-react"

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "INTERNQ_")
  return {
    plugins: [react()],
    server: { proxy: { "/api": "http://127.0.0.1:" + (env.INTERNQ_API_PORT || "18765") } },
    test: { include: ["src/**/*.test.{ts,tsx}"], environment: "jsdom", globals: true, setupFiles: ["./src/test-setup.ts"] }
  }
})
