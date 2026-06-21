# Privacy and Memory

## Privacy Modes

- `minimal`: explicit low-sensitivity facts only
- `normal`: low and medium sensitivity allowed
- `rich`: broader allowed context, still privacy-gated

## Memory Rules

- Raw JIDs are not stored in persistence.
- High-sensitivity inferred facts are rejected.
- AI memory extraction can be disabled globally.
- Persona capabilities gate memory read and write.

## Effective Context

The effective context is the most restrictive result of:

- privacy mode
- persona capabilities
- group admin policy
- scope
- fact sensitivity

## Commands

- `!privacy`
- `!privacy minimal`
- `!privacy normal`
- `!privacy rich`
- `!memory add <fact>`
- `!memory list`
- `!context used`
