import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { applyTheme, currentTheme } from './theme';

/** The top bar's mode toggle (spec 2.3): a moon in light mode, a sun in dark mode. */
export function ThemeToggle() {
  const [theme, setTheme] = useState(currentTheme);
  const other = theme === 'dark' ? 'light' : 'dark';

  function switchTheme() {
    applyTheme(other);
    setTheme(other);
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Switch to ${other} mode`}
      onClick={switchTheme}
      className="size-9 rounded-full [&_svg]:size-5"
    >
      {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  );
}
