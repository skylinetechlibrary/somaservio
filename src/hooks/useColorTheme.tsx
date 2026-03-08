import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ColorTheme = "elegant-dark";

export interface ThemeColors {
  name: string;
  preview: {
    primary: string;
    secondary: string;
    background: string;
  };
  colors: {
    light: Record<string, string>;
    dark: Record<string, string>;
  };
}

export const themes: Record<ColorTheme, ThemeColors> = {
  "elegant-dark": {
    name: "Elegant Dark",
    preview: {
      primary: "#4361EE",
      secondary: "#0EA5E9",
      background: "#0F1219",
    },
    colors: {
      light: {
        background: "220 16% 96%",
        foreground: "224 30% 12%",
        card: "0 0% 100%",
        cardForeground: "224 30% 12%",
        popover: "0 0% 100%",
        popoverForeground: "224 30% 12%",
        primary: "230 65% 52%",
        primaryForeground: "0 0% 100%",
        secondary: "187 80% 42%",
        secondaryForeground: "0 0% 100%",
        accent: "36 95% 54%",
        accentForeground: "224 30% 12%",
        muted: "220 14% 92%",
        mutedForeground: "220 12% 46%",
        destructive: "0 72% 55%",
        destructiveForeground: "0 0% 100%",
        border: "220 14% 89%",
        input: "220 14% 89%",
        ring: "230 65% 52%",
      },
      dark: {
        background: "228 22% 7%",
        foreground: "210 20% 94%",
        card: "228 20% 11%",
        cardForeground: "210 20% 94%",
        popover: "228 20% 11%",
        popoverForeground: "210 20% 94%",
        primary: "230 75% 62%",
        primaryForeground: "0 0% 100%",
        secondary: "187 75% 48%",
        secondaryForeground: "228 22% 7%",
        accent: "36 92% 56%",
        accentForeground: "228 22% 7%",
        muted: "228 16% 15%",
        mutedForeground: "220 12% 58%",
        destructive: "0 68% 52%",
        destructiveForeground: "210 20% 94%",
        border: "228 16% 18%",
        input: "228 16% 18%",
        ring: "230 75% 62%",
      },
    },
  },
};

export function useColorTheme() {
  const [colorTheme, setColorTheme] = useState<ColorTheme>("elegant-dark");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTheme();
  }, []);

  const loadTheme = async () => {
    try {
      applyTheme("elegant-dark");
    } catch (error) {
      console.error("Error loading theme:", error);
    } finally {
      setLoading(false);
    }
  };

  const applyTheme = (theme: ColorTheme) => {
    const themeData = themes[theme];
    const root = document.documentElement;
    const isDark = root.classList.contains("dark");
    const colors = isDark ? themeData.colors.dark : themeData.colors.light;

    Object.entries(colors).forEach(([key, value]) => {
      const cssVar = `--${key.replace(/([A-Z])/g, "-$1").toLowerCase()}`;
      root.style.setProperty(cssVar, value);
    });
  };

  const saveTheme = async (theme: ColorTheme) => {
    setColorTheme(theme);
    applyTheme(theme);
  };

  useEffect(() => {
    const observer = new MutationObserver(() => {
      applyTheme(colorTheme);
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => observer.disconnect();
  }, [colorTheme]);

  return { colorTheme, saveTheme, loading, themes };
}
