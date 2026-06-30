import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Radio, Calendar, Video } from "lucide-react";

export default function StudioLive() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Live</h1>
        <p className="text-sm text-muted-foreground">Schedule, go live and review your live sessions.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5">
          <Radio className="h-6 w-6 mb-2 text-rose-500" />
          <div className="font-medium">Go live now</div>
          <p className="text-xs text-muted-foreground mt-1">Start an instant live class with your audience.</p>
          <Button asChild className="mt-3 w-full"><Link to="/go-live">Go live</Link></Button>
        </Card>
        <Card className="p-5">
          <Calendar className="h-6 w-6 mb-2 text-primary" />
          <div className="font-medium">Schedule</div>
          <p className="text-xs text-muted-foreground mt-1">Plan a session and notify your followers.</p>
          <Button asChild variant="outline" className="mt-3 w-full"><Link to="/go-live">Schedule</Link></Button>
        </Card>
        <Card className="p-5">
          <Video className="h-6 w-6 mb-2 text-emerald-500" />
          <div className="font-medium">Watch live</div>
          <p className="text-xs text-muted-foreground mt-1">Browse what's live across Soma Konnect.</p>
          <Button asChild variant="outline" className="mt-3 w-full"><Link to="/live-now">Open</Link></Button>
        </Card>
      </div>
      <Card className="p-5">
        <div className="font-medium mb-1">Live analytics & recording management</div>
        <p className="text-sm text-muted-foreground">Detailed live analytics and replay management are coming in Phase 2.</p>
      </Card>
    </div>
  );
}
