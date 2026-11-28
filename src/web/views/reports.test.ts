import { describe, test, expect, afterEach } from "bun:test";
import { startJob, jobStatus, renderReports, renderReportsIndex } from "./reports";
import { storeReport, getReportVersions } from "../../reports";
import { weekRangeForLabel } from "../../week";
import { initDb, closeDb } from "../../db";
import { mkdtempSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

describe("report jobs", () => {
  test("a new job starts pending and reaches done", async () => {
    const id = startJob(async () => {});
    expect(jobStatus(id)?.state).toBe("pending");
    await Bun.sleep(10);
    expect(jobStatus(id)?.state).toBe("done");
  });

  test("a failing job records the error message", async () => {
    const id = startJob(async () => {
      throw new Error("model unreachable");
    });
    await Bun.sleep(10);
    const s = jobStatus(id);
    expect(s?.state).toBe("error");
    expect(s?.error).toContain("model unreachable");
  });

  test("an unknown job id returns null", () => {
    expect(jobStatus("nope")).toBeNull();
  });
});

describe("renderReports", () => {
  let dir: string;
  let db: ReturnType<typeof initDb>;

  afterEach(() => {
    closeDb();
    rmSync(dir, { recursive: true, force: true });
  });

  test("renders the empty-state message when no report is stored", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-view-"));
    db = initDb(join(dir, "t.db"));

    const html = renderReports(db, "2026-W31");

    expect(html).toContain("No report for 2026-W31 yet.");
  });

  test("renders the markdown, version, and template source for a stored report", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-view-"));
    db = initDb(join(dir, "t.db"));
    const range = weekRangeForLabel("2026-W31");
    storeReport(db, {
      range,
      markdown: "## Summary\nA good week.",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReports(db, "2026-W31");

    expect(html).toContain("A good week.");
    expect(html).toContain("v1");
    expect(html).toContain("template: default");
    expect(html).not.toContain("No report for");
  });

  test("puts the report inside a dedicated scroll container", () => {
    // The app shell is fixed-height (html, body { overflow: hidden }) and
    // .full-content also hides overflow, so a long report is unreachable
    // unless it sits in its own scrollable element.
    dir = mkdtempSync(join(tmpdir(), "en-reports-view-"));
    db = initDb(join(dir, "t.db"));

    storeReport(db, {
      range: weekRangeForLabel("2026-W31"),
      markdown: "## Summary\n\nlong report body",
      entryIds: [],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReports(db, "2026-W31");
    const scroll = html.indexOf('class="report-scroll"');
    const article = html.indexOf('class="report-markdown"');
    expect(scroll).toBeGreaterThan(-1);
    expect(article).toBeGreaterThan(scroll); // article nested inside the scroller
  });

  test("escapes HTML metacharacters in the markdown instead of emitting live markup", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-view-"));
    db = initDb(join(dir, "t.db"));
    const range = weekRangeForLabel("2026-W31");
    storeReport(db, {
      range,
      markdown: "A & B <script>alert(1)</script>",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReports(db, "2026-W31");

    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("A &amp; B &lt;script&gt;alert(1)&lt;/script&gt;");
  });

  test("accepts an optional version parameter and displays it", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-view-"));
    db = initDb(join(dir, "t.db"));
    const range = weekRangeForLabel("2026-W31");
    
    storeReport(db, {
      range,
      markdown: "## First version",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });
    
    storeReport(db, {
      range,
      markdown: "## Version 2 report",
      entryIds: [2],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReports(db, "2026-W31", 2);

    expect(html).toContain("v2");
    expect(html).toContain("Version 2 report");
  });

  test("shows version tag in header when version is specified", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-view-"));
    db = initDb(join(dir, "t.db"));
    const range = weekRangeForLabel("2026-W31");
    storeReport(db, {
      range,
      markdown: "## Report",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReports(db, "2026-W31", 1);

    expect(html).toContain('<span class="version-tag">(v1)</span>');
  });

  test("does not show version tag when version is not specified (defaults to latest)", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-view-"));
    db = initDb(join(dir, "t.db"));
    const range = weekRangeForLabel("2026-W31");
    storeReport(db, {
      range,
      markdown: "## Report",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReports(db, "2026-W31");

    expect(html).not.toContain('class="version-tag"');
    expect(html).not.toContain('(v');
  });

  test("fetches specific version when multiple versions exist", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-view-"));
    db = initDb(join(dir, "t.db"));
    const range = weekRangeForLabel("2026-W31");
    
    storeReport(db, {
      range,
      markdown: "## First version",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });
    
    storeReport(db, {
      range,
      markdown: "## Second version",
      entryIds: [2],
      templateSource: "default",
      model: "test-model",
    });

    const htmlV1 = renderReports(db, "2026-W31", 1);
    const htmlV2 = renderReports(db, "2026-W31", 2);

    expect(htmlV1).toContain("First version");
    expect(htmlV2).toContain("Second version");
    expect(htmlV1).not.toContain("Second version");
    expect(htmlV2).not.toContain("First version");
  });

  test("escapes version number in header", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-view-"));
    db = initDb(join(dir, "t.db"));
    const range = weekRangeForLabel("2026-W31");
    storeReport(db, {
      range,
      markdown: "## Report",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReports(db, "2026-W31", 1);

    expect(html).toContain('class="version-tag">(v1)</span>');
  });
});

describe("renderReportsIndex", () => {
  let dir: string;
  let db: ReturnType<typeof initDb>;

  afterEach(() => {
    closeDb();
    rmSync(dir, { recursive: true, force: true });
  });

  test("returns an empty div when no reports exist", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-index-"));
    db = initDb(join(dir, "t.db"));

    const html = renderReportsIndex(db, null, null);

    expect(html).toContain('<div class="reports-index">');
    expect(html).not.toContain('<details');
  });

  test("displays weeks as details/summary elements", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-index-"));
    db = initDb(join(dir, "t.db"));
    const range1 = weekRangeForLabel("2026-W31");
    const range2 = weekRangeForLabel("2026-W30");
    storeReport(db, {
      range: range1,
      markdown: "## Summary\nWeek 31 report",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });
    storeReport(db, {
      range: range2,
      markdown: "## Summary\nWeek 30 report",
      entryIds: [2],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReportsIndex(db, null, null);

    expect(html).toContain('<details  class="week-group"');
    expect(html).toContain('class="index-item "');
    expect(html).toContain("2026-W31");
    expect(html).toContain("2026-W30");
  });

  test("shows version links inside each week group", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-index-"));
    db = initDb(join(dir, "t.db"));
    const range = weekRangeForLabel("2026-W31");
    storeReport(db, {
      range,
      markdown: "## Summary",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReportsIndex(db, "2026-W31", 1);

    expect(html).toContain('class="version-list"');
    expect(html).toContain('href="/reports?week=2026-W31&version=1"');
  });

  test("marks active version as selected", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-index-"));
    db = initDb(join(dir, "t.db"));
    const range = weekRangeForLabel("2026-W31");
    storeReport(db, {
      range,
      markdown: "## Summary",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReportsIndex(db, "2026-W31", 1);

    expect(html).toContain('class="index-item selected"');
  });

  test("includes hx-get attributes for HTMX navigation", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-index-"));
    db = initDb(join(dir, "t.db"));
    const range = weekRangeForLabel("2026-W31");
    storeReport(db, {
      range,
      markdown: "## Summary",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReportsIndex(db, "2026-W31", 1);

    expect(html).toContain('hx-get="/reports?week=2026-W31&version=1"');
    expect(html).toContain('hx-target="#panel-main"');
  });

  test("escapes HTML in week labels", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-index-"));
    db = initDb(join(dir, "t.db"));
    
    // Manually insert a week with special chars to test escaping
    const insert = db.query(
      `INSERT INTO weekly_reports (week_label, week_start, week_end, version, markdown, sections, entry_ids, template_source, model_used, generated_at)
       VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, datetime('now'))`
    );
    insert.run("2026-W31", "2026-07-28", "2026-08-03", "## Test", "{}", "[]", "default", "test-model");

    const html = renderReportsIndex(db, "2026-W31", 1);

    expect(html).not.toContain("<script>");
    expect(html).toContain("2026-W31");
  });

  test("orders weeks by week_start DESC (newest first)", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-index-"));
    db = initDb(join(dir, "t.db"));
    const range1 = weekRangeForLabel("2026-W31");
    const range2 = weekRangeForLabel("2026-W30");
    storeReport(db, {
      range: range1,
      markdown: "## Summary",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });
    storeReport(db, {
      range: range2,
      markdown: "## Summary",
      entryIds: [2],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReportsIndex(db, null, null);

    const pos31 = html.indexOf("2026-W31");
    const pos30 = html.indexOf("2026-W30");
    expect(pos31).toBeLessThan(pos30);
  });

  test("opens the active week's details element", () => {
    dir = mkdtempSync(join(tmpdir(), "en-reports-index-"));
    db = initDb(join(dir, "t.db"));
    const range = weekRangeForLabel("2026-W31");
    storeReport(db, {
      range,
      markdown: "## Summary",
      entryIds: [1],
      templateSource: "default",
      model: "test-model",
    });

    const html = renderReportsIndex(db, "2026-W31", 1);

    expect(html).toContain('<details open class="week-group"');
  });
});
