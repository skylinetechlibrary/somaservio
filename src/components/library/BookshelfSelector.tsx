import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import somaLogo from "@/assets/soma-logo-new.png";
import woodenShelf from "@/assets/wooden-shelf.png";
import { CLASS_LEVELS_BY_EDUCATION, EDUCATION_LEVELS } from "@/lib/constants";
import type { ClassLevel, EducationLevel } from "@/lib/constants";

interface BookshelfSelectorProps {
  educationLevel: EducationLevel;
  onSelectClass: (cls: ClassLevel) => void;
  onBack: () => void;
  onChangeLevel: (level: EducationLevel) => void;
}

const BOOK_COLORS = [
  "from-orange-500 to-red-500",
  "from-amber-500 to-orange-600",
  "from-orange-600 to-rose-500",
  "from-yellow-500 to-orange-500",
  "from-red-500 to-orange-600",
  "from-orange-400 to-red-600",
  "from-amber-600 to-red-500",
];

const BookshelfSelector = ({ educationLevel, onSelectClass, onBack, onChangeLevel }: BookshelfSelectorProps) => {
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

  const currentLevelName = EDUCATION_LEVELS.find(l => l.id === educationLevel)?.name || "";

  return (
    <div className="min-h-[70vh] pb-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-2 px-2">
        <Button variant="ghost" size="sm" onClick={onBack} className="text-amber-300 hover:text-amber-100 hover:bg-amber-900/30">
          <ArrowLeft className="h-4 w-4 mr-1" />
          Door
        </Button>
        {/* Level switcher tabs */}
        <div className="flex gap-1 overflow-x-auto scrollbar-none">
          {EDUCATION_LEVELS.map((level) => (
            <button
              key={level.id}
              onClick={() => onChangeLevel(level.id as EducationLevel)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-medium whitespace-nowrap transition-all ${
                educationLevel === level.id
                  ? "bg-amber-600 text-white shadow-md"
                  : "bg-amber-900/30 text-amber-300/70 hover:bg-amber-800/40"
              }`}
            >
              {level.name.replace(' Level', '').replace('/Nursery', '')}
            </button>
          ))}
        </div>
      </div>

      <h2 className="text-center text-lg font-bold text-amber-100 mb-1">
        Choose a Class from the Shelf
      </h2>
      <p className="text-center text-xs text-amber-300/50 mb-6">{currentLevelName}</p>

      {/* Shelves */}
      <div className="space-y-2 max-w-lg mx-auto px-3">
        {shelves.map((shelfClasses, shelfIdx) => (
          <div key={shelfIdx} className="relative">
            {/* Books on shelf */}
            <div className="flex justify-center gap-2 md:gap-3 pb-1 relative z-10">
              {shelfClasses.map((cls, bookIdx) => {
                const isSelected = selectedBook === cls.id;
                const colorIdx = (shelfIdx * 5 + bookIdx) % BOOK_COLORS.length;
                
                return (
                  <button
                    key={cls.id}
                    onClick={() => handleBookClick(cls.id)}
                    className={`relative flex flex-col items-center transition-all duration-500 ease-out group ${
                      isSelected
                        ? "scale-125 -translate-y-6 z-20"
                        : "hover:-translate-y-2 hover:scale-105"
                    }`}
                  >
                    {/* Book */}
                    <div
                      className={`relative w-14 h-20 md:w-16 md:h-24 rounded-sm shadow-lg bg-gradient-to-br ${BOOK_COLORS[colorIdx]} overflow-hidden ${
                        isSelected ? "shadow-2xl shadow-amber-500/40 ring-2 ring-amber-300" : "group-hover:shadow-xl"
                      }`}
                    >
                      {/* Book spine effect */}
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-black/20" />
                      <div className="absolute left-1 top-0 bottom-0 w-[1px] bg-white/10" />
                      
                      {/* SOMA logo */}
                      <div className="absolute top-1.5 left-1/2 -translate-x-1/2">
                        <img src={somaLogo} alt="" className="h-4 w-4 rounded-full opacity-90" />
                      </div>

                      {/* Class name on book cover */}
                      <div className="absolute inset-0 flex items-center justify-center p-1.5 pt-6">
                        <div className="bg-white/90 rounded-sm px-1 py-0.5 w-full">
                          <p className="text-[7px] md:text-[8px] font-extrabold text-gray-800 text-center leading-tight uppercase">
                            {cls.name.replace('Primary ', 'P').replace('Senior ', 'S').replace('Baby ', 'Baby\n').replace('Middle ', 'Mid\n').replace('Top ', 'Top\n').replace('Certificate', 'Cert').replace('Diploma', 'Dip').replace('Year ', 'Y')}
                          </p>
                        </div>
                      </div>

                      {/* Book bottom edge */}
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/15" />
                    </div>

                    {/* Book label below */}
                    <p className={`text-[8px] md:text-[9px] mt-1 font-medium text-center leading-tight max-w-16 ${
                      isSelected ? "text-amber-200" : "text-amber-400/70"
                    }`}>
                      {cls.name}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Wooden shelf */}
            <div className="relative h-5 -mt-1">
              <img
                src={woodenShelf}
                alt=""
                className="w-full h-full object-cover object-top rounded-sm"
              />
              {/* Shelf shadow */}
              <div className="absolute bottom-0 left-2 right-2 h-3 bg-gradient-to-b from-black/20 to-transparent translate-y-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default BookshelfSelector;
