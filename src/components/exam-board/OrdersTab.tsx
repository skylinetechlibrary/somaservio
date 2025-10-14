import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, Package } from "lucide-react";

interface Order {
  id: string;
  user_name: string;
  user_email: string;
  exam_id: string;
  price: number;
  order_status: string;
  quantity: number;
  created_at: string;
  phone_number: string | null;
  delivery_address: string | null;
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

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      pending: "secondary",
      processed: "default",
      delivered: "default",
    };
    return <Badge variant={variants[status] || "outline"}>{status}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Orders</h2>
        <p className="text-muted-foreground">Manage orders for your exams</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Orders</CardTitle>
        </CardHeader>
        <CardContent>
          {orders.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No orders yet</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Buyer</TableHead>
                  <TableHead>Exam</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{order.user_name}</p>
                        <p className="text-sm text-muted-foreground">{order.user_email}</p>
                      </div>
                    </TableCell>
                    <TableCell>{order.exams.title}</TableCell>
                    <TableCell>{order.quantity}</TableCell>
                    <TableCell>{order.price.toLocaleString()} UGX</TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {order.phone_number && <p>{order.phone_number}</p>}
                        {order.delivery_address && <p className="text-muted-foreground">{order.delivery_address}</p>}
                      </div>
                    </TableCell>
                    <TableCell>{getStatusBadge(order.order_status)}</TableCell>
                    <TableCell>{new Date(order.created_at).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        {order.order_status === 'pending' && (
                          <Button
                            size="sm"
                            onClick={() => handleStatusUpdate(order.id, 'processed')}
                          >
                            <Package className="h-4 w-4 mr-1" />
                            Process
                          </Button>
                        )}
                        {order.order_status === 'processed' && (
                          <Button
                            size="sm"
                            onClick={() => handleStatusUpdate(order.id, 'delivered')}
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Deliver
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};