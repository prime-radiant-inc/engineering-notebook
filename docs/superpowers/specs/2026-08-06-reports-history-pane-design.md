# Reports History Pane — Design

## Purpose
Add a left navigation pane to the Reports tab to allow users to browse weekly reports and their historical versions.

## Architecture

### Layout (`src/web/views/layout.ts`)
Introduce a `TwoPanelContent` layout to replace the `FullWidthContent` for the reports page.

- **Type Definition**:
  ```typescript
  type TwoPanelContent = {
    activeTab: "reports";
    panelIndex: string;
    panelMain: string;
  };
  ```
- **Rendering**:
  - `panelIndex` is rendered in `.panel.panel-index`.
  - `panelMain` is rendered in a new `.panel.panel-main` (flex: 1, overflow-y: auto).
- **CSS**: Add `.panel-main` styles to mirror the padding and behavior of `.panel-detail`.

### Data Layer (`src/reports.ts`)
- **`getReportVersions(db)`**: New function to return a structured list of all weeks and their versions:
  `{ weekLabel: string; versions: number[] }[]` sorted by date descending.
- **`getReport(db, weekLabel, version?)`**: Updated/New function to fetch a specific report version. If `version` is undefined, fetch the latest.

### View Layer (`src/web/views/reports.ts`)
- **`renderReports(db, weekLabel, version?)`**:
  - Now accepts an optional `version`.
  - Renders the specific version's markdown using `renderMarkdown`.
  - Updates the header to show the version number.
- **`renderReportsIndex(db, activeWeek, activeVersion)`**: New function to render the left pane:
  - Groups versions by week.
  - Uses `<details>` elements for week expansion.
  - Links for weeks: `/reports?week=YYYY-WXX` (defaults to latest).
  - Links for versions: `/reports?week=YYYY-WXX&version=N`.
  - Marks the current week and version as `selected`.

## Interaction Flow
1. **Select Week**: Clicking a week link triggers an HTMX request to update the main pane with the latest version of that week.
2. **Expand History**: Expanding the week reveals a list of previous versions.
3. **Select Version**: Clicking a version link updates the main pane with that specific historical report.
4. **Generate**: The "Generate" button continues to create a new version (incrementing the version number) and reloads the view.

## Success Criteria
- Reports tab has a sidebar on the left.
- Sidebar shows weeks and their versions.
- Clicking a week loads the latest version.
- Clicking a version loads that specific historical report.
- Markdown is rendered correctly.
- Layout is responsive and does not waste screen real estate.
