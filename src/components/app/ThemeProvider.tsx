import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { applyTheme, savedTheme, saveTheme, THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

const ThemeContext = createContext<{ theme: Theme; toggleTheme: () => void }>({
  theme: "light",
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
    const syncTheme = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
      let next: Theme = "light";
      try {
        next = savedTheme(window.localStorage);
      } catch {
        // Browser privacy settings can block accessing storage itself.
      }
      applyTheme(document.documentElement, next);
      setTheme(next);
    };
    window.addEventListener("storage", syncTheme);
    return () => window.removeEventListener("storage", syncTheme);
  }, []);

  const toggleTheme = () => {
    const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
    applyTheme(document.documentElement, next);
    setTheme(next);
    try {
      saveTheme(window.localStorage, next);
    } catch {
      // Accessing localStorage itself can be blocked by browser privacy settings.
    }
  };

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);