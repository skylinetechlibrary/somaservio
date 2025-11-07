import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { DollarSign, Package, TrendingUp, Users } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface OrderStats {
  totalOrders: number;
  totalRevenue: number;
  pendingOrders: number;
  completedOrders: number;
}

interface TopExamBoard {
  board_name: string;
  total_orders: number;
  total_revenue: number;
}

interface Order {
  id: string;
  user_name: string;
  user_email: string;
  total_amount: number;
  order_status: string;
  created_at: string;
  exam_boards: {
    board_name: string;
  } | null;
}

export const ExamOrdersAnalytics = () => {
  const [stats, setStats] = useState<OrderStats>({
    totalOrders: 0,
    totalRevenue: 0,
    pendingOrders: 0,
    completedOrders: 0,
  });
  const [topBoards, setTopBoards] = useState<TopExamBoard[]>([]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>("all");

  useEffect(() => {
    loadAnalytics();
  }, [filterStatus]);

  const loadAnalytics = async () => {
    // Get all orders
    let query = supabase
      .from("exam_orders")
      .select(`
        *,
        exam_boards (board_name)
      `)
      .order("created_at", { ascending: false });

    if (filterStatus !== "all") {
      query = query.eq("order_status", filterStatus);
    }

    const { data: orders } = await query;

    if (orders) {
      // Calculate stats
      const totalRevenue = orders.reduce((sum, order) => {
        const amount = parseFloat(String(order.total_amount || order.price || 0));
        return sum + amount;
      }, 0);
      const pending = orders.filter(o => o.order_status === "pending").length;
      const completed = orders.filter(o => o.order_status === "delivered").length;

      setStats({
        totalOrders: orders.length,
        totalRevenue,
        pendingOrders: pending,
        completedOrders: completed,
      });

      setRecentOrders(orders.slice(0, 10) as any);

      // Get top exam boards
      const boardStats = orders.reduce((acc: any, order) => {
        const boardName = order.exam_boards?.board_name || "Unknown";
        if (!acc[boardName]) {
          acc[boardName] = { board_name: boardName, total_orders: 0, total_revenue: 0 };
        }
        acc[boardName].total_orders += 1;
        const amount = parseFloat(String(order.total_amount || order.price || 0));
        acc[boardName].total_revenue += amount;
        return acc;
      }, {});

      const topBoardsArray = Object.values(boardStats)
        .sort((a: any, b: any) => b.total_revenue - a.total_revenue)
        .slice(0, 5);

      setTopBoards(topBoardsArray as TopExamBoard[]);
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
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Exam Orders Analytics</h2>
          <p className="text-muted-foreground">Overview of all exam orders and revenue</p>
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Orders</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="processed">Processed</SelectItem>
            <SelectItem value="delivered">Delivered</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalOrders}</div>
            <p className="text-xs text-muted-foreground">All exam orders</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">UGX {stats.totalRevenue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">From all orders</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Orders</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingOrders}</div>
            <p className="text-xs text-muted-foreground">Awaiting processing</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.completedOrders}</div>
            <p className="text-xs text-muted-foreground">Delivered orders</p>
          </CardContent>
        </Card>
      </div>

      {/* Top Exam Boards */}
      <Card>
        <CardHeader>
          <CardTitle>Top Exam Boards by Revenue</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Board Name</TableHead>
                <TableHead>Total Orders</TableHead>
                <TableHead>Total Revenue</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topBoards.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-muted-foreground">
                    No data available
                  </TableCell>
                </TableRow>
              ) : (
                topBoards.map((board, index) => (
                  <TableRow key={index}>
                    <TableCell className="font-medium">{board.board_name}</TableCell>
                    <TableCell>{board.total_orders}</TableCell>
                    <TableCell>UGX {board.total_revenue.toLocaleString()}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Recent Orders */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Orders</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Exam Board</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    No orders yet
                  </TableCell>
                </TableRow>
              ) : (
                recentOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{order.user_name}</p>
                        <p className="text-sm text-muted-foreground">{order.user_email}</p>
                      </div>
                    </TableCell>
                    <TableCell>{order.exam_boards?.board_name || "Unknown"}</TableCell>
                    <TableCell>UGX {(order.total_amount || 0).toLocaleString()}</TableCell>
                    <TableCell>{getStatusBadge(order.order_status)}</TableCell>
                    <TableCell>{new Date(order.created_at).toLocaleDateString()}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};