import { NextResponse } from "next/server";
import { z } from "zod";
import { getPack, getSkill, isLanguageId } from "@/lib/content/packs";
import type { Exercise } from "@/lib/content/exercises";
import { getAdminAuth } from "@/lib/firebase/admin";
import { requireUser, clientIp } from "@/lib/server/auth";
import { readLimitedJson } from "@/lib/server/body";
import { rateLimit } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

const bodySchema = z.object({
  lang: z.string().min(2).max(2),
  skillId: z.string().min(1).max(48),
  kind: z.enum(["choice", "translate"]).optional(),
});

const generatedSchema = z.object({
  kind: z.enum(["choice", "translate"]),
  prompt: z.string().min(4).max(220),
  detail: z.string().max(220).optional(),
  answer: z.string().min(1).max(160),
  explanation: z.string().min(8).max(400),
  options: z.array(z.string().min(1).max(160)).min(3).max(4).optional(),
});

const SYSTEM_PROMPT = `You write one extra language-learning exercise for an A1 learner.
Return a single JSON object and nothing else. No markdown fences.
Shape: {"kind":"choice"|"translate","prompt":string,"detail":string?,"answer":string,"explanation":string,"options":string[]?}
Rules:
- Use only vocabulary and grammar implied by the supplied skill.
- For "choice", provide exactly 4 plausible options; exactly one equals answer. Distractors must be wrong for a clear reason.
- For "translate", ask the learner to produce the target-language sentence from the English detail.
- The explanation is one sentence: why the answer is right, in plain English.
- Never mention being an AI. Never invent a dialect or a phrase outside the supplied examples.
- Do not include the answer inside the prompt.`;

function extractJson(text: string) {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) throw new Error("No JSON object in model output.");
  return JSON.parse(trimmed.slice(start, end + 1)) as unknown;
}

export async function POST(request: Request) {
  const identity = await requireUser(request);
  if ("response" in identity) return identity.response;

  if (!process.env.OPENROUTER_API_KEY) {
    return NextResponse.json(
      { error: "AI enrichment is not configured. The bundled curriculum still works offline." },
      { status: 503 },
    );
  }

  // Two windows per learner and per IP. The LLM path is the only metered resource.
  const perUser = rateLimit(`llm:user:${identity.uid}`, { limit: 8, windowMs: 60 * 60 * 1000 });
  const perUserDay = rateLimit(`llm:user:day:${identity.uid}`, { limit: 25, windowMs: 24 * 60 * 60 * 1000 });
  const perIp = rateLimit(`llm:ip:${clientIp(request)}`, { limit: 20, windowMs: 60 * 60 * 1000 });
  if (!perUser.ok || !perUserDay.ok || !perIp.ok) {
    const retry = Math.max(perUser.retryAfterSeconds, perUserDay.retryAfterSeconds, perIp.retryAfterSeconds);
    return NextResponse.json(
      { error: "You have reached the AI practice limit for now. The core lessons are unlimited." },
      { status: 429, headers: { "Retry-After": String(retry) } },
    );
  }

  const parsedBody = await readLimitedJson(request);
  if (!parsedBody.ok) {
    return NextResponse.json(
      { error: parsedBody.reason === "too-large" ? "That request is too large." : "Expected a language and skill." },
      { status: parsedBody.reason === "too-large" ? 413 : 400 },
    );
  }
  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(parsedBody.value);
  } catch {
    return NextResponse.json({ error: "Expected a language and skill." }, { status: 400 });
  }

  if (!isLanguageId(body.lang)) {
    return NextResponse.json({ error: "Unsupported language." }, { status: 400 });
  }
  const pack = getPack(body.lang);
  const skill = getSkill(body.lang, body.skillId);
  if (!pack || !skill) {
    return NextResponse.json({ error: "Unknown skill." }, { status: 404 });
  }
  if (!getAdminAuth()) {
    return NextResponse.json(
      { error: "Cloud authentication is not configured on this deployment." },
      { status: 503 },
    );
  }

  const examples = skill.phrases
    .map((phrase) => `- ${phrase.en} => ${phrase.target}${phrase.romanization ? ` (${phrase.romanization})` : ""} | ${phrase.note}`)
    .join("\n");

  const kind = body.kind ?? "choice";
  const userPrompt = `Language: ${pack.name}${pack.romanized ? " (romanization is useful for beginners)" : ""}
Skill: ${skill.title} — ${skill.summary}
Create one "${kind}" exercise.
Reference material:
${examples}`;

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "https://linguaforge-opal.vercel.app",
        "X-Title": "LinguaForge",
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || "google/gemini-flash-1.5",
        temperature: 0.4,
        max_tokens: 400,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      return NextResponse.json({ error: "The AI service is unavailable right now." }, { status: 502 });
    }

    const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = payload.choices?.[0]?.message?.content ?? "";
    const parsed = generatedSchema.parse(extractJson(content));

    if (parsed.kind === "choice") {
      if (!parsed.options || !parsed.options.includes(parsed.answer)) {
        return NextResponse.json({ error: "The generated exercise was inconsistent." }, { status: 502 });
      }
    }

    const exercise: Exercise = {
      id: `llm-${pack.id}-${skill.id}-${Date.now().toString(36)}`,
      lang: pack.id,
      skillId: skill.id,
      kind: parsed.kind,
      prompt: parsed.prompt,
      detail: parsed.detail,
      answer: parsed.answer,
      accepted: [parsed.answer],
      options: parsed.kind === "choice" ? parsed.options : undefined,
      audioText: parsed.kind === "choice" ? parsed.answer : undefined,
      explanation: parsed.explanation,
    };

    return NextResponse.json({ exercise, remaining: perUser.remaining });
  } catch {
    return NextResponse.json({ error: "The AI service returned something unusable. Try again later." }, { status: 502 });
  }
}
