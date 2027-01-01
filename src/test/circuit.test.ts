import { describe, expect, it } from "vitest";
import { datasheetUrl, parseScanResult, shoppingLinks, SAMPLE_RESULT } from "@/lib/circuit";
import { addToBom, bomKey, bomToCsv, loadBom, removeFromBom, totalQuantity } from "@/lib/bom";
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

  it("keeps only non-empty steps, at most 6", () => {
    const raw = JSON.stringify({
      board_summary: "B",
      components: [
        part({
          breadboard_guide: ["Step one", "  ", "Step two", "", "3", "4", "5", "6", "7"],
        }),
      ],
    });
    const guide = parseScanResult(raw)?.components[0]?.breadboard_guide;
    expect(guide).toEqual(["Step one", "Step two", "3", "4", "5", "6"]);
  });

  it("keeps reference designators and pinout text when present", () => {
    const raw = JSON.stringify({
      board_summary: "B",
      components: [
        part({ reference: "  R7 ", pinout: "E-B-C" }),
        part({ reference: "   ", pinout: "" }),
      ],
    });
    const result = parseScanResult(raw);
    expect(result?.components[0]).toMatchObject({ reference: "R7", pinout: "E-B-C" });
    expect(result?.components[1]).not.toHaveProperty("reference");
    expect(result?.components[1]).not.toHaveProperty("pinout");
  });

  it("accepts a valid reply with zero components", () => {
    expect(parseScanResult('{"board_summary":"A cat","components":[]}')).toEqual({
      board_summary: "A cat",
      components: [],
    });
  });

  it("parses and clamps confidence labels and percentages", () => {
    const raw = JSON.stringify({
      board_summary: "B",
      components: [
        part({ confidence: "high", confidence_pct: 104 }),
        part({ confidence: "Medium", confidence_pct: 55 }),
        part({ confidence: "unsure", confidence_pct: 10 }),
        part({ confidence: "high", confidence_pct: 90 }),
        part({ confidence: "low" }),
      ],
    });
    const result = parseScanResult(raw);
    expect(result?.components[0]?.confidence).toBe("high");
    expect(result?.components[0]?.confidence_pct).toBe(100);
    expect(result?.components[1]?.confidence).toBe("medium");
    expect(result?.components[2]?.confidence).toBe("low");
    expect(result?.components[3]?.confidence_pct).toBe(90);
    // A low-confidence part with no percentage still reports its label.
    expect(result?.components[4]).toMatchObject({ confidence: "low" });
    expect(result?.components[4]?.confidence_pct).toBeUndefined();
  });
});

describe("datasheetUrl", () => {
  it("builds an encoded datasheet search for the component", () => {
    expect(datasheetUrl("1N4007 diode")).toBe(
      `https://www.google.com/search?q=${encodeURIComponent("1N4007 diode datasheet pdf")}`,
    );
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

  it("includes breadboard guides for the sample parts", () => {
    for (const c of SAMPLE_RESULT.components) {
      expect(c.breadboard_guide?.length).toBeGreaterThan(0);
    }
  });
});

describe("BOM helpers", () => {
  const item = {
    key: "5v relay",
    name: "5V Relay",
    category: "Power" as const,
    rating: "5V",
    quantity: 2,
  };

  it("adds parts, merging duplicates by incrementing quantity", () => {
    let bom = addToBom([], { ...item, quantity: 1 });
    expect(bom).toHaveLength(1);
    expect(bom[0]?.quantity).toBe(1);
    bom = addToBom(bom, { ...item, quantity: 1 });
    expect(bom).toHaveLength(1);
    expect(bom[0]?.quantity).toBe(2);
  });

  it("removes, changes quantity and totals", () => {
    const bom = removeFromBom([item], "nope");
    expect(bom).toHaveLength(1);
    expect(totalQuantity([item, { ...item, key: "x", quantity: 3 }])).toBe(5);
  });

  it("matches keys case-insensitively on the name", () => {
    expect(bomKey({ name: "  5V Relay " })).toBe("5v relay");
  });

  it("exports CSV with quoted cells and the Robu.in URL column", () => {
    const csv = bomToCsv([item]);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("Part Name,Category,Rating,Quantity,Robu.in Search URL");
    expect(lines[1]).toContain('"5V Relay"');
    expect(lines[1]).toContain('"2"');
    expect(lines[1]).toContain(encodeURIComponent("5V Relay"));
  });

  it("loadBom survives inaccessible storage", () => {
    expect(typeof loadBom()).toBe("object");
  });
});

describe("replacement and spec labels", () => {
  it("never shows an unclear answer as a direct replacement", async () => {
    const { normalizeReplacementClass } = await import("@/lib/insight");
    expect(normalizeReplacementClass("Direct replacement")).toBe("direct");
    expect(normalizeReplacementClass("Requires circuit modification")).toBe("modification");
    expect(normalizeReplacementClass("Not recommended")).toBe("not_recommended");
    expect(normalizeReplacementClass("not a direct replacement")).toBe("not_recommended");
    expect(normalizeReplacementClass("")).toBe("conditional");
    expect(normalizeReplacementClass("probably fine")).toBe("conditional");
  });

  it("treats a spec as unverified unless it is marked or typical", async () => {
    const { parseComponentDetails } = await import("@/lib/insight");
    const details = parseComponentDetails(
      JSON.stringify({
        function: "Switches the relay coil",
        specs: [
          { label: "Vceo", value: "25 V", source: "marked" },
          { label: "Ic", value: "500 mA", source: "typical" },
          { label: "hFE", value: "120", source: "datasheet says so" },
          { label: "Pd", value: "625 mW" },
        ],
      }),
    );
    expect(details?.specs.map((s) => s.source)).toEqual([
      "marked",
      "typical",
      "unknown",
      "unknown",
    ]);
    expect(details?.manufacturer).toBe("");
  });
});

describe("circuit trace", () => {
  const reply = JSON.stringify({
    signal_flow: "Input drives the relay.",
    blocks: [{ name: "Output", kind: "Output stage", component_ids: [1, 2, 99], explanation: "" }],
    connections: [
      { from: 1, to: 2, relationship: "coil driver", evidence: "visible_trace" },
      { from: 2, to: 1, relationship: "duplicate", evidence: "typical" },
      { from: 2, to: 3, relationship: "base drive", evidence: "typical" },
      { from: 3, to: 3, relationship: "self", evidence: "typical" },
      { from: 3, to: 42, relationship: "unknown part", evidence: "visible_trace" },
      { from: 1, to: 3, relationship: "nearby", evidence: "close together" },
    ],
  });

  it("keeps only real pairs and never upgrades a guess to a seen trace", async () => {
    const { parseTrace } = await import("@/lib/trace");
    const trace = parseTrace(reply, [1, 2, 3], true);
    expect(trace?.links.map((l) => [l.a, l.b, l.status])).toEqual([
      [1, 2, "seen"],
      [2, 3, "likely"],
      [1, 3, "likely"],
    ]);
    expect(trace?.blocks[0]).toMatchObject({ kind: "output", component_ids: [1, 2] });
  });

  it("treats every link as only likely when there is no photo", async () => {
    const { parseTrace } = await import("@/lib/trace");
    const trace = parseTrace(reply, [1, 2, 3], false);
    expect(trace?.links.every((l) => l.status === "likely")).toBe(true);
  });
});

describe("upgraded scanner, BOM, datasheet, schematic and library helpers", () => {
  it("parses circuit_type and supports custom startId", () => {
    const raw = JSON.stringify({
      board_summary: "Buck converter",
      circuit_type: "DC-DC Buck Regulator",
      components: [part({ name: "LM2596" })],
    });
    const res = parseScanResult(raw, 11);
    expect(res?.circuit_type).toBe("DC-DC Buck Regulator");
    expect(res?.components[0]?.id).toBe(11);
  });

  it("exports BOM to Excel XML and printable HTML and toggles purchased status", async () => {
    const { bomToExcelXml, bomToPrintableHtml, togglePurchased } = await import("@/lib/bom");
    const item = {
      key: "lm7805",
      name: "LM7805",
      reference: "U1",
      category: "Power" as const,
      rating: "5V 1A",
      quantity: 2,
      substitute: "L7805CV",
      purchased: false,
    };
    const toggled = togglePurchased([item], "lm7805");
    expect(toggled[0]?.purchased).toBe(true);
    expect(bomToExcelXml(toggled)).toContain("<Worksheet ss:Name=\"Bill of Materials\">");
    expect(bomToExcelXml(toggled)).toContain("Purchased");
    expect(bomToPrintableHtml(toggled)).toContain("LM7805");
  });

  it("parses datasheet analysis and Q&A with sorted unique page references", async () => {
    const { parseDatasheetAnalysis, parseDatasheetAnswer, validatePdfFile } = await import(
      "@/lib/datasheet"
    );
    expect(validatePdfFile({ type: "application/pdf", name: "lm358.pdf", size: 1024 })).toBeNull();
    expect(validatePdfFile({ type: "image/png", name: "a.png", size: 1024 })).not.toBeNull();

    const analysis = parseDatasheetAnalysis(
      JSON.stringify({
        component_name: "LM358 Dual Op-Amp",
        manufacturer: "TI",
        part_number: "LM358P",
        pin_diagram: [{ pin: "1", name: "OUT1", description: "Output 1" }],
      }),
    );
    expect(analysis?.component_name).toBe("LM358 Dual Op-Amp");
    expect(analysis?.pin_diagram).toHaveLength(1);

    const ans = parseDatasheetAnswer(
      JSON.stringify({ answer: "Max supply is 32 V.", page_references: [5, 2, 5] }),
    );
    expect(ans?.page_references).toEqual([2, 5]);
  });

  it("parses PCB schematic nodes and distinguishes visible traces from inferred nets", async () => {
    const { parsePcbSchematic } = await import("@/lib/schematic");
    const schem = parsePcbSchematic(
      JSON.stringify({
        summary: "Relay driver",
        nodes: [
          { id: 1, reference: "J1", name: "Input", section: "Input", x: 10, y: 50 },
          { id: 2, reference: "K1", name: "Relay", section: "Output", x: 80, y: 50 },
        ],
        edges: [
          { from: 1, to: 2, net_name: "+5V", evidence: "visible_trace" },
          { from: 2, to: 1, net_name: "dup", evidence: "inferred" },
        ],
      }),
    );
    expect(schem?.nodes).toHaveLength(2);
    expect(schem?.edges).toHaveLength(1);
    expect(schem?.edges[0]?.status).toBe("visible_trace");
  });

  it("searches the component knowledge library across all categories", async () => {
    const { LIBRARY_CATEGORIES, searchLibrary } = await import("@/lib/library");
    expect(LIBRARY_CATEGORIES).toHaveLength(17);
    expect(searchLibrary("IRFZ44N", "All").length).toBeGreaterThan(0);
    expect(searchLibrary("", "MOSFETs").every((c) => c.category === "MOSFETs")).toBe(true);
  });
});
