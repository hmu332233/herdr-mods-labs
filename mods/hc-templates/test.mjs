import assert from "node:assert/strict";
import {
  parseTemplatesList,
  parseTemplateFile,
  serializeTemplateFile,
  validateTemplateDraft,
  buildRunCommand,
  buildTabNewArgs,
} from "./logic.mjs";

assert.deepEqual(
  parseTemplatesList(JSON.stringify({
    templates: [
      { name: "zeta", description: "Last", command: "codex" },
      { name: "alpha", command: "claude --model sonnet", error: "" },
      { name: "broken", description: "Bad file", command: "", error: "missing command" },
      { bad: true },
    ],
  })),
  [
    { name: "alpha", description: "", command: "claude --model sonnet", error: null },
    { name: "broken", description: "Bad file", command: "", error: "missing command" },
    { name: "zeta", description: "Last", command: "codex", error: null },
  ]
);
assert.deepEqual(parseTemplatesList(JSON.stringify([{ name: "solo", command: "claude" }])), [
  { name: "solo", description: "", command: "claude", error: null },
]);
assert.deepEqual(parseTemplatesList(""), []);
assert.deepEqual(parseTemplatesList("not valid json"), []);
assert.deepEqual(parseTemplatesList("{}"), []);

const parsedNormal = parseTemplateFile(
  "review",
  [
    "---",
    "name: review",
    'description: "PR: check http://localhost:3000"',
    'command: claude --model sonnet --append "strict: true"',
    "---",
    "",
    "# Checklist",
    "---",
    "Run tests.",
    "",
  ].join("\n")
);
assert.equal(parsedNormal.parseError, null);
assert.deepEqual(parsedNormal.doc, {
  name: "review",
  description: '"PR: check http://localhost:3000"',
  command: 'claude --model sonnet --append "strict: true"',
  body: "# Checklist\n---\nRun tests.",
});

const parsedCrlf = parseTemplateFile("crlf", "---\r\nname: crlf\r\ncommand: claude\r\n---\r\n\r\nHello\r\n");
assert.equal(parsedCrlf.parseError, null);
assert.deepEqual(parsedCrlf.doc, { name: "crlf", description: "", command: "claude", body: "Hello" });

const missingFrontmatter = parseTemplateFile("raw", "# Just markdown\nNo header");
assert.ok(missingFrontmatter.parseError !== null);
assert.equal(missingFrontmatter.doc.body, "# Just markdown\nNo header");
assert.equal(missingFrontmatter.doc.name, "raw");

const unclosedFrontmatter = parseTemplateFile("broken", "---\nname: broken\ncommand: claude\nno closing fence");
assert.ok(unclosedFrontmatter.parseError !== null);
assert.equal(unclosedFrontmatter.doc.body, "---\nname: broken\ncommand: claude\nno closing fence");

const roundTripDoc = {
  name: "triage",
  description: 'Fix: "quoted" issues',
  command: 'claude --model opus --flag "a:b"',
  body: "Step 1\n---\nStep 2",
};
const serialized = serializeTemplateFile(roundTripDoc);
assert.equal(
  serialized,
  '---\nname: triage\ndescription: Fix: "quoted" issues\ncommand: claude --model opus --flag "a:b"\n---\n\nStep 1\n---\nStep 2\n'
);
assert.deepEqual(parseTemplateFile("triage", serialized), { doc: roundTripDoc, parseError: null });

const noDescOrBody = serializeTemplateFile({ name: "quick", description: "  ", command: "codex", body: "" });
assert.equal(noDescOrBody, "---\nname: quick\ncommand: codex\n---\n");
assert.deepEqual(parseTemplateFile("quick", noDescOrBody), {
  doc: { name: "quick", description: "", command: "codex", body: "" },
  parseError: null,
});

const strippedNewlines = serializeTemplateFile({
  name: "clean\r\nname",
  description: "line1\nline2",
  command: "claude\r\n --fast",
  body: "Body",
});
const headerLines = strippedNewlines.split("\n").slice(0, 5);
assert.deepEqual(headerLines, [
  "---",
  "name: cleanname",
  "description: line1line2",
  "command: claude --fast",
  "---",
]);

assert.deepEqual(
  validateTemplateDraft({ name: " review ", description: " PR check ", command: " claude ", body: "Hi" }, ["other"], null),
  { ok: true, doc: { name: "review", description: "PR check", command: "claude", body: "Hi" } }
);
assert.equal(validateTemplateDraft({ name: "", command: "claude" }, [], null).ok, false);
assert.equal(validateTemplateDraft({ name: "   ", command: "claude" }, [], null).ok, false);
assert.equal(validateTemplateDraft({ name: "review", command: "   " }, [], null).ok, false);
for (const badName of ["a/b", "a\\b", "a\0b", "a\nb", "a\tb", ".", "..", ".hidden"]) {
  assert.equal(validateTemplateDraft({ name: badName, command: "claude" }, [], null).ok, false, badName);
}
assert.equal(validateTemplateDraft({ name: "review", command: "claude" }, ["review"], null).ok, false);
assert.equal(validateTemplateDraft({ name: "review", command: "claude" }, ["review", "other"], "other").ok, false);
assert.equal(validateTemplateDraft({ name: "review", command: "claude" }, ["review"], "review").ok, true);
assert.equal(validateTemplateDraft({ name: "renamed", command: "claude" }, ["review"], "review").ok, true);

assert.equal(buildRunCommand("review", ""), 'hc run --bg review ""');
assert.equal(buildRunCommand("review", "   "), 'hc run --bg review ""');
assert.equal(
  buildRunCommand("review", 'Fix "bug" in $HOME using `git` and \\path'),
  'hc run --bg review "Fix \\"bug\\" in \\$HOME using \\`git\\` and \\\\path"'
);
assert.equal(buildRunCommand("my template", "hello"), `hc run --bg 'my template' "hello"`);
assert.equal(buildRunCommand("o'reilly", ""), `hc run --bg 'o'\\''reilly' ""`);

assert.deepEqual(
  buildTabNewArgs("review", "Check PR #12", { space: "sp-1", cwd: "/repo/a" }, { id: "sp-2", folder: "/repo/b" }),
  { name: "review", argv: ["review"], space: "sp-1", folder: "/repo/a", task: "Check PR #12" }
);
assert.deepEqual(
  buildTabNewArgs("review", "   ", { space: null, cwd: null }, { id: "sp-2", folder: "/repo/b" }),
  { name: "review", argv: ["review"], space: "sp-2", folder: "/repo/b" }
);
assert.deepEqual(
  buildTabNewArgs("review", "", null, null),
  { name: "review", argv: ["review"] }
);

console.log("hc templates checks passed");
