import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ColorTheme = "default" | "ocean" | "nature" | "sunset" | "elegant-dark";

export interface ThemeColors {
  name: string;
  preview: {
    primary: string;
    secondary: string;
    background: string;
  };
  colors: {
    light: {
      background: string;
      foreground: string;
      card: string;
      cardForeground: string;
      popover: string;
      popoverForeground: string;
      primary: string;
      primaryForeground: string;
      secondary: string;
      secondaryForeground: string;
      accent: string;
      accentForeground: string;
      muted: string;
      mutedForeground: string;
      destructive: string;
      destructiveForeground: string;
      border: string;
      input: string;
      ring: string;
    };
    dark: {
      background: string;
      foreground: string;
      card: string;
      cardForeground: string;
      popover: string;
      popoverForeground: string;
      primary: string;
      primaryForeground: string;
      secondary: string;
      secondaryForeground: string;
      accent: string;
      accentForeground: string;
      muted: string;
      mutedForeground: string;
      destructive: string;
      destructiveForeground: string;
      border: string;
      input: string;
      ring: string;
    };
  };
}

export const themes: Record<ColorTheme, ThemeColors> = {
  default: {
    name: "SOMA Default",
    preview: {
      primary: "#0D0D0D",
      secondary: "#E8C547",
      background: "#FAFAFA",
    },
    colors: {
      light: {
        background: "0 0% 98%",
        foreground: "0 0% 5%",
        card: "0 0% 100%",
        cardForeground: "0 0% 5%",
        popover: "0 0% 100%",
        popoverForeground: "0 0% 5%",
        primary: "0 0% 5%",
        primaryForeground: "0 0% 98%",
        secondary: "48 88% 60%",
        secondaryForeground: "0 0% 5%",
        accent: "0 75% 45%",
        accentForeground: "0 0% 98%",
        muted: "0 0% 94%",
        mutedForeground: "0 0% 40%",
        destructive: "0 84% 60%",
        destructiveForeground: "0 0% 98%",
        border: "45 20% 88%",
        input: "45 20% 88%",
        ring: "48 88% 60%",
      },
      dark: {
        background: "0 0% 8%",
        foreground: "0 0% 95%",
        card: "0 0% 10%",
        cardForeground: "0 0% 95%",
        popover: "0 0% 10%",
        popoverForeground: "0 0% 95%",
        primary: "48 88% 65%",
        primaryForeground: "0 0% 5%",
        secondary: "0 0% 15%",
        secondaryForeground: "48 88% 65%",
        accent: "0 75% 55%",
        accentForeground: "0 0% 95%",
        muted: "0 0% 12%",
        mutedForeground: "0 0% 60%",
        destructive: "0 75% 55%",
        destructiveForeground: "0 0% 95%",
        border: "0 0% 20%",
        input: "0 0% 20%",
        ring: "48 88% 65%",
      },
    },
  },
  ocean: {
    name: "Ocean Blue",
    preview: {
      primary: "#3B82F6",
      secondary: "#0EA5E9",
      background: "#F0F9FF",
    },
    colors: {
      light: {
        background: "204 100% 97%",
        foreground: "222 47% 11%",
        card: "0 0% 100%",
        cardForeground: "222 47% 11%",
        popover: "0 0% 100%",
        popoverForeground: "222 47% 11%",
        primary: "221 83% 53%",
        primaryForeground: "210 40% 98%",
        secondary: "199 89% 48%",
        secondaryForeground: "222 47% 11%",
        accent: "199 89% 48%",
        accentForeground: "210 40% 98%",
        muted: "210 40% 96%",
        mutedForeground: "215 16% 47%",
        destructive: "0 84% 60%",
        destructiveForeground: "210 40% 98%",
        border: "214 32% 91%",
        input: "214 32% 91%",
        ring: "221 83% 53%",
      },
      dark: {
        background: "222 47% 11%",
        foreground: "210 40% 98%",
        card: "224 71% 4%",
        cardForeground: "210 40% 98%",
        popover: "224 71% 4%",
        popoverForeground: "210 40% 98%",
        primary: "217 91% 60%",
        primaryForeground: "222 47% 11%",
        secondary: "199 89% 48%",
        secondaryForeground: "210 40% 98%",
        accent: "217 91% 60%",
        accentForeground: "210 40% 98%",
        muted: "217 33% 17%",
        mutedForeground: "215 20% 65%",
        destructive: "0 84% 60%",
        destructiveForeground: "210 40% 98%",
        border: "217 33% 17%",
        input: "217 33% 17%",
        ring: "224 76% 48%",
      },
    },
  },
  nature: {
    name: "Nature Green",
    preview: {
      primary: "#16A34A",
      secondary: "#22C55E",
      background: "#F0FDF4",
    },
    colors: {
      light: {
        background: "138 76% 97%",
        foreground: "139 61% 15%",
        card: "0 0% 100%",
        cardForeground: "139 61% 15%",
        popover: "0 0% 100%",
        popoverForeground: "139 61% 15%",
        primary: "142 71% 37%",
        primaryForeground: "138 76% 97%",
        secondary: "142 76% 45%",
        secondaryForeground: "139 61% 15%",
        accent: "142 76% 45%",
        accentForeground: "138 76% 97%",
        muted: "136 35% 92%",
        mutedForeground: "138 25% 45%",
        destructive: "0 84% 60%",
        destructiveForeground: "138 76% 97%",
        border: "138 26% 88%",
        input: "138 26% 88%",
        ring: "142 71% 37%",
      },
      dark: {
        background: "139 61% 8%",
        foreground: "138 76% 97%",
        card: "140 50% 5%",
        cardForeground: "138 76% 97%",
        popover: "140 50% 5%",
        popoverForeground: "138 76% 97%",
        primary: "142 76% 55%",
        primaryForeground: "139 61% 8%",
        secondary: "142 71% 37%",
        secondaryForeground: "138 76% 97%",
        accent: "142 76% 55%",
        accentForeground: "138 76% 97%",
        muted: "140 40% 15%",
        mutedForeground: "138 35% 65%",
        destructive: "0 84% 60%",
        destructiveForeground: "138 76% 97%",
        border: "140 40% 15%",
        input: "140 40% 15%",
        ring: "142 76% 45%",
      },
    },
  },
  sunset: {
    name: "Sunset Orange",
    preview: {
      primary: "#F97316",
      secondary: "#FB923C",
      background: "#FFF7ED",
    },
    colors: {
      light: {
        background: "33 100% 96%",
        foreground: "17 63% 27%",
        card: "0 0% 100%",
        cardForeground: "17 63% 27%",
        popover: "0 0% 100%",
        popoverForeground: "17 63% 27%",
        primary: "25 95% 53%",
        primaryForeground: "33 100% 96%",
        secondary: "27 96% 61%",
        secondaryForeground: "17 63% 27%",
        accent: "27 96% 61%",
        accentForeground: "33 100% 96%",
        muted: "33 60% 94%",
        mutedForeground: "30 20% 45%",
        destructive: "0 84% 60%",
        destructiveForeground: "33 100% 96%",
        border: "33 25% 88%",
        input: "33 25% 88%",
        ring: "25 95% 53%",
      },
      dark: {
        background: "17 63% 8%",
        foreground: "33 100% 96%",
        card: "20 50% 5%",
        cardForeground: "33 100% 96%",
        popover: "20 50% 5%",
        popoverForeground: "33 100% 96%",
        primary: "27 96% 61%",
        primaryForeground: "17 63% 8%",
        secondary: "25 95% 53%",
        secondaryForeground: "33 100% 96%",
        accent: "27 96% 61%",
        accentForeground: "33 100% 96%",
        muted: "20 40% 15%",
        mutedForeground: "30 30% 65%",
        destructive: "0 84% 60%",
        destructiveForeground: "33 100% 96%",
        border: "20 40% 15%",
        input: "20 40% 15%",
        ring: "25 95% 53%",
      },
    },
  },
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
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        applyTheme("elegant-dark");
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("theme_preference")
        .eq("id", session.user.id)
        .single();

      const theme = (!error && data?.theme_preference) ? data.theme_preference as ColorTheme : "elegant-dark";
      setColorTheme(theme);
      applyTheme(theme);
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

    // Apply all CSS variables
    Object.entries(colors).forEach(([key, value]) => {
      const cssVar = `--${key.replace(/([A-Z])/g, "-$1").toLowerCase()}`;
      root.style.setProperty(cssVar, value);
    });
  };

  const saveTheme = async (theme: ColorTheme) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { error } = await supabase
        .from("profiles")
        .update({ theme_preference: theme })
        .eq("id", session.user.id);

      if (error) throw error;

      setColorTheme(theme);
      applyTheme(theme);
    } catch (error) {
      console.error("Error saving theme:", error);
      throw error;
    }
  };

  // Re-apply theme when system theme changes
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
