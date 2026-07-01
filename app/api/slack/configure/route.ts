import { NextResponse } from "next/server";
import { channelRules, type ChannelRule } from "@/lib/config";

export async function GET() {
  return NextResponse.json(channelRules);
}

export async function POST(request: Request) {
  const rule: ChannelRule = await request.json();

  if (!rule.channelId || !rule.mode) {
    return NextResponse.json({ error: "channelId and mode are required" }, { status: 400 });
  }

  channelRules[rule.channelId] = rule;

  return NextResponse.json({ ok: true, rule });
}
