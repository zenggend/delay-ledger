import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const PORT = 8787;
const MODEL = "llama3.2:3b"; //min model

app.get("/health", (_, res) => res.json({ ok: true, provider: "ollama", model: MODEL }));

function extractJson(text) {
  if (!text) return null;

  // 1) try raw JSON
  try { return JSON.parse(text); } catch {}

  // 2) try first {...} block
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch {}

  return null;
}

async function ollamaGenerate(prompt, options = {}) {
  const r = await fetch("http://127.0.0.1:11434/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      prompt,
      stream: false,
      options: {
        temperature: 0.95,
        top_p: 0.9,
        repeat_penalty: 1.12,
        num_predict: 220,
        ...options,
      },
    }),
  });

  if (!r.ok) {
    const txt = await r.text().catch(() => "");
    throw new Error(`Ollama HTTP ${r.status}: ${txt}`);
  }

  const data = await r.json();
  return (data.response || "").trim();
}

app.post("/api/excuse", async (req, res) => {
  try {
    const {
      task = "",
      savage = false,
      streak = 0,
      debt = 0,
      timeWastedMin = 0,
      history = [],
    } = req.body || {};

    const t = String(task).trim() || "that thing";

    const recent = Array.isArray(history)
      ? history
          .slice(0, 8)
          .map((x) => (x?.h ? `- ${String(x.h).slice(0, 80)}` : null))
          .filter(Boolean)
          .join("\n")
      : "";

    const tone = savage
      ? "SAVAGE: sharp, painfully accurate, witty, slightly ruthless. No hate, no threats, no slurs."
      : "LIGHT: playful, relatable, teasing, realistic.";

    const prompt = `
You are "Procrastination Engine".
Generate ONE new procrastination excuse/bad advice that feels personal and specific.

Context (numbers are real):
- task: ${JSON.stringify(t)}
- streak: ${Number(streak) || 0}
- debt: ${Number(debt) || 0}
- time_wasted_min: ${Number(timeWastedMin) || 0}

Avoid repeating these recent headlines:
${recent || "(none)"}

Style:
${tone}

Hard rules:
- Return ONLY valid JSON (no markdown, no extra text).
- headline: <= 60 chars, punchy.
- detail: 1-2 sentences, <= 220 chars. Must mention the task naturally.
- Make it feel like it exposes a coping mechanism (not generic).
- If savage: add a tiny "receipt" vibe (hint at streak/debt/time).
- No moralizing. No therapy talk. Just mirror.

Return exactly this JSON shape:
{
  "tag": "${savage ? "SAVAGE EXCUSE" : "EXCUSE"}",
  "headline": "...",
  "detail": "..."
}
`.trim();

    const text = await ollamaGenerate(prompt);
    const obj = extractJson(text);

    if (!obj?.headline || !obj?.detail) {
      return res.status(500).json({ error: "Bad model output", raw: text });
    }

    obj.tag = obj.tag || (savage ? "SAVAGE EXCUSE" : "EXCUSE");
    obj.headline = String(obj.headline).slice(0, 80);
    obj.detail = String(obj.detail).slice(0, 400);

    return res.json(obj);
  } catch (e) {
    console.error("SERVER ERROR (/api/excuse):", e);
    return res.status(500).json({ error: String(e?.message || e) });
  }
});

app.post("/api/micro", async (req, res) => {
  try {
    const { task = "", savage = false, minutes = 10 } = req.body || {};
    const t = String(task).trim() || "your task";
    const m = minutes === 5 ? 5 : 10;

    const tone = savage
      ? "Direct, no-bullshit, but constructive."
      : "Friendly, encouraging, simple.";

    const prompt = `
You generate ONE micro-action for the user.

Task: ${JSON.stringify(t)}
Time budget: ${m} minutes
Tone: ${tone}

Rules:
- Return ONLY valid JSON (no extra text).
- microStep: exactly 1 sentence, imperative, <= 140 chars.
- Must be a true first step, not vague.

Return exactly:
{ "microStep": "..." }
`.trim();

    const text = await ollamaGenerate(prompt, { num_predict: 120, temperature: 0.75 });
    const obj = extractJson(text);

    if (!obj?.microStep) {
      return res.status(500).json({ error: "Bad model output", raw: text });
    }

    obj.microStep = String(obj.microStep).slice(0, 240);
    return res.json(obj);
  } catch (e) {
    console.error("SERVER ERROR (/api/micro):", e);
    return res.status(500).json({ error: String(e?.message || e) });
  }
});

app.listen(PORT, () => {
  console.log(`Local AI server on http://localhost:${PORT}`);
  console.log(`Ollama model: ${MODEL}`);
});