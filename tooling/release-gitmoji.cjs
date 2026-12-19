const emojiRegex = require("emoji-regex");
const parseUrl = require("git-url-parse");
const Handlebars = require("handlebars");
const issueRegex = require("issue-regex");
const { emoji, emojify } = require("node-emoji");

function parseSubject({ subject = "" }) {
  const text = emojify(subject.trim());
  const match = emojiRegex().exec(text);
  if (match?.index === 0) return { icon: match[0], subject: text.slice(match[0].length) };
}

function includeCommit({ message }) {
  return !/\[(skip\s+release|release\s+skip)\]/i.test(message);
}

exports.analyzeCommits = ({ releaseRules }, { commits }) => {
  const icons = new Set(commits.filter(includeCommit).map((commit) => parseSubject(commit)?.icon));
  return ["major", "minor", "patch"].find((type) =>
    releaseRules[type].include.some((code) => icons.has(emojify(code))),
  );
};

function issueLinks(message, { owner, repo }, { baseUrl, template }) {
  const refs = message.replace(/wip(#\d+)/g, "$1").match(issueRegex()) || [];
  return refs.map((text) => {
    const [project, ref] = text.split("#");
    const [org = owner, name = repo] = project ? project.split("/") : [];
    const link = template
      .replace("{baseUrl}", baseUrl)
      .replace("{owner}", org)
      .replace("{repo}", name)
      .replace("{ref}", ref);
    return { text, link };
  });
}

function groupCommits(commits, project, issueResolution) {
  const groups = new Map();
  const tasks = new Map();
  // Git lists newest first. Attach earlier work in progress to the final commit for its issue.
  for (const commit of commits.filter(includeCommit)) {
    const parsed = parseSubject(commit);
    if (!parsed) continue;
    const message = commit.message || "";
    const issues = issueLinks(message, project, issueResolution);
    const entry = { ...commit, ...project, subject: parsed.subject, issues, wip: [] };
    // Explicit wip markers and ordinary issue references have separate task keys.
    const task =
      message.match(/(?:^|\s)wip#[\w-]+(?:$|\s)/)?.[0] ||
      (issues.length === 1 && issues[0].text.startsWith("#") && issues[0].text);
    if (task) {
      if (parsed.icon === emoji.construction) tasks.get(task)?.wip.push(entry);
      else if (!tasks.has(task)) tasks.set(task, entry);
    }
    if (!groups.has(parsed.icon)) groups.set(parsed.icon, []);
    groups.get(parsed.icon).push(entry);
  }
  for (const group of groups.values()) group.reverse();
  // KOJ templates use shortcode names, including aliases such as "boom" for "collision".
  return Object.fromEntries(
    Object.entries(emoji)
      .filter(([, icon]) => groups.has(icon))
      .map(([key, icon]) => [key, groups.get(icon)]),
  );
}

exports.generateNotes = ({ releaseNotes }, { options, commits, lastRelease, nextRelease }) => {
  const { owner, name: repo, source } = parseUrl(options.repositoryUrl);
  const from = lastRelease.gitTag || lastRelease.gitHead;
  const to = nextRelease.gitTag || nextRelease.gitHead;
  const compareUrl =
    source === "github.com" && from && to
      ? `https://github.com/${owner}/${repo}/compare/${from}...${to}`
      : "";
  const render = Handlebars.compile(releaseNotes.template);
  return render(
    {
      owner,
      repo,
      source,
      lastRelease,
      nextRelease,
      compareUrl,
      commits: groupCommits(commits, { owner, repo }, releaseNotes.issueResolution),
    },
    { helpers: releaseNotes.helpers, partials: releaseNotes.partials },
  ).replace(/\n{3,}/g, "\n\n");
};
