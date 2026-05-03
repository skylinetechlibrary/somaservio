import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, Package, ChevronDown, ChevronUp, Truck } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface OrderItem {
  id: string;
  level: string;
  class: string;
  subject: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

interface Order {
  id: string;
  user_name: string;
  user_email: string;
  exam_id: string;
  price: number;
  total_amount: number;
  order_status: string;
  quantity: number;
  created_at: string;
  phone_number: string | null;
  delivery_address: string | null;
  order_type: string;
  processing_message?: string | null;
  exams: {
    title: string;
  };
}

interface OrdersTabProps {
  orders: Order[];
  onOrdersChange: () => void;
}

export const OrdersTab = ({ orders, onOrdersChange }: OrdersTabProps) => {
  const { toast } = useToast();
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());
  const [orderItems, setOrderItems] = useState<Record<string, OrderItem[]>>({});
  const [processingOpen, setProcessingOpen] = useState<Record<string, boolean>>({});
  const [processMsg, setProcessMsg] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<Record<string, boolean>>({});

  const handleProcessOrder = async (orderId: string) => {
    const message = (processMsg[orderId] || "").trim();
    if (!message) {
      toast({ title: "Message required", description: "Please type a delivery message first.", variant: "destructive" });
      return;
    }
    setSubmitting(s => ({ ...s, [orderId]: true }));
    try {
      const { error } = await supabase
        .from('exam_orders')
        .update({
          order_status: 'processed',
          processing_message: message,
          processed_at: new Date().toISOString(),
        } as any)
        .eq('id', orderId);
      if (error) throw error;
      toast({ title: "Order processed", description: "Customer has been notified." });
      setProcessingOpen(p => ({ ...p, [orderId]: false }));
      onOrdersChange();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSubmitting(s => ({ ...s, [orderId]: false }));
    }
  };

  const handleStatusUpdate = async (orderId: string, newStatus: string) => {
    try {
      const updateData: any = {
        order_status: newStatus,
      };

      if (newStatus === 'processed' || newStatus === 'delivered') {
        updateData.processed_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from('exam_orders')
        .update(updateData)
        .eq('id', orderId);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Order marked as ${newStatus}`,
      });
      onOrdersChange();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const loadOrderItems = async (orderId: string) => {
    if (orderItems[orderId]) {
      // Already loaded
      return;
    }

    const { data, error } = await supabase
      .from('exam_order_items')
      .select('*')
      .eq('order_id', orderId);

    if (!error && data) {
      setOrderItems(prev => ({ ...prev, [orderId]: data }));
    }
  };

  const toggleOrderExpand = async (orderId: string) => {
    const newExpanded = new Set(expandedOrders);
    if (expandedOrders.has(orderId)) {
      newExpanded.delete(orderId);
    } else {
      newExpanded.add(orderId);
      await loadOrderItems(orderId);
    }
    setExpandedOrders(newExpanded);
  };

  const getStatusBadge = (status: string) => {
    const label = status === 'completed' || status === 'delivered' ? 'Completed'
      : status === 'processed' || status === 'processing' ? 'Processed'
      : 'Pending';
    const variant: "default" | "secondary" | "outline" =
      label === 'Completed' ? 'default' : label === 'Processed' ? 'default' : 'secondary';
    return <Badge variant={variant}>{label}</Badge>;
  };

  const totalRevenue = orders.reduce((sum, order) => {
    const amount = parseFloat(String(order.total_amount || order.price || 0));
    return sum + amount;
  }, 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Orders</h2>
          <p className="text-muted-foreground">Manage orders for your exams</p>
        </div>
        <Card className="px-4 py-2">
          <p className="text-xs text-muted-foreground">Total Revenue</p>
          <p className="text-xl font-bold">UGX {totalRevenue.toLocaleString()}</p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Orders ({orders.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {orders.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No orders yet</p>
          ) : (
            <div className="space-y-2">
              {orders.map((order) => {
                const isExpanded = expandedOrders.has(order.id);
                const items = orderItems[order.id] || [];
                const orderTotal = parseFloat(String(order.total_amount || order.price || 0));

                return (
                  <Collapsible
                    key={order.id}
                    open={isExpanded}
                    onOpenChange={() => toggleOrderExpand(order.id)}
                  >
                    <Card>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <p className="font-medium">{order.user_name}</p>
                              {getStatusBadge(order.order_status)}
                              <Badge variant="outline">{order.order_type}</Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">{order.user_email}</p>
                            {order.phone_number && (
                              <p className="text-sm text-muted-foreground">{order.phone_number}</p>
                            )}
                            <div className="mt-2 flex items-center gap-4">
                              <span className="text-lg font-bold">
                                UGX {orderTotal.toLocaleString()}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {new Date(order.created_at).toLocaleDateString()}
                              </span>
                            </div>
                          </div>

                          <div className="flex gap-2 items-start">
                            {(order.order_status === 'pending' || !order.order_status) && (
                              <Button
                                size="sm"
                                onClick={() => setProcessingOpen(p => ({ ...p, [order.id]: !p[order.id] }))}
                              >
                                <Package className="h-4 w-4 mr-1" />
                                Process
                              </Button>
                            )}
                            {(order.order_status === 'processed' || order.order_status === 'completed' || order.order_status === 'delivered') && (
                              <Badge variant="outline" className="gap-1">
                                <CheckCircle className="h-3 w-3" />
                                {order.order_status === 'processed' ? 'Awaiting delivery confirmation' : 'Delivered'}
                              </Badge>
                            )}
                            <CollapsibleTrigger asChild>
                              <Button variant="outline" size="sm">
                                {isExpanded ? (
                                  <ChevronUp className="h-4 w-4" />
                                ) : (
                                  <ChevronDown className="h-4 w-4" />
                                )}
                              </Button>
                            </CollapsibleTrigger>
                          </div>
                        </div>

                        {(order.order_status === 'pending' || !order.order_status) && processingOpen[order.id] && (
                          <div className="mt-3 p-3 bg-muted/50 border rounded-md space-y-2">
                            <label className="text-xs font-semibold">Delivery message to customer</label>
                            <div className="flex gap-2">
                              <Input
                                placeholder="e.g. Mr. Joseph Okello will deliver in 4 hours. Contact: 0777777777"
                                value={processMsg[order.id] || ''}
                                onChange={(e) => setProcessMsg(m => ({ ...m, [order.id]: e.target.value }))}
                              />
                              <Button
                                size="sm"
                                disabled={!(processMsg[order.id] || '').trim() || submitting[order.id]}
                                onClick={() => handleProcessOrder(order.id)}
                              >
                                <Truck className="h-4 w-4 mr-1" />
                                {submitting[order.id] ? 'Sending...' : 'Send & Process'}
                              </Button>
                            </div>
                          </div>
                        )}

                        {order.processing_message && order.order_status !== 'pending' && (
                          <div className="mt-3 p-3 bg-primary/5 border border-primary/20 rounded-md text-sm">
                            <p className="text-xs font-semibold mb-1 flex items-center gap-1">
                              <Truck className="h-3 w-3" /> Delivery message sent
                            </p>
                            <p>{order.processing_message}</p>
                          </div>
                        )}

                        <CollapsibleContent className="mt-4">
                          {items.length > 0 ? (
                            <div className="border-t pt-4">
                              <h4 className="font-semibold mb-2">Order Items:</h4>
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Level</TableHead>
                                    <TableHead>Class</TableHead>
                                    <TableHead>Subject</TableHead>
                                    <TableHead>Qty</TableHead>
                                    <TableHead>Unit Price</TableHead>
                                    <TableHead>Subtotal</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {items.map((item) => (
                                    <TableRow key={item.id}>
                                      <TableCell>{item.level}</TableCell>
                                      <TableCell>{item.class}</TableCell>
                                      <TableCell>{item.subject}</TableCell>
                                      <TableCell>{item.quantity}</TableCell>
                                      <TableCell>
                                        UGX {parseFloat(String(item.unit_price)).toLocaleString()}
                                      </TableCell>
                                      <TableCell className="font-medium">
                                        UGX {parseFloat(String(item.subtotal)).toLocaleString()}
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          ) : (
                            <div className="border-t pt-4">
                              <p className="text-sm text-muted-foreground">No detailed items available</p>
                              <p className="text-sm mt-1">Exam: {order.exams.title}</p>
                              <p className="text-sm">Quantity: {order.quantity}</p>
                            </div>
                          )}
                          {order.delivery_address && (
                            <div className="mt-3 p-3 bg-muted rounded-md">
                              <p className="text-xs font-semibold mb-1">Delivery Address:</p>
                              <p className="text-sm">{order.delivery_address}</p>
                            </div>
                          )}
                        </CollapsibleContent>
                      </CardContent>
                    </Card>
                  </Collapsible>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};