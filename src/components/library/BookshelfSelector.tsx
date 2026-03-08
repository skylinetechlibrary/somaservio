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

const BookshelfSelector = ({ educationLevel, onSelectClass, onBack }: BookshelfSelectorProps) => {
  const [selectedBook, setSelectedBook] = useState<string | null>(null);
  const classes = CLASS_LEVELS_BY_EDUCATION[educationLevel] || [];

  // Split into rows of 3 on mobile, 4 on larger
  const shelves: typeof classes[] = [];
  const perShelf = 3; // base, CSS will handle responsive
  for (let i = 0; i < classes.length; i += perShelf) {
    shelves.push(classes.slice(i, i + perShelf) as any);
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
      <div className="relative z-10">
        {/* Header */}
        <div className="flex items-center justify-between px-3 pt-3 pb-2">
          <Button variant="ghost" size="sm" onClick={onBack} className="text-muted-foreground hover:text-foreground hover:bg-muted">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Door
          </Button>
        </div>

        {/* Title */}
        <div className="mx-auto w-fit mb-6">
          <h2 className="text-foreground text-base md:text-lg font-bold tracking-wide text-center italic">
            Choose One Class From the Shelf to Continue:
          </h2>
        </div>

        {/* Shelves */}
        <div className="space-y-0 max-w-3xl mx-auto px-2 pb-28">
          {shelves.map((shelfClasses, shelfIdx) => (
            <div key={shelfIdx} className="relative mb-4">
              {/* Books sitting on shelf */}
              <div className="flex justify-center gap-2 sm:gap-4 md:gap-5 px-6 sm:px-10 pb-0 relative z-10">
                {shelfClasses.map((cls, bookIdx) => {
                  const isSelected = selectedBook === cls.id;
                  const { line1, line2 } = formatBookName(cls.name);

                  return (
                    <button
                      key={cls.id}
                      onClick={() => handleBookClick(cls.id)}
                      className={`relative flex-1 max-w-[120px] sm:max-w-[140px] md:max-w-[160px] transition-all duration-300 ease-out ${
                        isSelected
                          ? "scale-110 -translate-y-6 z-20"
                          : "hover:scale-[1.08] hover:-translate-y-2 hover:z-20"
                      }`}
                      style={{
                        filter: isSelected ? 'drop-shadow(0 8px 20px rgba(0,0,0,0.4))' : 'drop-shadow(0 4px 8px rgba(0,0,0,0.25))',
                      }}
                    >
                      {/* Book body */}
                      <div
                        className="relative w-full overflow-hidden"
                        style={{
                          aspectRatio: '3/4',
                          background: 'linear-gradient(160deg, #2d7a3a 0%, #1a5e28 40%, #145220 70%, #0f4018 100%)',
                          borderRadius: '3px 6px 6px 3px',
                          boxShadow: isSelected
                            ? '4px 4px 15px rgba(0,0,0,0.5), inset -2px 0 4px rgba(0,0,0,0.2)'
                            : '3px 3px 8px rgba(0,0,0,0.35), inset -2px 0 4px rgba(0,0,0,0.15)',
                        }}
                      >
                        {/* Spine highlight */}
                        <div className="absolute left-0 top-0 bottom-0 w-[4px]"
                          style={{ background: 'linear-gradient(90deg, rgba(0,0,0,0.3) 0%, rgba(255,255,255,0.08) 50%, rgba(0,0,0,0.15) 100%)' }}
                        />

                        {/* Subtle dot pattern overlay */}
                        <div className="absolute inset-0 opacity-[0.08]"
                          style={{
                            backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.5) 1px, transparent 1px)',
                            backgroundSize: '8px 8px',
                          }}
                        />

                        {/* SOMA Logo circle */}
                        <div className="absolute top-[10%] left-1/2 -translate-x-1/2 flex items-center justify-center">
                          <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full overflow-hidden border-2 border-amber-400/80 shadow-lg"
                            style={{ background: 'linear-gradient(135deg, #fff 0%, #f0f0f0 100%)' }}
                          >
                            <img src={somaLogo} alt="SOMA" className="w-full h-full object-contain p-1" />
                          </div>
                        </div>

                        {/* Class name */}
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

                        {/* Bottom decorative bar */}
                        <div className="absolute bottom-0 left-0 right-0 h-[14px] flex items-center justify-center gap-3 px-3"
                          style={{ background: 'rgba(0,0,0,0.15)' }}
                        >
                          <div className="flex items-center gap-1">
                            <div className="w-[6px] h-[6px] rounded-full" style={{ background: 'rgba(255,255,255,0.35)' }} />
                            <div className="w-[16px] h-[2px]" style={{ background: 'rgba(255,255,255,0.2)' }} />
                          </div>
                          <div className="flex items-center gap-1">
                            <div className="w-[6px] h-[6px] rounded-full" style={{ background: 'rgba(255,255,255,0.35)' }} />
                            <div className="w-[16px] h-[2px]" style={{ background: 'rgba(255,255,255,0.2)' }} />
                          </div>
                        </div>

                        {/* Top edge highlight */}
                        <div className="absolute top-0 left-0 right-0 h-[1px]" style={{ background: 'rgba(255,255,255,0.1)' }} />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* === WOODEN SHELF === */}
              <div className="relative z-0 mx-2 sm:mx-4">
                {/* Left triangular bracket */}
                <div className="absolute -left-1 sm:left-0 top-[6px] z-30"
                  style={{
                    width: '22px',
                    height: '28px',
                    background: 'linear-gradient(135deg, #d4923a 0%, #b87a30 40%, #9a6428 100%)',
                    clipPath: 'polygon(0 0, 100% 0, 100% 30%, 40% 100%, 0 100%)',
                    boxShadow: '2px 2px 4px rgba(0,0,0,0.2)',
                  }}
                />
                {/* Right triangular bracket */}
                <div className="absolute -right-1 sm:right-0 top-[6px] z-30"
                  style={{
                    width: '22px',
                    height: '28px',
                    background: 'linear-gradient(225deg, #d4923a 0%, #b87a30 40%, #9a6428 100%)',
                    clipPath: 'polygon(0 0, 100% 0, 100% 100%, 60% 100%, 0 30%)',
                    boxShadow: '-2px 2px 4px rgba(0,0,0,0.2)',
                  }}
                />

                {/* Shelf top surface */}
                <div className="relative h-[10px] rounded-t-[2px] overflow-hidden"
                  style={{
                    background: 'linear-gradient(180deg, #e8a845 0%, #d4923a 50%, #c8862f 100%)',
                  }}
                >
                  {/* Wood grain lines */}
                  <div className="absolute inset-0"
                    style={{
                      backgroundImage: 'repeating-linear-gradient(90deg, transparent 0px, transparent 25px, rgba(0,0,0,0.04) 25px, rgba(0,0,0,0.04) 26px)',
                    }}
                  />
                  {/* Top highlight */}
                  <div className="absolute top-0 left-0 right-0 h-[2px]"
                    style={{ background: 'linear-gradient(90deg, rgba(255,220,150,0.5), rgba(255,220,150,0.8), rgba(255,220,150,0.5))' }}
                  />
                </div>

                {/* Shelf front face — thick visible edge */}
                <div className="relative h-[18px] overflow-hidden"
                  style={{
                    background: 'linear-gradient(180deg, #c47e2a 0%, #b06a20 30%, #9a5a1a 60%, #8a4e18 100%)',
                  }}
                >
                  {/* Wood grain on front */}
                  <div className="absolute inset-0"
                    style={{
                      backgroundImage: 'repeating-linear-gradient(90deg, transparent 0px, transparent 30px, rgba(0,0,0,0.05) 30px, rgba(0,0,0,0.05) 31px)',
                    }}
                  />
                  {/* Top line of front face */}
                  <div className="absolute top-0 left-0 right-0 h-[1px]" style={{ background: 'rgba(210,160,90,0.5)' }} />
                  {/* Bottom shadow line */}
                  <div className="absolute bottom-0 left-0 right-0 h-[1px]" style={{ background: 'rgba(60,30,10,0.4)' }} />
                </div>

                {/* Shadow below shelf */}
                <div className="h-4 mx-6"
                  style={{
                    background: 'linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(0,0,0,0.04) 50%, transparent 100%)',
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
