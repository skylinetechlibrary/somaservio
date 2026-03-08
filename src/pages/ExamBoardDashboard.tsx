import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, LayoutDashboard, FileText, DollarSign, ShoppingCart, User } from "lucide-react";
import Navigation from "@/components/Navigation";
import { OverviewTab } from "@/components/exam-board/OverviewTab";
import { MyExamsTab } from "@/components/exam-board/MyExamsTab";
import { SetPricesTab } from "@/components/exam-board/SetPricesTab";
import { OrdersTab } from "@/components/exam-board/OrdersTab";
import { ProfileTab } from "@/components/exam-board/ProfileTab";

const ExamBoardDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [examBoardInfo, setExamBoardInfo] = useState<any>(null);
  const [exams, setExams] = useState<any[]>([]);
  const [prices, setPrices] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        toast({
          title: "Authentication Required",
          description: "Please login to access the dashboard.",
          variant: "destructive",
        });
        navigate("/auth");
        return;
      }

      // Check if user is an exam board
      const { data: roles } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', session.user.id);

      const isExamBoard = roles?.some(r => r.role === 'exam_board');
      
      if (!isExamBoard) {
        toast({
          title: "Access Denied",
          description: "This page is only accessible to exam boards.",
          variant: "destructive",
        });
        navigate("/");
        return;
      }

      // Get exam board info
      const { data: examBoard, error } = await supabase
        .from('exam_boards')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (error) {
        console.error('Error fetching exam board:', error);
        toast({
          title: "Error",
          description: "Failed to load exam board information.",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      setExamBoardInfo(examBoard);

      // Load all data
      if (examBoard) {
        await loadAllData(examBoard.id);
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Error in checkAccess:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
      setLoading(false);
    }
  };

  const loadAllData = async (examBoardId: string) => {
    setLoading(true);
    try {
      // Load exams
      const { data: examsData } = await supabase
        .from('exams')
        .select('*')
        .eq('exam_board_id', examBoardId)
        .order('created_at', { ascending: false });

      // Load prices
      const { data: pricesData } = await supabase
        .from('exam_prices')
        .select('*')
        .eq('exam_board_id', examBoardId);

      // Load orders with exam details
      const { data: ordersData } = await supabase
        .from('exam_orders')
        .select('*, exams(title)')
        .eq('exam_board_id', examBoardId)
        .order('created_at', { ascending: false });

      setExams(examsData || []);
      setPrices(pricesData || []);
      setOrders(ordersData || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to load data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = () => {
    const totalRevenue = orders.reduce((sum, order) => {
      const amount = parseFloat(String(order.total_amount || order.price || 0));
      return sum + amount;
    }, 0);
    return {
      examCount: exams.length,
      totalOrders: orders.length,
      totalRevenue,
    };
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!examBoardInfo) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h3 className="text-lg font-semibold mb-2">Complete Your Exam Board Profile</h3>
          <p className="text-muted-foreground mb-4">
            Please complete your profile to access the dashboard
          </p>
          <Button onClick={() => navigate("/exam-board-register")}>
            Complete Profile
          </Button>
        </div>
      </div>
    );
  }

  const stats = calculateStats();

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-primary-foreground p-6 shadow-lg">
        <div className="container mx-auto">
          <div className="flex items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/")}
                className="hover:bg-white/10"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Home
              </Button>
              <div>
                <div className="space-y-0">
                  <h1 className="text-3xl font-bold leading-tight">Exam Board</h1>
                  <h2 className="text-3xl font-bold leading-tight">Dashboard</h2>
                </div>
                <p className="text-xs uppercase tracking-wide opacity-95 mt-2">{examBoardInfo.board_name}</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6 pb-24 md:pb-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview">
              <LayoutDashboard className="h-4 w-4 mr-2" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="exams">
              <FileText className="h-4 w-4 mr-2" />
              My Exams
            </TabsTrigger>
            <TabsTrigger value="prices">
              <DollarSign className="h-4 w-4 mr-2" />
              Set Prices
            </TabsTrigger>
            <TabsTrigger value="orders">
              <ShoppingCart className="h-4 w-4 mr-2" />
              Orders
            </TabsTrigger>
            <TabsTrigger value="profile">
              <User className="h-4 w-4 mr-2" />
              Profile
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <OverviewTab
              examCount={stats.examCount}
              totalOrders={stats.totalOrders}
              totalRevenue={stats.totalRevenue}
              examBoardName={examBoardInfo.board_name}
            />
          </TabsContent>

          <TabsContent value="exams">
            <MyExamsTab
              examBoardId={examBoardInfo.id}
              exams={exams}
              onExamsChange={() => loadAllData(examBoardInfo.id)}
              prices={prices}
            />
          </TabsContent>

          <TabsContent value="prices">
            <SetPricesTab
              examBoardId={examBoardInfo.id}
              prices={prices}
              onPricesChange={() => loadAllData(examBoardInfo.id)}
            />
          </TabsContent>

          <TabsContent value="orders">
            <OrdersTab
              orders={orders}
              onOrdersChange={() => loadAllData(examBoardInfo.id)}
            />
          </TabsContent>

          <TabsContent value="profile">
            <ProfileTab
              examBoard={examBoardInfo}
              onProfileChange={() => checkAccess()}
            />
          </TabsContent>
        </Tabs>
      </main>

      <Navigation />
    </div>
  );
};

export default ExamBoardDashboard;
