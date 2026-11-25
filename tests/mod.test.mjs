import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readlink, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

test("install and uninstall only our link, preserving existing mods", async () => {
  const home = await mkdtemp(join(tmpdir(), "herdr-mod-test-"));
  const run = (...args) => spawnSync(process.execPath, ["scripts/mod.mjs", ...args], { env: { ...process.env, HERDR_APP_HOME: home }, encoding: "utf8" });
  try {
    assert.equal(run("install", "agent-switcher").status, 0);
    assert.match(await readlink(join(home, "mods", "agent-switcher")), /mods\/agent-switcher$/);
    assert.equal(run("install", "agent-switcher").status, 0);
    assert.equal(run("uninstall", "agent-switcher").status, 0);
    await mkdir(join(home, "mods", "agent-switcher"));
    assert.notEqual(run("install", "agent-switcher").status, 0);
    assert.notEqual(run("uninstall", "agent-switcher").status, 0);
    assert.notEqual(run("install", "../bad").status, 0);
  } finally { await rm(home, { recursive: true, force: true }); }
});
