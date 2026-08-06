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
      expect(html).toContain('class="panel panel-index two-panel"');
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

    test("panel-index has specific width for two-panel layout", () => {
      const content = {
        activeTab: "reports" as const,
        panelIndex: "<div>Index</div>",
        panelMain: "<div>Main</div>",
      };

      const html = renderLayout("Test", content);

      expect(html).toMatch(/\.panel-index\.two-panel\s*\{[^}]*width:\s*240px[^}]*\}/s);
    });

    test("panel-index has correct styling properties", () => {
      const content = {
        activeTab: "reports" as const,
        panelIndex: "<div>Index</div>",
        panelMain: "<div>Main</div>",
      };

      const html = renderLayout("Test", content);

      const panelIndexMatch = html.match(/\.panel-index\.two-panel\s*\{([^}]+)\}/s);
      expect(panelIndexMatch).not.toBeNull();
      const panelIndexStyles = panelIndexMatch![1];
      expect(panelIndexStyles).toContain("width: 240px");
      expect(panelIndexStyles).toContain("background: var(--surface)");
      expect(panelIndexStyles).toContain("flex-shrink: 0");
      expect(panelIndexStyles).toContain("padding: 12px 0");
    });

    test("panel-main has correct styling properties", () => {
      const content = {
        activeTab: "reports" as const,
        panelIndex: "<div>Index</div>",
        panelMain: "<div>Main</div>",
      };

      const html = renderLayout("Test", content);

      const panelMainMatch = html.match(/\.panel-main\s*\{([^}]+)\}/s);
      expect(panelMainMatch).not.toBeNull();
      const panelMainStyles = panelMainMatch![1];
      expect(panelMainStyles).toContain("flex: 1");
      expect(panelMainStyles).toContain("padding: 20px 24px");
      expect(panelMainStyles).toContain("overflow-y: auto");
    });
  });
});
