import { defineHook } from "workflow";
import { triageMessage, generateReply } from "@/lib/ai";
import { postMessage, addReaction } from "@/lib/slack";
import { escalate } from "@/lib/escalate";
import { getChannelRule } from "@/lib/config";

export interface SlackEvent {
  text: string;
  user: string;
  channel: string;
  threadTs?: string;
  ts: string;
}

export const slackMessageHook = defineHook<SlackEvent>();

export async function slackMonitor(initialEvent: SlackEvent) {
  "use workflow";

  const { channel } = initialEvent;
  const rule = getChannelRule(channel);

  if (!rule) return;

  await handleMessage(initialEvent, rule.mode, rule.persona, rule.escalateTo);

  const messages = slackMessageHook.create({
    token: `monitor-${channel}`,
  });

  for await (const event of messages) {
    await handleMessage(event, rule.mode, rule.persona, rule.escalateTo);
  }
}

async function handleMessage(
  event: SlackEvent,
  mode: string,
  persona: string,
  escalateTo: "slack-dm" | "whatsapp" | "both"
) {
  "use step";

  if (mode === "silent") return;

  if (mode === "escalate-always") {
    await escalate(
      { channel: event.channel, user: event.user, text: event.text, reason: "Channel set to always-escalate" },
      escalateTo
    );
    await addReaction(event.channel, event.ts, "eyes");
    return;
  }

  const triage = await triageMessage(event.text, event.channel, event.user);

  if (triage.suggestedAction === "ignore") return;

  if (mode === "notify-only" || triage.suggestedAction === "escalate") {
    await escalate(
      { channel: event.channel, user: event.user, text: event.text, reason: triage.reason },
      escalateTo
    );
    await addReaction(event.channel, event.ts, "eyes");
    return;
  }

  if (mode === "auto-reply" && triage.suggestedAction === "auto-reply") {
    const reply = await generateReply(event.text, persona);
    await postMessage(event.channel, reply, event.threadTs ?? event.ts);
  }
}
