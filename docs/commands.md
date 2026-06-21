# Commands

## Main

- `!menu`
- `!help <section>`

## Personas

- `!persona create name="..." description="..." instruction="..." tone="..."`
- `!persona create ai <goal>`
- `!persona list [page]`
- `!persona show <persona>`
- `!persona edit <persona> <field> <value>`
- `!persona clone <persona> [new name]`
- `!persona archive <persona>`
- `!persona restore <persona>`
- `!persona delete <persona>`
- `!persona config <persona>`
- `!persona config <persona> <capability> <value>`

## Chats

- `!chat new <persona> [title]`
- `!chat continue <chat>`
- `!chat list [page]`
- `!chat list <persona> [page]`
- `!chat current`
- `!chat show <chat>`
- `!chat rename <chat> <new title>`
- `!chat archive <chat>`
- `!chat restore <chat>`
- `!chat delete <chat>`
- `!chat clear <chat>`

## Talk

- `!talk <persona> <message>`
- `!p <persona> <message>`
- `!reply <message>`

## Memory and Context

- `!memory add <fact>`
- `!memory list [page]`
- `!memory show <id>`
- `!memory delete <id>`
- `!memory clear`
- `!context me`
- `!context group`
- `!context used`
- `!context reset me`
- `!context reset group`
- `!privacy`
- `!privacy minimal`
- `!privacy normal`
- `!privacy rich`

## Research

- `!research <topic>`
- `!deepresearch <topic>`
- `!sources`

## Repo Analysis

- `!repo <persona> <public GitHub URL>`
- `!review <persona> <public GitHub URL>`
- `!review <persona> <pasted code>`

## Admin

Owner only:

- `!admin status`
- `!admin stats`
- `!admin personas [page]`
- `!admin users [page]`
- `!admin groups [page]`
- `!admin rate-limits`
- `!admin audit [page]`
