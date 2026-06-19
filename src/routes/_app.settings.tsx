import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCompanies } from "@/lib/companies";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { current } = useCompanies();
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Empresa atual</CardTitle></CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p><span className="text-muted-foreground">Nome: </span>{current?.name ?? "—"}</p>
          <p><span className="text-muted-foreground">NIF: </span>{current?.tax_id ?? "—"}</p>
          <p><span className="text-muted-foreground">Moeda: </span>{current?.currency}</p>
          <p><span className="text-muted-foreground">IVA por defeito: </span>{current?.default_vat_rate}%</p>
        </CardContent>
      </Card>
    </div>
  );
}
