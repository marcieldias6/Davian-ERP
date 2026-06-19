import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCompanies } from "@/lib/companies";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_app/inventory")({ component: InventoryPage });

type Movement = {
  id: string; movement_type: string; quantity: number; reference: string | null;
  created_at: string; products: { name: string } | null;
};
type ProductOpt = { id: string; name: string; stock_quantity: number };

function InventoryPage() {
  const { current } = useCompanies();
  const { user } = useAuth();
  const [rows, setRows] = useState<Movement[]>([]);
  const [products, setProducts] = useState<ProductOpt[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ product_id: "", movement_type: "in", quantity: "1", reference: "" });

  const load = async () => {
    if (!current) return;
    const [{ data: m }, { data: p }] = await Promise.all([
      supabase.from("stock_movements")
        .select("id,movement_type,quantity,reference,created_at,products(name)")
        .eq("company_id", current.id).order("created_at", { ascending: false }).limit(100),
      supabase.from("products")
        .select("id,name,stock_quantity")
        .eq("company_id", current.id).eq("is_service", false).eq("track_stock", true).order("name"),
    ]);
    setRows((m ?? []) as unknown as Movement[]);
    setProducts((p ?? []) as unknown as ProductOpt[]);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [current?.id]);

  const submit = async () => {
    if (!current || !user) return;
    if (!form.product_id) { toast.error("Selecione um produto"); return; }
    const qty = Number(form.quantity);
    if (!qty) { toast.error("Quantidade inválida"); return; }
    const { error } = await supabase.from("stock_movements").insert({
      company_id: current.id,
      product_id: form.product_id,
      movement_type: form.movement_type as "in" | "out" | "adjustment",
      quantity: qty,
      reference: form.reference || null,
      created_by: user.id,
    });
    if (error) { toast.error(error.message); return; }

    const product = products.find((p) => p.id === form.product_id);
    if (product) {
      const delta = form.movement_type === "in" ? qty : form.movement_type === "out" ? -qty : qty - Number(product.stock_quantity);
      await supabase.from("products")
        .update({ stock_quantity: Number(product.stock_quantity) + (form.movement_type === "adjustment" ? delta : delta) })
        .eq("id", form.product_id);
    }

    toast.success("Movimento registado");
    setOpen(false);
    setForm({ product_id: "", movement_type: "in", quantity: "1", reference: "" });
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Stock</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4" /> Novo movimento</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Movimento de stock</DialogTitle></DialogHeader>
            <div className="grid gap-3">
              <div>
                <Label>Produto</Label>
                <Select value={form.product_id} onValueChange={(v) => setForm({ ...form, product_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    {products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} (atual: {Number(p.stock_quantity)})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Tipo</Label>
                <Select value={form.movement_type} onValueChange={(v) => setForm({ ...form, movement_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="in">Entrada</SelectItem>
                    <SelectItem value="out">Saída</SelectItem>
                    <SelectItem value="adjustment">Ajuste (define quantidade)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Quantidade</Label><Input type="number" step="0.001" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
              <div><Label>Referência</Label><Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Ex: Compra, Inventário" /></div>
            </div>
            <DialogFooter><Button onClick={submit}>Registar</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader><CardTitle>Stock atual</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Produto</TableHead><TableHead className="text-right">Quantidade</TableHead></TableRow></TableHeader>
            <TableBody>
              {products.map((p) => (
                <TableRow key={p.id}><TableCell>{p.name}</TableCell><TableCell className="text-right font-medium">{Number(p.stock_quantity)}</TableCell></TableRow>
              ))}
              {products.length === 0 && <TableRow><TableCell colSpan={2} className="text-sm text-muted-foreground">Sem produtos com stock controlado.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Movimentos recentes</CardTitle></CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sem movimentos.</p>
          ) : (
            <Table>
              <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Produto</TableHead><TableHead>Tipo</TableHead><TableHead className="text-right">Qtd</TableHead><TableHead>Ref.</TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>{formatDate(m.created_at)}</TableCell>
                    <TableCell>{m.products?.name ?? "—"}</TableCell>
                    <TableCell>{m.movement_type === "in" ? "Entrada" : m.movement_type === "out" ? "Saída" : "Ajuste"}</TableCell>
                    <TableCell className="text-right">{Number(m.quantity)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{m.reference ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
