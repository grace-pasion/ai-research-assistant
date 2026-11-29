import { describe, expect, it } from "vitest";
import { projectRoleLabel } from "./projectRoleLabel";

describe("projectRoleLabel", () => {
  it("uses readable names for every project role", () => {
    expect(projectRoleLabel("owner")).toBe("Owner");
    expect(projectRoleLabel("read")).toBe("Reader");
    expect(projectRoleLabel("comment")).toBe("Commenter");
    expect(projectRoleLabel("edit")).toBe("Editor");
  });
});
