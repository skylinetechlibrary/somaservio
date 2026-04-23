import React from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Volume2, VolumeX, BookOpen, ScrollText,
  ZoomIn, ZoomOut, Moon, Sun, Download, ChevronLeft, ChevronRight,
} from "lucide-react";

interface ViewerControlsProps {
  currentPage: number;
  totalPages: number;
  onPrevPage: () => void;
  onNextPage: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  bookletMode: boolean;
  onToggleMode: () => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  darkReading: boolean;
  onToggleDarkReading: () => void;
  onDownload?: () => void;
  isPdf: boolean;
  twoPage?: boolean;
}

const ViewerControls: React.FC<ViewerControlsProps> = ({
  currentPage, totalPages, onPrevPage, onNextPage,
  soundEnabled, onToggleSound,
  bookletMode, onToggleMode,
  zoom, onZoomIn, onZoomOut,
  darkReading, onToggleDarkReading,
  onDownload, isPdf, twoPage,
}) => {
  const pageLabel = twoPage && currentPage + 1 <= totalPages
    ? `${currentPage}–${currentPage + 1} / ${totalPages}`
    : `${currentPage} / ${totalPages}`;

  return (
    <div className="flex flex-col gap-2">
      {/* Page Navigation */}
      {isPdf && totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="icon" onClick={onPrevPage} disabled={currentPage <= 1} className="h-9 w-9 rounded-full">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground font-medium min-w-[110px] text-center">
            {pageLabel}
          </span>
          <Button variant="outline" size="icon" onClick={onNextPage} disabled={currentPage >= totalPages} className="h-9 w-9 rounded-full">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Controls Row */}
      <div className="flex items-center justify-center gap-1 flex-wrap">
        {/* Sound Toggle */}
        {isPdf && totalPages > 1 && (
          <Button variant="ghost" size="icon" onClick={onToggleSound} className="h-8 w-8" title={soundEnabled ? "Mute page flip" : "Enable page flip sound"}>
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </Button>
        )}

        {/* Reading Mode Toggle */}
        {isPdf && totalPages > 1 && (
          <Button variant="ghost" size="icon" onClick={onToggleMode} className="h-8 w-8" title={bookletMode ? "Switch to Scroll" : "Switch to Booklet"}>
            {bookletMode ? <ScrollText className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}
          </Button>
        )}

        {/* Zoom */}
        <Button variant="ghost" size="icon" onClick={onZoomOut} disabled={zoom <= 0.5} className="h-8 w-8" title="Zoom out">
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span className="text-xs text-muted-foreground w-10 text-center">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" size="icon" onClick={onZoomIn} disabled={zoom >= 3} className="h-8 w-8" title="Zoom in">
          <ZoomIn className="h-4 w-4" />
        </Button>

        {/* Dark Reading */}
        <Button variant="ghost" size="icon" onClick={onToggleDarkReading} className="h-8 w-8" title="Toggle reading theme">
          {darkReading ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        {/* Download */}
        {onDownload && (
          <Button variant="ghost" size="icon" onClick={onDownload} className="h-8 w-8" title="Download">
            <Download className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
};

export default ViewerControls;
