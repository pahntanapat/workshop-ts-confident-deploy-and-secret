import assert from "node:assert/strict";
import test from "node:test";
import {
  extractField,
  extractHttpsUrl,
  isFrontendPath,
  parseLinePermalink,
  validateEvidence,
} from "./check-pr-evidence.mjs";

const repository = "Sati-Co-Ltd/example";
const headSha = "a".repeat(40);
const serverUrl = "https://github.com";
const comparisonHeading = "## Requirement and before/after comparison";
const comparisonHeader = "| Requirement / feature | Before coding + test result | After coding + test result |";
const comparisonSeparator = "| --- | --- | --- |";
const validComparisonRow = "| User login | FAIL: Login rejected valid credentials https://example.com/before | PASS: Login accepts valid credentials https://example.com/after |";
const evidenceBody = [
  "- Frontend test video: https://www.loom.com/share/example",
  "- Test output / evidence: https://example.com/output",
  `- Test script permalink: https://github.com/${repository}/blob/${headSha}/src/example.test.mjs#L1`,
  `- Implementation code permalink: https://github.com/${repository}/blob/${headSha}/src/example.mjs#L1`,
  `- Feature map permalink: https://github.com/${repository}/blob/${headSha}/docs/feature-map.md#L1`,
].join("\n");

function comparisonBody(...rows) {
  return [evidenceBody, comparisonHeading, comparisonHeader, comparisonSeparator, ...rows].join("\n");
}

function validateBody(body) {
  return validateEvidence({
    body,
    changedFiles: ["src/components/Card.tsx", "docs/feature-map.md"],
    repository,
    headSha,
    serverUrl,
  });
}

test("extracts a labeled field and HTTPS link from a PR body", () => {
  assert.equal(extractField("- Test output / evidence: https://example.com/run", "Test output / evidence"), "https://example.com/run");
  assert.equal(extractHttpsUrl("[output](https://example.com/run)"), "https://example.com/run");
});

test("accepts line permalinks pinned to the current repository and PR head", () => {
  const result = parseLinePermalink(
    `https://github.com/${repository}/blob/${headSha}/src/example.test.mjs#L2-L4`,
    { repository, headSha, serverUrl },
  );
  assert.deepEqual(result, {
    filePath: "src/example.test.mjs",
    startLine: 2,
    endLine: 4,
    sha: headSha,
  });
});

test("rejects branch links and stale commit permalinks", () => {
  assert.match(
    parseLinePermalink(`https://github.com/${repository}/blob/main/src/a.test.mjs#L2`, {
      repository,
      headSha,
      serverUrl,
    }).error,
    /commit SHA/,
  );
  assert.match(
    parseLinePermalink(`https://github.com/${repository}/blob/${"b".repeat(40)}/src/a.test.mjs#L2`, {
      repository,
      headSha,
      serverUrl,
    }).error,
    /current PR head/,
  );
});

test("detects frontend files and frontend source directories", () => {
  assert.equal(isFrontendPath("src/components/Card.ts"), true);
  assert.equal(isFrontendPath("app/dashboard/page.tsx"), true);
  assert.equal(isFrontendPath("src/app/home.component.ts"), true);
  assert.equal(isFrontendPath("src/controllers/users.controller.ts"), false);
});

test("accepts common hosted recordings for frontend test evidence", () => {
  const result = validateBody(comparisonBody(validComparisonRow));
  assert.deepEqual(result.errors, []);
});

test("requires a comparison table in the named section", () => {
  for (const body of [
    evidenceBody,
    [evidenceBody, comparisonHeading, "No comparison provided."].join("\n"),
    [evidenceBody, comparisonHeader, comparisonSeparator, validComparisonRow, comparisonHeading].join("\n"),
    [evidenceBody, comparisonHeading, "## Other section", comparisonHeader, comparisonSeparator, validComparisonRow].join("\n"),
    [evidenceBody, comparisonHeading, "| Feature | Before | After |", comparisonSeparator, validComparisonRow].join("\n"),
  ]) {
    assert.notEqual(validateBody(body).errors.length, 0, body);
  }
});

test("rejects empty rows, placeholders, and commented-out comparisons", () => {
  for (const body of [
    comparisonBody(),
    comparisonBody("| | | |"),
    comparisonBody("| TODO | TODO | TODO |"),
    comparisonBody("| TODO | FAIL: Login fails https://example.com/before | PASS: Login succeeds https://example.com/after |"),
    comparisonBody("| Login | FAIL: TODO https://example.com/before | PASS: Login succeeds https://example.com/after |"),
    comparisonBody("| <!-- User login --> | <!-- FAIL: broken https://example.com/before --> | <!-- PASS: fixed https://example.com/after --> |"),
    [evidenceBody, comparisonHeading, "<!--", comparisonHeader, comparisonSeparator, validComparisonRow, "-->"].join("\n"),
  ]) {
    assert.notEqual(validateBody(body).errors.length, 0, body);
  }
});

test("accepts PASS and FAIL results, including a failing baseline", () => {
  for (const row of [
    validComparisonRow,
    "| User login | PASS: Existing login succeeds https://example.com/before | FAIL: Login regression detected https://example.com/after |",
  ]) {
    assert.deepEqual(validateBody(comparisonBody(row)).errors, [], row);
  }
});

test("accepts N/A only with a substantive reason", () => {
  assert.deepEqual(validateBody(comparisonBody(
    "| New login flow | N/A: Feature did not exist before this change | PASS: New login succeeds https://example.com/after |",
    "| Removed legacy flow | PASS: Legacy login succeeds https://example.com/before | N/A: Legacy flow was removed by this change |",
  )).errors, []);

  for (const row of [
    "| Login | N/A: | PASS: Login succeeds https://example.com/after |",
    "| Login | PASS: Login succeeds https://example.com/before | N/A: TODO |",
  ]) {
    assert.notEqual(validateBody(comparisonBody(row)).errors.length, 0, row);
  }
});

test("requires descriptions and HTTPS evidence for each PASS or FAIL result", () => {
  for (const row of [
    "| Login | FAIL: Login fails | PASS: Login succeeds https://example.com/after |",
    "| Login | FAIL: Login fails https://example.com/before | PASS: Login succeeds |",
    "| Login | FAIL: Login fails http://example.com/before | PASS: Login succeeds https://example.com/after |",
    "| Login | FAIL: https://example.com/before | PASS: Login succeeds https://example.com/after |",
    "| Login | FAIL: Login fails https://example.com/before | PASS: https://example.com/after |",
    "| Login | Login fails https://example.com/before | PASS: Login succeeds https://example.com/after |",
    "| Login | FAIL: Login fails https://example.com/before | Login succeeds https://example.com/after |",
  ]) {
    assert.notEqual(validateBody(comparisonBody(row)).errors.length, 0, row);
  }
});

test("accepts escaped pipes in comparison cells", () => {
  const row = "| Search \\| filter | FAIL: Search \\| filter was broken https://example.com/before | PASS: Search \\| filter works https://example.com/after |";
  assert.deepEqual(validateBody(comparisonBody(row)).errors, []);
});

test("requires a changed feature map and a video for frontend changes", () => {
  const result = validateEvidence({
    body: "",
    changedFiles: ["src/components/Card.tsx"],
    repository,
    headSha,
    serverUrl,
  });
  assert.ok(result.errors.some((error) => error.includes("docs/feature-map.md")));
  assert.ok(result.errors.some((error) => error.includes("Frontend test video")));
});
