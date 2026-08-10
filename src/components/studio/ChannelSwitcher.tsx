import { Check, ChevronDown, Building2, GraduationCap, Briefcase, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useStudioChannel } from "@/hooks/useStudioChannel";

const ICONS = {
  personal: User,
  school: Building2,
  exam_board: GraduationCap,
  provider: Briefcase,
} as const;

export function ChannelSwitcher() {
  const { channel, channels, setChannel } = useStudioChannel();
  if (!channel) return null;
  const Icon = ICONS[channel.type] ?? User;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2 max-w-[220px]">
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{channel.name}</span>
          <ChevronDown className="h-3 w-3 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>Switch channel</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {channels.map((c) => {
          const I = ICONS[c.type] ?? User;
          return (
            <DropdownMenuItem key={c.id} onClick={() => setChannel(c)} className="gap-2">
              <I className="h-4 w-4" />
              <span className="flex-1 truncate">{c.name}</span>
              <span className="text-[10px] uppercase text-muted-foreground">{c.type.replace("_", " ")}</span>
              {c.id === channel.id && <Check className="h-3 w-3" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
