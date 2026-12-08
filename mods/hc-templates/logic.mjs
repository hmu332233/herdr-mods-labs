/**
 * @typedef {{ name: string, description: string, command: string, error: string | null }} TemplateSummary
 * @typedef {{ name: string, description: string, command: string, body: string }} TemplateDoc
 */

const SAFE_SHELL_WORD = /^[A-Za-z0-9._-]+$/;
const INVALID_NAME_CHARS = /[/\\\x00-\x1f\x7f]/;

/** @param {unknown} value */
function cleanSingleLine(value) {
  return String(value ?? "").replace(/[\r\n]+/g, "").trim();
}

/** @param {string} stdout @returns {TemplateSummary[]} */
export function parseTemplatesList(stdout) {
  if (typeof stdout !== "string" || !stdout.trim()) return [];
  let parsed;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    return [];
  }
  const items = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.templates)
      ? parsed.templates
      : null;
  if (!items) return [];

  /** @type {TemplateSummary[]} */
  const out = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || typeof item.name !== "string" || !item.name) continue;
    out.push({
      name: item.name,
      description: typeof item.description === "string" ? item.description : "",
      command: typeof item.command === "string" ? item.command : "",
      error: item.error ? String(item.error) : null,
    });
  }
  out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return out;
}

/** @param {string} name @param {string} raw @returns {{ doc: TemplateDoc, parseError: string | null }} */
export function parseTemplateFile(name, raw) {
  const normalized = String(raw ?? "").replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  if (lines[0].trimEnd() !== "---") {
    return {
      doc: { name, description: "", command: "", body: normalized },
      parseError: "Missing frontmatter header (expected opening --- on line 1).",
    };
  }

  let closeIdx = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trimEnd() === "---") {
      closeIdx = i;
      break;
    }
  }
  if (closeIdx === -1) {
    return {
      doc: { name, description: "", command: "", body: normalized },
      parseError: "Unclosed frontmatter header (missing closing --- line).",
    };
  }

  let description = "";
  let command = "";
  for (let i = 1; i < closeIdx; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    if (key === "description") description = value;
    else if (key === "command") command = value;
  }

  let bodyLines = lines.slice(closeIdx + 1);
  if (bodyLines.length > 0 && bodyLines[bodyLines.length - 1] === "") {
    bodyLines = bodyLines.slice(0, -1);
  }
  if (bodyLines.length > 0 && bodyLines[0] === "") {
    bodyLines = bodyLines.slice(1);
  }

  return {
    doc: { name, description, command, body: bodyLines.join("\n") },
    parseError: null,
  };
}

/** @param {TemplateDoc} doc @returns {string} */
export function serializeTemplateFile(doc) {
  const header = ["---", `name: ${cleanSingleLine(doc.name)}`];
  const description = cleanSingleLine(doc.description);
  if (description) header.push(`description: ${description}`);
  header.push(`command: ${cleanSingleLine(doc.command)}`, "---");

  const body = String(doc.body ?? "").replace(/\r\n?/g, "\n");
  return body.length > 0 ? `${header.join("\n")}\n\n${body}\n` : `${header.join("\n")}\n`;
}

/**
 * @param {Partial<TemplateDoc>} draft
 * @param {Iterable<string>} existingNames
 * @param {string | null} [originalName]
 * @returns {{ ok: true, doc: TemplateDoc } | { ok: false, error: string }}
 */
export function validateTemplateDraft(draft, existingNames, originalName = null) {
  const name = String(draft?.name ?? "").replace(/^[ \t]+|[ \t]+$/g, "");
  if (!name) return { ok: false, error: "Template name is required." };
  if (name === "." || name === "..") return { ok: false, error: "Template name cannot be '.' or '..'." };
  if (name.startsWith(".")) return { ok: false, error: "Template name cannot start with '.'." };
  if (INVALID_NAME_CHARS.test(name)) return { ok: false, error: "Template name contains invalid characters." };

  const existing = new Set(existingNames ?? []);
  if (name !== originalName && existing.has(name)) {
    return { ok: false, error: `Template "${name}" already exists.` };
  }

  const command = cleanSingleLine(draft?.command);
  if (!command) return { ok: false, error: "Command is required." };

  return {
    ok: true,
    doc: {
      name,
      description: cleanSingleLine(draft?.description),
      command,
      body: String(draft?.body ?? "").replace(/\r\n?/g, "\n"),
    },
  };
}

/** @param {string} name @param {string} [task] @returns {string} */
export function buildRunCommand(name, task = "") {
  const safeName = SAFE_SHELL_WORD.test(name) ? name : `'${name.replace(/'/g, "'\\''")}'`;
  const trimmedTask = String(task ?? "").trim();
  if (!trimmedTask) return `hc run --bg ${safeName} ""`;
  const escaped = trimmedTask.replace(/([\\"$`])/g, "\\$1");
  return `hc run --bg ${safeName} "${escaped}"`;
}

/**
 * @param {string} templateName
 * @param {string} [task]
 * @param {{ space?: string | null, cwd?: string | null } | null} [focus]
 * @param {{ id?: string | null, folder?: string | null } | null} [activeSpace]
 */
export function buildTabNewArgs(templateName, task = "", focus = null, activeSpace = null) {
  /** @type {{ name: string, argv: string[], space?: string, folder?: string, task?: string }} */
  const args = { name: templateName, argv: [templateName] };
  const space = focus?.space ?? activeSpace?.id ?? null;
  if (space) args.space = space;
  const folder = focus?.cwd || activeSpace?.folder || null;
  if (folder) args.folder = folder;
  const trimmedTask = String(task ?? "").trim();
  if (trimmedTask) args.task = trimmedTask;
  return args;
}
