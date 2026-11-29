import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProjectRoleBadge } from "./Collaboration";

describe("ProjectRoleBadge", () => {
  it.each([
    ["owner", "Owner"],
    ["read", "Reader"],
    ["comment", "Commenter"],
    ["edit", "Editor"],
  ] as const)("renders the %s role beside a collaborator name", (role, label) => {
    const markup = renderToStaticMarkup(<ProjectRoleBadge role={role} />);

    expect(markup).toContain('class="collaboration-role-badge"');
    expect(markup).toContain(`>${label}</span>`);
  });
});
