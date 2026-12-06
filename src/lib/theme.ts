export type Theme = "light" | "dark";
export const THEME_STORAGE_KEY = "cognexa-theme";

export function savedTheme(storage: Pick<Storage, "getItem">): Theme {
  try {
    return storage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(root: HTMLElement, theme: Theme) {
  root.classList.toggle("dark", theme === "dark");
}

export function saveTheme(storage: Pick<Storage, "setItem">, theme: Theme) {
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The toggle still works when browser storage is unavailable.
  }
}

// Runs before CSS/first paint, without waiting for React or account loading.
export const THEME_BOOTSTRAP = `try{document.documentElement.classList.toggle('dark',localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==='dark')}catch{document.documentElement.classList.remove('dark')}`;