import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCompanies } from "@/lib/companies";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Eye } from "lucide-react";
import { toast } from "sonner";
import { formatMoney, formatDate } from "@/lib/format";

export const Route = createFileRoute("/_app/invoices")({ component: InvoicesPage });

type InvoiceRow = {
  id: string; doc_type: string; doc_number: string | null; status: string;
  issue_date: string; total: number; currency: string;
  customers: { name: string } | null;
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

function InvoicesPage() {
  const { current } = useCompanies();
  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    if (!current) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("invoices")
      .select("id,doc_type,doc_number,status,issue_date,total,currency,customers(name)")
      .eq("company_id", current.id)
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    else setRows((data ?? []) as unknown as InvoiceRow[]);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [current?.id]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Faturação</h1>
        <Button asChild>
          <Link to="/invoices/new"><Plus className="mr-2 h-4 w-4" /> Nova fatura</Link>
        </Button>
      </div>

      <Card>
        <CardHeader><CardTitle>Documentos emitidos</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">A carregar...</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ainda não existem faturas.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nº</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="w-16"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.doc_number ?? `${r.doc_type} (rascunho)`}</TableCell>
                    <TableCell>{formatDate(r.issue_date)}</TableCell>
                    <TableCell>{r.customers?.name ?? "—"}</TableCell>
                    <TableCell>{statusBadge(r.status)}</TableCell>
                    <TableCell className="text-right font-medium">{formatMoney(Number(r.total), r.currency)}</TableCell>
                    <TableCell>
                      <Button size="icon" variant="ghost" asChild>
                        <Link to="/invoices/$id" params={{ id: r.id }}><Eye className="h-4 w-4" /></Link>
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
}
