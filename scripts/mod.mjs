import { lstat, mkdir, readlink, realpath, symlink, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [action, name, ...extra] = process.argv.slice(2);
if (!(["install", "uninstall"].includes(action) && name && /^[a-z0-9][a-z0-9_-]*$/.test(name) && !extra.length)) {
  console.error("Usage: node scripts/mod.mjs <install|uninstall> <mod-name>");
  process.exit(1);
}
const source = join(root, "mods", name);
const target = join(process.env.HERDR_APP_HOME || join(homedir(), ".config", "herdr-app"), "mods", name);
try {
  if (action === "install") {
    await realpath(join(source, "mod.json"));
    await mkdir(dirname(target), { recursive: true });
    try {
      await symlink(source, target, "dir");
      console.log(`Linked ${target} -> ${source}`);
    } catch (error) {
      if (error.code !== "EEXIST" || !(await lstat(target)).isSymbolicLink() || resolve(dirname(target), await readlink(target)) !== source) throw error;
      console.log(`Already linked: ${target}`);
    }
  } else {
    const stat = await lstat(target);
    if (!stat.isSymbolicLink() || resolve(dirname(target), await readlink(target)) !== source) throw new Error(`Refusing to remove a different mod: ${target}`);
    await unlink(target);
    console.log(`Removed link: ${target}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
