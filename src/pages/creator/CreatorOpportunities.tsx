import { Link } from "react-router-dom";
import { Sparkles, ChevronRight } from "lucide-react";

const items = [
  { text: "Create more revision content for your top performing class.", to: "/library?upload=1" },
  { text: "There is high demand for Science practical explanations.", to: "/studio/videos/upload" },
  { text: "Short revision videos (5–7 mins) are trending this month.", to: "/studio/videos/upload" },
  { text: "Consider live Q&A sessions before exams.", to: "/go-live" },
  { text: "Browse teaching opportunities on the jobs board.", to: "/jobs" },
];

const CreatorOpportunities = () => (
  <div className="space-y-4">
    <h1 className="text-xl font-bold tracking-tight">Opportunities</h1>
    <ul className="rounded-2xl border border-border/70 bg-background p-2">
      {items.map((o) => (
        <li key={o.text}>
          <Link to={o.to} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm hover:bg-muted">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="flex-1 text-muted-foreground">{o.text}</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  </div>
);

export default CreatorOpportunities;
