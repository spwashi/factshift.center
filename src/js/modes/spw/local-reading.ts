// A local reading of what is written. No value, provenance or exchange rate
// is inferred from a node's radius, color, or distance from another node.
import { readLine } from "./open-forms.ts";
import { readNumberForm, type SlotReading } from "../../vendor/spw-reader/reader.min.js";

type Span = { start: number; end: number };
type Quantity = { written: string; value: number; unit: string; high?: number; uncertainty?: number; exact: boolean };
export type ResourceComparison = { available: Quantity; required: Quantity; context: string; scopeWord: Span; fit?: Quantity; basis?: string; period?: string; effect?: string };
export type LocalReading = {
  path: string[];
  mode: string;
  status: string;
  source: string;
  quantity?: Quantity;
  comparison?: ResourceComparison;
  comparisonNote?: string;
};

const statuses = new Set(["observed", "estimate", "target", "calculated", "claim", "interpretation", "question", "reference"]);

export function quantityOf(text: string): Quantity | undefined {
  const number = readNumberForm(text.trim());
  if (number.problem || number.value === undefined || !Number.isFinite(number.value)) return;
  const unit = number.unit ?? "";
  const scale = unit === "%" ? 100 : 1;
  return {
    written: number.text,
    value: number.value * scale,
    unit,
    ...(number.high !== undefined ? { high: number.high * scale } : {}),
    ...(number.uncertainty !== undefined ? { uncertainty: number.uncertainty * scale } : {}),
    exact: number.high === undefined && number.uncertainty === undefined && !number.ratio && unit !== "%",
  };
}

function literalOf(reading: SlotReading): Quantity | undefined {
  if (reading.slots.body && !reading.compound && reading.parts.length === 1) {
    return quantityOf(reading.slots.body.text);
  }
  return quantityOf(reading.source.slice(reading.start, reading.end));
}

function ancestryOf(reading: SlotReading, span: Span, depth = 0): SlotReading[] {
  if (depth > 32 || reading.start > span.start || reading.end < span.end) return [];
  const children = reading.compound
    ? [reading.compound.left, reading.compound.right]
    : reading.parts.map(part => part.reading);
  for (const child of children) {
    const branch = ancestryOf(child, span, depth + 1);
    if (branch.length) return [reading, ...branch];
  }
  return [reading];
}

function comparisonOf(ancestry: SlotReading[]): Pick<LocalReading, "comparison" | "comparisonNote"> {
  // Only an explicitly named scenario compares resources. Quantities from
  // adjacent bodies never participate, even when their units match.
  const scope = [...ancestry].reverse().find(item => item.slots.mode?.text === "scenario");
  if (!scope) return {};
  const named = (name: string) => scope.parts.filter(part => part.reading.word.text === name);
  const offered = named("available");
  const needed = named("required");
  if (!offered.length && !needed.length) return {};
  if (offered.length !== 1 || needed.length !== 1) return { comparisonNote: "Write one available and one required quantity in this scenario." };
  const available = literalOf(offered[0].reading);
  const required = literalOf(needed[0].reading);
  if (!available?.exact || !required?.exact || !available.unit || available.unit !== required.unit ||
      available.value < 0 || required.value <= 0) {
    return { comparisonNote: "Compare exact, nonnegative quantities with the same written unit and a positive requirement." };
  }
  const fitted = named("fit");
  const fit = fitted.length === 1 ? literalOf(fitted[0].reading) : undefined;
  if (fitted.length && (!fit || fit.unit !== "%" || fit.high !== undefined || fit.uncertainty !== undefined ||
      fit.value < 0 || fit.value > 100)) {
    return { comparisonNote: "Fit must be one percentage from 0 to 100 in this scenario." };
  }
  // The name of a score does not define its scale. Keep an authored basis,
  // period, or intended effect alongside the comparison for human inspection.
  const annotation = (name: string) => {
    const entries = named(name);
    return entries.length === 1 ? entries[0].reading.slots.body?.text : undefined;
  };
  return { comparison: { available, required, context: scope.word.text, basis: annotation("basis"),
    period: annotation("period"), effect: annotation("effect"), scopeWord: { start: scope.word.start, end: scope.word.end }, ...(fit ? { fit } : {}) } };
}

export function inspectLocalReading(line: string, span?: Span): LocalReading | undefined {
  const source = line;
  if (!source.trim()) return;
  const root = readLine(source);
  if (span && (span.start < 0 || span.end <= span.start || span.end > source.length)) return;
  const ancestry = span ? ancestryOf(root, span) : [root];
  if (!ancestry.length) return;
  const local = ancestry.at(-1)!;
  const status = [...ancestry].reverse().map(item => item.slots.mode?.text ?? "").find(mode => statuses.has(mode)) ?? "unspecified";
  return {
    path: ancestry.map(item => item.word.text).filter(Boolean),
    mode: local.slots.mode?.text ?? "",
    status,
    source: local.source.slice(local.start, local.end),
    quantity: literalOf(local),
    ...comparisonOf(ancestry),
  };
}

export function previewResource(comparison: ResourceComparison, available: number, fit = comparison.fit?.value ?? 100) {
  if (!Number.isFinite(available) || available < 0 || !Number.isFinite(fit) || fit < 0 || fit > 100) return;
  // An authored fit is the share usable under these conditions, not a market exchange rate.
  const usable = available * (fit / 100);
  const remaining = usable - comparison.required.value;
  const coverage = usable / comparison.required.value;
  if (!Number.isFinite(remaining) || !Number.isFinite(coverage)) return;
  return { remaining, coverage, sufficient: remaining >= 0 };
}

const plain = (value: number) => Number(value.toPrecision(10)).toLocaleString(undefined, { maximumFractionDigits: 10 });

/** What a comparison leaves, in a few words: "2 USD left", "2 USD short". */
export function sayRemaining(comparison: ResourceComparison, available = comparison.available.value, fit = comparison.fit?.value ?? 100): string | undefined {
  const preview = previewResource(comparison, available, fit);
  if (!preview) return;
  return `${plain(Math.abs(preview.remaining))} ${comparison.available.unit} ${preview.sufficient ? "left" : "short"}`;
}
