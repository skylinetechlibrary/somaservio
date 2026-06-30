import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudioChannel } from "@/hooks/useStudioChannel";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ShoppingBag } from "lucide-react";

const fmtUGX = (n: number) => `UGX ${Math.round(n).toLocaleString()}/=`;

export default function StudioOrders() {
  const { channel } = useStudioChannel();
  const enabled = channel?.type === "exam_board" && !!channel.refId;

  const { data, isLoading } = useQuery({
    queryKey: ["studio-exam-orders", channel?.refId],
    enabled,
    queryFn: async () => {
      const { data } = await supabase
        .from("exam_orders")
        .select("*")
        .eq("exam_board_id", channel!.refId!)
        .order("created_at", { ascending: false })
        .limit(50);
      return data ?? [];
    },
  });

  if (!enabled) {
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        Switch to an exam board channel to view orders.
      </Card>
    );
  }

  const orders = data ?? [];
  const revenue = orders.reduce((s, o: any) => s + Number(o.total_amount || 0), 0);
  const completed = orders.filter((o: any) => o.order_status === "completed").length;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Orders</h1>
        <p className="text-sm text-muted-foreground">Past paper and exam orders for {channel?.name}.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Total orders</div>
          <div className="text-2xl font-bold">{orders.length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Completed</div>
          <div className="text-2xl font-bold">{completed}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Revenue (gross)</div>
          <div className="text-2xl font-bold">{fmtUGX(revenue)}</div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground text-xs uppercase">
              <tr>
                <th className="p-3 text-left">Order</th>
                <th className="p-3 text-left">Customer</th>
                <th className="p-3 text-left">Status</th>
                <th className="p-3 text-right">Amount</th>
                <th className="p-3 text-left">Created</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">Loading…</td></tr>
              )}
              {!isLoading && orders.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-muted-foreground">
                    <ShoppingBag className="h-8 w-8 mx-auto mb-2 opacity-60" />
                    No orders yet.
                  </td>
                </tr>
              )}
              {orders.map((o: any) => (
                <tr key={o.id} className="border-t hover:bg-muted/30">
                  <td className="p-3 font-mono text-xs">{o.id.slice(0, 8)}</td>
                  <td className="p-3">{o.user_name ?? "—"}</td>
                  <td className="p-3"><Badge variant="secondary" className="text-[10px] uppercase">{o.order_status ?? "pending"}</Badge></td>
                  <td className="p-3 text-right tabular-nums">{fmtUGX(Number(o.total_amount || 0))}</td>
                  <td className="p-3 text-xs text-muted-foreground">{o.created_at?.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
