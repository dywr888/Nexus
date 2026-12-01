import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";

describe("Light Theme & Semantic Token Quality Suite", () => {
  const cssPath = path.resolve(process.cwd(), "apps/desktop/src/index.css");
  const cssContent = fs.readFileSync(cssPath, "utf-8");

  it("verifies index.css exists and contains [data-theme='light'] block", () => {
    expect(cssContent).toContain('[data-theme="light"]');
    expect(cssContent).toContain('[data-theme="dark"]');
  });

  // Theme values live in theme.css (raw palette per theme); index.css maps the semantic
  // tokens (--bg, --surface, --input-bg, ...) onto that palette once with var(), so they
  // follow whichever theme is active.
  const themePath = path.resolve(process.cwd(), "apps/desktop/src/theme.css");
  const themeContent = fs.readFileSync(themePath, "utf-8");
  const block = (css: string, selector: RegExp) => {
    const m = css.match(selector);
    expect(m, `block ${selector} missing`).not.toBeNull();
    return m![1]!;
  };
  const declaredTokens = (css: string) => new Set([...css.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((m) => m[1]));

  it("confirms complete token parity between light and dark themes", () => {
    const darkPalette = declaredTokens(block(themeContent, /:root,\s*\[data-theme="dark"\]\s*\{([^}]+)\}/));
    const lightPalette = declaredTokens(block(themeContent, /\[data-theme="light"\]\s*\{([^}]+)\}/));
    expect(darkPalette.size).toBeGreaterThan(10);
    expect([...lightPalette].sort()).toEqual([...darkPalette].sort());

    const semantic = block(cssContent, /:root,\s*\[data-theme="dark"\]\s*\{([^}]+)\}/);
    const requiredTokens = [
      "--bg", "--surface", "--surface-muted", "--surface-elevated", "--border",
      "--text-muted", "--input-bg", "--input-text", "--input-placeholder", "--input-border",
      "--accent", "--accent-hover",
    ];
    for (const token of requiredTokens) {
      const m = semantic.match(new RegExp(`${token}:\\s*var\\((--[a-z0-9-]+)\\)`));
      expect(m, `${token} must map onto a palette token with var()`).not.toBeNull();
      expect(darkPalette.has(m![1]!), `${token} -> ${m![1]} must exist in both palettes`).toBe(true);
    }
    // These come straight from the palette.
    for (const token of ["--border-strong", "--text-primary", "--text-secondary"]) {
      expect(darkPalette.has(token)).toBe(true);
    }
  });

  it("validates high contrast readability for light mode text and surfaces", () => {
    const light = block(themeContent, /\[data-theme="light"\]\s*\{([^}]+)\}/);
    // App background is light, primary text is dark, raised input surface is near white.
    expect(light).toMatch(/--bg-app:\s*#f[0-9a-f]{5}/i);
    expect(light).toMatch(/--text-primary:\s*#(?:0|1)[0-9a-f]{5}/i);
    expect(light).toMatch(/--bg-surface-raised:\s*#f[0-9a-f]{5}/i);
    // index.css points --input-bg at that surface.
    expect(cssContent).toMatch(/--input-bg:\s*var\(--bg-surface-raised\)/);
  });

  it("verifies 2px solid accent focus outline rules exist in index.css", () => {
    expect(cssContent).toContain("input:focus");
    expect(cssContent).toContain("--accent");
    expect(cssContent).toContain("box-shadow: 0 0 0 2px");
  });
});
