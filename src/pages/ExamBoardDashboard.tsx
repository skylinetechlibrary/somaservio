import { useNavigationState } from '@/hooks/useNavigationState';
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
import LoadingScreen from "@/components/LoadingScreen";

const ExamBoardDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [examBoardInfo, setExamBoardInfo] = useState<any>(null);
  const [exams, setExams] = useState<any[]>([]);
  const [prices, setPrices] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useNavigationState("pages/ExamBoardDashboard.tsx.activeTab", "overview");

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
      <LoadingScreen />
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
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-primary-foreground px-4 py-3 shadow-lg">
        <div className="container mx-auto">
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/")}
              className="hover:bg-primary-foreground/10 h-8 w-8 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="flex-1 text-center min-w-0 px-2">
              <h1 className="text-lg font-bold tracking-tight leading-tight">Exam Board Dashboard</h1>
              <p className="text-[11px] font-medium uppercase tracking-[0.15em] opacity-90 mt-0.5 truncate">
                {examBoardInfo.board_name}
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => navigate(`/studio/videos/upload?returnTo=${encodeURIComponent('/exam-board-dashboard')}`)}
              className="shrink-0"
            >
              Upload Video
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6 pb-24 md:pb-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="w-full h-auto p-1.5 bg-muted/70 flex gap-1 overflow-x-auto">
            <TabsTrigger value="overview" className="shrink-0 min-w-[112px] gap-1.5">
              <LayoutDashboard className="h-4 w-4" />
              <span className="text-xs sm:text-sm">Overview</span>
            </TabsTrigger>
            <TabsTrigger value="exams" className="shrink-0 min-w-[112px] gap-1.5">
              <FileText className="h-4 w-4" />
              <span className="text-xs sm:text-sm">My Exams</span>
            </TabsTrigger>
            <TabsTrigger value="prices" className="shrink-0 min-w-[112px] gap-1.5">
              <DollarSign className="h-4 w-4" />
              <span className="text-xs sm:text-sm">Set Prices</span>
            </TabsTrigger>
            <TabsTrigger value="orders" className="shrink-0 min-w-[112px] gap-1.5">
              <ShoppingCart className="h-4 w-4" />
              <span className="text-xs sm:text-sm">Orders</span>
            </TabsTrigger>
            <TabsTrigger value="profile" className="shrink-0 min-w-[112px] gap-1.5">
              <User className="h-4 w-4" />
              <span className="text-xs sm:text-sm">Profile</span>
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
