import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

type ThemeProviderProps = {
  children: React.ReactNode;
  attribute?: "class" | "data-theme";
  defaultTheme?: string;
  enableSystem?: boolean;
  storageKey?: string;
  forcedTheme?: string;
};

export function ThemeProvider({ children, forcedTheme = "light", ...props }: ThemeProviderProps) {
  // Strict light mode app-wide. Ignore device/system preference.
  return <NextThemesProvider {...props} forcedTheme={forcedTheme} enableSystem={false}>{children}</NextThemesProvider>;
}
