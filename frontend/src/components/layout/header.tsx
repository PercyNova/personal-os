import { useLocation } from "react-router-dom"

import { SidebarTrigger } from "@/components/ui/sidebar"
import { ThemeToggle } from "@/components/theme-toggle"
import { titleForPath } from "@/components/layout/nav"

export function Header() {
  const { pathname } = useLocation()
  return (
    <header className="glass sticky top-0 z-10 flex h-14 items-center gap-2 border-b px-3 backdrop-blur md:px-4">
      <SidebarTrigger />
            <span className="sr-only">{titleForPath(pathname)}</span>
      <div className="ml-auto flex items-center gap-1">
        <ThemeToggle />
      </div>
    </header>
  )
}
