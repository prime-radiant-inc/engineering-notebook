import { describe, test, expect } from "bun:test";
import { renderLayout } from "./layout";

describe("layout", () => {
  describe("TwoPanelContent", () => {
    test("renders two panels for reports view", () => {
      const content = {
        activeTab: "reports" as const,
        panelIndex: "<div>Index Panel</div>",
        panelMain: "<div>Main Panel</div>",
      };

      const html = renderLayout("Test", content);

      expect(html).toContain('class="panels"');
      expect(html).toContain('class="panel panel-index"');
      expect(html).toContain('class="panel panel-main"');
      expect(html).toContain("Index Panel");
      expect(html).toContain("Main Panel");
    });

    test("panel-index has correct styles", () => {
      const content = {
        activeTab: "reports" as const,
        panelIndex: "<div>Index</div>",
        panelMain: "<div>Main</div>",
      };

      const html = renderLayout("Test", content);

      expect(html).toContain('id="panel-index"');
      expect(html).toContain('id="panel-main"');
    });

    test("panel-main has flex: 1 for remaining space", () => {
      const content = {
        activeTab: "reports" as const,
        panelIndex: "<div>Index</div>",
        panelMain: "<div>Main</div>",
      };

      const html = renderLayout("Test", content);

      expect(html).toMatch(/\.panel-main\s*\{[^}]*flex:\s*1[^}]*\}/s);
    });
  });
});
