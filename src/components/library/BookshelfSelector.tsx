import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import somaLogo from "@/assets/soma-logo-new.png";
import { CLASS_LEVELS_BY_EDUCATION } from "@/lib/constants";
import type { ClassLevel, EducationLevel } from "@/lib/constants";

interface BookshelfSelectorProps {
  educationLevel: EducationLevel;
  onSelectClass: (cls: ClassLevel) => void;
  onBack: () => void;
}

const BOOK_STYLES = [
  { bg: "from-green-500 to-green-600", accent: "bg-green-700" },
  { bg: "from-green-400 to-green-600", accent: "bg-green-700" },
  { bg: "from-blue-500 to-blue-600", accent: "bg-blue-700" },
  { bg: "from-blue-400 to-blue-600", accent: "bg-blue-700" },
  { bg: "from-green-500 to-green-700", accent: "bg-green-800" },
  { bg: "from-blue-500 to-blue-700", accent: "bg-blue-800" },
  { bg: "from-green-600 to-green-700", accent: "bg-green-800" },
];

const BookshelfSelector = ({ educationLevel, onSelectClass, onBack }: BookshelfSelectorProps) => {
  const [selectedBook, setSelectedBook] = useState<string | null>(null);
  const classes = CLASS_LEVELS_BY_EDUCATION[educationLevel] || [];

  // Split classes into shelf rows of 5
  const shelves: typeof classes[] = [];
  for (let i = 0; i < classes.length; i += 5) {
    shelves.push(classes.slice(i, i + 5) as any);
  }

  const handleBookClick = (classId: string) => {
    setSelectedBook(classId);
    setTimeout(() => {
      onSelectClass(classId as ClassLevel);
    }, 500);
  };

  const formatBookName = (name: string) => {
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return { line1: parts[0], line2: parts.slice(1).join(' ') };
    }
    return { line1: name, line2: '' };
  };

  return (
    <div className="min-h-screen relative bg-background pb-20">
      {/* Content */}
      <div className="relative z-10">
        {/* Header bar */}
        <div className="flex items-center justify-between px-3 pt-3 pb-2">
          <Button variant="ghost" size="sm" onClick={onBack} className="text-muted-foreground hover:text-foreground hover:bg-muted">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Door
          </Button>
        </div>

        {/* Title */}
        <div className="mx-auto w-fit mb-6">
          <h2 className="text-foreground text-base md:text-lg font-bold tracking-wide text-center">
            Choose One Class From the Shelf to Continue:
          </h2>
        </div>

        {/* Shelves */}
        <div className="space-y-2 max-w-2xl mx-auto px-4 pb-28">
          {shelves.map((shelfClasses, shelfIdx) => (
            <div key={shelfIdx} className="relative">
              {/* Books on shelf */}
              <div className="flex justify-center gap-1.5 sm:gap-2 px-1 pb-0 relative z-10">
                {shelfClasses.map((cls, bookIdx) => {
                  const isSelected = selectedBook === cls.id;
                  const styleIdx = (shelfIdx * 5 + bookIdx) % BOOK_STYLES.length;
                  const style = BOOK_STYLES[styleIdx];
                  const { line1, line2 } = formatBookName(cls.name);

                  return (
                    <button
                      key={cls.id}
                      onClick={() => handleBookClick(cls.id)}
                      className={`relative transition-all duration-500 ease-out flex-1 max-w-[110px] ${
                        isSelected
                          ? "scale-110 -translate-y-8 z-20"
                          : "hover:-translate-y-2 hover:scale-[1.03]"
                      }`}
                    >
                      {/* Book cover */}
                      <div
                        className={`relative w-full aspect-[3/4] rounded-[3px] shadow-xl bg-gradient-to-br ${style.bg} overflow-hidden ${
                          isSelected ? "shadow-2xl ring-2 ring-amber-300" : ""
                        }`}
                      >
                        {/* Spine edge */}
                        <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-black/25" />
                        <div className="absolute left-[3px] top-0 bottom-0 w-[1px] bg-white/15" />

                        {/* Decorative wave pattern */}
                        <div className="absolute inset-0 opacity-20">
                          <svg viewBox="0 0 100 100" className="w-full h-full">
                            <circle cx="70" cy="20" r="25" fill="white" opacity="0.15" />
                            <circle cx="30" cy="80" r="30" fill="white" opacity="0.1" />
                            <circle cx="80" cy="70" r="15" fill="white" opacity="0.12" />
                          </svg>
                        </div>

                        {/* SOMA branding */}
                        <div className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-1">
                          <div className="w-5 h-5 bg-yellow-400 rounded-full flex items-center justify-center shadow-sm">
                            <svg viewBox="0 0 24 24" className="w-3 h-3 text-yellow-800" fill="currentColor">
                              <path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z" />
                            </svg>
                          </div>
                          <span className="text-white font-bold text-[9px] drop-shadow-sm tracking-wide">SOMA</span>
                        </div>

                        {/* Class name */}
                        <div className="absolute inset-0 flex flex-col items-center justify-center pt-5 px-2">
                          <p className="text-white font-extrabold text-xs sm:text-sm leading-tight text-center drop-shadow-md uppercase">
                            {line1}
                          </p>
                          {line2 && (
                            <p className="text-white font-extrabold text-sm sm:text-base leading-tight text-center drop-shadow-md uppercase">
                              {line2}
                            </p>
                          )}
                        </div>

                        {/* Bottom decorative strip */}
                        <div className="absolute bottom-0 left-0 right-0 h-4 bg-black/10 flex items-center justify-center gap-2 px-2">
                          <div className="flex gap-1">
                            <div className="w-2 h-2 rounded-full bg-white/30" />
                            <div className="w-2 h-2 rounded-full bg-white/20" />
                          </div>
                        </div>

                        {/* Book edge/shadow */}
                        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-black/20" />
                        <div className="absolute top-0 left-0 right-0 h-[1px] bg-white/10" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Wooden shelf — realistic plank style */}
              <div className="relative -mt-0.5 z-0">
                {/* Main shelf plank */}
                <div className="relative h-5 rounded-b-sm overflow-hidden"
                  style={{
                    background: 'linear-gradient(180deg, #C87F3B 0%, #B5712F 30%, #A86424 60%, #9A5A20 100%)',
                  }}
                >
                  {/* Wood grain lines */}
                  <div className="absolute inset-0 opacity-20"
                    style={{
                      backgroundImage: `repeating-linear-gradient(90deg, transparent, transparent 8px, rgba(0,0,0,0.08) 8px, rgba(0,0,0,0.08) 9px)`,
                    }}
                  />
                  {/* Top highlight edge */}
                  <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: 'rgba(255,220,160,0.5)' }} />
                </div>
                {/* Front lip of shelf */}
                <div className="relative h-3 rounded-b-sm overflow-hidden"
                  style={{
                    background: 'linear-gradient(180deg, #8B4E1A 0%, #7A4518 50%, #6B3B14 100%)',
                  }}
                >
                  {/* Wood grain on lip */}
                  <div className="absolute inset-0 opacity-15"
                    style={{
                      backgroundImage: `repeating-linear-gradient(90deg, transparent, transparent 12px, rgba(0,0,0,0.1) 12px, rgba(0,0,0,0.1) 13px)`,
                    }}
                  />
                  {/* Bottom highlight */}
                  <div className="absolute bottom-0 left-0 right-0 h-[1px]" style={{ background: 'rgba(139,78,26,0.6)' }} />
                </div>
                {/* Shadow below shelf */}
                <div className="h-4 mx-2"
                  style={{
                    background: 'linear-gradient(180deg, rgba(0,0,0,0.12) 0%, transparent 100%)',
                    borderRadius: '0 0 50% 50%',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default BookshelfSelector;
