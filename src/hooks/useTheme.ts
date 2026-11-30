import {useCallback, useEffect, useState} from 'react';

export function useTheme() {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
      try {
        localStorage.setItem('n2jago_theme', 'dark');
      } catch {
        // ignore
      }
    } else {
      root.classList.remove('dark');
      try {
        localStorage.setItem('n2jago_theme', 'light');
      } catch {
        // ignore
      }
    }
  }, [dark]);

  const toggleTheme = useCallback(() => setDark((d) => !d), []);
  return {dark, toggleTheme};
}
