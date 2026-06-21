# Deployment

## Docker Compose

Validate:

```bash
docker compose config
```

Build and run:

```bash
docker compose up --build
```

Mounts:

- `./data:/app/data`
- `./.env:/app/.env:ro`

## Status Server

If `PUBLIC_STATUS_SERVER=true`:

- `GET /`
- `GET /health`

## Notes

- The bot can start from an empty folder after `.env` is created and `data/` is writable.
- SQLite and WhatsApp auth state both live under `./data` by default.
