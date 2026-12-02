import type { BulkAction } from "@/components/data-listing/data-listing";
import { saveFile } from "@/lib/billing";
import { FileJson, FileSpreadsheet } from "lucide-react";

/** "Export CSV" and "Export JSON" for the ticked rows of a log. The file keeps every column, including remarks. */
export function exportActions(path: string): BulkAction[] {
  const run = (format: "csv" | "json") => async (ids: string[]) => {
    await saveFile(path, { format, ids: ids.join(",") });
    return { message: `${ids.length} ${ids.length === 1 ? "row" : "rows"} saved as ${format.toUpperCase()}.` };
  };

  return [
    { key: "export-csv", label: "Export CSV", icon: FileSpreadsheet, run: run("csv") },
    { key: "export-json", label: "Export JSON", icon: FileJson, run: run("json") },
  ];
}
