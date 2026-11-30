import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./main.js", import.meta.url), "utf8");
const logic = source.slice(source.indexOf("const JIRA"), source.indexOf("export default class"));
const { links } = await import(`data:text/javascript,${encodeURIComponent(logic)}`);
const repo = "hmu332233/herdr-mods-labs";
for (const remote of ["git@github.com:hmu332233/herdr-mods-labs.git\n", "https://github.com/hmu332233/herdr-mods-labs.git", "ssh://git@github.com/hmu332233/herdr-mods-labs"])
  assert.equal(links(remote, "main").repo, repo, remote);
assert.deepEqual(links("git@github.com:hmu332233/herdr-mods-labs.git", "feature/edu-1762-summary\n"),
  { branch: "feature/edu-1762-summary", repo, issue: "EDU-1762" });
assert.equal(links("git@gitlab.com:a/b.git", "main").repo, null);
assert.equal(links("", "main").issue, null);
assert.equal(links("", "").branch, null);
console.log("repo links checks passed");
