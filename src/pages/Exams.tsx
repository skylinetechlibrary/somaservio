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
import NotificationBell from "@/components/NotificationBell";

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
  const { toast } = useToast();
  const [examBoards, setExamBoards] = useState<ExamBoard[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBoard, setSelectedBoard] = useState<ExamBoard | null>(null);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    loadExamBoards();
    checkUser();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(session?.user || null);
  };

  const loadExamBoards = async () => {
    setLoading(true);
    
    // Get all exam boards with their prices
    const { data: boards, error: boardsError } = await supabase
      .from('exam_boards')
      .select('id, board_name, description, logo_url, is_verified')
      .eq('is_verified', true)
      .order('board_name');

    if (boardsError) {
      toast({
        title: "Error",
        description: "Failed to load exam boards.",
        variant: "destructive",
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
    const boardsWithStats = await Promise.all(
      boards.map(async (board) => {
        // Get exam count
        const { count } = await supabase
          .from('exams')
          .select('*', { count: 'exact', head: true })
          .eq('exam_board_id', board.id)
          .eq('is_active', true);

        // Get price range
        const { data: prices } = await supabase
          .from('exam_prices')
          .select('price')
          .eq('exam_board_id', board.id);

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
          max_price: maxPrice,
        };
      })
    );

    setExamBoards(boardsWithStats);
    setLoading(false);
  };

  const handleOrderNow = (board: ExamBoard) => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please login to order exams.",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }
    setSelectedBoard(board);
    setOrderDialogOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-primary-foreground p-6 shadow-elegant">
        <div className="container mx-auto">
          <div className="flex items-center justify-between gap-4">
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
                <h1 className="text-2xl font-bold">Examinations</h1>
                <p className="text-sm opacity-90">Browse and order past papers and marking schemes</p>
              </div>
            </div>
            <NotificationBell />
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6 pb-24 md:pb-6">
        {examBoards.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Exam Boards Available</h3>
              <p className="text-muted-foreground text-center">
                There are no verified exam boards at the moment. Check back later.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {examBoards.map((board) => (
              <Card key={board.id} className="hover:shadow-card transition-shadow">
                <CardHeader>
                  {board.logo_url && (
                    <div className="w-full h-32 mb-4 flex items-center justify-center bg-muted rounded-md">
                      <img
                        src={`https://ektkqvtsneldsgwuoapm.supabase.co/storage/v1/object/public/exam-board-logos/${board.logo_url}`}
                        alt={board.board_name}
                        className="max-h-28 max-w-full object-contain"
                      />
                    </div>
                  )}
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
                    
                    {board.min_price > 0 && (
                      <div className="p-3 bg-muted rounded-md">
                        <p className="text-xs text-muted-foreground mb-1">Price Range</p>
                        <p className="text-lg font-bold">
                          UGX {board.min_price.toLocaleString()}
                          {board.max_price > board.min_price && 
                            ` - ${board.max_price.toLocaleString()}`}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">per copy</p>
                      </div>
                    )}

                    <Button
                      className="w-full mt-4"
                      onClick={() => handleOrderNow(board)}
                    >
                      <ShoppingCart className="h-4 w-4 mr-2" />
                      Order Now
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      {selectedBoard && (
        <EnhancedOrderDialog
          open={orderDialogOpen}
          onOpenChange={setOrderDialogOpen}
          examBoardId={selectedBoard.id}
          examBoardName={selectedBoard.board_name}
          onSuccess={() => loadExamBoards()}
        />
      )}

      <Navigation />
    </div>
  );
};

export default Exams;