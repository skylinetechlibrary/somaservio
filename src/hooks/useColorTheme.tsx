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
      primary: "#1E293B",
      secondary: "#334155",
      background: "#0F172A",
    },
    colors: {
      light: {
        background: "217 33% 97%",
        foreground: "222 47% 11%",
        card: "0 0% 100%",
        cardForeground: "222 47% 11%",
        popover: "0 0% 100%",
        popoverForeground: "222 47% 11%",
        primary: "217 33% 17%",
        primaryForeground: "210 40% 98%",
        secondary: "215 20% 33%",
        secondaryForeground: "210 40% 98%",
        accent: "215 20% 33%",
        accentForeground: "210 40% 98%",
        muted: "214 32% 91%",
        mutedForeground: "215 16% 47%",
        destructive: "0 84% 60%",
        destructiveForeground: "210 40% 98%",
        border: "214 32% 91%",
        input: "214 32% 91%",
        ring: "217 33% 17%",
      },
      dark: {
        background: "222 47% 11%",
        foreground: "210 40% 98%",
        card: "217 33% 17%",
        cardForeground: "210 40% 98%",
        popover: "217 33% 17%",
        popoverForeground: "210 40% 98%",
        primary: "210 40% 98%",
        primaryForeground: "222 47% 11%",
        secondary: "215 25% 27%",
        secondaryForeground: "210 40% 98%",
        accent: "215 25% 27%",
        accentForeground: "210 40% 98%",
        muted: "215 25% 27%",
        mutedForeground: "217 19% 60%",
        destructive: "0 84% 60%",
        destructiveForeground: "210 40% 98%",
        border: "215 25% 27%",
        input: "215 25% 27%",
        ring: "217 91% 60%",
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
