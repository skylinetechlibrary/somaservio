import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import somaLogo from "@/assets/soma-logo-new.png";
import { CLASS_LEVELS_BY_EDUCATION } from "@/lib/constants";
import type { ClassLevel, EducationLevel } from "@/lib/constants";

interface BookshelfSelectorProps {
  educationLevel: EducationLevel;
  /** Admin-configured classes for the active curriculum + level. */
  classes?: { id: string; name: string }[];
  onSelectClass: (cls: ClassLevel | string) => void;
  onBack: () => void;
}


type Tile = { id: string; name: string };

const PRIMARY_EXTRAS: Tile[] = [
  { id: "__type_video_lessons__", name: "Video Lessons" },
  { id: "__type_work_books__", name: "Work Books" },
];

const chunk = <T,>(arr: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

const formatBookName = (name: string) => {
  const parts = name.split(" ");
  if (parts.length >= 2) return { line1: parts[0], line2: parts.slice(1).join(" ") };
  return { line1: name, line2: "" };
};

const BookshelfSelector = ({ educationLevel, classes: classesProp, onSelectClass, onBack }: BookshelfSelectorProps) => {
  const [selectedBook, setSelectedBook] = useState<string | null>(null);
  const classes = (classesProp && classesProp.length
    ? classesProp
    : ((CLASS_LEVELS_BY_EDUCATION as Record<string, readonly Tile[]>)[educationLevel] || [])) as readonly Tile[];


  const handleBookClick = (id: string) => {
    setSelectedBook(id);
    setTimeout(() => onSelectClass(id as any), 400);
  };

  const isPrimary = educationLevel === "primary";

  // Mobile (≤md): 3 per row.
  // Primary order: P1 P2 P3 / P4 P5 P6 / Video Lessons, P7, Work Books  → 9 tiles
  const mobileTiles: Tile[] = isPrimary && classes.length >= 7
    ? [
        classes[0], classes[1], classes[2],
        classes[3], classes[4], classes[5],
        classes[6], PRIMARY_EXTRAS[0], PRIMARY_EXTRAS[1],
      ]
    : [...classes];
  const mobileRows = chunk(mobileTiles, 3);

  // Desktop (lg+): 4 per row.
  // Primary order: P1..P4 / P5 P6 P7 Video Lessons  → 8 tiles
  const desktopTiles: Tile[] = isPrimary && classes.length >= 7
    ? [...classes, PRIMARY_EXTRAS[0]]
    : [...classes];
  const desktopRows = chunk(desktopTiles, 4);

  const renderBook = (tile: Tile) => {
    const isSelected = selectedBook === tile.id;
    const { line1, line2 } = formatBookName(tile.name);
    return (
      <button
        key={tile.id}
        onClick={() => handleBookClick(tile.id)}
        className={`relative w-full transition-all duration-300 ease-out ${
          isSelected
            ? "scale-110 -translate-y-6 z-20"
            : "hover:scale-[1.08] hover:-translate-y-2 hover:z-20"
        }`}
        style={{
          filter: isSelected
            ? "drop-shadow(0 8px 20px rgba(0,0,0,0.4))"
            : "drop-shadow(0 4px 8px rgba(0,0,0,0.25))",
        }}
      >
        <div
          className="relative w-full overflow-hidden"
          style={{
            aspectRatio: "3/4",
            background: "linear-gradient(160deg, #2d7a3a 0%, #1a5e28 40%, #145220 70%, #0f4018 100%)",
            borderRadius: "3px 6px 6px 3px",
            boxShadow: isSelected
              ? "4px 4px 15px rgba(0,0,0,0.5), inset -2px 0 4px rgba(0,0,0,0.2)"
              : "3px 3px 8px rgba(0,0,0,0.35), inset -2px 0 4px rgba(0,0,0,0.15)",
          }}
        >
          <div
            className="absolute left-0 top-0 bottom-0 w-[4px]"
            style={{ background: "linear-gradient(90deg, rgba(0,0,0,0.3) 0%, rgba(255,255,255,0.08) 50%, rgba(0,0,0,0.15) 100%)" }}
          />
          <div
            className="absolute inset-0 opacity-[0.08]"
            style={{
              backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.5) 1px, transparent 1px)",
              backgroundSize: "8px 8px",
            }}
          />
          <div className="absolute top-[10%] left-1/2 -translate-x-1/2 flex items-center justify-center">
            <div
              className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full overflow-hidden border-2 border-amber-400/80 shadow-lg"
              style={{ background: "linear-gradient(135deg, #fff 0%, #f0f0f0 100%)" }}
            >
              <img src={somaLogo} alt="SOMA" className="w-full h-full object-contain p-1" />
            </div>
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-end pb-[18%] px-2">
            <p className="text-white font-extrabold text-sm sm:text-base md:text-lg leading-tight text-center drop-shadow-lg uppercase tracking-wide">
              {line1}
            </p>
            {line2 && (
              <p className="text-white font-extrabold text-base sm:text-lg md:text-xl leading-tight text-center drop-shadow-lg uppercase tracking-wide">
                {line2}
              </p>
            )}
          </div>
          <div
            className="absolute bottom-0 left-0 right-0 h-[14px] flex items-center justify-center gap-3 px-3"
            style={{ background: "rgba(0,0,0,0.15)" }}
          >
            <div className="flex items-center gap-1">
              <div className="w-[6px] h-[6px] rounded-full" style={{ background: "rgba(255,255,255,0.35)" }} />
              <div className="w-[16px] h-[2px]" style={{ background: "rgba(255,255,255,0.2)" }} />
            </div>
            <div className="flex items-center gap-1">
              <div className="w-[6px] h-[6px] rounded-full" style={{ background: "rgba(255,255,255,0.35)" }} />
              <div className="w-[16px] h-[2px]" style={{ background: "rgba(255,255,255,0.2)" }} />
            </div>
          </div>
          <div className="absolute top-0 left-0 right-0 h-[1px]" style={{ background: "rgba(255,255,255,0.1)" }} />
        </div>
      </button>
    );
  };

  const renderShelfBar = () => (
    <div className="relative z-0 mx-2 sm:mx-4">
      <div className="absolute -left-1 sm:left-0 top-[6px] z-30"
        style={{
          width: "22px", height: "28px",
          background: "linear-gradient(135deg, #d4923a 0%, #b87a30 40%, #9a6428 100%)",
          clipPath: "polygon(0 0, 100% 0, 100% 30%, 40% 100%, 0 100%)",
          boxShadow: "2px 2px 4px rgba(0,0,0,0.2)",
        }}
      />
      <div className="absolute -right-1 sm:right-0 top-[6px] z-30"
        style={{
          width: "22px", height: "28px",
          background: "linear-gradient(225deg, #d4923a 0%, #b87a30 40%, #9a6428 100%)",
          clipPath: "polygon(0 0, 100% 0, 100% 100%, 60% 100%, 0 30%)",
          boxShadow: "-2px 2px 4px rgba(0,0,0,0.2)",
        }}
      />
      <div className="relative h-[10px] rounded-t-[2px] overflow-hidden"
        style={{ background: "linear-gradient(180deg, #e8a845 0%, #d4923a 50%, #c8862f 100%)" }}
      >
        <div className="absolute inset-0"
          style={{ backgroundImage: "repeating-linear-gradient(90deg, transparent 0px, transparent 25px, rgba(0,0,0,0.04) 25px, rgba(0,0,0,0.04) 26px)" }}
        />
        <div className="absolute top-0 left-0 right-0 h-[2px]"
          style={{ background: "linear-gradient(90deg, rgba(255,220,150,0.5), rgba(255,220,150,0.8), rgba(255,220,150,0.5))" }}
        />
      </div>
      <div className="relative h-[18px] overflow-hidden"
        style={{ background: "linear-gradient(180deg, #c47e2a 0%, #b06a20 30%, #9a5a1a 60%, #8a4e18 100%)" }}
      >
        <div className="absolute inset-0"
          style={{ backgroundImage: "repeating-linear-gradient(90deg, transparent 0px, transparent 30px, rgba(0,0,0,0.05) 30px, rgba(0,0,0,0.05) 31px)" }}
        />
        <div className="absolute top-0 left-0 right-0 h-[1px]" style={{ background: "rgba(210,160,90,0.5)" }} />
        <div className="absolute bottom-0 left-0 right-0 h-[1px]" style={{ background: "rgba(60,30,10,0.4)" }} />
      </div>
      <div className="h-4 mx-6"
        style={{
          background: "linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0.04) 50%, transparent 100%)",
          borderRadius: "0 0 50% 50%",
        }}
      />
    </div>
  );

  const renderShelves = (rows: Tile[][], cols: number) => (
    <div className="flex flex-col h-full justify-between">
      {rows.map((row, idx) => (
        <div key={idx} className="relative flex-1 min-h-0 flex flex-col justify-end">
          <div
            className="grid justify-items-center items-end gap-2 sm:gap-3 md:gap-4 px-4 sm:px-8 pb-0 relative z-10"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {row.map((tile) => (
              <div key={tile.id} className="w-full max-w-[110px] md:max-w-[140px] lg:max-w-[150px]">
                {renderBook(tile)}
              </div>
            ))}
            {row.length < cols &&
              Array.from({ length: cols - row.length }).map((_, i) => (
                <div key={`spacer-${i}`} className="w-full max-w-[110px] md:max-w-[140px] lg:max-w-[150px]" aria-hidden />
              ))}
          </div>
          {renderShelfBar()}
        </div>
      ))}
    </div>
  );

  return (
    <div className="h-[100svh] relative bg-background overflow-hidden flex flex-col">
      <div className="relative z-10 flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 pt-2 pb-1 flex-shrink-0">
          <Button variant="ghost" size="sm" onClick={onBack} className="text-muted-foreground hover:text-foreground hover:bg-muted">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Door
          </Button>
        </div>

        <div className="mx-auto w-fit mb-2 flex-shrink-0">
          <h2 className="text-foreground text-sm md:text-base font-bold tracking-wide text-center italic">
            Choose One Class From the Shelf to Continue:
          </h2>
        </div>

        {/* Mobile / Tablet shelves: 3 per row */}
        <div className="lg:hidden flex-1 min-h-0 space-y-0 max-w-3xl w-full mx-auto px-2 pb-16 overflow-hidden">
          {renderShelves(mobileRows, 3)}
        </div>

        {/* Desktop shelves: 4 per row */}
        <div className="hidden lg:flex flex-1 min-h-0 flex-col space-y-0 max-w-5xl w-full mx-auto px-4 pb-6 overflow-hidden">
          {renderShelves(desktopRows, 4)}
        </div>
      </div>
    </div>
  );
};

export default BookshelfSelector;
