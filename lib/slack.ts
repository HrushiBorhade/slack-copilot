import { WebClient } from "@slack/web-api";

const slack = new WebClient(process.env.SLACK_BOT_TOKEN);

export async function postMessage(channel: string, text: string, threadTs?: string) {
  return slack.chat.postMessage({
    channel,
    text,
    thread_ts: threadTs,
  });
}

export async function postDM(userId: string, text: string) {
  const conversation = await slack.conversations.open({ users: userId });
  if (!conversation.channel?.id) throw new Error("Failed to open DM");
  return slack.chat.postMessage({
    channel: conversation.channel.id,
    text,
  });
}

export async function addReaction(channel: string, timestamp: string, emoji: string) {
  return slack.reactions.add({ channel, timestamp, name: emoji });
}
