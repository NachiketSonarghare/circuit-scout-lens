import { robuSearchUrl, shoppingLinks, type Category } from "./circuit";

export interface BomItem {
  /** Stable within one board view; names can be edited, so match on name+category too. */
  key: string;
  name: string;
  reference?: string;
  category: Category;
  rating: string;
  quantity: number;
  substitute?: string;
  purchased?: boolean;
}

const STORAGE_KEY = "circuitlens-bom-v1";

export function loadBom(): BomItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const items: BomItem[] = [];
    for (const entry of parsed) {
      const e = entry as Partial<BomItem> | null;
      if (typeof e?.name !== "string" || !e.name.trim()) continue;
      const qty = Math.round(Number(e.quantity));
      items.push({
        key: typeof e.key === "string" && e.key ? e.key : e.name,
        name: e.name,
        ...(typeof e.reference === "string" && e.reference.trim()
          ? { reference: e.reference.trim() }
          : {}),
        category: (typeof e.category === "string" ? e.category : "Passive") as Category,
        rating: typeof e.rating === "string" ? e.rating : "",
        quantity: Number.isFinite(qty) && qty > 0 ? qty : 1,
        ...(typeof e.substitute === "string" && e.substitute.trim()
          ? { substitute: e.substitute.trim() }
          : {}),
        ...(typeof e.purchased === "boolean" ? { purchased: e.purchased } : {}),
      });
    }
    return items;
  } catch {
    return [];
  }
}

export function saveBom(items: BomItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Storage may be unavailable (private mode, quota); the list just won't persist.
  }
}

export function bomKey(c: { name: string }): string {
  return c.name.trim().toLowerCase();
}

export function addToBom(items: BomItem[], item: BomItem): BomItem[] {
  const existing = items.find((i) => i.key === item.key);
  if (existing) {
    return items.map((i) =>
      i.key === item.key
        ? {
            ...i,
            quantity: i.quantity + Math.max(1, item.quantity || 1),
            ...(item.reference && !i.reference ? { reference: item.reference } : {}),
            ...(item.substitute && !i.substitute ? { substitute: item.substitute } : {}),
          }
        : i,
    );
  }
  return [...items, item];
}

export function removeFromBom(items: BomItem[], key: string): BomItem[] {
  return items.filter((i) => i.key !== key);
}

export function changeQuantity(items: BomItem[], key: string, delta: number): BomItem[] {
  return items.map((i) =>
    i.key === key ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i,
  );
}

export function togglePurchased(items: BomItem[], key: string): BomItem[] {
  return items.map((i) => (i.key === key ? { ...i, purchased: !i.purchased } : i));
}

export function totalQuantity(items: BomItem[]): number {
  return items.reduce((sum, i) => sum + i.quantity, 0);
}

export function purchasedCount(items: BomItem[]): number {
  return items.filter((i) => i.purchased).length;
}

export function bomToCsv(items: BomItem[]): string {
  const cell = (v: string) => `"${v.replaceAll('"', '""')}"`;
  const rows = items.map((i) =>
    [i.name, i.category, i.rating, String(i.quantity), robuSearchUrl(i.name)].map(cell).join(","),
  );
  return ["Part Name,Category,Rating,Quantity,Robu.in Search URL", ...rows].join("\r\n");
}

function escapeXml(v: string): string {
  return v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** Generates a SpreadsheetML (.xls) workbook compatible with Microsoft Excel and LibreOffice Calc. */
export function bomToExcelXml(items: BomItem[]): string {
  const headers = [
    "Reference",
    "Component",
    "Value / Rating",
    "Category",
    "Quantity",
    "Substitute",
    "Status",
    "Robu.in URL",
    "ElectronicsComp URL",
    "Amazon.in URL",
  ];

  const headerCells = headers
    .map((h) => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join("");

  const dataRows = items
    .map((i) => {
      const links = shoppingLinks(i.name);
      const cells = [
        { type: "String", val: i.reference ?? "" },
        { type: "String", val: i.name },
        { type: "String", val: i.rating },
        { type: "String", val: i.category },
        { type: "Number", val: String(i.quantity) },
        { type: "String", val: i.substitute ?? "" },
        { type: "String", val: i.purchased ? "Purchased" : "Pending" },
        { type: "String", val: links[0]?.url ?? "" },
        { type: "String", val: links[1]?.url ?? "" },
        { type: "String", val: links[2]?.url ?? "" },
      ];
      return `<Row>${cells
        .map((c) => `<Cell><Data ss:Type="${c.type}">${escapeXml(c.val)}</Data></Cell>`)
        .join("")}</Row>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="hdr">
      <Font ss:Bold="1" ss:Color="#0F766E"/>
      <Interior ss:Color="#F1F5F9" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="Bill of Materials">
    <Table>
      <Row>${headerCells}</Row>
      ${dataRows}
    </Table>
  </Worksheet>
</Workbook>`;
}

/** Generates a clean, print-ready HTML document for Save-as-PDF export. */
export function bomToPrintableHtml(items: BomItem[]): string {
  const esc = (s: string) =>
    s
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");

  const rows = items
    .map(
      (i) => `<tr>
        <td>${esc(i.reference ?? "—")}</td>
        <td><strong>${esc(i.name)}</strong></td>
        <td>${esc(i.rating || "—")}</td>
        <td>${esc(i.category)}</td>
        <td style="text-align:center">${i.quantity}</td>
        <td>${esc(i.substitute ?? "—")}</td>
        <td>${i.purchased ? "Purchased" : "Pending"}</td>
      </tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>CircuitLens — Bill of Materials</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 32px; }
    h1 { font-size: 20px; margin: 0 0 4px; color: #0f766e; }
    p.meta { font-size: 12px; color: #475569; margin: 0 0 20px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #f8fafc; font-weight: 600; }
    p.note { font-size: 11px; color: #64748b; margin-top: 16px; }
  </style>
</head>
<body>
  <h1>CircuitLens — Bill of Materials</h1>
  <p class="meta">${items.length} unique part(s) · ${totalQuantity(items)} piece(s) total · Generated ${new Date().toLocaleDateString()}</p>
  <table>
    <thead>
      <tr>
        <th>Reference</th>
        <th>Component</th>
        <th>Value / Rating</th>
        <th>Category</th>
        <th>Qty</th>
        <th>Substitute</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <p class="note">Note: Confirm component values and ratings against manufacturer datasheets before purchasing. Prices and live stock are checked directly on supplier sites.</p>
</body>
</html>`;
}
