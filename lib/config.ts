export type ChannelMode = "auto-reply" | "notify-only" | "escalate-always" | "silent";

export type EscalationTarget = "slack-dm" | "whatsapp" | "both";

export interface ChannelRule {
  channelId: string;
  mode: ChannelMode;
  persona: string;
  escalateTo: EscalationTarget;
  keywords?: string[];
}

export const channelRules: Record<string, ChannelRule> = {
  // Example config — replace with your actual channel IDs
  "C_ENGINEERING": {
    channelId: "C_ENGINEERING",
    mode: "auto-reply",
    persona: "You are a helpful senior engineer. Answer technical questions concisely. If unsure, say so.",
    escalateTo: "slack-dm",
  },
  "C_LEADERSHIP": {
    channelId: "C_LEADERSHIP",
    mode: "notify-only",
    persona: "",
    escalateTo: "both",
  },
  "C_INCIDENTS": {
    channelId: "C_INCIDENTS",
    mode: "escalate-always",
    persona: "",
    escalateTo: "both",
  },
  "C_RANDOM": {
    channelId: "C_RANDOM",
    mode: "auto-reply",
    persona: "You are casual and friendly. Keep responses short and fun.",
    escalateTo: "slack-dm",
  },
};

export function getChannelRule(channelId: string): ChannelRule | null {
  return channelRules[channelId] ?? null;
}
