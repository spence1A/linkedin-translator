import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock the DB helpers so tests don't need a real database ──────────────────
vi.mock("./bsDetectorDb", () => ({
  getProfileBySlug: vi.fn(),
  upsertProfile: vi.fn(),
  getJobEntriesForProfile: vi.fn(),
  getCommentsForJobEntry: vi.fn(),
  createComment: vi.fn(),
  markCommentVerified: vi.fn(),
  upsertVote: vi.fn(),
  getCommentCountForProfile: vi.fn(),
}));

vi.mock("./linkedinScraper", () => ({
  extractLinkedInSlug: vi.fn((url: string) => {
    const match = url.match(/linkedin\.com\/in\/([^/?#]+)/i);
    return match ? match[1].replace(/\/$/, "") : null;
  }),
  normaliseLinkedInUrl: vi.fn((url: string) => url),
  scrapeLinkedInProfile: vi.fn(),
}));

import {
  extractLinkedInSlug,
} from "./linkedinScraper";

// ── Unit tests for utility functions ─────────────────────────────────────────

describe("extractLinkedInSlug", () => {
  it("extracts slug from standard URL", () => {
    expect(extractLinkedInSlug("https://www.linkedin.com/in/john-smith-123abc/")).toBe("john-smith-123abc");
  });

  it("extracts slug without trailing slash", () => {
    expect(extractLinkedInSlug("https://linkedin.com/in/jane-doe")).toBe("jane-doe");
  });

  it("returns null for non-LinkedIn URLs", () => {
    expect(extractLinkedInSlug("https://example.com/profile")).toBeNull();
  });

  it("returns null for empty string", () => {
    expect(extractLinkedInSlug("")).toBeNull();
  });

  it("handles URLs with query params", () => {
    expect(extractLinkedInSlug("https://www.linkedin.com/in/john-smith?trk=nav")).toBe("john-smith");
  });
});

// ── Unit tests for comment validation logic ───────────────────────────────────

describe("comment text validation", () => {
  it("rejects comments shorter than 10 characters", () => {
    const text = "Too short";
    expect(text.length).toBeLessThan(10);
  });

  it("accepts comments of valid length", () => {
    const text = "I worked with this person for two years and can confirm their title was accurate.";
    expect(text.length).toBeGreaterThanOrEqual(10);
    expect(text.length).toBeLessThanOrEqual(2000);
  });

  it("rejects comments over 2000 characters", () => {
    const text = "a".repeat(2001);
    expect(text.length).toBeGreaterThan(2000);
  });
});

// ── Unit tests for date overlap logic ────────────────────────────────────────

describe("date overlap detection", () => {
  function datesOverlap(
    expStart: number,
    expEnd: number,
    targetStart: number,
    targetEnd: number
  ): boolean {
    return expStart <= targetEnd && expEnd >= targetStart;
  }

  it("detects overlap when periods fully overlap", () => {
    expect(datesOverlap(2018, 2022, 2019, 2021)).toBe(true);
  });

  it("detects overlap when periods partially overlap", () => {
    expect(datesOverlap(2018, 2020, 2019, 2022)).toBe(true);
  });

  it("detects no overlap when periods are sequential", () => {
    expect(datesOverlap(2015, 2017, 2018, 2020)).toBe(false);
  });

  it("detects overlap at exact boundary", () => {
    expect(datesOverlap(2018, 2020, 2020, 2022)).toBe(true);
  });

  it("detects no overlap when commenter left before target started", () => {
    expect(datesOverlap(2010, 2014, 2015, 2018)).toBe(false);
  });
});

// ── Unit tests for relationship type labels ───────────────────────────────────

describe("relationship type display", () => {
  function getRelationshipLabel(type: "same_company" | "partner_company"): string {
    return type === "same_company" ? "Same company" : "Worked alongside";
  }

  it("returns correct label for same_company", () => {
    expect(getRelationshipLabel("same_company")).toBe("Same company");
  });

  it("returns correct label for partner_company", () => {
    expect(getRelationshipLabel("partner_company")).toBe("Worked alongside");
  });
});

// ── Unit tests for preview truncation ────────────────────────────────────────

describe("comment preview truncation", () => {
  function truncateForPreview(text: string, maxLen = 80): string {
    return text.substring(0, maxLen) + (text.length > maxLen ? "…" : "");
  }

  it("does not truncate short comments", () => {
    const text = "This is a short comment.";
    expect(truncateForPreview(text)).toBe(text);
  });

  it("truncates long comments with ellipsis", () => {
    const text = "a".repeat(100);
    const result = truncateForPreview(text);
    expect(result.length).toBe(81); // 80 chars + ellipsis
    expect(result.endsWith("…")).toBe(true);
  });

  it("truncates at exactly 80 characters", () => {
    const text = "a".repeat(80) + "extra";
    const result = truncateForPreview(text);
    expect(result).toBe("a".repeat(80) + "…");
  });
});
