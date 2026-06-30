import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Wallet, Crown, BookOpen, Megaphone, BarChart, Receipt, Banknote, Building2 } from "lucide-react";

const items = [
  { icon: DollarSign, title: "Creator earnings", desc: "Revenue from premium content and views." },
  { icon: Building2, title: "School earnings", desc: "Per-school revenue rollups and splits." },
  { icon: Crown, title: "Premium content", desc: "Paywall videos and resources for subscribers." },
  { icon: BookOpen, title: "Course sales", desc: "Sell bundled courses with structured lessons." },
  { icon: Megaphone, title: "Sponsored content", desc: "Verified sponsorships with disclosure." },
  { icon: BarChart, title: "Advertisement revenue", desc: "Educational-grade ad placements." },
  { icon: Wallet, title: "Wallet", desc: "Single balance across all earning sources." },
  { icon: Banknote, title: "Withdrawals", desc: "Mobile money and bank payout rails." },
  { icon: Receipt, title: "Transaction history", desc: "Full audit trail of earnings and payouts." },
];

export default function StudioMonetization() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Monetization</h1>
          <p className="text-sm text-muted-foreground">Earn from your educational content.</p>
        </div>
        <Badge variant="secondary" className="uppercase">Coming soon</Badge>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map(({ icon: I, title, desc }) => (
          <Card key={title} className="p-5 opacity-90">
            <I className="h-6 w-6 mb-2 text-primary" />
            <div className="font-medium">{title}</div>
            <p className="text-xs text-muted-foreground mt-1">{desc}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
