# AstraAgents

AstraAgents is a WhatsApp bot for persistent AI personas, persona-scoped chats, privacy-controlled memory, research, and static repository/code analysis. It runs locally with Node.js, SQLite, Baileys, and Google AI.

## What It Does

- Creates unlimited first-class personas with persistent config and capabilities.
- Supports manual persona creation and AI-assisted draft creation with confirmation.
- Stores multiple chats per persona and routes replies through the active chat.
- Builds privacy-aware user/group/profile/memory context.
- Runs research and deep research with persisted sources.
- Performs static-only public GitHub repository analysis and pasted code review.
- Uses SQLite for persistence and avoids storing raw JIDs in app data.

## Requirements

- Node.js 20+
- npm 10+
- A Google AI API key for non-test environments
- A WhatsApp account for QR login or pairing-code login

## Quick Start

```bash
npm install
copy .env.example .env
npm run db:migrate
npm run dev
```

The app name is `AstraAgents`.

## Environment

Start from [.env.example](C:/Users/Victor/Downloads/Nova pasta (17)/AstraAgents/.env.example).

Important defaults:

- `APP_NAME=AstraAgents`
- `GOOGLE_AI_MAIN_MODEL=gemma-4-31b-it`
- `GOOGLE_AI_FAST_MODEL=gemma-4-26b-a4b-it`
- `ENABLE_CODE_EXECUTION=false`
- `DATABASE_URL=file:./data/astraagents.sqlite`
- `WHATSAPP_AUTH_DIR=./data/wa-auth`

## Running Locally

```bash
npm run typecheck
npm test
npm run build
npm run dev
```

Status server:

- `GET /`
- `GET /health`

Default port: `3000`

## WhatsApp Pairing

QR login:

1. Set `WHATSAPP_PRINT_QR=true`.
2. Run `npm run dev`.
3. Scan the QR code shown in the terminal.

Pairing code:

1. Set `WHATSAPP_PAIRING_NUMBER=<full phone number>`.
2. Run `npm run dev`.
3. Enter the pairing code shown in the logs into WhatsApp.

## First Persona

Manual:

```text
!persona create name="Research Analyst" description="Finds evidence and summarizes it." instruction="Be direct, careful with claims, and source-aware." tone="direct"
```

AI-assisted:

```text
!persona create ai a senior TypeScript architecture agent that reviews code and plans refactors
```

Confirm the draft with:

```text
!confirm <token>
```

## First Chat

Start directly:

```text
!talk research-analyst Explain the repository structure
```

Or explicitly create a chat first:

```text
!chat new research-analyst Architecture Review
!reply Start with the routing layer
```

## Docker

Validate config:

```bash
docker compose config
```

Run:

```bash
docker compose up --build
```

Compose mounts:

- `./data`
- `.env`

## Security

- Raw JIDs are hashed before app persistence and redacted from logs.
- Secrets are redacted from safe env summaries and logger output.
- Repo analysis and code review are static only. Repository code is never executed.
- Destructive flows require explicit confirmation wording.

## Troubleshooting

Missing API key:

- Set `GOOGLE_AI_API_KEY` in `.env`.

WhatsApp pairing:

- Verify `WHATSAPP_AUTH_DIR` is writable.
- Remove stale auth data only if you intend to re-pair.

QR login:

- Ensure `WHATSAPP_PRINT_QR=true`.

Database path:

- Confirm `DATABASE_URL` points to a writable location.

Model/tool unsupported:

- Search, structured output, and code execution are model-gated.
- Tool-specific model slots are configurable in `.env`.

Rate limits:

- Commands are rate-limited. Use `!admin rate-limits` as an owner to inspect recent hits.

## Docs

- [Commands](C:/Users/Victor/Downloads/Nova pasta (17)/AstraAgents/docs/commands.md)
- [Configuration](C:/Users/Victor/Downloads/Nova pasta (17)/AstraAgents/docs/configuration.md)
- [Privacy and Memory](C:/Users/Victor/Downloads/Nova pasta (17)/AstraAgents/docs/privacy-memory.md)
- [Google AI Models](C:/Users/Victor/Downloads/Nova pasta (17)/AstraAgents/docs/google-ai-models.md)
- [Backup and Restore](C:/Users/Victor/Downloads/Nova pasta (17)/AstraAgents/docs/backup-restore.md)
- [Deployment](C:/Users/Victor/Downloads/Nova pasta (17)/AstraAgents/docs/deployment.md)
