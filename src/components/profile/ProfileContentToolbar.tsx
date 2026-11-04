import { useState } from "react";
import { ArrowDownWideNarrow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import ProfileSearch from "./ProfileSearch";
import ProfileSortToggle from "./ProfileSortToggle";
import { useIsMobile } from "@/hooks/use-mobile";
import type { ProfileContentSort } from "@/lib/profile-content-sort";

export default function ProfileContentToolbar({ value, onChange, sort, onSortChange, label, placeholder }: {
  value: string; onChange: (value: string) => void; sort: ProfileContentSort;
  onSortChange: (value: ProfileContentSort) => void; label: string; placeholder: string;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const isMobile = useIsMobile();
  return <div className="flex min-w-0 items-center gap-2">
    <ProfileSearch value={value} onChange={onChange} label={label} placeholder={placeholder} onOpenChange={setSearchOpen} />
    {isMobile && (searchOpen || value) ? <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="h-8 w-8 shrink-0" aria-label={`Sort ${label}`}><ArrowDownWideNarrow className="h-4 w-4" /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end"><DropdownMenuRadioGroup value={sort} onValueChange={(next) => { if (next === "latest" || next === "popular" || next === "oldest") onSortChange(next); }}>
        <DropdownMenuRadioItem value="latest">Latest</DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="popular">Popular</DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="oldest">Oldest</DropdownMenuRadioItem>
      </DropdownMenuRadioGroup></DropdownMenuContent>
    </DropdownMenu> : <ProfileSortToggle value={sort} onChange={onSortChange} label={label} />}
  </div>;
}