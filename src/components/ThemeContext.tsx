import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {Moon, Sun} from 'lucide-react';

export type AppThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'poskolalin_theme_mode';

interface ThemeContextValue {
  theme: AppThemeMode;
  isDark: boolean;
  setTheme: (next: AppThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  isDark: false,
  setTheme: () => {},
  toggleTheme: () => {},
});

function readStoredTheme(): AppThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage restriction
  }
  return 'light';
}

function applyThemeToDom(mode: AppThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = mode === 'dark';
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', isDark ? '#141110' : '#E55039');
  }
}

export function ThemeProvider({children}: {children: React.ReactNode}) {
  const [theme, setThemeState] = useState<AppThemeMode>(() => readStoredTheme());

  useEffect(() => {
    applyThemeToDom(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage restriction
    }
  }, [theme]);

  const setTheme = useCallback((next: AppThemeMode) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeToggleButton({
  variant = 'compact',
  className = '',
}: {
  variant?: 'compact' | 'pill' | 'icon' | 'rail';
  className?: string;
}) {
  const {isDark, toggleTheme} = useTheme();
  const label = isDark ? 'Mode Siang' : 'Mode Malam';
  const title = isDark ? 'Beralih ke Mode Terang / Siang' : 'Aktifkan Mode Malam';

  if (variant === 'rail') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        title={title}
        aria-label={title}
        className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
          isDark
            ? 'bg-amber-400/20 text-amber-300 hover:bg-amber-400/30'
            : 'text-white/85 hover:text-white hover:bg-white/15'
        } ${className}`}
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>
    );
  }

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        title={title}
        aria-label={title}
        className={`min-h-[40px] min-w-[40px] rounded-full border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
          isDark
            ? 'bg-stone-800 border-stone-700 text-amber-300 hover:bg-stone-700'
            : 'bg-white border-[#EADFD7] text-[#2B1D18] hover:bg-[#FAF4EB]'
        } ${className}`}
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>
    );
  }

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        title={title}
        aria-label={title}
        className={`h-8 px-2 rounded-full border backdrop-blur-sm inline-flex items-center gap-1.5 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          isDark
            ? 'bg-stone-900/55 hover:bg-stone-800/80 text-amber-300 border-stone-700/60'
            : 'bg-white/55 hover:bg-white/80 text-[#1C1917] border-white/65'
        } ${className}`}
      >
        {isDark ? <Sun className="w-3.5 h-3.5 shrink-0" /> : <Moon className="w-3.5 h-3.5 text-[#C23B26] shrink-0" />}
        <span className="hidden 2xl:inline">{label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={title}
      aria-label={title}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        isDark
          ? 'bg-stone-800 hover:bg-stone-700 border-stone-700 text-amber-300'
          : 'bg-white hover:bg-[#EFE5DE] border-[#E2CFC3] text-[#1C1917]'
      } ${className}`}
    >
      {isDark ? <Sun className="w-3.5 h-3.5 shrink-0" /> : <Moon className="w-3.5 h-3.5 text-[#E55039] shrink-0" />}
      <span>{label}</span>
    </button>
  );
}
