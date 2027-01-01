import { z } from "zod";

export const CATEGORIES = ["Active", "Passive", "Power", "Connector"] as const;
export type Category = (typeof CATEGORIES)[number];
export type CategoryFilter = Category | "All";

export const CONFIDENCES = ["high", "medium", "low"] as const;
export type Confidence = (typeof CONFIDENCES)[number];

export const MAX_COMPONENTS = 10;

export interface CircuitComponent {
  id: number;
  name: string;
  /** Designator printed on the board, e.g. "R1" — absent when not visible. */
  reference?: string;
  category: Category;
  estimated_rating: string;
  confidence?: Confidence;
  confidence_pct?: number;
  /** Pin names/positions when identifiable, e.g. "E-B-C (flat side facing you)". */
  pinout?: string;
  role: string;
  polarity_or_pinout_warning: string;
  /** Numbered steps for wiring the part on a breadboard. */
  breadboard_guide?: string[];
  substitutes: string[];
  search_query: string;
  /** Percentage (0–100) from the left edge of the image. */
  x: number;
  /** Percentage (0–100) from the top edge of the image. */
  y: number;
  manual?: boolean;
}

export interface ScanResult {
  board_summary: string;
  circuit_type?: string;
  components: CircuitComponent[];
}

export function isCategory(value: unknown): value is Category {
  return typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);
}

function normalizeCategory(value: string): Category {
  const v = value.trim().toLowerCase();
  return CATEGORIES.find((c) => v.startsWith(c.toLowerCase())) ?? "Passive";
}

function clampPercent(n: number): number {
  return Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;
}

function clampPct(n: number): number {
  return Math.round(Math.min(100, Math.max(0, n)));
}

function normalizeConfidence(label: string, pct: number): Confidence | null {
  const v = label.trim().toLowerCase();
  const named = CONFIDENCES.find((c) => v === c || v.startsWith(c));
  if (named) return named;
  if (pct >= 80) return "high";
  if (pct >= 50) return "medium";
  if (pct > 0) return "low";
  return null;
}

const rawResultSchema = z.object({
  board_summary: z.string().catch(""),
  circuit_type: z.string().catch(""),
  components: z.array(z.unknown()),
});

const rawComponentSchema = z.object({
  name: z.string().trim().min(1),
  category: z.string().catch(""),
  estimated_rating: z.string().catch(""),
  confidence: z.string().catch(""),
  confidence_pct: z.coerce.number().catch(0),
  reference: z.string().catch(""),
  pinout: z.string().catch(""),
  role: z.string().catch(""),
  polarity_or_pinout_warning: z.string().catch(""),
  breadboard_guide: z.array(z.string()).catch([]),
  substitutes: z.array(z.string()).catch([]),
  search_query: z.string().catch(""),
  x: z.coerce.number(),
  y: z.coerce.number(),
});

export function extractJson(raw: string): unknown {
  const text = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end <= start) return undefined;
    try {
      return JSON.parse(text.slice(start, end + 1));
    } catch {
      return undefined;
    }
  }
}

/**
 * Turns the vision model's text reply into a clean ScanResult.
 * Returns null when the reply is not usable JSON; drops parts without a name
 * or position, keeps at most MAX_COMPONENTS, clamps coordinates to 0–100 and
 * renumbers ids from 1.
 */
export function parseScanResult(raw: string, startId = 1): ScanResult | null {
  const parsed = rawResultSchema.safeParse(extractJson(raw));
  if (!parsed.success) return null;

  const components: CircuitComponent[] = [];
  for (const item of parsed.data.components) {
    if (components.length >= MAX_COMPONENTS) break;
    const c = rawComponentSchema.safeParse(item);
    if (!c.success) continue;
    const d = c.data;
    const confidence = normalizeConfidence(d.confidence, d.confidence_pct);
    const pct = clampPct(d.confidence_pct);
    components.push({
      id: startId + components.length,
      name: d.name,
      category: normalizeCategory(d.category),
      estimated_rating: d.estimated_rating.trim() || "Not visible",
      ...(d.reference.trim() ? { reference: d.reference.trim() } : {}),
      ...(confidence ? { confidence } : {}),
      ...(confidence && pct > 0 ? { confidence_pct: pct } : {}),
      role: d.role.trim() || "No description available.",
      ...(d.pinout.trim() ? { pinout: d.pinout.trim() } : {}),
      polarity_or_pinout_warning:
        d.polarity_or_pinout_warning.trim() ||
        "Check the datasheet for pinout and polarity before wiring this part.",
      breadboard_guide: d.breadboard_guide
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6),
      substitutes: d.substitutes.map((s) => s.trim()).filter(Boolean),
      search_query: d.search_query.trim() || d.name,
      x: clampPercent(d.x),
      y: clampPercent(d.y),
    });
  }
  const circuitType = parsed.data.circuit_type.trim();
  return {
    board_summary: parsed.data.board_summary.trim(),
    ...(circuitType ? { circuit_type: circuitType } : {}),
    components,
  };
}

export interface ShoppingLink {
  store: string;
  url: string;
}

export function robuSearchUrl(searchQuery: string): string {
  return `https://robu.in/?s=${encodeURIComponent(searchQuery.trim())}&post_type=product`;
}

export function shoppingLinks(searchQuery: string): ShoppingLink[] {
  const q = encodeURIComponent(searchQuery.trim());
  return [
    { store: "Robu.in", url: robuSearchUrl(searchQuery) },
    {
      store: "ElectronicsComp",
      url: `https://www.electronicscomp.com/index.php?route=product/search&search=${q}`,
    },
    { store: "Amazon.in", url: `https://www.amazon.in/s?k=${q}` },
  ];
}

export function datasheetUrl(componentName: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(`${componentName.trim()} datasheet pdf`)}`;
}

export function makeManualComponent(input: {
  id: number;
  name: string;
  category: Category;
  rating: string;
  x: number;
  y: number;
}): CircuitComponent {
  return {
    id: input.id,
    name: input.name,
    category: input.category,
    estimated_rating: input.rating.trim() || "Not specified",
    role: "Tagged by you — there is no AI description for this part.",
    polarity_or_pinout_warning:
      "Check the datasheet for pinout and polarity before wiring this part.",
    substitutes: [],
    search_query: input.name,
    x: clampPercent(input.x),
    y: clampPercent(input.y),
    manual: true,
  };
}

export const SAMPLE_BOARD = {
  src: "/sample-relay-board.svg",
  width: 800,
  height: 500,
} as const;

export const SAMPLE_RESULT: ScanResult = {
  board_summary:
    "Single-channel 5 V relay module: an opto-isolated logic input drives an NPN transistor that switches the relay coil, letting a microcontroller control mains or high-current loads.",
  circuit_type: "Opto-Isolated 5 V Relay Driver Module",
  components: [
    {
      id: 1,
      name: "5V SPDT Relay (SRD-05VDC-SL-C)",
      reference: "K1",
      category: "Power",
      estimated_rating: "Coil 5 V DC (~70 mA) · Contacts 10 A 250 V AC / 10 A 30 V DC",
      confidence: "high",
      confidence_pct: 96,
      role: "An electrically operated switch. Energising the coil pulls the COM contact from NC over to NO, so a small 5 V signal can switch a much larger load.",
      polarity_or_pinout_warning:
        "Never drive the coil straight from a microcontroller pin — it needs about 70 mA. Keep mains wiring away from the low-voltage side and do not exceed the 10 A contact rating.",
      breadboard_guide: [
        "Place the relay so its 5 coil/header pins each sit in a separate row; the case overhangs the centre channel.",
        "Coil pin 1 → +5 V rail, coil pin 2 → collector of the driver transistor. COM and the two contact pins go to the load side, off the breadboard.",
        "Keep the flyback diode directly across the two coil pins on adjacent rows — cathode (band) to +5 V.",
      ],
      pinout:
        "5 pins: two coil pins (1, 2) plus COM, NO and NC contact pins; the contact pins are the wider-spaced trio.",
      substitutes: [
        "JQC-3FF-S-Z 5V relay",
        "HK4100F 5V relay (3 A)",
        "5V solid-state relay module",
      ],
      search_query: "SRD-05VDC-SL-C 5V relay",
      x: 38.8,
      y: 50,
    },
    {
      id: 2,
      name: "3-Pin Screw Terminal Block",
      reference: "J1",
      category: "Connector",
      estimated_rating: "5.08 mm pitch · typically 10 A, 300 V",
      confidence: "high",
      confidence_pct: 93,
      role: "Connects the switched load to the relay contacts: Normally Open (NO), Common (COM) and Normally Closed (NC).",
      polarity_or_pinout_warning:
        "Confirm which screw is NO, COM and NC from the silkscreen before wiring. Switch off and unplug mains before touching these screws.",
      breadboard_guide: [
        "Terminal blocks are usually mounted off-breadboard: bolt the load wires into NO, COM and NC, then route the COM/NO leads to the breadboard as jumpers.",
        "Never route mains-voltage wiring across a solderless breadboard — only the low-voltage control side belongs there.",
      ],
      pinout: "Screw 1 = NO, screw 2 = COM, screw 3 = NC (check the silkscreen on your module).",
      substitutes: [
        "KF301-3P terminal block",
        "Pluggable 5.08 mm terminal",
        "WAGO lever connector (off-board)",
      ],
      search_query: "KF301 3 pin screw terminal block 5.08mm",
      x: 13.1,
      y: 50,
    },
    {
      id: 3,
      name: "Flyback Diode (1N4007)",
      reference: "D1",
      category: "Passive",
      estimated_rating: "1 A, 1000 V PIV",
      confidence: "medium",
      confidence_pct: 72,
      role: "Sits across the relay coil and safely absorbs the voltage spike produced when the coil is switched off, protecting the transistor.",
      polarity_or_pinout_warning:
        "The silver band is the cathode and must face the +5 V side of the coil. Fitted backwards it shorts the supply through the transistor.",
      breadboard_guide: [
        "Span the breadboard's centre channel so the two legs can't touch: banded end (cathode) in the +5 V side of the coil's row, other leg in the transistor-collector row.",
        "Keep the loop as short as possible — the diode works only when it's directly across the coil.",
      ],
      pinout:
        "2 leads: cathode (silver band) to the +5 V side of the coil, anode to the collector side.",
      substitutes: ["1N4001–1N4006", "1N4148 (small relays only)", "1N5819 Schottky"],
      search_query: "1N4007 diode",
      x: 63.1,
      y: 24.4,
    },
    {
      id: 4,
      name: "NPN Driver Transistor (S8050)",
      reference: "Q1",
      category: "Active",
      estimated_rating: "25 V, 500 mA (TO-92)",
      confidence: "medium",
      confidence_pct: 68,
      role: "Amplifies the small input current into the ~70 mA needed to energise the relay coil.",
      polarity_or_pinout_warning:
        "TO-92 pin order differs between parts: S8050 is E-B-C, BC547 is C-B-E (flat side facing you). Check before substituting, and always keep a base resistor in series.",
      breadboard_guide: [
        "With the flat side facing you and legs down, place the three legs in three rows across the centre channel: E–B–C left to right for an S8050.",
        "Emitter → GND rail. Collector → relay coil pin 2. Base → one end of the 1 kΩ base resistor.",
        "Other end of the base resistor → the optocoupler's output transistor collector.",
      ],
      pinout:
        "TO-92, flat side facing you: E–B–C (S8050). BC547 is C–B–E — check before substituting.",
      substitutes: ["BC547", "2N2222A", "2N3904", "SS8050"],
      search_query: "S8050 NPN transistor TO-92",
      x: 62.5,
      y: 45.4,
    },
    {
      id: 5,
      name: "Optocoupler (PC817)",
      reference: "U1",
      category: "Active",
      estimated_rating: "Isolation 5 kV · LED 1.2 V, 20 mA typ.",
      confidence: "high",
      confidence_pct: 90,
      role: "Passes the control signal across using light, electrically isolating the microcontroller from the relay side.",
      polarity_or_pinout_warning:
        "The dot marks pin 1 (anode). Pins 1–2 are the input LED, pins 4–3 the output collector–emitter. Never apply voltage to the LED without a series resistor.",
      breadboard_guide: [
        "Place it across the centre channel with the dot (pin 1) toward the top-left; pins 1–2 end up on the input side, pins 4–3 on the output side.",
        "Input: control signal → series resistor → pin 1 (anode); pin 2 (cathode) → MCU GND rail. Common ground with the input side only.",
        "Output: pin 4 (collector) → base resistor → transistor base; pin 3 (emitter) → GND rail of the relay side. The two sides must share no other connection.",
      ],
      pinout: "DIP-4: pin 1 dot = anode, pin 2 = cathode, pin 4 = collector, pin 3 = emitter.",
      substitutes: ["EL817", "LTV-817", "4N35 (6-pin, different pinout)"],
      search_query: "PC817 optocoupler DIP-4",
      x: 62.5,
      y: 65,
    },
    {
      id: 6,
      name: "Base Resistor (1 kΩ)",
      reference: "R1",
      category: "Passive",
      estimated_rating: "1 kΩ ±5 %, 1/4 W (brown-black-red-gold)",
      confidence: "medium",
      confidence_pct: 60,
      role: "Limits the current flowing into the transistor base so the input stage is not overloaded.",
      polarity_or_pinout_warning:
        "Resistors have no polarity. Do not go much below about 470 Ω here or the input stage may be over-driven.",
      breadboard_guide: [
        "Resistors have no polarity — either end works. Span it across the centre channel between the optocoupler's pin 4 row and the transistor's base row.",
        "Colour bands read brown-black-red-gold = 1 kΩ ±5 %. Verify with a DMM if unsure.",
      ],
      pinout: "2 leads, no polarity — either orientation works.",
      substitutes: ["820 Ω – 2.2 kΩ, 1/4 W", "Two 2.2 kΩ in parallel"],
      search_query: "1k ohm resistor 1/4W",
      x: 75.6,
      y: 45,
    },
    {
      id: 7,
      name: "Power LED (Red)",
      reference: "LED1",
      category: "Passive",
      estimated_rating: "~2.0 V, 10–20 mA",
      confidence: "high",
      confidence_pct: 88,
      role: "Lights up whenever the module is powered from VCC.",
      polarity_or_pinout_warning:
        "The longer lead is the anode (+); the flat edge marks the cathode. Always use a series resistor of 330 Ω – 1 kΩ on 5 V.",
      breadboard_guide: [
        "Longer leg (anode) → +5 V rail through a 330 Ω–1 kΩ series resistor; shorter leg (cathode, flat edge) → GND rail.",
        "Span the centre channel if the resistor and LED rows would otherwise short.",
      ],
      pinout: "Longer lead = anode (+), flat edge on the body = cathode (−).",
      substitutes: ["Any 3 mm or 5 mm red LED", "0805 SMD red LED"],
      search_query: "5mm red LED",
      x: 75,
      y: 24,
    },
    {
      id: 8,
      name: "Status LED (Green)",
      reference: "LED2",
      category: "Passive",
      estimated_rating: "~2.2 V, 10–20 mA",
      confidence: "high",
      confidence_pct: 88,
      role: "Lights up when the input is active and the relay is energised.",
      polarity_or_pinout_warning:
        "Polarised: the longer lead is the anode (+). Reversed it simply will not light; without a series resistor it burns out.",
      breadboard_guide: [
        "Longer leg (anode) → optocoupler's output-transistor emitter row (through the LED itself); shorter leg (cathode) → GND rail.",
        "Add a 330 Ω–1 kΩ series resistor on the anode side so the status light doesn't burn out.",
      ],
      pinout: "Longer lead = anode (+), flat edge on the body = cathode (−).",
      substitutes: ["Any 3 mm or 5 mm green LED", "0805 SMD green LED"],
      search_query: "5mm green LED",
      x: 75,
      y: 66,
    },
    {
      id: 9,
      name: "3-Pin Male Header (VCC · GND · IN)",
      reference: "J2",
      category: "Connector",
      estimated_rating: "2.54 mm pitch · 5 V logic",
      confidence: "high",
      confidence_pct: 95,
      role: "Connects the module to a microcontroller: 5 V supply, ground and the control input.",
      polarity_or_pinout_warning:
        "Swapping VCC and GND can destroy the optocoupler and transistor. Many of these modules are active-LOW — the relay turns on when IN is pulled to ground.",
      breadboard_guide: [
        "Run three female-to-male jumpers from the header: VCC → breadboard +5 V rail, GND → GND rail, IN → a free row for the MCU control pin.",
        "Tie the breadboard GND rail to the MCU's GND — the control signal needs a common reference.",
      ],
      pinout:
        "Pin 1 = VCC, pin 2 = GND, pin 3 = IN (labels usually silkscreened beside the header).",
      substitutes: [
        "Jumper wires soldered directly",
        "JST-XH 3-pin connector",
        "Dupont header strip",
      ],
      search_query: "2.54mm male pin header strip",
      x: 87.5,
      y: 50,
    },
  ],
};
