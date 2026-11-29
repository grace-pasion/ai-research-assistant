import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WordCount } from "./WordCount";

describe("word count", () => {
  it("counts whitespace-separated words", () => {
    const markup = renderToStaticMarkup(
      <WordCount text={"  Eligibility\ncriteria\tfor review  "} />,
    );

    expect(markup).toContain("4 words");
  });

  it("handles empty text and singular counts", () => {
    expect(renderToStaticMarkup(<WordCount text={" \n\t "} />)).toContain("0 words");
    expect(renderToStaticMarkup(<WordCount text="Protocol" />)).toContain("1 word");
  });
});
