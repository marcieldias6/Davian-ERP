import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCompanies } from "@/lib/companies";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Printer, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { formatMoney, formatDate } from "@/lib/format";

export const Route = createFileRoute("/_app/invoices/$id")({ component: InvoiceDetailPage });

type Invoice = {
  id: string; doc_type: string; doc_number: string | null; status: string;
  issue_date: string; due_date: string | null; currency: string;
  subtotal: number; vat_total: number; total: number; notes: string | null;
  customers: { name: string; tax_id: string | null; address: string | null; email: string | null } | null;
};

type Item = {
  id: string; description: string; quantity: number; unit_price: number;
  vat_rate: number; discount_pct: number; line_subtotal: number; line_vat: number; line_total: number;
};

function statusBadge(s: string) {
  const map: Record<string, string> = {
    draft: "bg-muted text-foreground",
    issued: "bg-primary text-primary-foreground",
    paid: "bg-emerald-600 text-white",
    cancelled: "bg-destructive text-destructive-foreground",
  };
  const label: Record<string, string> = { draft: "Rascunho", issued: "Emitida", paid: "Paga", cancelled: "Anulada" };
  return <Badge className={map[s] ?? ""}>{label[s] ?? s}</Badge>;
}

function InvoiceDetailPage() {
  const { id } = Route.useParams();
  const { current } = useCompanies();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [items, setItems] = useState<Item[]>([]);

  const load = async () => {
    const [{ data: inv }, { data: its }] = await Promise.all([
      supabase.from("invoices").select("*,customers(name,tax_id,address,email)").eq("id", id).maybeSingle(),
      supabase.from("invoice_items").select("*").eq("invoice_id", id).order("position"),
    ]);
    setInvoice(inv as unknown as Invoice);
    setItems((its ?? []) as unknown as Item[]);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const setStatus = async (status: "issued" | "paid" | "cancelled") => {
    const { error } = await supabase.from("invoices").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Estado atualizado"); load(); }
  };

  if (!invoice) return <p className="text-sm text-muted-foreground">A carregar...</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Button variant="ghost" asChild><Link to="/invoices"><ArrowLeft className="mr-2 h-4 w-4" />Voltar</Link></Button>
        <div className="flex gap-2">
          {invoice.status === "draft" && (
            <Button onClick={() => setStatus("issued")}><CheckCircle2 className="mr-2 h-4 w-4" />Emitir</Button>
          )}
          {invoice.status === "issued" && (
            <Button onClick={() => setStatus("paid")}><CheckCircle2 className="mr-2 h-4 w-4" />Marcar como paga</Button>
          )}
          {invoice.status !== "cancelled" && invoice.status !== "draft" && (
            <Button variant="outline" onClick={() => setStatus("cancelled")}><XCircle className="mr-2 h-4 w-4" />Anular</Button>
          )}
          <Button variant="outline" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Imprimir / PDF</Button>
        </div>
      </div>

      <Card className="print:border-0 print:shadow-none">
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle className="text-2xl">{invoice.doc_number ?? `${invoice.doc_type} (rascunho)`}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {current?.name} {current?.tax_id ? `• NIF ${current.tax_id}` : ""}
            </p>
          </div>
          <div className="text-right">
            {statusBadge(invoice.status)}
            <p className="mt-1 text-sm text-muted-foreground">Emitida em {formatDate(invoice.issue_date)}</p>
            {invoice.due_date && <p className="text-sm text-muted-foreground">Vence em {formatDate(invoice.due_date)}</p>}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <p className="text-xs uppercase text-muted-foreground">Cliente</p>
            <p className="font-medium">{invoice.customers?.name ?? "—"}</p>
            {invoice.customers?.tax_id && <p className="text-sm text-muted-foreground">NIF: {invoice.customers.tax_id}</p>}
            {invoice.customers?.address && <p className="text-sm text-muted-foreground">{invoice.customers.address}</p>}
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Descrição</TableHead>
                <TableHead className="text-right">Qtd</TableHead>
                <TableHead className="text-right">Preço</TableHead>
                <TableHead className="text-right">IVA</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((it) => (
                <TableRow key={it.id}>
                  <TableCell>{it.description}</TableCell>
                  <TableCell className="text-right">{Number(it.quantity)}</TableCell>
                  <TableCell className="text-right">{formatMoney(Number(it.unit_price), invoice.currency)}</TableCell>
                  <TableCell className="text-right">{Number(it.vat_rate)}%</TableCell>
                  <TableCell className="text-right font-medium">{formatMoney(Number(it.line_total), invoice.currency)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="ml-auto w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(Number(invoice.subtotal), invoice.currency)}</span></div>
            <div className="flex justify-between"><span>IVA</span><span>{formatMoney(Number(invoice.vat_total), invoice.currency)}</span></div>
            <div className="flex justify-between border-t pt-2 text-base font-semibold">
              <span>Total</span><span>{formatMoney(Number(invoice.total), invoice.currency)}</span>
            </div>
          </div>

          {invoice.notes && (
            <div>
              <p className="text-xs uppercase text-muted-foreground">Notas</p>
              <p className="text-sm">{invoice.notes}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
