import {
  Activity,
  BarChart3,
  Bot,
  CalendarDays,
  ClipboardCheck,
  Droplets,
  Dumbbell,
  History,
  LayoutDashboard,
  Medal,
  Moon,
  Pill,
  Ruler,
  Settings,
  Swords,
  Target,
  Utensils,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; description?: string };

export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, description: "Visão geral" },
  { href: "/body", label: "Evolução corporal", icon: Ruler, description: "Peso, medidas e fotos" },
  { href: "/strength", label: "Musculação", icon: Dumbbell, description: "Treinos, cargas e progressão" },
  { href: "/fights", label: "Lutas", icon: Swords, description: "Jiu-jitsu, Muay Thai e competições" },
  { href: "/nutrition", label: "Alimentação", icon: Utensils, description: "Diário e macronutrientes" },
  { href: "/water", label: "Hidratação", icon: Droplets, description: "Água diária" },
  { href: "/supplements", label: "Suplementos", icon: Pill, description: "Cadastro e registro" },
  { href: "/recovery", label: "Recuperação", icon: Moon, description: "Sono, fadiga e prontidão" },
  { href: "/cardio", label: "Cardio", icon: Activity, description: "Atividades aeróbicas" },
  { href: "/goals", label: "Metas", icon: Target, description: "Objetivos e prazos" },
  { href: "/checkins", label: "Check-ins", icon: ClipboardCheck, description: "Diário, semanal e relatórios" },
  { href: "/ai", label: "Personal IA", icon: Bot, description: "Análises com seus dados" },
  { href: "/calendar", label: "Calendário", icon: CalendarDays, description: "Rotina e compromissos" },
  { href: "/achievements", label: "Conquistas", icon: Medal, description: "Consistência e marcos" },
  { href: "/history", label: "Histórico", icon: History, description: "Tudo que foi registrado" },
  { href: "/settings", label: "Configurações", icon: Settings, description: "Perfil, unidades e dados" },
];

export const BOTTOM_NAV: NavItem[] = [
  { href: "/", label: "Início", icon: LayoutDashboard },
  { href: "/body", label: "Corpo", icon: Ruler },
  { href: "/strength", label: "Treinos", icon: Dumbbell },
  { href: "/nutrition", label: "Nutrição", icon: Utensils },
  { href: "/menu", label: "Mais", icon: BarChart3 },
];

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export const NUTRITION_TABS = [
  { href: "/nutrition", label: "Diário" },
  { href: "/nutrition/plan", label: "Cardápio" },
  { href: "/nutrition/summary", label: "Resumo" },
  { href: "/nutrition/foods", label: "Alimentos" },
];
