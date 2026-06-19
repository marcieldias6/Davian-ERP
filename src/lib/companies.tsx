import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth";

export type Company = {
  id: string;
  name: string;
  tax_id: string | null;
  currency: string;
  default_vat_rate: number;
  logo_url: string | null;
};

type Ctx = {
  companies: Company[];
  current: Company | null;
  setCurrent: (id: string) => void;
  loading: boolean;
  refresh: () => Promise<void>;
};

const CompaniesCtx = createContext<Ctx | null>(null);

export function CompaniesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user) {
      setCompanies([]);
      setCurrentId(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("companies")
      .select("id,name,tax_id,currency,default_vat_rate,logo_url")
      .order("created_at", { ascending: true });
    if (!error && data) {
      setCompanies(data as Company[]);
      const stored = typeof window !== "undefined" ? localStorage.getItem("davian.companyId") : null;
      const exists = data.find((c) => c.id === stored);
      setCurrentId(exists ? exists.id : data[0]?.id ?? null);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const setCurrent = (id: string) => {
    setCurrentId(id);
    if (typeof window !== "undefined") localStorage.setItem("davian.companyId", id);
  };

  const current = companies.find((c) => c.id === currentId) ?? null;

  return (
    <CompaniesCtx.Provider value={{ companies, current, setCurrent, loading, refresh: load }}>
      {children}
    </CompaniesCtx.Provider>
  );
}

export function useCompanies() {
  const c = useContext(CompaniesCtx);
  if (!c) throw new Error("useCompanies must be used inside CompaniesProvider");
  return c;
}
