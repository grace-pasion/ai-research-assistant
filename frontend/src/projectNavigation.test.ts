import { describe, expect, it } from "vitest";
import { filterProjectsByName } from "./projectNavigation";

describe("filterProjectsByName", () => {
  const projects = [
    { project_id: "one", project_name: "Climate Policy" },
    { project_id: "two", project_name: "Clinical Trials" },
  ];

  it("matches project names without case sensitivity", () => {
    expect(filterProjectsByName(projects, "CLIMATE").map((item) => item.project_id))
      .toEqual(["one"]);
  });

  it("returns all projects for a blank query and no projects for no matches", () => {
    expect(filterProjectsByName(projects, "  ")).toEqual(projects);
    expect(filterProjectsByName(projects, "ocean")).toEqual([]);
  });
});
