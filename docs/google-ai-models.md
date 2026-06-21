# Google AI Models

Default slots:

- main: `gemma-4-31b-it`
- fast: `gemma-4-26b-a4b-it`
- thinking: configurable
- draft/search/code/structured: configurable

## Notes

- Main model defaults to Gemma 4.
- Search grounding is gated by both global config and persona capability.
- Code execution is disabled by default and gated.
- Structured output uses Zod plus JSON schema conversion.
- Thinking uses high thinking config for deep mode.
