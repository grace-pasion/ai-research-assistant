export type LatexBuildDiagnostics = {
  errors: string;
  warnings: string;
};

const WARNING_LINE = /^\s*(?:(?:LaTeX(?:\s+Font)?|Package\s+\S+|Class\s+\S+|pdfTeX|LuaTeX|XeTeX|BibTeX)\s+Warning:|(?:pdfTeX|LuaTeX|XeTeX)\s+warning(?:\s+\([^)]*\))?:|Warning--|(?:Over|Under)full\s+\\[hv]box\b)/i;
const ERROR_LINE = /(?:^|[!:\s])(?:LaTeX|Package\s+\S+|Class\s+\S+|pdfTeX|LuaTeX|XeTeX|BibTeX)\s+Error:|(?:^|[!:\s])(?:Fatal error|Emergency stop|Runaway argument|Undefined control sequence|I couldn't open database file)\b/i;

export function splitLatexBuildDiagnostics(details: string): LatexBuildDiagnostics {
  const sections: Record<"errors" | "warnings", string[]> = {
    errors: [],
    warnings: [],
  };
  let currentSection: "errors" | "warnings" = "errors";

  for (const line of details.split(/\r?\n/)) {
    if (/^\s*PDF compilation failed:\s*$/i.test(line)) continue;
    if (WARNING_LINE.test(line)) {
      currentSection = "warnings";
    } else if (ERROR_LINE.test(line)) {
      currentSection = "errors";
    }
    sections[currentSection].push(line);
  }

  return {
    errors: sections.errors.join("\n").trim(),
    warnings: sections.warnings.join("\n").trim(),
  };
}
