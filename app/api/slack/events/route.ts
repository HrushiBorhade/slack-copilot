import { NextResponse } from "next/server";
import crypto from "crypto";
import { slackMessageHook, slackMonitor, type SlackEvent } from "@/workflows/slack-monitor";
import { start } from "workflow/api";
import { getChannelRule } from "@/lib/config";

export async function POST(request: Request) {
  const body = await request.text();

  if (!verifySlackSignature(request, body)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const payload = JSON.parse(body);

  // Slack URL verification challenge
  if (payload.type === "url_verification") {
    return NextResponse.json({ challenge: payload.challenge });
  }

  if (payload.type !== "event_callback") {
    return NextResponse.json({ ok: true });
  }

  const event = payload.event;

  // Ignore bot messages and message edits
  if (event.bot_id || event.subtype) {
    return NextResponse.json({ ok: true });
  }

  // Only handle message events
  if (event.type !== "message") {
    return NextResponse.json({ ok: true });
  }

  const rule = getChannelRule(event.channel);
  if (!rule) {
    return NextResponse.json({ ok: true });
  }

  const slackEvent: SlackEvent = {
    text: event.text ?? "",
    user: event.user,
    channel: event.channel,
    threadTs: event.thread_ts,
    ts: event.ts,
  };

  // Try to resume an existing workflow for this channel
  const token = `monitor-${event.channel}`;
  const resumed = await slackMessageHook.resume(token, slackEvent).catch(() => null);

  // If no workflow running for this channel, start one
  if (!resumed) {
    await start(slackMonitor, [slackEvent]);
  }

  return NextResponse.json({ ok: true });
}

function verifySlackSignature(request: Request, body: string): boolean {
  const signingSecret = process.env.SLACK_SIGNING_SECRET;
  if (!signingSecret) return false;

  const timestamp = request.headers.get("x-slack-request-timestamp");
  const signature = request.headers.get("x-slack-signature");

  if (!timestamp || !signature) return false;

  // Reject requests older than 5 minutes
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - parseInt(timestamp)) > 300) return false;

  const sigBasestring = `v0:${timestamp}:${body}`;
  const mySignature = "v0=" + crypto.createHmac("sha256", signingSecret).update(sigBasestring).digest("hex");

  return crypto.timingSafeEqual(Buffer.from(mySignature), Buffer.from(signature));
}
