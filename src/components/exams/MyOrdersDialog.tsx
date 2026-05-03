import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, Loader2, PartyPopper, Truck } from "lucide-react";

interface MyOrdersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface OrderRow {
  id: string;
  exam_board_id: string;
  total_amount: number | null;
  price: number | null;
  order_status: string | null;
  processing_message: string | null;
  created_at: string;
  processed_at: string | null;
  completed_at: string | null;
  exam_boards?: { board_name: string } | null;
}

interface ItemRow {
  id: string;
  order_id: string;
  level: string;
  class: string;
  subject: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

const isPending = (s: string | null) => !s || s === "pending";
const isProcessed = (s: string | null) => s === "processed" || s === "processing";
const isCompleted = (s: string | null) => s === "completed" || s === "delivered";

export const MyOrdersDialog = ({ open, onOpenChange }: MyOrdersDialogProps) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [items, setItems] = useState<Record<string, ItemRow[]>>({});
  const [tab, setTab] = useState("pending");
  const [thankYou, setThankYou] = useState(false);

  useEffect(() => {
    if (open) load();
  }, [open]);

  useEffect(() => {
    if (!thankYou) return;
    const t = setTimeout(() => setThankYou(false), 30000);
    return () => clearTimeout(t);
  }, [thankYou]);

  const load = async () => {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setLoading(false); return; }

    const { data, error } = await supabase
      .from("exam_orders")
      .select("id, exam_board_id, total_amount, price, order_status, processing_message, created_at, processed_at, completed_at, exam_boards(board_name)")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false });

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setLoading(false);
      return;
    }
    const list = (data || []) as any as OrderRow[];
    setOrders(list);

    if (list.length) {
      const ids = list.map(o => o.id);
      const { data: it } = await supabase
        .from("exam_order_items")
        .select("*")
        .in("order_id", ids);
      const grouped: Record<string, ItemRow[]> = {};
      (it || []).forEach((r: any) => {
        (grouped[r.order_id] ||= []).push(r);
      });
      setItems(grouped);
    } else {
      setItems({});
    }
    setLoading(false);
  };

  const filtered = useMemo(() => {
    return orders.filter(o => {
      if (tab === "pending") return isPending(o.order_status);
      if (tab === "processed") return isProcessed(o.order_status);
      return isCompleted(o.order_status);
    });
  }, [orders, tab]);

  const confirmReceived = async (orderId: string) => {
    const { error } = await supabase
      .from("exam_orders")
      .update({ order_status: "completed", completed_at: new Date().toISOString() } as any)
      .eq("id", orderId);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      return;
    }
    setThankYou(true);
    setTab("completed");
    await load();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>My Orders</DialogTitle>
          </DialogHeader>

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="processed">Processed</TabsTrigger>
              <TabsTrigger value="completed">Completed</TabsTrigger>
            </TabsList>

            {["pending", "processed", "completed"].map(t => (
              <TabsContent key={t} value={t} className="space-y-3 mt-4">
                {loading ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
                ) : filtered.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No {t} orders</p>
                ) : (
                  filtered.map(o => {
                    const total = parseFloat(String(o.total_amount || o.price || 0));
                    const its = items[o.id] || [];
                    return (
                      <Card key={o.id}>
                        <CardContent className="p-4 space-y-3">
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <p className="font-semibold">{o.exam_boards?.board_name || "Exam Board"}</p>
                              <p className="text-xs text-muted-foreground">
                                {new Date(o.created_at).toLocaleString()}
                              </p>
                            </div>
                            <Badge variant={isCompleted(o.order_status) ? "default" : isProcessed(o.order_status) ? "default" : "secondary"}>
                              {isCompleted(o.order_status) ? "Completed" : isProcessed(o.order_status) ? "Processed" : "Pending"}
                            </Badge>
                          </div>

                          {its.length > 0 && (
                            <div className="text-sm space-y-1 border-t pt-2">
                              {its.map(i => (
                                <div key={i.id} className="flex justify-between">
                                  <span>{i.class} · {i.subject} × {i.quantity}</span>
                                  <span>UGX {Number(i.subtotal).toLocaleString()}/=</span>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex justify-between font-bold border-t pt-2">
                            <span>Total</span>
                            <span>UGX {total.toLocaleString()}/=</span>
                          </div>

                          {isProcessed(o.order_status) && o.processing_message && (
                            <div className="rounded-md bg-primary/10 border border-primary/30 p-3 text-sm">
                              <div className="flex items-center gap-2 font-semibold mb-1">
                                <Truck className="h-4 w-4" />
                                Delivery Update
                              </div>
                              <p>{o.processing_message}</p>
                            </div>
                          )}

                          {isProcessed(o.order_status) && (
                            <Button onClick={() => confirmReceived(o.id)} className="w-full">
                              <CheckCircle2 className="h-4 w-4 mr-2" />
                              Confirm Received
                            </Button>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </TabsContent>
            ))}
          </Tabs>
        </DialogContent>
      </Dialog>

      <Dialog open={thankYou} onOpenChange={setThankYou}>
        <DialogContent className="max-w-sm text-center">
          <div className="flex flex-col items-center gap-3 py-4">
            <div className="rounded-full bg-primary/10 p-4">
              <PartyPopper className="h-10 w-10 text-primary" />
            </div>
            <DialogTitle className="text-xl">Thank you!</DialogTitle>
            <p className="text-sm text-muted-foreground">
              Thank you for using SOMA Exams. Your order has been successfully received.
            </p>
            <p className="text-xs text-muted-foreground">This message will close automatically.</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
