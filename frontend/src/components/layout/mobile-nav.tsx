import { Menu } from "lucide-react"
import { NavLink } from "react-router-dom"
import { visibleNavGroups } from "@/components/layout/nav"
import { useSidebar } from "@/components/ui/sidebar"

const PRIMARY = ["/", "/habits", "/journal", "/finance"]
const ITEM = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs"

export function MobileNav({ hiddenPages }: { hiddenPages: string[] }) {
  const { toggleSidebar } = useSidebar()
  const items = visibleNavGroups(hiddenPages).flatMap((g) => g.items).filter((i) => PRIMARY.includes(i.url))
  return (
    <nav aria-label="Primary" className="bg-sidebar fixed inset-x-0 bottom-0 z-20 flex border-t pb-[env(safe-area-inset-bottom)] md:hidden">
      {items.map(({ url, title, icon: Icon }) => (
        <NavLink key={url} to={url} end className={({ isActive }) => `${ITEM} ${isActive ? "text-primary font-semibold" : "text-muted-foreground"}`}>
          <Icon className="size-5" aria-hidden />{title}
        </NavLink>
      ))}
      <button type="button" onClick={toggleSidebar} className={`${ITEM} text-muted-foreground`}>
        <Menu className="size-5" aria-hidden />More
      </button>
    </nav>
  )
}
