import type { Category } from "@/lib/circuit";

export const CATEGORY_BADGE: Record<Category, string> = {
  Active: "border-cat-active/25 bg-cat-active/10 text-cat-active",
  Passive: "border-cat-passive/25 bg-cat-passive/10 text-cat-passive",
  Power: "border-cat-power/25 bg-cat-power/10 text-cat-power",
  Connector: "border-cat-connector/25 bg-cat-connector/10 text-cat-connector",
};
