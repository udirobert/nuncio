import { describe, expect, it } from "vitest";
import { WALK_EXAMPLE, ideaText, sourceHref, sourceLooksLikeUrl } from "./idea";
import type { IdeaDraft } from "./idea";

const BASE: IdeaDraft = {
  author: "Ada Lovelace",
  source: "Notes on the engine",
  passage: "The engine might act upon other things besides number.",
  take: "I tried it on last week's ledger — the sums held.",
  sender: "Sam",
  headline: "The day the ledger read itself",
  question: "What would you feed it first?",
  format: "note",
  presenter: true, // dormant for note — must not leak into the text
};

describe("sourceHref", () => {
  it("links only absolute http(s) URLs with a hostname", () => {
    expect(sourceHref("https://example.com/essay")).toBe("https://example.com/essay");
    expect(sourceHref("http://example.com")).toBe("http://example.com/");
  });

  it("never makes a citation clickable", () => {
    expect(sourceHref("A walkable city (fictional essay)")).toBeNull();
    expect(sourceHref("")).toBeNull();
  });

  it("rejects non-web schemes, credentials and malformed URLs", () => {
    expect(sourceHref("javascript:alert(1)")).toBeNull();
    expect(sourceHref("mailto:a@b.com")).toBeNull();
    expect(sourceHref("ftp://example.com/x")).toBeNull();
    expect(sourceHref("https://user:pass@example.com")).toBeNull();
    expect(sourceHref("https://")).toBeNull();
    expect(sourceHref("/relative/path")).toBeNull();
    expect(sourceHref("//example.com/x")).toBeNull();
    expect(sourceHref("https:example.com")).toBeNull();
    expect(sourceHref("https://exa mple.com")).toBeNull();
    expect(sourceHref("https://example.com\\x")).toBeNull();
  });
});

describe("sourceLooksLikeUrl", () => {
  it("flags real and malformed URLs", () => {
    for (const s of [
      "https://example.com",
      "https:example.com",
      "//example.com/x",
      "javascript:alert(1)",
      "mailto:a@b.com",
      "ftp://example.com",
      "example.com/post",
      "example.com",
    ]) {
      expect(sourceLooksLikeUrl(s)).toBe(true);
    }
  });

  it("leaves citations — including ones with a colon — alone", () => {
    for (const s of [
      "A walkable city (fictional essay)",
      "Chapter 3: Notes on the engine",
      "The Guardian, 12 March 2030",
      "",
    ]) {
      expect(sourceLooksLikeUrl(s)).toBe(false);
    }
  });
});

describe("ideaText", () => {
  it("attributes the passage with author and source in every format", () => {
    for (const format of ["note", "dispatch", "counterpoint"] as const) {
      const text = ideaText({ ...BASE, format });
      expect(text).toContain("“The engine might act upon other things besides number.”");
      expect(text).toContain("— Ada Lovelace, Notes on the engine");
      expect(text).toContain(BASE.take);
      expect(text).toContain(BASE.question);
      expect(text).toContain("Reply here");
      expect(text).toContain("Sam");
    }
  });

  it("keeps dormant dispatch fields out of a note after switching formats", () => {
    const text = ideaText({ ...BASE, format: "note" });
    expect(text).not.toContain(BASE.headline);
    expect(text).not.toMatch(/fiction/i);
    expect(text).not.toMatch(/Gabriel|newsreader|presenter/i);
  });

  it("keeps fiction and presenter out of a counterpoint", () => {
    const text = ideaText({ ...BASE, format: "counterpoint" });
    expect(text).toContain("From the source:");
    expect(text).toContain("A different reading:");
    expect(text).not.toContain(BASE.headline);
    expect(text).not.toMatch(/fiction/i);
    expect(text).not.toMatch(/Gabriel|newsreader/i);
  });

  it("discloses fiction in a dispatch, and the byline only when the presenter is on", () => {
    const off = ideaText({ ...BASE, format: "dispatch", presenter: false });
    expect(off).toContain(BASE.headline);
    expect(off).toMatch(/FICTION/);
    expect(off).not.toMatch(/Gabriel|newsreader/);
    expect(off).not.toMatch(/front page/i);

    const on = ideaText({ ...BASE, format: "dispatch", presenter: true });
    expect(on).toMatch(/Gabriel/);
    expect(on).toMatch(/fictional AI newsreader/i);
    expect(on).toMatch(/not the sender/i);
    // an illustrated byline, never a narration promise
    expect(on).not.toMatch(/read aloud|reads the dispatch|audio|voice/i);
  });

  it("round-trips the fictional example without hiding what it is", () => {
    const text = ideaText(WALK_EXAMPLE);
    expect(text).toContain(WALK_EXAMPLE.source); // "(fictional essay)" is part of the citation
    expect(text).toMatch(/fiction/i);
  });
});
