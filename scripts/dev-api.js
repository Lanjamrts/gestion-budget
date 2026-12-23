/** Serves /api/chat during `npm run dev`, reading the key from .env.local. */
import { loadEnv } from "vite"
import { askGemini } from "../api/chat.js"

export function devApi() {
  return {
    name: "dev-api",
    apply: "serve",
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, "GEMINI_")
      server.middlewares.use("/api/chat", async (req, res) => {
        let result = { status: 405, body: {} }
        try {
          if (req.method === "POST") {
            let raw = ""
            for await (const chunk of req) raw += chunk
            result = await askGemini(JSON.parse(raw), env)
          }
        } catch {
          result = { status: 502, body: { error: "network" } }
        }
        res.statusCode = result.status
        res.setHeader("Content-Type", "application/json")
        res.end(JSON.stringify(result.body))
      })
    },
  }
}
