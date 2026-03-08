import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import somaLogo from "@/assets/soma-logo-new.png";
import woodShelf from "@/assets/wood-shelf.png";
import libraryBg from "@/assets/library-bg.jpg";
import { CLASS_LEVELS_BY_EDUCATION, EDUCATION_LEVELS } from "@/lib/constants";
import type { ClassLevel, EducationLevel } from "@/lib/constants";

interface BookshelfSelectorProps {
  educationLevel: EducationLevel;
  onSelectClass: (cls: ClassLevel) => void;
  onBack: () => void;
  onChangeLevel: (level: EducationLevel) => void;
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

const BookshelfSelector = ({ educationLevel, onSelectClass, onBack, onChangeLevel }: BookshelfSelectorProps) => {
  const [selectedBook, setSelectedBook] = useState<string | null>(null);
  const classes = CLASS_LEVELS_BY_EDUCATION[educationLevel] || [];

  // Split classes into shelf rows of 3
  const shelves: typeof classes[] = [];
  for (let i = 0; i < classes.length; i += 3) {
    shelves.push(classes.slice(i, i + 3) as any);
  }

  const handleBookClick = (classId: string) => {
    setSelectedBook(classId);
    setTimeout(() => {
      onSelectClass(classId as ClassLevel);
    }, 500);
  };

  // Format class name for book display
  const formatBookName = (name: string) => {
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return { line1: parts[0], line2: parts.slice(1).join(' ') };
    }
    return { line1: name, line2: '' };
  };

  return (
    <div
      className="min-h-screen relative bg-cover bg-center bg-no-repeat pb-20"
      style={{ backgroundImage: `url(${libraryBg})` }}
    >
      {/* Dark overlay for readability */}
      <div className="absolute inset-0 bg-black/30" />

      {/* Content */}
      <div className="relative z-10">
        {/* Header bar */}
        <div className="flex items-center justify-between px-3 pt-3 pb-2">
          <Button variant="ghost" size="sm" onClick={onBack} className="text-amber-200 hover:text-white hover:bg-amber-900/40">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Door
          </Button>
          <div className="flex gap-1 overflow-x-auto scrollbar-none">
            {EDUCATION_LEVELS.map((level) => (
              <button
                key={level.id}
                onClick={() => onChangeLevel(level.id as EducationLevel)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-medium whitespace-nowrap transition-all ${
                  educationLevel === level.id
                    ? "bg-amber-600 text-white shadow-md"
                    : "bg-black/40 text-amber-200/80 hover:bg-black/50"
                }`}
              >
                {level.name.replace(' Level', '').replace('/Nursery', '')}
              </button>
            ))}
          </div>
        </div>

        {/* Title plaque */}
        <div className="mx-auto w-fit mb-4">
          <div className="bg-gradient-to-b from-amber-700 to-amber-800 border-2 border-amber-600 rounded-md px-6 py-2 shadow-lg">
            <h2 className="text-amber-100 text-lg md:text-xl font-bold tracking-wider italic text-center" style={{ fontFamily: "'Georgia', serif" }}>
              SOMA Learning Library
            </h2>
          </div>
        </div>

        {/* Shelves */}
        <div className="space-y-1 max-w-md mx-auto px-4 pb-28">
          {shelves.map((shelfClasses, shelfIdx) => (
            <div key={shelfIdx} className="relative">
              {/* Books on shelf */}
              <div className="flex justify-center gap-2 px-2 pb-0 relative z-10">
                {shelfClasses.map((cls, bookIdx) => {
                  const isSelected = selectedBook === cls.id;
                  const styleIdx = (shelfIdx * 3 + bookIdx) % BOOK_STYLES.length;
                  const style = BOOK_STYLES[styleIdx];
                  const { line1, line2 } = formatBookName(cls.name);

                  return (
                    <button
                      key={cls.id}
                      onClick={() => handleBookClick(cls.id)}
                      className={`relative transition-all duration-500 ease-out flex-1 max-w-[120px] ${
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
                          <div className="relative">
                            <div className="w-5 h-5 bg-yellow-400 rounded-full flex items-center justify-center shadow-sm">
                              <svg viewBox="0 0 24 24" className="w-3 h-3 text-yellow-800" fill="currentColor">
                                <path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z" />
                              </svg>
                            </div>
                          </div>
                          <span className="text-white font-bold text-[9px] drop-shadow-sm tracking-wide">SOMA</span>
                        </div>

                        {/* Class name */}
                        <div className="absolute inset-0 flex flex-col items-center justify-center pt-5 px-2">
                          <p className="text-white font-extrabold text-sm md:text-base leading-tight text-center drop-shadow-md uppercase">
                            {line1}
                          </p>
                          {line2 && (
                            <p className="text-white font-extrabold text-base md:text-lg leading-tight text-center drop-shadow-md uppercase">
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

              {/* Wooden shelf */}
              <div className="relative h-8 -mt-1 z-0">
                <img
                  src={woodShelf}
                  alt=""
                  className="w-full h-full object-fill"
                />
                {/* Shelf shadow below */}
                <div className="absolute bottom-0 left-4 right-4 h-4 bg-gradient-to-b from-black/15 to-transparent translate-y-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default BookshelfSelector;
