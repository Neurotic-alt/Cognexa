import { beforeEach, describe, expect, it } from "vitest";
import { applyTheme, savedTheme, saveTheme, THEME_BOOTSTRAP, THEME_STORAGE_KEY } from "@/lib/theme";

describe("Cognexa theme preference", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("keeps light mode as the default for new visitors", () => {
    expect(savedTheme(localStorage)).toBe("light");
  });

  it("restores a selected dark mode before the app renders after a refresh", () => {
    saveTheme(localStorage, "dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    new Function("document", "localStorage", THEME_BOOTSTRAP)(document, localStorage);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(savedTheme(localStorage)).toBe("dark");
  });

  it("saves switching back to light mode across refreshes", () => {
    applyTheme(document.documentElement, "dark");
    saveTheme(localStorage, "light");
    new Function("document", "localStorage", THEME_BOOTSTRAP)(document, localStorage);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(savedTheme(localStorage)).toBe("light");
  });

  it("falls back to light for invalid preferences", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "invalid");
    expect(savedTheme(localStorage)).toBe("light");
  });

  it("allows theme changes even when storage is blocked", () => {
    const storage = {
      getItem: () => { throw new Error("Blocked"); },
      setItem: () => { throw new Error("Blocked"); },
    };
    expect(savedTheme(storage)).toBe("light");
    expect(() => saveTheme(storage, "dark")).not.toThrow();
    applyTheme(document.documentElement, "dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    new Function("document", "localStorage", THEME_BOOTSTRAP)(document, storage);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});