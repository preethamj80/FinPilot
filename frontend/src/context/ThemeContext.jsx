import React, { createContext, useCallback, useContext, useLayoutEffect, useState } from 'react';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'finpilot-theme';
const THEMES = new Set(['light', 'dark']);

function readSavedTheme() {
  try {
    const storedTheme = window.localStorage.getItem(STORAGE_KEY);
    return THEMES.has(storedTheme) ? storedTheme : 'light';
  } catch {
    return 'light';
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readSavedTheme);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Theme switching still works when storage is unavailable.
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    document.documentElement.classList.add('theme-transition');
    setTheme((currentTheme) => (currentTheme === 'light' ? 'dark' : 'light'));
    window.setTimeout(() => {
      document.documentElement.classList.remove('theme-transition');
    }, 240);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react/only-export-components
export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
}
