import { parseScanResult, type ScanResult } from "./circuit";

export type ScanFailureCode =
  "no_key" | "bad_key" | "rate_limited" | "blocked" | "bad_json" | "api_error" | "network";

export type ScanResponse =
  { ok: true; result: ScanResult } | { ok: false; code: ScanFailureCode; message: string };

const DEFAULT_MODEL = "gemini-flash-latest";

const PROMPT = `You are an electronics lab assistant helping B.Tech Electrical & Electronics Engineering students.
Look at this photo of a circuit, PCB or motherboard and identify up to 10 clearly visible, recognisable components.
Ignore microscopic SMD resistors and capacitors that cannot be identified visually. If the photo does not show electronics, return an empty components array.

Return ONLY valid JSON (no markdown, no commentary) matching exactly this shape:
{
  "board_summary": "short description of the PCB/circuit",
  "components": [
    {
      "id": 1,
      "name": "Component name (e.g. Electrolytic Capacitor, 5V Relay, CPU Socket)",
      "reference": "Designator printed on the board next to the part (e.g. R1, C2, Q1, D3). Empty string if not visible.",
      "category": "Active | Passive | Power | Connector",
      "estimated_rating": "Visible marking or typical rating (mark uncertain values clearly, e.g. 'approx.' or 'typical')",
      "confidence": "high | medium | low",
      "confidence_pct": 0-100,
      "role": "1-2 sentence plain-English explanation of what it does",
      "pinout": "Pin configuration when identifiable (e.g. 'E-B-C, flat side facing you' or 'pin 1 dot = anode'). Empty string when not identifiable.",
      "polarity_or_pinout_warning": "Specific wiring/polarity/ESD caution to avoid damaging the part",
      "breadboard_guide": ["Step 1: how to place this part on a breadboard (which rails/rows, orientation)", "Step 2: where each pin/lead goes (power rail, ground rail, or a specific MCU pin)", "Step 3: any series component, jumper or value to use"],
      "substitutes": ["Common lab substitute 1", "Substitute 2"],
      "search_query": "Best search term to buy this part online in India",
      "x": 42.5,
      "y": 58.0
    }
  ]
}
"category" must be exactly one of: Active, Passive, Power, Connector.
Never invent component identities, electrical values, pin configurations or connections: if a marking is not legible, say so in "estimated_rating" and lower "confidence". Distinguish confirmed visible markings from estimates.
"confidence" is how sure you are of the part's identity and rating: "high" when the marking is legible, "medium" when you recognised the part type but the rating is inferred, "low" when the identification is a guess.
"confidence_pct" is the same certainty as a number (0-100).
"breadboard_guide" has 2-4 short steps for wiring this exact part on a solderless breadboard: which rails or rows to use, the part's orientation, and where each important pin goes. Omit it for parts that do not go on a breadboard (e.g. CPU sockets, screw terminals).
"x" and "y" are the centre of the component as percentages (0-100) of the image width and height, measured from the top-left corner.`;

function fail(code: ScanFailureCode, message: string): ScanResponse {
  return { ok: false, code, message };
}

interface GeminiReply {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  promptFeedback?: { blockReason?: string };
}

export type GeminiText =
  { ok: true; text: string } | { ok: false; code: ScanFailureCode; message: string };

/**
 * The one place that reads GEMINI_API_KEY and talks to Gemini: sends a prompt,
 * with the board photo when there is one, and returns the model's raw text reply.
 */
export async function askGemini(
  image: { imageBase64: string; mimeType: string } | null,
  prompt: string,
  temperature = 0.2,
): Promise<GeminiText> {
  const apiKey = process.env["GEMINI_API_KEY"];
  if (!apiKey) {
    return {
      ok: false,
      code: "no_key",
      message:
        "A Gemini API key hasn't been added, so photos can't be analysed yet. You can still explore the sample board or tag parts yourself.",
    };
  }
  const model = process.env["GEMINI_MODEL"] || DEFAULT_MODEL;
  const failed = (code: ScanFailureCode, message: string): GeminiText => ({
    ok: false,
    code,
    message,
  });

  let res: Response;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        // Gemini can hang for minutes when overloaded; give up so the user can retry.
        signal: AbortSignal.timeout(45_000),
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                ...(image
                  ? [{ inlineData: { mimeType: image.mimeType, data: image.imageBase64 } }]
                  : []),
                { text: prompt },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json", temperature },
        }),
      },
    );
  } catch (err) {
    console.error("Gemini request failed", err);
    if (err instanceof Error && err.name === "TimeoutError") {
      return failed(
        "rate_limited",
        "The AI service is taking too long to answer right now. Wait a minute and try again.",
      );
    }
    return failed("network", "Couldn't reach the AI service. Check your connection and try again.");
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("Gemini error", res.status, detail.slice(0, 500));
    if (res.status === 429 || res.status === 503) {
      return failed(
        "rate_limited",
        "The AI service is busy or over its quota. Wait a minute and try again.",
      );
    }
    if (res.status === 401 || res.status === 403 || /API key not valid/i.test(detail)) {
      return failed(
        "bad_key",
        "The Gemini API key was rejected. Check that the key is correct and active.",
      );
    }
    return failed("api_error", "The AI service returned an error. Please try again.");
  }

  let reply: GeminiReply;
  try {
    reply = (await res.json()) as GeminiReply;
  } catch {
    return failed("bad_json", "The AI reply couldn't be read. Please try again.");
  }

  if (reply.promptFeedback?.blockReason) {
    return failed("blocked", "The AI declined to analyse this photo. Try a different picture.");
  }

  const text = (reply.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
  if (!text) return failed("api_error", "The AI returned an empty reply. Please try again.");
  return { ok: true, text };
}

export async function analyzeBoard(input: {
  imageBase64: string;
  mimeType: string;
}): Promise<ScanResponse> {
  const reply = await askGemini(input, PROMPT);
  if (!reply.ok) return reply;
  const result = parseScanResult(reply.text);
  if (!result) {
    console.error("Gemini returned unparseable JSON", reply.text.slice(0, 500));
    return fail(
      "bad_json",
      "The AI reply wasn't in the expected format. Scanning again usually fixes this.",
    );
  }
  return { ok: true, result };
}
