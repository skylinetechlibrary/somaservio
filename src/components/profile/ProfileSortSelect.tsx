import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ProfileContentSort } from "@/lib/profile-content-sort";

interface ProfileSortSelectProps {
  value: ProfileContentSort;
  onChange: (value: ProfileContentSort) => void;
  label: string;
}

export default function ProfileSortSelect({ value, onChange, label }: ProfileSortSelectProps) {
  return (
    <Select value={value} onValueChange={(next) => {
      if (next === "popular" || next === "latest" || next === "oldest") onChange(next);
    }}>
      <SelectTrigger aria-label={`Sort ${label}`} className="h-9 w-32 shrink-0 border-border bg-background text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="popular">Popular</SelectItem>
        <SelectItem value="latest">Latest</SelectItem>
        <SelectItem value="oldest">Oldest</SelectItem>
      </SelectContent>
    </Select>
  );
}