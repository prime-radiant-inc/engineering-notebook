import { describe, test, expect } from "bun:test";
import { parseSession, type ParsedSession } from "./parser";
import { join } from "path";

const fixturePath = join(import.meta.dir, "../tests/fixtures/test-session-1.jsonl");
const codexFixturePath = join(import.meta.dir, "../tests/fixtures/test-codex-session-1.jsonl");
const subagentFixturePath = join(import.meta.dir, "../tests/fixtures/parent-session-id/subagents/agent-aba4e4e.jsonl");
const commandFixturePath = join(import.meta.dir, "../tests/fixtures/test-command-messages.jsonl");
const opencodeFixturePath = join(import.meta.dir, "../tests/fixtures/test-opencode-session-1.jsonl");
const opencodeSubagentFixturePath = join(import.meta.dir, "../tests/fixtures/test-opencode-subagent.jsonl");
const perplexityFixturePath = join(import.meta.dir, "../tests/fixtures/test-perplexity-session-1.jsonl");
const perplexityComputerFixturePath = join(import.meta.dir, "../tests/fixtures/test-perplexity-session-computer.jsonl");

describe("parseSession (OpenCode format)", () => {
  test("extracts session metadata from the opencode_meta record", () => {
    const session = parseSession(opencodeFixturePath);
    expect(session.sessionId).toBe("ses_abc123");
    expect(session.projectPath).toBe("/Users/jesse/projects/myapp");
    expect(session.projectName).toBe("myapp");
    expect(session.version).toBe("1.18.0");
    expect(session.assistantDisplayName).toBe("OpenCode");
  });

  test("parses user and assistant messages", () => {
    const session = parseSession(opencodeFixturePath);
    expect(session.messages.length).toBe(3);
    expect(session.messages[0]!.role).toBe("user");
    expect(session.messages[0]!.text).toBe("Add retry logic to the fetch helper");
    expect(session.messages[1]!.role).toBe("assistant");
  });

  test("uses record timestamps for session bounds", () => {
    const session = parseSession(opencodeFixturePath);
    expect(session.startedAt).toBe("2026-07-06T14:22:31.718Z");
    expect(session.endedAt).toBe("2026-07-06T14:25:10.000Z");
  });

  test("leaves parentSessionId null for a root session", () => {
    const session = parseSession(opencodeFixturePath);
    expect(session.parentSessionId).toBeNull();
  });

  test("sets parentSessionId for a subagent session", () => {
    const session = parseSession(opencodeSubagentFixturePath);
    expect(session.parentSessionId).toBe("ses_abc123");
  });

  test("flags a session with a parent as a subagent", () => {
    const session = parseSession(opencodeSubagentFixturePath);
    expect(session.isSubagent).toBe(true);
  });

  test("does not flag a root session as a subagent", () => {
    const session = parseSession(opencodeFixturePath);
    expect(session.isSubagent).toBe(false);
  });

  test("leaves isSubagent undefined for Claude Code sessions so path detection still applies", () => {
    // Claude Code records a parentSessionId for continuations as well as
    // subagents, so the parser must not claim to know which this is.
    const session = parseSession(fixturePath);
    expect(session.isSubagent).toBeUndefined();
  });

  test("does not misdetect OpenCode sessions as Codex", () => {
    const session = parseSession(opencodeFixturePath);
    expect(session.assistantDisplayName).not.toBe("Codex");
  });
});

describe("parseSession", () => {
  test("extracts session metadata", () => {
    const session = parseSession(fixturePath);
    expect(session.sessionId).toBe("test-session-1");
    expect(session.projectPath).toBe("/Users/jesse/projects/myapp");
    expect(session.userDisplayName).toBe("jesse");
    expect(session.assistantDisplayName).toBe("Claude");
    expect(session.gitBranch).toBe("main");
    expect(session.version).toBe("2.1.25");
    expect(session.startedAt).toBeTruthy();
    expect(session.endedAt).toBeTruthy();
  });

  test("extracts only user text and assistant text messages", () => {
    const session = parseSession(fixturePath);
    // Should have: "Fix the login bug", "I'll investigate...", "Found the bug...", "Great, fix it please", "Fixed the comparison..."
    // Should NOT have: thinking blocks, tool_use blocks, tool_result blocks, progress, system
    expect(session.messages.length).toBe(5);
  });

  test("skips tool_result user messages", () => {
    const session = parseSession(fixturePath);
    const userMessages = session.messages.filter((m) => m.role === "user");
    expect(userMessages.length).toBe(2);
    expect(userMessages[0]!.text).toBe("Fix the login bug");
    expect(userMessages[1]!.text).toBe("Great, fix it please");
  });

  test("skips thinking blocks from assistant", () => {
    const session = parseSession(fixturePath);
    const assistantMessages = session.messages.filter((m) => m.role === "assistant");
    for (const msg of assistantMessages) {
      expect(msg.text).not.toContain("Let me look at");
    }
  });

  test("skips assistant messages with only tool_use or thinking", () => {
    const session = parseSession(fixturePath);
    const assistantMessages = session.messages.filter((m) => m.role === "assistant");
    expect(assistantMessages.length).toBe(3);
  });

  test("generates conversation markdown", () => {
    const session = parseSession(fixturePath);
    const md = session.toMarkdown();
    expect(md).toContain("# Session: myapp");
    expect(md).toContain("**jesse (2026-02-02 17:37):** Fix the login bug");
    expect(md).toContain("**Claude (2026-02-02 17:37):** I'll investigate the login flow.");
    expect(md).toContain("**Claude (2026-02-02 17:38):** Found the bug.");
    expect(md).toContain("**jesse (2026-02-02 17:39):** Great, fix it please");
    expect(md).not.toContain("thinking");
    expect(md).not.toContain("tool_use");
    expect(md).not.toContain("tool_result");
  });

  test("counts messages correctly", () => {
    const session = parseSession(fixturePath);
    expect(session.messageCount).toBe(5);
  });

  test("parses Codex session metadata from session_meta", () => {
    const session = parseSession(codexFixturePath);
    expect(session.sessionId).toBe("019bf429-646d-70c2-a8b8-a0d69db3f01d");
    expect(session.projectPath).toBe("/Users/peteror/Code/engineering-notebook");
    expect(session.userDisplayName).toBe("peteror");
    expect(session.assistantDisplayName).toBe("Codex");
    expect(session.version).toBe("0.99.0-alpha.23");
    expect(session.gitBranch).toBe("main");
  });

  test("extracts only user/assistant text for Codex sessions", () => {
    const session = parseSession(codexFixturePath);
    expect(session.messages.length).toBe(2);
    expect(session.messages[0]?.role).toBe("user");
    expect(session.messages[0]?.text).toBe("Please add Codex support.");
    expect(session.messages[1]?.role).toBe("assistant");
    expect(session.messages[1]?.text).toContain("I'll add Codex support.");
  });

  test("uses Codex label in markdown for Codex sessions", () => {
    const session = parseSession(codexFixturePath);
    const md = session.toMarkdown();
    expect(md).toContain("**Codex (2026-02-24 09:00):** I'll add Codex support.");
  });

  test("skips Codex bootstrap user messages", () => {
    const session = parseSession(codexFixturePath);
    const joined = session.messages.map((m) => m.text).join("\n");
    expect(joined).not.toContain("# AGENTS.md instructions");
    expect(joined).not.toContain("<environment_context>");
  });

  test("parses subagent files without skipping records", () => {
    // Subagent files have the parent sessionId in every record,
    // but this should NOT trigger continuation detection.
    const session = parseSession(subagentFixturePath);
    // Should have 3 messages: 1 user + 2 assistant text messages
    expect(session.messages.length).toBe(3);
    expect(session.messages[0]!.role).toBe("user");
    expect(session.messages[0]!.text).toBe("Refactor the auth module");
    expect(session.messages[1]!.role).toBe("assistant");
    expect(session.messages[1]!.text).toBe("I'll refactor the auth module now.");
    expect(session.messages[2]!.role).toBe("assistant");
    expect(session.messages[2]!.text).toBe("Done refactoring the auth module.");
  });

  test("subagent file preserves timestamps", () => {
    const session = parseSession(subagentFixturePath);
    expect(session.startedAt).toBeTruthy();
    expect(session.endedAt).toBeTruthy();
  });

  test("subagent file links to its parent session id", () => {
    // The parent's sessionId appears in every record; it is the link back to
    // the originating session (but must NOT trigger continuation record-skipping).
    const session = parseSession(subagentFixturePath);
    expect(session.parentSessionId).toBe("b013d855-ab92-4740-9b0a-385abb8a1d8c");
    expect(session.messages.length).toBe(3);
  });

  test("cleans command-message tags from user messages", () => {
    const session = parseSession(commandFixturePath);
    const userMessages = session.messages.filter((m) => m.role === "user");
    expect(userMessages.length).toBe(2);
    expect(userMessages[0]!.text).toBe("/brainstorm fix the login bug");
    expect(userMessages[1]!.text).toBe("/commit");
  });

  // ── Perplexity session tests ──

  test("parses Perplexity search session metadata", () => {
    const session = parseSession(perplexityFixturePath);
    expect(session.sessionId).toBe("test-perplexity-1");
    expect(session.assistantDisplayName).toBe("Perplexity");
    expect(session.userDisplayName).toBe("artinnj");
    expect(session.startedAt).toBe("2026-08-12T14:28:20.469786");
    expect(session.endedAt).toBe("2026-08-12T14:28:26.490776");
    expect(session.gitBranch).toBeNull();
    expect(session.parentSessionId).toBeNull();
  });

  test("extracts user/assistant messages from Perplexity turns", () => {
    const session = parseSession(perplexityFixturePath);
    // 2 turns x 2 messages (user + assistant) = 4 messages
    expect(session.messages.length).toBe(4);
    expect(session.messages[0]!.role).toBe("user");
    expect(session.messages[0]!.text).toContain("how do i change the resolution");
    expect(session.messages[1]!.role).toBe("assistant");
    expect(session.messages[1]!.text).toContain("Apple menu");
    expect(session.messages[2]!.role).toBe("user");
    expect(session.messages[2]!.text).toContain("older macos");
    expect(session.messages[3]!.role).toBe("assistant");
    expect(session.messages[3]!.text).toContain("System Preferences");
  });

  test("uses Perplexity label in markdown for search sessions", () => {
    const session = parseSession(perplexityFixturePath);
    const md = session.toMarkdown();
    expect(md).toContain("# Session:");
    expect(md).toContain("**artinnj");
    expect(md).toContain("**Perplexity");
    expect(md).not.toContain("**Claude");
    expect(md).not.toContain("**Codex");
  });

  test("parses Perplexity Computer session with correct assistant name", () => {
    const session = parseSession(perplexityComputerFixturePath);
    expect(session.assistantDisplayName).toBe("Perplexity Computer");
    expect(session.sessionId).toBe("test-perplexity-computer-1");
    // 3 turns x 2 = 6 messages
    expect(session.messages.length).toBe(6);
    expect(session.startedAt).toBe("2026-08-10T18:00:00.000000");
    expect(session.endedAt).toBe("2026-08-10T19:30:00.000000");
  });

  test("Perplexity session messageCount matches messages array", () => {
    const session = parseSession(perplexityFixturePath);
    expect(session.messageCount).toBe(session.messages.length);
  });

  test("groups all Perplexity conversations under one project", () => {
    // Keying the project off the conversation title made every conversation
    // its own single-session project, burying real repos in the Projects and
    // Calendar views and costing one summarization call per conversation.
    const search = parseSession(perplexityFixturePath);
    const computer = parseSession(perplexityComputerFixturePath);
    expect(search.projectPath).toBe("/perplexity");
    expect(search.projectName).toBe("perplexity");
    expect(computer.projectName).toBe(search.projectName);
  });

  test("keeps the Perplexity conversation title on the session", () => {
    const session = parseSession(perplexityFixturePath);
    expect(session.title).toBe("how do i change the resolution on a mac");
  });

  test("leaves title undefined for formats that do not supply one", () => {
    expect(parseSession(fixturePath).title).toBeUndefined();
    expect(parseSession(codexFixturePath).title).toBeUndefined();
  });
});
