import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./main.js", import.meta.url), "utf8");
const start = source.indexOf("export function hasVisibleSpaceTree");
const end = source.indexOf("function stepSidebar");
const { hasVisibleSpaceTree } = await import(
  `data:text/javascript,${encodeURIComponent(source.slice(start, end))}`
);

const mainCustom = JSON.parse(await readFile(new URL("../../layouts/main-custom.json", import.meta.url), "utf8"));

assert.equal(hasVisibleSpaceTree(mainCustom), true);

const hiddenSidebar = structuredClone(mainCustom);
hiddenSidebar.children.find((c) => c.id === "sidebar").hidden = true;
assert.equal(hasVisibleSpaceTree(hiddenSidebar), false);

const noSpaceTree = structuredClone(mainCustom);
noSpaceTree.children = noSpaceTree.children.filter((c) => c.id !== "sidebar");
assert.equal(hasVisibleSpaceTree(noSpaceTree), false);

assert.equal(hasVisibleSpaceTree(null), false);

console.log("tmux prefix checks passed");
