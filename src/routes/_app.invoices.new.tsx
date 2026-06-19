import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCompanies } from "@/lib/companies";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatMoney } from "@/lib/format";

export const Route = createFileRoute("/_app/invoices/new")({ component: NewInvoicePage });

type Customer = { id: string; name: string };
type Product = { id: string; name: string; price: number; vat_rate: number };

type LineItem = {
  product_id: string | null;
  description: string;
  quantity: string;
  unit_price: string;
  vat_rate: string;
  discount_pct: string;
};

function emptyLine(defaultVat: number): LineItem {
  return { product_id: null, description: "", quantity: "1", unit_price: "0", vat_rate: String(defaultVat), discount_pct: "0" };
}

function computeLine(l: LineItem) {
  const qty = Number(l.quantity) || 0;
  const price = Number(l.unit_price) || 0;
  const disc = Number(l.discount_pct) || 0;
  const vat = Number(l.vat_rate) || 0;
  const gross = qty * price;
  const subtotal = gross * (1 - disc / 100);
  const vatAmount = subtotal * (vat / 100);
  return { subtotal, vatAmount, total: subtotal + vatAmount };
}

function NewInvoicePage() {
  const { current } = useCompanies();
  const { user } = useAuth();
  const navigate = useNavigate();
  const defaultVat = Number(current?.default_vat_rate ?? 14);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [docType, setDocType] = useState<"FT" | "FR" | "PF" | "NC">("FT");
  const [customerId, setCustomerId] = useState<string>("");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineItem[]>([emptyLine(defaultVat)]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!current) return;
    (async () => {
      const [{ data: cs }, { data: ps }] = await Promise.all([
        supabase.from("customers").select("id,name").eq("company_id", current.id).order("name"),
        supabase.from("products").select("id,name,price,vat_rate").eq("company_id", current.id).eq("active", true).order("name"),
      ]);
      setCustomers((cs ?? []) as Customer[]);
      setProducts((ps ?? []) as unknown as Product[]);
    })();
  }, [current?.id]);

  const totals = lines.reduce(
    (acc, l) => {
      const c = computeLine(l);
      acc.subtotal += c.subtotal;
      acc.vat += c.vatAmount;
      acc.total += c.total;
      return acc;
    },
    { subtotal: 0, vat: 0, total: 0 }
  );

  const onPickProduct = (idx: number, productId: string) => {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    const copy = [...lines];
    copy[idx] = {
      ...copy[idx],
      product_id: p.id,
      description: p.name,
      unit_price: String(p.price),
      vat_rate: String(p.vat_rate),
    };
    setLines(copy);
  };

  const save = async (issue: boolean) => {
    if (!current || !user) return;
    if (!customerId) { toast.error("Selecione um cliente"); return; }
    if (lines.length === 0 || lines.every((l) => !l.description.trim())) {
      toast.error("Adicione pelo menos uma linha"); return;
    }
    setSaving(true);
    const { data: inv, error } = await supabase
      .from("invoices")
      .insert({
        company_id: current.id,
        customer_id: customerId,
        doc_type: docType,
        issue_date: issueDate,
        due_date: dueDate || null,
        currency: current.currency,
        subtotal: totals.subtotal,
        vat_total: totals.vat,
        total: totals.total,
        notes: notes || null,
        created_by: user.id,
        status: "draft",
      })
      .select("id")
      .single();

    if (error || !inv) { setSaving(false); toast.error(error?.message ?? "Erro"); return; }

    const itemsPayload = lines
      .filter((l) => l.description.trim())
      .map((l, i) => {
        const c = computeLine(l);
        return {
          invoice_id: inv.id,
          product_id: l.product_id,
          description: l.description,
          quantity: Number(l.quantity) || 0,
          unit_price: Number(l.unit_price) || 0,
          vat_rate: Number(l.vat_rate) || 0,
          discount_pct: Number(l.discount_pct) || 0,
          line_subtotal: c.subtotal,
          line_vat: c.vatAmount,
          line_total: c.total,
          position: i,
        };
      });
    const { error: itemsErr } = await supabase.from("invoice_items").insert(itemsPayload);
    if (itemsErr) { setSaving(false); toast.error(itemsErr.message); return; }

    if (issue) {
      const { error: issueErr } = await supabase.from("invoices").update({ status: "issued" }).eq("id", inv.id);
      if (issueErr) { setSaving(false); toast.error(issueErr.message); return; }
    }

    toast.success(issue ? "Fatura emitida" : "Rascunho guardado");
    setSaving(false);
    navigate({ to: "/invoices/$id", params: { id: inv.id } });
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Nova fatura</h1>

      <Card>
        <CardHeader><CardTitle>Dados do documento</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-4">
          <div>
            <Label>Tipo</Label>
            <Select value={docType} onValueChange={(v) => setDocType(v as typeof docType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="FT">Fatura</SelectItem>
                <SelectItem value="FR">Fatura-Recibo</SelectItem>
                <SelectItem value="PF">Proforma</SelectItem>
                <SelectItem value="NC">Nota de Crédito</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Cliente *</Label>
            <Select value={customerId} onValueChange={setCustomerId}>
              <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
              <SelectContent>
                {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label>Data emissão</Label><Input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} /></div>
          <div><Label>Vencimento</Label><Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Linhas</CardTitle>
          <Button size="sm" variant="outline" onClick={() => setLines([...lines, emptyLine(defaultVat)])}>
            <Plus className="mr-1 h-4 w-4" /> Adicionar linha
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-40">Produto</TableHead>
                <TableHead className="min-w-48">Descrição</TableHead>
                <TableHead className="w-20">Qtd</TableHead>
                <TableHead className="w-28">Preço</TableHead>
                <TableHead className="w-20">IVA%</TableHead>
                <TableHead className="w-20">Desc%</TableHead>
                <TableHead className="w-28 text-right">Total</TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((l, i) => {
                const c = computeLine(l);
                return (
                  <TableRow key={i}>
                    <TableCell>
                      <Select value={l.product_id ?? ""} onValueChange={(v) => onPickProduct(i, v)}>
                        <SelectTrigger className="h-9"><SelectValue placeholder="—" /></SelectTrigger>
                        <SelectContent>
                          {products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Input value={l.description} onChange={(e) => {
                        const c2 = [...lines]; c2[i] = { ...l, description: e.target.value }; setLines(c2);
                      }} />
                    </TableCell>
                    <TableCell><Input type="number" step="0.001" value={l.quantity} onChange={(e) => {
                      const c2 = [...lines]; c2[i] = { ...l, quantity: e.target.value }; setLines(c2);
                    }} /></TableCell>
                    <TableCell><Input type="number" step="0.01" value={l.unit_price} onChange={(e) => {
                      const c2 = [...lines]; c2[i] = { ...l, unit_price: e.target.value }; setLines(c2);
                    }} /></TableCell>
                    <TableCell><Input type="number" step="0.01" value={l.vat_rate} onChange={(e) => {
                      const c2 = [...lines]; c2[i] = { ...l, vat_rate: e.target.value }; setLines(c2);
                    }} /></TableCell>
                    <TableCell><Input type="number" step="0.01" value={l.discount_pct} onChange={(e) => {
                      const c2 = [...lines]; c2[i] = { ...l, discount_pct: e.target.value }; setLines(c2);
                    }} /></TableCell>
                    <TableCell className="text-right font-medium">{formatMoney(c.total, current?.currency)}</TableCell>
                    <TableCell>
                      <Button size="icon" variant="ghost" onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Notas</CardTitle></CardHeader>
          <CardContent>
            <Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Condições, observações..." />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Totais</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(totals.subtotal, current?.currency)}</span></div>
            <div className="flex justify-between"><span>IVA</span><span>{formatMoney(totals.vat, current?.currency)}</span></div>
            <div className="flex justify-between border-t pt-2 text-base font-semibold">
              <span>Total</span><span>{formatMoney(totals.total, current?.currency)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={saving} onClick={() => save(false)}>Guardar rascunho</Button>
        <Button disabled={saving} onClick={() => save(true)}>Emitir fatura</Button>
      </div>
    </div>
  );
}
