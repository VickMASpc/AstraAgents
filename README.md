# AstraAgents

AstraAgents is a TypeScript WhatsApp bot scaffold for persona-based AI agents. This project is built for Node.js 20+, SQLite, Drizzle ORM, Baileys-compatible WhatsApp transport, Google AI integration, and strict command routing.

## Requirements

- Node.js 20+
- npm 10+
- A WhatsApp account for bot login
- A Gemini API key for non-test environments

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the environment file and adjust values:

   ```bash
   cp .env.example .env
   ```

3. Run database initialization:

   ```bash
   npm run db:migrate
   ```

4. Start in development mode:

   ```bash
   npm run dev
   ```

## Environment setup

Key settings:

- `BOT_PREFIX`: command prefix, default `!`
- `OWNER_NUMBERS`: comma-separated owner phone numbers
- `JID_HASH_SALT`: required for stable JID hashing
- `DATABASE_URL`: SQLite file path in `file:...` format
- `WHATSAPP_AUTH_DIR`: directory used for Baileys auth state
- `WHATSAPP_PAIRING_NUMBER`: set this for pairing-code login
- `WHATSAPP_PRINT_QR`: set `true` to print QR in terminal
- `PUBLIC_STATUS_SERVER`: enable the HTTP status server
- `GEMINI_API_KEY`: required outside tests

## WhatsApp QR login

Leave `WHATSAPP_PAIRING_NUMBER` empty.

If `WHATSAPP_PRINT_QR=true`, the QR will print in the terminal. Otherwise, rely on the standard Baileys login flow and terminal logs.

## WhatsApp pairing code login

Set:

- `WHATSAPP_PAIRING_NUMBER=5511999999999`

Then start the bot. It will request a pairing code when the account is not yet registered in the auth directory.

## Running tests

```bash
npm test
```

For watch mode:

```bash
npm run test:watch
```

## Build and start

```bash
npm run build
npm start
```

## Docker

Build and run:

```bash
docker compose up --build
```

The container exposes port `3000` and mounts `./data` into `/app/data`.

## Status server

When `PUBLIC_STATUS_SERVER=true`, the app exposes:

- `GET /` – basic bot metadata
- `GET /health` – readiness and uptime summary

## Command reference

Current scaffold commands are foundational and meant for the command router layer:

- `!help`
- `!menu`
- `!ping`
- `!persona create "Name" | description`
- `!persona list`

The utilities in this milestone already support:

- strict command splitting
- alias normalization
- safe text truncation
- pagination
- slug generation
- pipe-delimited parsing

## Security notes

- Raw JIDs should never be persisted. Persist only hashed JIDs using `JID_HASH_SALT`.
- Avoid sharing `.env`, WhatsApp auth files, or SQLite backups publicly.
- The logger redacts API keys, owner numbers, pairing numbers, auth paths, and raw JIDs.
- Keep `data/` backed up securely because it contains auth state and the SQLite database.

## SQLite backup notes

Before upgrading or redeploying:

1. Stop the bot cleanly.
2. Copy the full `data/` directory.
3. Store backups encrypted if possible.
4. Restore both the database file and WhatsApp auth directory together.
