import { ShellSidebarToggle, ShellHeaderActions } from "@/components/layout/ShellNavSlots";
import Seo from "@/components/seo/Seo";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, BookOpen, ShoppingCart } from "lucide-react";
import Navigation from "@/components/Navigation";
import { EnhancedOrderDialog } from "@/components/exams/EnhancedOrderDialog";
import { MyOrdersDialog } from "@/components/exams/MyOrdersDialog";
import NotificationBell from "@/components/NotificationBell";
import { Package } from "lucide-react";
import { r2PublicUrl } from "@/lib/r2";
import PaginationControls from "@/components/ui/pagination-controls";
import { usePagination, PUBLIC_PAGE_SIZE } from "@/hooks/usePagination";
import LoadingScreen from "@/components/LoadingScreen";
interface ExamBoard {
  id: string;
  board_name: string;
  description: string | null;
  logo_url: string | null;
  exam_count: number;
  min_price: number;
  max_price: number;
}
const Exams = () => {
  const navigate = useNavigate();
  const {
    toast
  } = useToast();
  const [examBoards, setExamBoards] = useState<ExamBoard[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBoard, setSelectedBoard] = useState<ExamBoard | null>(null);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [myOrdersOpen, setMyOrdersOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const { page, setPage, totalPages, pageItems, total } = usePagination(examBoards, { pageSize: PUBLIC_PAGE_SIZE, resetKey: examBoards.length });
  useEffect(() => {
    loadExamBoards();
    checkUser();
  }, []);
  const checkUser = async () => {
    const {
      data: {
        session
      }
    } = await supabase.auth.getSession();
    setUser(session?.user || null);
  };
  const loadExamBoards = async () => {
    setLoading(true);

    // Get all exam boards with their prices
    const {
      data: boards,
      error: boardsError
    } = await supabase.from('exam_boards_public' as any).select('id, board_name, description, logo_url, is_verified').order('board_name');
    if (boardsError) {
      toast({
        title: "Error",
        description: "Failed to load exam boards.",
        variant: "destructive"
      });
      setLoading(false);
      return;
    }
    if (!boards) {
      setExamBoards([]);
      setLoading(false);
      return;
    }

    // For each board, get exam count and price range
    const boardsWithStats = await Promise.all((boards as any[]).map(async (board: any) => {
      // Get exam count
      const {
        count
      } = await supabase.from('exams').select('*', {
        count: 'exact',
        head: true
      }).eq('exam_board_id', board.id).eq('is_active', true);

      // Get price range
      const {
        data: prices
      } = await supabase.from('exam_prices').select('price').eq('exam_board_id', board.id);
      let minPrice = 0;
      let maxPrice = 0;
      if (prices && prices.length > 0) {
        const priceNumbers = prices.map(p => parseFloat(String(p.price)));
        minPrice = Math.min(...priceNumbers);
        maxPrice = Math.max(...priceNumbers);
      }
      return {
        ...board,
        exam_count: count || 0,
        min_price: minPrice,
        max_price: maxPrice
      };
    }));
    setExamBoards(boardsWithStats);
    setLoading(false);
  };
  const handleOrderNow = (board: ExamBoard) => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please login to order exams.",
        variant: "destructive"
      });
      navigate("/auth");
      return;
    }
    setSelectedBoard(board);
    setOrderDialogOpen(true);
  };
  if (loading) {
    return <LoadingScreen />;
  }
  return <div className="min-h-screen bg-background">
    <Seo title="Exams & Past Papers Marketplace" description="Order quality exams and mock papers set by verified examination boards for every class level." path="/exams" />
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-primary-foreground px-4 py-3 shadow-lg">
        <div className="container mx-auto">
          <div className="flex items-center justify-between">
            <ShellSidebarToggle />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/")}
              className="hover:bg-primary-foreground/10 h-8 w-8 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="flex-1 text-center min-w-0 px-2">
              <h1 className="text-lg font-bold tracking-tight leading-tight">Examinations</h1>
              <p className="text-[11px] opacity-85 leading-snug mt-0.5">
                Browse and order past papers & marking schemes
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {user && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setMyOrdersOpen(true)}
                  className="hover:bg-primary-foreground/10 h-8 px-2 gap-1 text-xs"
                >
                  <Package className="h-4 w-4" />
                  <span className="hidden sm:inline">My Orders</span>
                </Button>
              )}
              <NotificationBell className="lg:hidden" />
              <ShellHeaderActions />
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6 pb-24 md:pb-6">
        {examBoards.length === 0 ? <Card>
            <CardContent className="flex-col py-0 px-0 my-0 mx-0 flex items-center justify-center gap-0 opacity-50 shadow-inner">
              <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Exam Boards Available</h3>
              <p className="text-muted-foreground text-center">
                There are no verified exam boards at the moment. Check back later.
              </p>
            </CardContent>
          </Card> : <>
          <div className="card-grid-stable grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {pageItems.map(board => <Card key={board.id} className="hover:shadow-card transition-shadow">
                <CardHeader>
                  {board.logo_url && <div className="w-full h-32 mb-4 flex items-center justify-center bg-muted rounded-md">
                      <img src={board.logo_url.startsWith('http') ? board.logo_url : r2PublicUrl('exam-board-logos', board.logo_url)} alt={board.board_name} className="max-h-28 max-w-full object-contain" loading="lazy" />
                    </div>}
                  <CardTitle className="text-xl">{board.board_name}</CardTitle>
                  <CardDescription>
                    {board.description || "Quality examination materials"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Available Exams:</span>
                      <Badge variant="secondary">{board.exam_count}</Badge>
                    </div>
                    
                    {board.min_price > 0 && <div className="p-3 bg-muted rounded-md">
                        <p className="text-xs text-muted-foreground mb-1">Price Range</p>
                        <p className="text-lg font-bold">
                          UGX {board.min_price.toLocaleString()}
                          {board.max_price > board.min_price && ` - ${board.max_price.toLocaleString()}`}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">per copy</p>
                      </div>}

                    <Button className="w-full mt-4" onClick={() => handleOrderNow(board)}>
                      <ShoppingCart className="h-4 w-4 mr-2" />
                      Order Now
                    </Button>
                  </div>
                </CardContent>
              </Card>)}
          </div>
          <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} totalItems={total} pageSize={PUBLIC_PAGE_SIZE} />
          </>}
      </main>

      {selectedBoard && <EnhancedOrderDialog open={orderDialogOpen} onOpenChange={setOrderDialogOpen} examBoardId={selectedBoard.id} examBoardName={selectedBoard.board_name} onSuccess={() => loadExamBoards()} />}

      <MyOrdersDialog open={myOrdersOpen} onOpenChange={setMyOrdersOpen} />

      <Navigation />
    </div>;
};
export default Exams;