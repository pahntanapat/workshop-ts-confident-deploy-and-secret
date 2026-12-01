import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL, URL } from "node:url";

const FIELD_NAMES = {
  testOutput: "Test output / evidence",
  testScript: "Test script permalink",
  implementation: "Implementation code permalink",
  featureMap: "Feature map permalink",
  frontendVideo: "Frontend test video",
};

const FRONTEND_EXTENSION = /\.(?:astro|css|html?|jsx|less|sass|scss|svelte|tsx|vue)$/i;
const FRONTEND_SEGMENT = /(^|\/)(?:app|client|components|front[-_]end|frontend|pages|public|screens|ui|views|web)(\/|$)/i;
const FRONTEND_VIDEO_URL =
  /^https:\/\/(?:(?:www\.)?(?:loom\.com|youtu\.be|youtube\.com|vimeo\.com)\/|github\.com\/user-attachments\/assets\/|github\.com\/[^/]+\/[^/]+\/assets\/|private-user-images\.githubusercontent\.com\/|[\w.-]+\/[^\s?#]+\.(?:gif|mov|mp4|webm)(?:[?#].*)?$)/i;

const COMPARISON_SECTION = "Requirement and before/after comparison";
const COMPARISON_HEADERS = [
  "Requirement / feature",
  "Before coding + test result",
  "After coding + test result",
];

function comparisonLines(body) {
  const lines = body.replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\r\n]/g, "")).split(/\r?\n/);
  let fence = null;
  return lines.map((line) => {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length &&
          new RegExp(`^ {0,3}${fence[0]}{${fence.length},}\\s*$`).test(line)) {
        fence = null;
      }
      return "";
    }
    if (marker) {
      fence = marker[1];
      return "";
    }
    return /^(?: {4}|\t)/.test(line) ? "" : line;
  });
}

function tableCells(line) {
  let text = line.trim();
  if (text.startsWith("|")) text = text.slice(1);
  const cells = [];
  let cell = "";
  let backslashes = 0;
  for (const char of text) {
    if (char === "|" && backslashes % 2 === 0) {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += char;
    }
    backslashes = char === "\\" ? backslashes + 1 : 0;
  }
  cells.push(cell.trim());
  if (text.endsWith("|") && backslashes === 0 && cells[cells.length - 1] === "") cells.pop();
  return cells;
}

function meaningfulText(value) {
  const text = value
    .replace(/https:\/\/[^\s<>)\]]+/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\b(?:todo|tbd|placeholder|pending|none|nil|unknown|example|sample|insert|replace|here|link|evidence|url)\b/gi, " ")
    .replace(/\bn\s*\/\s*a\b/gi, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  return /^(?:(?:add|enter|describe|provide|your|the|a|an)\s+)*(?:requirement|feature|description|details|result|reason|test result|not applicable)s?$/i.test(text)
    ? ""
    : text;
}

function isEmptyComparisonRow(cells) {
  return cells.every((cell) => {
    const content = cell.replace(/^\s*(?:PASS|FAIL|N\/A)\s*:/i, "");
    return !extractHttpsUrl(content) && !meaningfulText(content);
  });
}

function validComparisonUrl(value) {
  const rawUrl = extractHttpsUrl(value);
  if (!rawUrl) return false;
  try {
    const url = new URL(rawUrl);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function validateComparison(body, errors) {
  const lines = comparisonLines(body);
  const sectionStart = lines.findIndex((line) => {
    const heading = line.match(/^ {0,3}##\s+(.+?)\s*#*\s*$/);
    return heading && heading[1] === COMPARISON_SECTION;
  });
  if (sectionStart < 0) {
    errors.push(`Add the required "## ${COMPARISON_SECTION}" section`);
    return;
  }

  let sectionEnd = sectionStart + 1;
  while (sectionEnd < lines.length) {
    if (/^ {0,3}#{1,2}(?:\s|$)/.test(lines[sectionEnd]) ||
        (lines[sectionEnd].trim() && sectionEnd + 1 < lines.length &&
          /^ {0,3}(?:=+|-+)\s*$/.test(lines[sectionEnd + 1]))) break;
    sectionEnd++;
  }
  let foundTable = false;
  let substantiveRows = 0;
  for (let i = sectionStart + 1; i + 1 < sectionEnd; i++) {
    const headers = tableCells(lines[i]);
    const separator = tableCells(lines[i + 1]);
    if (headers.length !== 3 || !headers.every((header, index) => header === COMPARISON_HEADERS[index]) ||
        separator.length !== 3 || !separator.every((cell) => /^:?-+:?$/.test(cell))) continue;

    foundTable = true;
    i += 2;
    while (i < sectionEnd && lines[i].trim() &&
           !/^ {0,3}(?:#{1,6}(?:\s|$)|>|[-+*]\s|\d+[.)]\s)/.test(lines[i])) {
      const cells = tableCells(lines[i]);
      if (isEmptyComparisonRow(cells)) {
        i++;
        continue;
      }
      substantiveRows++;
      const row = `Comparison table row at line ${i + 1}`;
      if (cells.length !== 3) {
        errors.push(`${row}: expected exactly three cells`);
        i++;
        continue;
      }
      if (!meaningfulText(cells[0])) {
        errors.push(`${row}: requirement / feature must be meaningful and not a placeholder`);
      }
      for (let column = 1; column < 3; column++) {
        const label = `${row}, ${COMPARISON_HEADERS[column]}`;
        const result = cells[column].match(/^\s*(PASS|FAIL|N\/A):\s*(.*)$/);
        if (!result) {
          errors.push(`${label}: start with PASS:, FAIL:, or N/A:`);
        } else if (result[1].toUpperCase() === "N/A") {
          const reason = meaningfulText(result[2]);
          if (reason.split(/\s+/).filter(Boolean).length < 2 || /^not applicable$/i.test(reason)) {
            errors.push(`${label}: N/A requires a substantive explicit reason`);
          }
        } else {
          if (!meaningfulText(result[2])) errors.push(`${label}: provide a meaningful result description`);
          if (!validComparisonUrl(result[2])) errors.push(`${label}: provide a valid HTTPS evidence URL`);
        }
      }
      i++;
    }
    i--;
  }
  if (!foundTable) {
    errors.push(`${COMPARISON_SECTION}: add a Markdown table with exactly these headers: ${COMPARISON_HEADERS.join(" | ")}`);
  } else if (!substantiveRows) {
    errors.push(`${COMPARISON_SECTION}: add at least one substantive comparison row`);
  }
}

export function extractField(body, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const line = body
    .split(/\r?\n/)
    .find((candidate) => new RegExp(`^\\s*(?:[-*]\\s*)?${escaped}\\s*:`, "i").test(candidate));
  if (!line) return "";
  return line.replace(new RegExp(`^\\s*(?:[-*]\\s*)?${escaped}\\s*:\\s*`, "i"), "").trim();
}

export function extractHttpsUrl(value) {
  const match = value.match(/https:\/\/[^\s<>)\]]+/i);
  return match?.[0].replace(/[.,;]+$/, "") ?? "";
}

export function parseLinePermalink(value, { repository, headSha, serverUrl }) {
  const rawUrl = extractHttpsUrl(value);
  if (!rawUrl) return { error: "must contain an HTTPS GitHub line permalink" };

  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return { error: "is not a valid URL" };
  }

  const expectedHost = new URL(serverUrl).host;
  if (url.protocol !== "https:" || url.host !== expectedHost) {
    return { error: `must use HTTPS on ${expectedHost}` };
  }

  const match = url.pathname.match(/^\/([^/]+)\/([^/]+)\/blob\/([0-9a-f]{40})\/(.+)$/i);
  if (!match) return { error: "must link to a file at a commit SHA" };

  const actualRepository = `${match[1]}/${match[2]}`.toLowerCase();
  if (actualRepository !== repository.toLowerCase()) {
    return { error: `must point to ${repository}` };
  }

  const sha = match[3].toLowerCase();
  if (sha !== headSha.toLowerCase()) {
    return { error: "must use the current PR head commit SHA" };
  }

  let filePath;
  try {
    filePath = decodeURIComponent(match[4]);
  } catch {
    return { error: "contains an invalid encoded file path" };
  }
  if (filePath.split("/").some((part) => part === "." || part === "..")) {
    return { error: "must not contain relative path segments" };
  }

  const anchor = url.hash.match(/^#L([1-9]\d*)(?:-L([1-9]\d*))?$/);
  if (!anchor) return { error: "must include a line anchor such as #L12 or #L12-L18" };

  const startLine = Number(anchor[1]);
  const endLine = Number(anchor[2] ?? anchor[1]);
  if (endLine < startLine) return { error: "has a line range that ends before it starts" };

  return { filePath, startLine, endLine, sha };
}

export function isFrontendPath(filePath) {
  return FRONTEND_EXTENSION.test(filePath) || FRONTEND_SEGMENT.test(filePath);
}

export function validateEvidence({ body, changedFiles, repository, headSha, serverUrl }) {
  const errors = [];
  validateComparison(body, errors);
  const fields = Object.fromEntries(
    Object.entries(FIELD_NAMES).map(([key, label]) => [key, extractField(body, label)]),
  );
  const urls = Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, extractHttpsUrl(value)]),
  );

  if (!urls.testOutput) errors.push(`${FIELD_NAMES.testOutput}: add an HTTPS link to the test output`);
  if (!urls.testScript) errors.push(`${FIELD_NAMES.testScript}: add a GitHub line permalink`);
  if (!urls.implementation) errors.push(`${FIELD_NAMES.implementation}: add a GitHub line permalink`);
  if (!urls.featureMap) errors.push(`${FIELD_NAMES.featureMap}: add a GitHub line permalink`);

  const parsed = {};
  for (const key of ["testScript", "implementation", "featureMap"]) {
    if (!urls[key]) continue;
    parsed[key] = parseLinePermalink(fields[key], { repository, headSha, serverUrl });
    if (parsed[key].error) errors.push(`${FIELD_NAMES[key]}: ${parsed[key].error}`);
  }

  if (parsed.testScript && !parsed.testScript.error && !/\.test\.[^/]+$/i.test(parsed.testScript.filePath)) {
    errors.push(`${FIELD_NAMES.testScript}: link to a test file whose name ends in .test.<extension>`);
  }

  const featureMapPath = "docs/feature-map.md";
  if (!changedFiles.some((filePath) => filePath.toLowerCase() === featureMapPath)) {
    errors.push(`The PR must update ${featureMapPath}`);
  }
  if (
    parsed.featureMap &&
    !parsed.featureMap.error &&
    parsed.featureMap.filePath.toLowerCase() !== featureMapPath
  ) {
    errors.push(`${FIELD_NAMES.featureMap}: link to ${featureMapPath}`);
  }

  if (changedFiles.some(isFrontendPath)) {
    if (!urls.frontendVideo) {
      errors.push(`${FIELD_NAMES.frontendVideo}: add a captured frontend test video link`);
    } else if (!FRONTEND_VIDEO_URL.test(urls.frontendVideo)) {
      errors.push(`${FIELD_NAMES.frontendVideo}: link to a video or GitHub user-attachment URL`);
    }
  }

  return { errors, parsed };
}

function readHeadFile(headSha, filePath) {
  return execFileSync("git", ["show", `${headSha}:${filePath}`], { encoding: "utf8" });
}

function main() {
  const eventText = readFileSync(process.env.GITHUB_EVENT_PATH, "utf8").replace(/^\uFEFF/, "");
  const event = JSON.parse(eventText);
  const pullRequest = event.pull_request;
  if (!pullRequest) throw new Error("This check must run for a pull_request event.");

  const repository = process.env.GITHUB_REPOSITORY;
  const serverUrl = process.env.GITHUB_SERVER_URL || "https://github.com";
  const headSha = pullRequest.head.sha;
  const changedFiles = execFileSync(
    "git",
    ["diff", "--name-only", `${pullRequest.base.sha}...${headSha}`],
    { encoding: "utf8" },
  )
    .split(/\r?\n/)
    .filter(Boolean);

  const { errors, parsed } = validateEvidence({
    body: pullRequest.body || "",
    changedFiles,
    repository,
    headSha,
    serverUrl,
  });

  for (const key of ["testScript", "implementation", "featureMap"]) {
    const permalink = parsed[key];
    if (!permalink || permalink.error) continue;
    try {
      const content = readHeadFile(headSha, permalink.filePath);
      const lineCount = content.split(/\r?\n/).length;
      if (permalink.endLine > lineCount) {
        errors.push(
          `${FIELD_NAMES[key]}: line ${permalink.endLine} is past the end of ${permalink.filePath}`,
        );
      }
    } catch {
      errors.push(`${FIELD_NAMES[key]}: ${permalink.filePath} does not exist at the PR head`);
    }
  }

  if (errors.length > 0) {
    console.error("PR evidence check failed:");
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
    return;
  }

  console.log("PR evidence links are valid, the feature map changed, and frontend video requirements passed.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
