import { generateText, generateObject } from "ai";
import { bedrock } from "@ai-sdk/amazon-bedrock";
import { z } from "zod";

const TRIAGE_MODEL = "anthropic.claude-haiku-4-5-20251001-v1:0";
const REPLY_MODEL = "anthropic.claude-sonnet-5-v1:0";

export interface TriageResult {
  importance: "low" | "medium" | "high" | "critical";
  reason: string;
  needsHumanAttention: boolean;
  suggestedAction: "auto-reply" | "escalate" | "ignore";
}

export async function triageMessage(text: string, channel: string, user: string): Promise<TriageResult> {
  const { object } = await generateObject({
    model: bedrock(TRIAGE_MODEL),
    schema: z.object({
      importance: z.enum(["low", "medium", "high", "critical"]),
      reason: z.string(),
      needsHumanAttention: z.boolean(),
      suggestedAction: z.enum(["auto-reply", "escalate", "ignore"]),
    }),
    prompt: `Classify this Slack message's importance and decide the action.

Channel: ${channel}
User: ${user}
Message: ${text}

Rules:
- "critical" = outage, security incident, urgent blocker
- "high" = direct question requiring human judgment, decision-making
- "medium" = technical question that can be answered
- "low" = casual chat, acknowledgments, reactions

If it's a question you can answer confidently → "auto-reply"
If it needs human judgment or is critical → "escalate"
If it's noise (bot messages, reactions, acknowledgments) → "ignore"`,
  });

  return object;
}

export async function generateReply(text: string, persona: string, context?: string): Promise<string> {
  const { text: reply } = await generateText({
    model: bedrock(REPLY_MODEL),
    system: persona,
    prompt: context
      ? `Context from thread:\n${context}\n\nLatest message: ${text}`
      : text,
  });

  return reply;
}
