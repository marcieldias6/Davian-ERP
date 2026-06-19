import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCompanies } from "@/lib/companies";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatMoney } from "@/lib/format";

export const Route = createFileRoute("/_app/products")({ component: ProductsPage });

type Product = {
  id: string; sku: string | null; name: string; description: string | null;
  unit: string; price: number; vat_rate: number;
  is_service: boolean; track_stock: boolean; stock_quantity: number; active: boolean;
};

function ProductsPage() {
  const { current } = useCompanies();
  const [rows, setRows] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const load = async () => {
    if (!current) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("company_id", current.id)
      .order("name");
    if (error) toast.error(error.message);
    else setRows((data ?? []) as unknown as Product[]);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [current?.id]);

  const onDelete = async (id: string) => {
    if (!confirm("Eliminar produto?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Produto eliminado"); load(); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Produtos e Serviços</h1>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditing(null)}><Plus className="mr-2 h-4 w-4" /> Novo produto</Button>
          </DialogTrigger>
          <ProductDialog
            editing={editing}
            companyId={current?.id}
            defaultVat={current?.default_vat_rate ?? 14}
            onSaved={() => { setOpen(false); setEditing(null); load(); }}
          />
        </Dialog>
      </div>

      <Card>
        <CardHeader><CardTitle>Lista</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">A carregar...</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sem produtos ainda.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Preço</TableHead>
                  <TableHead className="text-right">IVA</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead className="w-24"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">{p.sku ?? "—"}</TableCell>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell>{p.is_service ? "Serviço" : "Produto"}</TableCell>
                    <TableCell className="text-right">{formatMoney(Number(p.price))}</TableCell>
                    <TableCell className="text-right">{Number(p.vat_rate)}%</TableCell>
                    <TableCell className="text-right">
                      {p.is_service ? "—" : p.track_stock ? Number(p.stock_quantity) : "∞"}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => { setEditing(p); setOpen(true); }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => onDelete(p.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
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
}

function ProductDialog({
  editing, companyId, defaultVat, onSaved,
}: { editing: Product | null; companyId?: string; defaultVat: number; onSaved: () => void }) {
  const [form, setForm] = useState({
    sku: "", name: "", description: "", unit: "un",
    price: "0", vat_rate: String(defaultVat),
    is_service: false, track_stock: true, stock_quantity: "0", active: true,
  });

  useEffect(() => {
    if (editing) {
      setForm({
        sku: editing.sku ?? "",
        name: editing.name,
        description: editing.description ?? "",
        unit: editing.unit ?? "un",
        price: String(editing.price ?? 0),
        vat_rate: String(editing.vat_rate ?? defaultVat),
        is_service: editing.is_service,
        track_stock: editing.track_stock,
        stock_quantity: String(editing.stock_quantity ?? 0),
        active: editing.active,
      });
    } else {
      setForm({
        sku: "", name: "", description: "", unit: "un",
        price: "0", vat_rate: String(defaultVat),
        is_service: false, track_stock: true, stock_quantity: "0", active: true,
      });
    }
  }, [editing, defaultVat]);

  const submit = async () => {
    if (!companyId) return;
    if (!form.name.trim()) { toast.error("Nome é obrigatório"); return; }
    const payload = {
      company_id: companyId,
      sku: form.sku || null,
      name: form.name.trim(),
      description: form.description || null,
      unit: form.unit || "un",
      price: Number(form.price) || 0,
      vat_rate: Number(form.vat_rate) || 0,
      is_service: form.is_service,
      track_stock: form.track_stock,
      stock_quantity: Number(form.stock_quantity) || 0,
      active: form.active,
    };
    const { error } = editing
      ? await supabase.from("products").update(payload).eq("id", editing.id)
      : await supabase.from("products").insert(payload);
    if (error) toast.error(error.message);
    else { toast.success(editing ? "Produto atualizado" : "Produto criado"); onSaved(); }
  };

  return (
    <DialogContent className="max-w-lg">
      <DialogHeader><DialogTitle>{editing ? "Editar produto" : "Novo produto"}</DialogTitle></DialogHeader>
      <div className="grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <div><Label>SKU</Label><Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></div>
          <div><Label>Unidade</Label><Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></div>
        </div>
        <div><Label>Nome *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><Label>Descrição</Label><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Preço (sem IVA)</Label><Input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
          <div><Label>IVA %</Label><Input type="number" step="0.01" value={form.vat_rate} onChange={(e) => setForm({ ...form, vat_rate: e.target.value })} /></div>
        </div>
        <div className="flex items-center justify-between rounded-md border p-3">
          <Label className="m-0">É serviço (sem stock)</Label>
          <Switch checked={form.is_service} onCheckedChange={(v) => setForm({ ...form, is_service: v, track_stock: v ? false : form.track_stock })} />
        </div>
        {!form.is_service && (
          <>
            <div className="flex items-center justify-between rounded-md border p-3">
              <Label className="m-0">Controlar stock</Label>
              <Switch checked={form.track_stock} onCheckedChange={(v) => setForm({ ...form, track_stock: v })} />
            </div>
            {form.track_stock && (
              <div><Label>Stock inicial</Label><Input type="number" step="0.001" value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} /></div>
            )}
          </>
        )}
      </div>
      <DialogFooter><Button onClick={submit}>Guardar</Button></DialogFooter>
    </DialogContent>
  );
}
