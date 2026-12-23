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
  NotebookPen,
  Repeat2,
  Settings,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react"

export interface NavItem {
  title: string
  url: string
  icon: LucideIcon
}

export interface NavGroup {
  title: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [{ title: "Dashboard", url: "/", icon: LayoutDashboard }],
  },
  {
    title: "Development",
    items: [
      { title: "Identity Centre", url: "/identity", icon: Fingerprint },
      { title: "Life Dimensions", url: "/dimensions", icon: Layers },
      { title: "Goals", url: "/goals", icon: Target },
      { title: "Habits", url: "/habits", icon: Repeat2 },
      { title: "Journal", url: "/journal", icon: NotebookPen },
    ],
  },
  {
    title: "Health",
    items: [
      { title: "Health Overview", url: "/health", icon: HeartPulse },
      { title: "Fitness", url: "/health/fitness", icon: Dumbbell },
      { title: "Food", url: "/health/food", icon: Apple },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { title: "Growth Companion", url: "/coach", icon: Sparkles },
      { title: "Progress", url: "/progress", icon: ChartLine },
      { title: "Reviews", url: "/reviews", icon: ClipboardCheck },
    ],
  },
  {
    title: "Work",
    items: [{ title: "Life Projects", url: "/projects", icon: FolderKanban }],
  },
  {
    title: "System",
    items: [{ title: "Settings", url: "/settings", icon: Settings }],
  },
]

export function titleForPath(pathname: string): string {
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (item.url === pathname) return item.title
    }
  }
  return "Personal OS"
}
