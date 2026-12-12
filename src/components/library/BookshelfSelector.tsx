import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import somaLogo from "@/assets/soma-logo-new.png";
import { CLASS_LEVELS_BY_EDUCATION } from "@/lib/constants";
import type { ClassLevel, EducationLevel } from "@/lib/constants";
import { groupShelfBooks, shelfNeedsScroll } from "@/lib/bookshelf-layout";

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

  // Container width, not viewport width, determines row capacity.
  const shelfRef = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(3);
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const shelf = shelfRef.current;
    if (!shelf) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setColumns(entry.contentRect.width >= 900 ? 4 : 3);
    });
    observer.observe(shelf);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(desktop.matches);
    update();
    desktop.addEventListener("change", update);
    return () => desktop.removeEventListener("change", update);
  }, []);

  // Desktop Primary uses seven classes + Video Lessons; smaller screens
  // retain Work Books. Keep class IDs and reading order unchanged.
  const tiles: Tile[] = isPrimary && classes.length >= 7
    ? [...classes, ...PRIMARY_EXTRAS.filter((tile) => !isDesktop || tile.id !== "__type_work_books__")]
    : [...classes];
  const rows = groupShelfBooks(tiles, columns);

  const renderBook = (tile: Tile) => {
    const isSelected = selectedBook === tile.id;
    const { line1, line2 } = formatBookName(tile.name);
    return (
      <Button
        key={tile.id}
        variant="ghost"
        aria-label={tile.name}
        onClick={() => handleBookClick(tile.id)}
        className={`shelf-book ${isSelected ? "shelf-book-selected" : ""}`}
      >
        <div
          className="shelf-book-cover"
        >
          <div
            className="shelf-book-spine absolute left-0 top-0 bottom-0"
            style={{ background: "linear-gradient(90deg, rgba(0,0,0,0.3) 0%, rgba(255,255,255,0.08) 50%, rgba(0,0,0,0.15) 100%)" }}
          />
          <div
            className="absolute inset-0 opacity-[0.08]"
            style={{
              backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.5) 1px, transparent 1px)",
              backgroundSize: "8px 8px",
            }}
          />
          <div className="absolute top-[10%] inset-x-0 flex items-center justify-center">
            <div
              className="shelf-book-logo rounded-full overflow-hidden shadow-lg"
              style={{ background: "linear-gradient(135deg, #fff 0%, #f0f0f0 100%)" }}
            >
              <img src={somaLogo} alt="SOMA" className="w-full h-full object-contain p-[5%]" />
            </div>
          </div>
          <div className="shelf-book-label absolute inset-0 flex flex-col items-center justify-end pb-[18%] px-[4%]">
            <p className="shelf-book-title font-extrabold leading-tight text-center drop-shadow-lg uppercase">
              {line1}
            </p>
            {line2 && (
              <p className="shelf-book-title shelf-book-subtitle font-extrabold leading-tight text-center drop-shadow-lg uppercase">
                {line2}
              </p>
            )}
          </div>
          <div
            className="shelf-book-footer absolute bottom-0 left-0 right-0 flex items-center justify-center"
            style={{ background: "rgba(0,0,0,0.15)" }}
          >
            <div className="flex items-center gap-1">
              <div className="shelf-book-dot rounded-full" style={{ background: "rgba(255,255,255,0.35)" }} />
              <div className="shelf-book-dash" style={{ background: "rgba(255,255,255,0.2)" }} />
            </div>
            <div className="flex items-center gap-1">
              <div className="shelf-book-dot rounded-full" style={{ background: "rgba(255,255,255,0.35)" }} />
              <div className="shelf-book-dash" style={{ background: "rgba(255,255,255,0.2)" }} />
            </div>
          </div>
          <div className="absolute top-0 left-0 right-0 h-[1px]" style={{ background: "rgba(255,255,255,0.1)" }} />
        </div>
      </Button>
    );
  };

  const renderShelfBar = () => (
    <div className="shelf-plank relative z-0">
      <div className="shelf-support shelf-support-left absolute z-30"
        style={{
          background: "linear-gradient(135deg, #d4923a 0%, #b87a30 40%, #9a6428 100%)",
          clipPath: "polygon(0 0, 100% 0, 100% 30%, 40% 100%, 0 100%)",
          boxShadow: "2px 2px 4px rgba(0,0,0,0.2)",
        }}
      />
      <div className="shelf-support shelf-support-right absolute z-30"
        style={{
          background: "linear-gradient(225deg, #d4923a 0%, #b87a30 40%, #9a6428 100%)",
          clipPath: "polygon(0 0, 100% 0, 100% 100%, 60% 100%, 0 30%)",
          boxShadow: "-2px 2px 4px rgba(0,0,0,0.2)",
        }}
      />
      <div className="shelf-plank-top relative rounded-t-[2px] overflow-hidden"
        style={{ background: "linear-gradient(180deg, #e8a845 0%, #d4923a 50%, #c8862f 100%)" }}
      >
        <div className="absolute inset-0"
          style={{ backgroundImage: "repeating-linear-gradient(90deg, transparent 0px, transparent 25px, rgba(0,0,0,0.04) 25px, rgba(0,0,0,0.04) 26px)" }}
        />
        <div className="absolute top-0 left-0 right-0 h-[2px]"
          style={{ background: "linear-gradient(90deg, rgba(255,220,150,0.5), rgba(255,220,150,0.8), rgba(255,220,150,0.5))" }}
        />
      </div>
      <div className="shelf-plank-front relative overflow-hidden"
        style={{ background: "linear-gradient(180deg, #c47e2a 0%, #b06a20 30%, #9a5a1a 60%, #8a4e18 100%)" }}
      >
        <div className="absolute inset-0"
          style={{ backgroundImage: "repeating-linear-gradient(90deg, transparent 0px, transparent 30px, rgba(0,0,0,0.05) 30px, rgba(0,0,0,0.05) 31px)" }}
        />
        <div className="absolute top-0 left-0 right-0 h-[1px]" style={{ background: "rgba(210,160,90,0.5)" }} />
        <div className="absolute bottom-0 left-0 right-0 h-[1px]" style={{ background: "rgba(60,30,10,0.4)" }} />
      </div>
      <div className="shelf-plank-shadow"
        style={{
          background: "linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0.04) 50%, transparent 100%)",
          borderRadius: "0 0 50% 50%",
        }}
      />
    </div>
  );

  return (
    <div className="wooden-library relative bg-background overflow-hidden flex flex-col">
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

        <div
          ref={shelfRef}
          className={`bookshelf-stage ${isPrimary && isDesktop ? "bookshelf-primary-desktop" : ""}`}
          style={{ "--shelf-columns": columns, "--shelf-visible-rows": Math.min(3, Math.max(1, rows.length)) } as CSSProperties}
        >
          <div className={`bookshelf-rows ${shelfNeedsScroll(rows.length) ? "bookshelf-scroll" : ""}`}>
            {rows.map((row, idx) => (
              <div key={idx} className="bookshelf-row">
                <div className="bookshelf-books">
                  {row.map((tile) => renderBook(tile))}
                </div>
                {renderShelfBar()}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookshelfSelector;
