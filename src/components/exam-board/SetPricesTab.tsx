import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2 } from "lucide-react";
import { EDUCATION_LEVELS, SUBJECTS } from "@/lib/constants";

interface Price {
  id: string;
  level: string;
  class: string;
  subject: string;
  price: number;
}

interface PriceRow {
  id: string;
  class: string;
  subject: string;
  price: string;
}

interface SetPricesTabProps {
  examBoardId: string;
  prices: Price[];
  onPricesChange: () => void;
}

export const SetPricesTab = ({ examBoardId, prices, onPricesChange }: SetPricesTabProps) => {
  const { toast } = useToast();
  const [selectedLevel, setSelectedLevel] = useState("");
  const [priceRows, setPriceRows] = useState<PriceRow[]>([
    { id: crypto.randomUUID(), class: "", subject: "", price: "" }
  ]);

  const addPriceRow = () => {
    setPriceRows([...priceRows, { id: crypto.randomUUID(), class: "", subject: "", price: "" }]);
  };

  const removePriceRow = (id: string) => {
    if (priceRows.length > 1) {
      setPriceRows(priceRows.filter(row => row.id !== id));
    }
  };

  const updatePriceRow = (id: string, field: keyof PriceRow, value: string) => {
    setPriceRows(priceRows.map(row => 
      row.id === id ? { ...row, [field]: value } : row
    ));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedLevel) {
      toast({
        title: "Error",
        description: "Please select a level",
        variant: "destructive",
      });
      return;
    }

    const validRows = priceRows.filter(row => row.class && row.subject && row.price);
    if (validRows.length === 0) {
      toast({
        title: "Error",
        description: "Please add at least one valid class/subject/price entry",
        variant: "destructive",
      });
      return;
    }

    try {
      const priceEntries = validRows.map(row => ({
        exam_board_id: examBoardId,
        level: selectedLevel,
        class: row.class,
        subject: row.subject,
        price: parseFloat(row.price),
      }));

      const { error } = await supabase.from('exam_prices').upsert(priceEntries);

      if (error) throw error;

      toast({
        title: "Success",
        description: `${validRows.length} price(s) saved successfully`,
      });

      setSelectedLevel("");
      setPriceRows([{ id: crypto.randomUUID(), class: "", subject: "", price: "" }]);
      onPricesChange();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (priceId: string) => {
    if (!confirm("Are you sure you want to delete this price?")) return;

    try {
      const { error } = await supabase.from('exam_prices').delete().eq('id', priceId);
      if (error) throw error;

      toast({
        title: "Success",
        description: "Price deleted successfully",
      });
      onPricesChange();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Set Prices</h2>
        <p className="text-muted-foreground">Configure default prices for different exam categories</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add New Prices</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="level">Level *</Label>
              <Select value={selectedLevel} onValueChange={setSelectedLevel} required>
                <SelectTrigger>
                  <SelectValue placeholder="Select level" />
                </SelectTrigger>
                <SelectContent>
                  {EDUCATION_LEVELS.map(level => (
                    <SelectItem key={level.id} value={level.id}>{level.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <Label>Classes & Subjects *</Label>
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Class</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead>Price (UGX)</TableHead>
                      <TableHead className="w-16"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {priceRows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>
                          <Input
                            value={row.class}
                            onChange={(e) => updatePriceRow(row.id, 'class', e.target.value)}
                            placeholder="e.g., P.6, S.4"
                            required
                          />
                        </TableCell>
                        <TableCell>
                          <Select 
                            value={row.subject} 
                            onValueChange={(value) => updatePriceRow(row.id, 'subject', value)}
                            required
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select subject" />
                            </SelectTrigger>
                            <SelectContent>
                              {SUBJECTS.map(subject => (
                                <SelectItem key={subject} value={subject}>{subject}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={row.price}
                            onChange={(e) => updatePriceRow(row.id, 'price', e.target.value)}
                            placeholder="0"
                            required
                          />
                        </TableCell>
                        <TableCell>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => removePriceRow(row.id)}
                            disabled={priceRows.length === 1}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Button type="button" variant="outline" onClick={addPriceRow} className="w-full">
                <Plus className="h-4 w-4 mr-2" />
                Add Class/Subject
              </Button>
            </div>

            <Button type="submit" className="w-full">
              Save All Prices
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Current Prices</CardTitle>
        </CardHeader>
        <CardContent>
          {prices.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No prices configured yet</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Level</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Price (UGX)</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {prices.map((price) => (
                  <TableRow key={price.id}>
                    <TableCell>{price.level}</TableCell>
                    <TableCell>{price.class}</TableCell>
                    <TableCell>{price.subject}</TableCell>
                    <TableCell>{price.price.toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(price.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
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