const config = require("../release.config.js");
const [pluginPath, settings] = config.plugins[0];
const plugin = require(`../${pluginPath}`);

function commit(subject, short = "abc1234") {
  return { subject, message: subject, commit: { short } };
}

describe("KOJ release configuration", () => {
  it.each([
    ["major", [":bug: Fix", "💥 Break", "✨ Add"]],
    ["major", [":collision: Break"]],
    ["minor", [":sparkles: Add", "🐛 Fix"]],
    ["patch", [":recycle: Refactor"]],
    ["patch", [":package: Update"]],
    ["patch", ["👽 Adapt"]],
    [undefined, [":arrow_up: Bump", "feat: No emoji", ":boom: Skip [skip release]"]],
  ])("selects %s for %j", (type, subjects) => {
    expect(plugin.analyzeCommits(settings, { commits: subjects.map((s) => commit(s)) })).toBe(type);
  });

  it("renders KOJ sections, oldest first, with issue, commit and comparison links", () => {
    const notes = plugin.generateNotes(settings, {
      options: { repositoryUrl: "git+https://github.com/example/monitor.git" },
      lastRelease: { gitTag: "v1.0.0" },
      nextRelease: { gitTag: "v2.0.0", version: "2.0.0" },
      commits: [
        commit(":boom: Change API"),
        commit("🐛 Second fix other/repo#42"),
        commit(":bug: First fix #2", "1234567"),
        commit("🚧 Draft #2"),
        commit("🚧 Separate wip#2"),
        commit("✨ Hidden [release skip]"),
      ],
    });
    expect(notes).toContain("## v2.0.0");
    expect(notes).toContain("https://github.com/example/monitor/compare/v1.0.0...v2.0.0");
    expect(notes).toContain("### 💥 Breaking changes");
    expect(notes).toMatch(/### 🐛 Bug fixes[\s\S]*First fix[\s\S]*Draft[\s\S]*Second fix/);
    expect(notes).toContain("https://github.com/example/monitor/commit/1234567");
    expect(notes).toContain("https://github.com/example/monitor/issues/2");
    expect(notes).toContain("https://github.com/other/repo/issues/42");
    expect(notes).not.toMatch(/Separate|Hidden/);
  });
});
