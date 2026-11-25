import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./main.js", import.meta.url), "utf8");
const logic = source.slice(source.indexOf("const rank"), source.indexOf("export default class"));
const { rows, groups } = await import(`data:text/javascript,${encodeURIComponent(logic)}`);
const spaces = [{ id: "local", machine: null }, { id: "remote", machine: "server" }];
const agent = (address, space, status, name, pinned = false) => ({ address, space, status, pinned, seq: 1, program: { name }, space_name: "프로젝트", tab_name: "main" });
const list = [agent("a", "local", "idle", "Codex"), agent("b", "remote", "blocked", "Codex"), agent("c", "local", "blocked", "Claude")];
assert.deepEqual(rows(list, spaces, "priority", "").map(a => a.address), ["c", "a"]);
assert.deepEqual(rows(list, spaces, "grouped", "CODEX").map(a => a.address), ["a"]);
assert.equal(rows(list, spaces, "grouped", "프로젝트").length, 2);
assert.deepEqual(rows(list, spaces, "grouped", "프로젝트 codex").map(a => a.address), ["a"]);
assert.equal(rows(list, spaces, "grouped", "missing").length, 0);
const grouped = groups([{ ...list[0], tab: "one" }, { ...list[2], tab: "two" }, { ...list[0], address: "d", tab: "one" }]);
assert.deepEqual(grouped[0].tabs.map(tab => tab.agents.map(a => a.address)), [["a", "d"], ["c"]]);
console.log("agent switcher checks passed");
