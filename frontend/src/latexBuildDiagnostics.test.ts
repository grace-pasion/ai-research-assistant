import { describe, expect, it } from "vitest";
import { splitLatexBuildDiagnostics } from "./latexBuildDiagnostics";

describe("LaTeX build diagnostics", () => {
  it("separates warning blocks from errors while preserving their continuation lines", () => {
    expect(splitLatexBuildDiagnostics(
      "PDF compilation failed:\n"
      + "LaTeX Warning: Citation `missing' undefined on input line 4.\n"
      + "Rerun to get cross-references right.\n"
      + "main.tex:8: Undefined control sequence.\n"
      + "! Undefined control sequence.\n"
      + "l.8 \\badcommand",
    )).toEqual({
      warnings: "LaTeX Warning: Citation `missing' undefined on input line 4.\n"
        + "Rerun to get cross-references right.",
      errors: "main.tex:8: Undefined control sequence.\n"
        + "! Undefined control sequence.\n"
        + "l.8 \\badcommand",
    });
  });

  it("recognizes TeX box warnings and BibTeX warnings", () => {
    expect(splitLatexBuildDiagnostics(
      "Warning--I didn't find a database entry for `missing'\n"
      + "Overfull \\hbox (2.0pt too wide) in paragraph at lines 4--5\n"
      + "LaTeX Font Warning: Font shape `OT1/cmss/m/n' undefined.\n"
      + "pdfTeX warning (ext4): destination with the same identifier",
    )).toEqual({
      errors: "",
      warnings: "Warning--I didn't find a database entry for `missing'\n"
        + "Overfull \\hbox (2.0pt too wide) in paragraph at lines 4--5\n"
        + "LaTeX Font Warning: Font shape `OT1/cmss/m/n' undefined.\n"
        + "pdfTeX warning (ext4): destination with the same identifier",
    });
  });

  it("keeps unclassified compiler output with errors and handles plain API errors", () => {
    expect(splitLatexBuildDiagnostics(
      "PDF compilation failed:\nMissing BibTeX entries for citation keys: absent (main.tex:3)",
    )).toEqual({
      errors: "Missing BibTeX entries for citation keys: absent (main.tex:3)",
      warnings: "",
    });
  });
});
