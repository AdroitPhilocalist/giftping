import { csvCell } from "@/lib/admin/settlement-csv";

/** Preserve text while neutralising spreadsheet formulas, including leading whitespace. */
export function productCsvCell(value: string | number): string {
  if (typeof value === "string" && /^[\s]*[=+\-@]/u.test(value)) return csvCell(`'${value}`);
  return csvCell(value);
}
