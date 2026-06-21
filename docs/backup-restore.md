# Backup and Restore

## Back Up

Stop the bot first, then copy:

- `./data/astraagents.sqlite`
- `./data/wa-auth/`

Suggested commands:

```powershell
Copy-Item .\data\astraagents.sqlite .\backup\astraagents.sqlite
Copy-Item .\data\wa-auth .\backup\wa-auth -Recurse
```

## Restore

Stop the bot, then restore both the SQLite database and WhatsApp auth directory:

```powershell
Copy-Item .\backup\astraagents.sqlite .\data\astraagents.sqlite -Force
Copy-Item .\backup\wa-auth\* .\data\wa-auth -Recurse -Force
```

Restoring only one of these can leave the bot in an inconsistent operational state.
