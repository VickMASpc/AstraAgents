import { describe, expect, it } from "vitest";

import {
  chunkText,
  createSlug,
  normalizeAlias,
  parsePipeDelimitedInput,
  paginate,
  splitCommand
} from "../src/utils/text.js";

describe("text utilities", () => {
  it("creates slugs", () => {
    expect(createSlug("Ola Mundo Example")).toBe("ola-mundo-example");
  });

  it("normalizes aliases", () => {
    expect(normalizeAlias("Persona Create")).toBe("persona-create");
  });

  it("splits commands with quoted args", () => {
    expect(splitCommand('persona-create "My Persona" alpha beta')).toEqual({
      commandName: "persona-create",
      commandAlias: "persona-create",
      args: ["My Persona", "alpha", "beta"],
      rawArgs: '"My Persona" alpha beta'
    });
  });

  it("parses pipe-delimited input", () => {
    expect(parsePipeDelimitedInput("Name | Description | Search")).toEqual(["Name", "Description", "Search"]);
  });

  it("paginates arrays", () => {
    const result = paginate([1, 2, 3, 4, 5], 2, 2);
    expect(result.items).toEqual([3, 4]);
    expect(result.totalPages).toBe(3);
  });

  it("chunks long text", () => {
    expect(chunkText("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
  });
});
