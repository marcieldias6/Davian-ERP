import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "pt" | "en";

type Dict = Record<string, { pt: string; en: string }>;

const dict: Dict = {
  "app.name": { pt: "DAVIAN ERP", en: "DAVIAN ERP" },
  "app.tagline": { pt: "Gestão e faturação para Angola", en: "Business & invoicing for Angola" },

  "nav.dashboard": { pt: "Painel", en: "Dashboard" },
  "nav.invoices": { pt: "Faturação", en: "Invoicing" },
  "nav.customers": { pt: "Clientes", en: "Customers" },
  "nav.products": { pt: "Produtos", en: "Products" },
  "nav.inventory": { pt: "Stock", en: "Inventory" },
  "nav.reports": { pt: "Relatórios", en: "Reports" },
  "nav.settings": { pt: "Definições", en: "Settings" },

  "auth.login": { pt: "Iniciar sessão", en: "Sign in" },
  "auth.register": { pt: "Criar conta", en: "Sign up" },
  "auth.logout": { pt: "Terminar sessão", en: "Sign out" },
  "auth.email": { pt: "Email", en: "Email" },
  "auth.password": { pt: "Palavra-passe", en: "Password" },
  "auth.fullName": { pt: "Nome completo", en: "Full name" },
  "auth.continueGoogle": { pt: "Continuar com Google", en: "Continue with Google" },
  "auth.haveAccount": { pt: "Já tem conta?", en: "Already have an account?" },
  "auth.noAccount": { pt: "Ainda não tem conta?", en: "Don't have an account?" },
  "auth.or": { pt: "ou", en: "or" },
  "auth.confirmEmail": {
    pt: "Verifique o seu email para confirmar a conta.",
    en: "Check your email to confirm your account.",
  },

  "onboarding.title": { pt: "Criar a sua empresa", en: "Create your company" },
  "onboarding.subtitle": {
    pt: "Configure a sua primeira empresa para começar a faturar.",
    en: "Set up your first company to start invoicing.",
  },
  "onboarding.companyName": { pt: "Nome da empresa", en: "Company name" },
  "onboarding.taxId": { pt: "NIF", en: "Tax ID" },
  "onboarding.address": { pt: "Morada", en: "Address" },
  "onboarding.phone": { pt: "Telefone", en: "Phone" },
  "onboarding.create": { pt: "Criar empresa", en: "Create company" },

  "dashboard.welcome": { pt: "Bem-vindo", en: "Welcome" },
  "dashboard.revenue": { pt: "Receita do mês", en: "Monthly revenue" },
  "dashboard.invoices": { pt: "Faturas emitidas", en: "Invoices issued" },
  "dashboard.customers": { pt: "Clientes", en: "Customers" },
  "dashboard.pending": { pt: "Por receber", en: "Outstanding" },
  "dashboard.recentSales": { pt: "Vendas recentes", en: "Recent sales" },
  "dashboard.empty": { pt: "Sem dados ainda.", en: "No data yet." },

  "common.save": { pt: "Guardar", en: "Save" },
  "common.cancel": { pt: "Cancelar", en: "Cancel" },
  "common.loading": { pt: "A carregar...", en: "Loading..." },
};

type I18nCtx = { lang: Lang; setLang: (l: Lang) => void; t: (k: keyof typeof dict | string) => string };
const Ctx = createContext<I18nCtx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("pt");
  useEffect(() => {
    const stored = typeof window !== "undefined" ? (localStorage.getItem("davian.lang") as Lang | null) : null;
    if (stored === "pt" || stored === "en") setLangState(stored);
  }, []);
  const setLang = (l: Lang) => {
    setLangState(l);
    if (typeof window !== "undefined") localStorage.setItem("davian.lang", l);
  };
  const t = (k: string) => dict[k]?.[lang] ?? k;
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useI18n must be used inside I18nProvider");
  return c;
}
