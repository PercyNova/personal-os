import {
  Apple,
  ChartLine,
  ClipboardCheck,
  Dumbbell,
  Fingerprint,
  FolderKanban,
  HeartPulse,
  LayoutDashboard,
  Layers,
  CalendarHeart,
  NotebookPen,
  Repeat2,
  Settings,
  Sparkles,
  Target,
  Wallet,
  PieChart,
  type LucideIcon,
} from "lucide-react"

export interface NavItem {
  title: string
  url: string
  icon: LucideIcon
  pageKey?: string
}

export interface NavGroup {
  title: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  { title: "Overview", items: [{ title: "Dashboard", url: "/", icon: LayoutDashboard, pageKey: "dashboard" }] },
  {
    title: "Development",
    items: [
      { title: "Identity Centre", url: "/identity", icon: Fingerprint, pageKey: "identity" },
      { title: "Life Dimensions", url: "/dimensions", icon: Layers, pageKey: "dimensions" },
      { title: "Goals", url: "/goals", icon: Target, pageKey: "goals" },
      { title: "Habits", url: "/habits", icon: Repeat2, pageKey: "habits" },
      { title: "Journal", url: "/journal", icon: NotebookPen, pageKey: "journal" },
      { title: "Check-ins", url: "/check-ins", icon: CalendarHeart, pageKey: "check-ins" },
    ],
  },
  {
    title: "Finance",
    items: [
      { title: "Finance", url: "/finance", icon: Wallet, pageKey: "finance" },
      { title: "Budgets", url: "/finance/budgets", icon: PieChart, pageKey: "finance" },
    ],
  },
  {
    title: "Health",
    items: [
      { title: "Health Overview", url: "/health", icon: HeartPulse, pageKey: "health" },
      { title: "Fitness", url: "/health/fitness", icon: Dumbbell, pageKey: "fitness" },
      { title: "Food", url: "/health/food", icon: Apple, pageKey: "food" },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { title: "Growth Companion", url: "/coach", icon: Sparkles, pageKey: "coach" },
      { title: "Progress", url: "/progress", icon: ChartLine, pageKey: "progress" },
      { title: "Reviews", url: "/reviews", icon: ClipboardCheck, pageKey: "reviews" },
    ],
  },
  { title: "Work", items: [{ title: "Life Projects", url: "/projects", icon: FolderKanban, pageKey: "projects" }] },
  { title: "System", items: [{ title: "Settings", url: "/settings", icon: Settings }] },
]

export const PAGE_OPTIONS = NAV_GROUPS
  .flatMap((group) => group.items)
  .filter((item) => item.pageKey && item.pageKey !== "dashboard" && item.url !== "/finance/budgets")
  .map((item) => ({ key: item.pageKey as string, label: item.title }))

export function visibleNavGroups(hiddenPages: string[] = []): NavGroup[] {
  return NAV_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.pageKey || !hiddenPages.includes(item.pageKey)),
    }))
    .filter((group) => group.items.length > 0)
}

export function pageKeyForPath(pathname: string): string | null {
  if (pathname.startsWith("/finance")) return "finance"
  if (pathname === "/food" || pathname === "/health/food") return "food"
  if (pathname === "/fitness" || pathname === "/health/fitness") return "fitness"
  return NAV_GROUPS.flatMap((group) => group.items).find((item) => item.url === pathname)?.pageKey ?? null
}

export function titleForPath(pathname: string): string {
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (item.url === pathname) return item.title
    }
  }
  return "Personal OS"
}
