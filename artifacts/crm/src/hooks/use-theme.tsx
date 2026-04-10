import { createContext, useContext, useState, useEffect, ReactNode } from "react";

type Theme = "dark" | "classic";

const LOGO_KEY = "visao_crm_logo";
const DEFAULT_LOGO = "/visao-logo.png";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (t: Theme) => void;
  logo: string;
  setLogo: (url: string | null) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  setTheme: () => {},
  logo: DEFAULT_LOGO,
  setLogo: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(
    () => (localStorage.getItem("visao_crm_theme") as Theme) || "dark"
  );
  const [logo, setLogoState] = useState<string>(
    () => localStorage.getItem(LOGO_KEY) || DEFAULT_LOGO
  );

  const setTheme = (t: Theme) => {
    setThemeState(t);
    localStorage.setItem("visao_crm_theme", t);
  };

  const setLogo = (url: string | null) => {
    if (url) {
      setLogoState(url);
      localStorage.setItem(LOGO_KEY, url);
    } else {
      setLogoState(DEFAULT_LOGO);
      localStorage.removeItem(LOGO_KEY);
    }
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "classic") {
      root.classList.add("theme-classic");
      root.classList.remove("theme-dark");
    } else {
      root.classList.add("theme-dark");
      root.classList.remove("theme-classic");
    }
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, logo, setLogo }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
