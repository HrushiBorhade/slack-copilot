# Slack Copilot

An always-on AI agent that monitors your Slack workspace, intelligently triages messages, auto-replies where appropriate, and escalates critical items to you via DM or WhatsApp.

Built with [Vercel Workflows](https://vercel.com/docs/workflows), [AI SDK](https://ai-sdk.dev), and Claude on AWS Bedrock.

## Architecture

```
                    ┌──────────────────────────────────────────────────┐
                    │           Vercel Workflows (Durable)              │
                    │                                                  │
 Slack Events ─────┤  /api/slack/events                                │
 API (push)        │       │                                          │
                    │       ▼                                          │
                    │  ┌─────────────────────┐                        │
                    │  │  Workflow Engine     │                        │
                    │  │  (suspends between   │                        │
                    │  │   messages — $0      │                        │
                    │  │   compute while idle)│                        │
                    │  └──────────┬──────────┘                        │
                    │             │                                    │
                    │             ▼                                    │
                    │  ┌─────────────────────┐                        │
                    │  │  Claude Haiku 4.5    │  Fast triage           │
                    │  │  (Bedrock)           │  ~100ms, ~$0.001/msg  │
                    │  └──────────┬──────────┘                        │
                    │             │                                    │
                    │      ┌──────┴──────┐                            │
                    │      ▼             ▼                             │
                    │  Auto-Reply     Escalate                        │
                    │  Claude Sonnet 5  → Slack DM                    │
                    │  (Bedrock)        → WhatsApp (Twilio)           │
                    └──────────────────────────────────────────────────┘
```

## How It Works

1. **Slack Events API** pushes messages to your deployed webhook in real-time
2. **Vercel Workflow** maintains a durable, stateful event loop per channel — zero compute cost while waiting
3. **Claude Haiku 4.5** (fast, cheap) classifies each message: importance level + recommended action
4. **Per-channel rules** determine behavior:

| Mode | Behavior |
|------|----------|
| `auto-reply` | Claude Sonnet 5 generates a contextual response in-thread |
| `notify-only` | Forwards to your personal channel with context |
| `escalate-always` | Every message is immediately forwarded to you |
| `silent` | Observed, no action taken |

## Tech Stack

| Layer | Technology |
|-------|------------|
| Runtime | Next.js 15 on Vercel |
| Durability | Vercel Workflow SDK v4 (`defineHook`, `for await`) |
| AI (triage) | Claude Haiku 4.5 via AWS Bedrock |
| AI (replies) | Claude Sonnet 5 via AWS Bedrock |
| Slack | Slack Events API + Web API (`@slack/web-api`) |
| Escalation | Slack DM + WhatsApp (Twilio) |
| Type Safety | TypeScript, Zod schemas |

## Getting Started

### Prerequisites

- Node.js 20+
- pnpm
- AWS account with Bedrock access (Claude models enabled in `us-east-1`)
- Slack workspace admin access
- Vercel account

### 1. Clone and Install

```bash
git clone https://github.com/hrushiborhade/slack-copilot.git
cd slack-copilot
pnpm install
```

### 2. Create a Slack App

1. Go to [api.slack.com/apps](https://api.slack.com/apps) → **Create New App** → From scratch
2. Under **OAuth & Permissions**, add bot scopes:
   - `chat:write`
   - `reactions:write`
   - `channels:history`
   - `groups:history`
   - `im:write`
3. Install the app to your workspace
4. Under **Event Subscriptions**:
   - Enable events
   - Set Request URL to `https://<your-domain>.vercel.app/api/slack/events`
   - Subscribe to: `message.channels`, `message.groups`

### 3. Configure Environment

```bash
cp .env.example .env.local
```

Fill in your credentials:
- `SLACK_BOT_TOKEN` — Bot User OAuth Token (`xoxb-...`)
- `SLACK_SIGNING_SECRET` — Found under Basic Information
- `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` — IAM user with Bedrock invoke access
- `AWS_REGION` — Must be `us-east-1` (where Claude models are available)

### 4. Configure Channel Rules

Edit `lib/config.ts` with your channel IDs and desired behavior:

```typescript
export const channelRules: Record<string, ChannelRule> = {
  "C04ABC123": {
    channelId: "C04ABC123",
    mode: "auto-reply",
    persona: "You are a helpful senior engineer. Be concise.",
    escalateTo: "slack-dm",
  },
  "C04DEF456": {
    channelId: "C04DEF456",
    mode: "escalate-always",
    persona: "",
    escalateTo: "both",
  },
};
```

Or use the runtime API:

```bash
# View current rules
curl https://your-domain.vercel.app/api/slack/configure

# Update a rule
curl -X POST https://your-domain.vercel.app/api/slack/configure \
  -H "Content-Type: application/json" \
  -d '{"channelId":"C04ABC123","mode":"auto-reply","persona":"Helpful engineer","escalateTo":"slack-dm"}'
```

### 5. Deploy

```bash
vercel deploy --prod
```

Then update your Slack app's Event Subscription URL to point to the deployed domain.

## Project Structure

```
slack-copilot/
├── app/
│   ├── api/slack/events/route.ts      # Webhook: receives Slack events, resumes workflow
│   ├── api/slack/configure/route.ts   # API: CRUD for channel rules
│   ├── layout.tsx
│   └── page.tsx
├── workflows/
│   └── slack-monitor.ts               # Durable workflow: triage → reply/escalate loop
├── lib/
│   ├── ai.ts                          # Bedrock integration (Haiku triage + Sonnet reply)
│   ├── config.ts                      # Per-channel rules definition
│   ├── escalate.ts                    # Slack DM + WhatsApp notification
│   └── slack.ts                       # Slack Web API helpers
├── .env.example
├── package.json
└── tsconfig.json
```

## Key Design Decisions

- **Vercel Workflows over polling**: The `for await` hook pattern means zero compute while waiting. The workflow suspends and resumes only when a Slack event arrives.
- **Two-tier AI**: Haiku for triage (~$0.001/message, ~100ms) keeps costs low. Sonnet only fires for actual replies.
- **Bedrock over API**: Uses your existing AWS credentials. No separate Anthropic API key needed. No rate limits beyond your Bedrock quota.
- **Signature verification**: Every incoming webhook is verified against Slack's signing secret with timing-safe comparison.

## Cost Estimates

| Component | Cost |
|-----------|------|
| Vercel Workflows | ~$0.02 per 1K events |
| Claude Haiku (triage) | ~$0.001 per message |
| Claude Sonnet 5 (reply) | ~$0.01-0.05 per reply |
| Twilio WhatsApp | ~$0.005 per message |

For a workspace with ~500 messages/day, expect roughly $5-15/month total.

## License

MIT
