export class AppError extends Error {
  public constructor(
    message: string,
    public readonly code = "APP_ERROR",
    public readonly causeData?: unknown
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function toError(input: unknown): Error {
  if (input instanceof Error) {
    return input;
  }

  if (typeof input === "string") {
    return new Error(input);
  }

  return new Error("Unknown error");
}
