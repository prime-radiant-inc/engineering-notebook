# Reports History Pane Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a left navigation pane to the Reports tab to allow users to browse weekly reports and their historical versions.

**Architecture:** Introduce a `TwoPanelContent` layout in the view engine, add version-aware data retrieval functions in the reports logic, and implement an HTMX-driven index and report view.

**Tech Stack:** TypeScript, Bun/SQLite, HTMX.

## Global Constraints
- Reports tab has a sidebar on the left.
- Sidebar shows weeks and their versions.
- Clicking a week loads the latest version.
- Clicking a version loads that specific historical report.
- Markdown is rendered correctly.
- Layout is responsive and does not waste screen real estate.

---

### Task 1: Layout Engine Update

**Files:**
- Modify: `src/web/views/layout.ts`

**Interfaces:**
- Produces: `TwoPanelContent` type and `renderLayout` support for it.

- [ ] **Step 1: Define `TwoPanelContent` type**
  Add to `layout.ts`:
  ```typescript
  type TwoPanelContent = {
    activeTab: "reports";
    panelIndex: string;
    panelMain: string;
  };
  ```
  Update `LayoutContent` union to include `TwoPanelContent`.

- [ ] **Step 2: Update `renderLayout` to handle `TwoPanelContent`**
  In `renderLayout`, add logic to detect `TwoPanelContent` and render the two-pane structure:
  ```typescript
  } else if (isTwoPanel(content)) {
    bodyHtml = `
      <div class="panels">
        <div class="panel panel-index" id="panel-index">${content.panelIndex}</div>
        <div class="panel panel-main" id="panel-main">${content.panelMain}</div>
      </div>`;
  }
  ```
  (Implement `isTwoPanel` helper similarly to `isThreePanel`).

- [ ] **Step 3: Add `.panel-main` CSS**
  Add to the `<style>` block in `renderLayout`:
  ```css
  .panel-main {
    flex: 1;
    padding: 20px 24px;
    position: relative;
    overflow-y: auto;
  }
  ```

- [ ] **Step 4: Commit**
  ```bash
  git add src/web/views/layout.ts
  git commit -m "feat(layout): add TwoPanelContent for reports"
  ```

### Task 2: Data Layer Extensions

**Files:**
- Modify: `src/reports.ts`
- Test: `src/reports.test.ts` (create if needed)

**Interfaces:**
- Produces: `getReportVersions(db): { weekLabel: string; versions: number[] }[]`
- Produces: `getReport(db, weekLabel, version?): StoredReport | null`

- [ ] **Step 1: Implement `getReportVersions`**
  Add to `src/reports.ts`:
  ```typescript
  export function getReportVersions(db: Database) {
    const rows = db.query(
      `SELECT week_label, version FROM weekly_reports ORDER BY week_start DESC, version DESC`
    ).all() as { week_label: string; version: number }[];

    const map = new Map<string, number[]>();
    for (const row of rows) {
      if (!map.has(row.week_label)) map.set(row.week_label, []);
      map.get(row.week_label)!.push(row.version);
    }
    return Array.from(map, ([weekLabel, versions]) => ({ weekLabel, versions }));
  }
  ```

- [ ] **Step 2: Implement `getReport`**
  Add to `src/reports.ts`:
  ```typescript
  export function getReport(db: Database, weekLabel: string, version?: number): StoredReport | null {
    if (version === undefined) {
      return latestReport(db, weekLabel);
    }
    const row = db.query(
      `SELECT markdown, version, generated_at, template_source
       FROM weekly_reports WHERE week_label = ? AND version = ?`
    ).get(weekLabel, version) as StoredReport | null;
    return row ?? null;
  }
  ```

- [ ] **Step 3: Run verification tests**
  Write a test in `src/reports.test.ts` ensuring `getReportVersions` groups correctly and `getReport` returns the specific version requested.

- [ ] **Step 4: Commit**
  ```bash
  git add src/reports.ts src/reports.test.ts
  git commit -m "feat(data): add report version history retrieval"
  ```

### Task 3: Reports Index View

**Files:**
- Modify: `src/web/views/reports.ts`

**Interfaces:**
- Produces: `renderReportsIndex(db, activeWeek, activeVersion): string`

- [ ] **Step 1: Implement `renderReportsIndex`**
  Add to `src/web/views/reports.ts`:
  ```typescript
  export function renderReportsIndex(db: Database, activeWeek: string | null, activeVersion: number | null): string {
    const versions = getReportVersions(db);
    const sections = versions.map(v => {
      const isSelectedWeek = activeWeek === v.weekLabel;
      const isOpen = isSelectedWeek; // Default open if active
      const versionLinks = v.versions.map(ver => {
        const isSelectedVer = activeWeek === v.weekLabel && activeVer === ver;
        return `<a href="/reports?week=${encodeURIComponent(v.weekLabel)}&version=${ver}" 
                  class="index-item ${isSelectedVer ? 'selected' : ''}"
                  hx-get="/reports?week=${encodeURIComponent(v.weekLabel)}&version=${ver}"
                  hx-target="#panel-main">v${ver}</a>`;
      }).join('');

      return `
        <details ${isOpen ? 'open' : ''} class="week-group">
          <summary class="index-item ${isSelectedWeek ? 'selected' : ''}" 
                  hx-get="/reports?week=${encodeURIComponent(v.weekLabel)}" 
                  hx-target="#panel-main">
            <span class="index-item-title">${escapeHtml(v.weekLabel)}</span>
          </summary>
          <div class="version-list">
            ${versionLinks}
          </div>
        </details>`;
    }).join('');

    return `<div class="reports-index">${sections}</div>`;
  }
  ```

- [ ] **Step 2: Add CSS for reports index**
  Since `layout.ts` has a global style block, I will add specific report index styles to `layout.ts` or inject them into the report view.
  Recommended: Add to `layout.ts`:
  ```css
  .week-group summary { cursor: pointer; list-style: none; }
  .week-group summary::-webkit-details-marker { display: none; }
  .version-list { padding-left: 12px; }
  ```

- [ ] **Step 3: Commit**
  ```bash
  git add src/web/views/reports.ts src/web/views/layout.ts
  git commit -m "feat(view): add reports history index"
  ```

### Task 4: Update Report Content View

**Files:**
- Modify: `src/web/views/reports.ts`

**Interfaces:**
- Modifies: `renderReports(db, weekLabel, version?)`

- [ ] **Step 1: Update `renderReports` signature and logic**
  Update `renderReports` to accept `version?: number`.
  Change `const report = latestReport(db, weekLabel);` to `const report = getReport(db, weekLabel, version);`.

- [ ] **Step 2: Update header to show version**
  Modify the header:
  ```typescript
  <h1 class="report-title">
    Weekly Report — ${escapeHtml(weekLabel)}
    ${version ? ` <span class="version-tag">(v${version})</span>` : ''}
  </h1>
  ```

- [ ] **Step 3: Update Generate button**
  Ensure the generate button's `hx-vals` still only passes the week.

- [ ] **Step 4: Commit**
  ```bash
  git add src/web/views/reports.ts
  git commit -m "feat(view): support historical versions in report display"
  ```

### Task 5: Server Integration

**Files:**
- Modify: `src/web/server.ts`

**Interfaces:**
- Modifies: `GET /reports` route handler.

- [ ] **Step 1: Update `/reports` route handler**
  Extract `week` and `version` from query parameters.
  ```typescript
  const week = query.week;
  const version = query.version ? parseInt(query.version, 10) : undefined;
  ```

- [ ] **Step 2: Update `renderReports` call**
  Pass `version` to `renderReports(db, week, version)`.

- [ ] **Step 3: Update Layout wrap**
  Change from `FullWidthContent` to `TwoPanelContent`.
  ```typescript
  fullBody: renderReports(db, week, version), // OLD
  // NEW:
  panelIndex: renderReportsIndex(db, week, version),
  panelMain: renderReports(db, week, version),
  activeTab: "reports"
  ```

- [ ] **Step 4: Commit**
  ```bash
  git add src/web/server.ts
  git commit -m "feat(server): wire up reports history pane"
  ```

### Task 6: Verification

- [ ] **Step 1: Verify Sidebar rendering**
  Navigate to `/reports`. Verify weeks are listed and expandable.
- [ ] **Step 2: Verify Week selection**
  Click a week. Verify the latest version loads in the main pane.
- [ ] **Step 3: Verify Version selection**
  Expand a week, click an older version. Verify that specific version loads.
- [ ] **Step 4: Verify Generation**
  Click "Generate". Verify a new version is created and the view updates.
- [ ] **Step 5: Verify Markdown**
  Check that the report content is rendered as proper markdown.
