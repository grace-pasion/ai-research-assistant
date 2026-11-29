import { isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PaperSearchEmptyState } from "./App";

describe("paper search empty state", () => {
  it.each([
    ["openalex", "Crossref"],
    ["crossref", "OpenAlex"],
  ])("offers the other provider when %s returns no results", (provider, nextProvider) => {
    const markup = renderToStaticMarkup(
      <PaperSearchEmptyState
        provider={provider}
        busy={false}
        onTryOtherProvider={() => undefined}
      />,
    );

    expect(markup).toContain("Try a broader query or search with the other provider.");
    expect(markup).toContain(`Search with ${nextProvider}`);
  });

  it.each([
    ["openalex", "crossref"],
    ["crossref", "openalex"],
  ] as const)("retries the same search with %s mapped to %s", (provider, nextProvider) => {
    const onTryOtherProvider = vi.fn();
    const state = PaperSearchEmptyState({ provider, busy: false, onTryOtherProvider });
    const action = state.props.action;

    expect(isValidElement<{ onClick: () => void }>(action)).toBe(true);
    if (!isValidElement<{ onClick: () => void }>(action)) {
      throw new Error("Expected an alternate-provider button.");
    }

    action.props.onClick();
    expect(onTryOtherProvider).toHaveBeenCalledWith(nextProvider);
  });

  it("disables the alternate-provider action while a search is running", () => {
    const markup = renderToStaticMarkup(
      <PaperSearchEmptyState
        provider="openalex"
        busy
        onTryOtherProvider={() => undefined}
      />,
    );

    expect(markup).toMatch(/<button[^>]*disabled=""/);
  });
});
