/**
 * Light or dark mode, kept in the browser (spec 3.1). The script in index.html applies the saved
 * choice before the page first draws: it uses the same key and the same rule, so keep them in step.
 */
export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'accountable-theme';

/** The mode the page is in now, which the script in index.html may already have set. */
export function currentTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/** Switches the page to `theme` and saves the choice. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be turned off or full: the page still switches, it just isn't remembered.
  }
}
