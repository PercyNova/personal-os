import { LogOut } from "lucide-react"
import { NavLink, useLocation } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { visibleNavGroups } from "@/components/layout/nav"
import { useAuth } from "@/features/auth/auth-context"
import api from "@/lib/api"
import type { UserSettings } from "@/types/api"

export function AppSidebar() {
  const { pathname } = useLocation()
  const { user, logout } = useAuth()
  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await api.get<UserSettings>("/settings")).data,
  })
  const navGroups = visibleNavGroups(settings.data?.hidden_pages ?? ["food"])

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border/80">
      <SidebarHeader className="px-3 pb-3 pt-5">
        <div className="flex items-center gap-3 rounded-xl bg-sidebar-accent/70 px-2.5 py-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-sidebar-primary text-[11px] font-bold tracking-wide text-sidebar-primary-foreground shadow-sm">OS</div>
          <div className="grid leading-tight group-data-[collapsible=icon]:hidden">
            <span className="text-sm font-semibold tracking-tight">Personal OS</span>
            <span className="text-sidebar-foreground/60 text-[11px]">A space to grow</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent className="px-2">
        {navGroups.map((group) => (
          <SidebarGroup key={group.title} className="py-2">
            <SidebarGroupLabel className="px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/50">{group.title}</SidebarGroupLabel>
            <SidebarMenu>
              {group.items.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild isActive={pathname === item.url} tooltip={item.title} className="my-0.5 h-9 rounded-lg px-3 text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-primary data-[active=true]:font-semibold data-[active=true]:text-sidebar-primary-foreground data-[active=true]:shadow-sm">
                    <NavLink to={item.url} end><item.icon className="size-[17px]" /><span>{item.title}</span></NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border/70 p-3">
        <SidebarMenu><SidebarMenuItem>
          <SidebarMenuButton tooltip="Sign out" onClick={logout} className="h-10 rounded-lg px-3 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
            <LogOut /><span className="truncate">{user?.email ?? "Sign out"}</span>
          </SidebarMenuButton>
        </SidebarMenuItem></SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
