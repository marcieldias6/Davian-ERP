import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
export const Route = createFileRoute("/_app/reports")({
  component: () => (
    <Card><CardHeader><CardTitle>Relatórios</CardTitle></CardHeader>
      <CardContent className="text-sm text-muted-foreground">Relatórios e mapas fiscais — em construção.</CardContent>
    </Card>
  ),
});
