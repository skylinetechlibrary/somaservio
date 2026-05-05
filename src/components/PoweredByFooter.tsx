/**
 * Global "Powered by Skavio Technologies" footer.
 * Rendered once via AppShell so it appears on every page.
 * Sits above the mobile bottom navigation bar.
 */
const PoweredByFooter = () => {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-16 lg:bottom-1 z-20 flex justify-center">
      <span className="pointer-events-auto rounded-full bg-background/70 px-3 py-0.5 text-[10px] font-medium text-muted-foreground backdrop-blur-md border border-border/40 shadow-sm">
        Powered by <span className="text-foreground/80">Skavio Technologies</span>
      </span>
    </div>
  );
};

export default PoweredByFooter;
