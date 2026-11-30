import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UserAvatar } from "./UserAvatar";

describe("UserAvatar", () => {
  it("renders the profile picture when one is available", () => {
    const markup = renderToStaticMarkup(
      <UserAvatar name="Grace Pasion" profilePicture="data:image/png;base64,abc" />,
    );

    expect(markup).toContain('class="avatar"');
    expect(markup).toContain('src="data:image/png;base64,abc"');
  });

  it("falls back to the user's initial when no picture is set", () => {
    const markup = renderToStaticMarkup(<UserAvatar name="Grace Pasion" />);

    expect(markup).toContain(">G</span>");
    expect(markup).not.toContain("<img");
  });
});
