import { describe, expect, it } from "vitest";
import { parseScanResult, shoppingLinks, SAMPLE_RESULT } from "@/lib/circuit";
import { validateImageFile } from "@/lib/image";

const part = (over: Record<string, unknown> = {}) => ({
  id: 7,
  name: "5V Relay",
  category: "Power",
  estimated_rating: "5V coil",
  role: "Switches a load.",
  polarity_or_pinout_warning: "Use a flyback diode.",
  substitutes: ["JQC-3FF"],
  search_query: "5V relay",
  x: 42.5,
  y: 58,
  ...over,
});

describe("parseScanResult", () => {
  it("keeps at most 10 components and renumbers them from 1", () => {
    const raw = JSON.stringify({
      board_summary: "Test board",
      components: Array.from({ length: 14 }, () => part()),
    });
    const result = parseScanResult(raw);
    expect(result?.components).toHaveLength(10);
    expect(result?.components.map((c) => c.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("clamps coordinates to 0–100 and drops parts without a position or name", () => {
    const raw = JSON.stringify({
      board_summary: "",
      components: [part({ x: 140, y: -5 }), part({ x: "abc" }), part({ name: "" })],
    });
    const result = parseScanResult(raw);
    expect(result?.components).toHaveLength(1);
    expect(result?.components[0]).toMatchObject({ x: 100, y: 0 });
  });

  it("reads JSON wrapped in a markdown code fence", () => {
    const raw =
      "```json\n" + JSON.stringify({ board_summary: "B", components: [part()] }) + "\n```";
    expect(parseScanResult(raw)?.components[0]?.name).toBe("5V Relay");
  });

  it("returns null for malformed replies", () => {
    expect(parseScanResult("Sorry, I can't help with that")).toBeNull();
    expect(parseScanResult('{"board_summary": "x"')).toBeNull();
    expect(parseScanResult('{"foo": 1}')).toBeNull();
  });

  it("accepts a valid reply with zero components", () => {
    expect(parseScanResult('{"board_summary":"A cat","components":[]}')).toEqual({
      board_summary: "A cat",
      components: [],
    });
  });
});

describe("shoppingLinks", () => {
  it("builds encoded search links for Robu.in, ElectronicsComp and Amazon.in", () => {
    const links = shoppingLinks("1k ohm resistor 1/4W & more");
    const q = "1k%20ohm%20resistor%201%2F4W%20%26%20more";
    expect(links).toEqual([
      { store: "Robu.in", url: `https://robu.in/?s=${q}&post_type=product` },
      {
        store: "ElectronicsComp",
        url: `https://www.electronicscomp.com/index.php?route=product/search&search=${q}`,
      },
      { store: "Amazon.in", url: `https://www.amazon.in/s?k=${q}` },
    ]);
  });
});

describe("validateImageFile", () => {
  it("accepts JPG, PNG and WebP and rejects anything else", () => {
    expect(validateImageFile({ type: "image/jpeg", size: 1000 })).toBeNull();
    expect(validateImageFile({ type: "image/png", size: 1000 })).toBeNull();
    expect(validateImageFile({ type: "image/webp", size: 1000 })).toBeNull();
    expect(validateImageFile({ type: "image/gif", size: 1000 })).toMatch(/JPG, PNG or WebP/);
    expect(validateImageFile({ type: "application/pdf", size: 1000 })).not.toBeNull();
  });
});

describe("sample board", () => {
  it("ships with pre-loaded components inside the image bounds", () => {
    expect(SAMPLE_RESULT.components.length).toBeGreaterThan(0);
    expect(SAMPLE_RESULT.components.length).toBeLessThanOrEqual(10);
    for (const c of SAMPLE_RESULT.components) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x).toBeLessThanOrEqual(100);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeLessThanOrEqual(100);
    }
  });
});
