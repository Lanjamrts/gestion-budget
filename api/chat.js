/** Gemini proxy: the key stays on the server. Used by Vercel and by `npm run dev`. */
const SYSTEM = "You are a friendly budgeting assistant. Reply in the user's language, briefly, in plain text without emojis. Use only the figures in DATA for facts about the user; say so when something is missing. You cannot modify data."

export async function askGemini({ messages, summary }, env) {
  if (!env.GEMINI_API_KEY) return { status: 503, body: { error: "no-key" } }
  const valid = Array.isArray(messages) && messages.length > 0 && JSON.stringify({ messages, summary }).length < 12000
  if (!valid) return { status: 400, body: { error: "bad-request" } }
  const model = env.GEMINI_MODEL || "gemini-3.5-flash-lite"
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: `${SYSTEM}\nDATA: ${JSON.stringify(summary)}` }] },
      contents: messages.slice(-8).map((m) => ({ role: m.me ? "user" : "model", parts: [{ text: String(m.text) }] })),
    }),
  })
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}))
    console.error("Gemini", response.status, failure.error?.message || "")
    return { status: response.status, body: { error: `gemini-${response.status}` } }
  }
  const json = await response.json()
  const text = json.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text || "").join("")
  return text ? { status: 200, body: { text } } : { status: 502, body: { error: "empty" } }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end()
  try {
    const { status, body } = await askGemini(req.body || {}, process.env)
    return res.status(status).json(body)
  } catch {
    return res.status(502).json({ error: "network" })
  }
}
