import { postDM } from "./slack";
import type { EscalationTarget } from "./config";

interface EscalationPayload {
  channel: string;
  user: string;
  text: string;
  threadTs?: string;
  reason: string;
}

export async function escalate(payload: EscalationPayload, target: EscalationTarget) {
  const message = formatEscalation(payload);

  if (target === "slack-dm" || target === "both") {
    await sendSlackEscalation(message);
  }

  if (target === "whatsapp" || target === "both") {
    await sendWhatsAppEscalation(message);
  }
}

function formatEscalation(payload: EscalationPayload): string {
  return [
    `*Escalation from #${payload.channel}*`,
    `From: <@${payload.user}>`,
    `Reason: ${payload.reason}`,
    `Message: ${payload.text}`,
  ].join("\n");
}

async function sendSlackEscalation(message: string) {
  const escalationChannel = process.env.ESCALATION_SLACK_CHANNEL;
  if (!escalationChannel) return;

  const { WebClient } = await import("@slack/web-api");
  const slack = new WebClient(process.env.SLACK_BOT_TOKEN);
  await slack.chat.postMessage({ channel: escalationChannel, text: message });
}

async function sendWhatsAppEscalation(message: string) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;
  const to = process.env.WHATSAPP_TO;

  if (!accountSid || !authToken || !from || !to) return;

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: "Basic " + btoa(`${accountSid}:${authToken}`),
    },
    body: new URLSearchParams({ From: from, To: to, Body: message }),
  });
}
