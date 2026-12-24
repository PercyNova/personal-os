import { Navigate, Outlet, useLocation } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"

import { AppSidebar } from "@/components/layout/app-sidebar"
import { Header } from "@/components/layout/header"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import api from "@/lib/api"
import type { UserSettings } from "@/types/api"
import { pageKeyForPath } from "@/components/layout/nav"

export function AppShell() {
  const { pathname } = useLocation()
  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await api.get<UserSettings>("/settings")).data,
  })
  const pageKey = pageKeyForPath(pathname)
  const hiddenPages = settings.data?.hidden_pages ?? ["food"]
  const isHidden = pageKey && hiddenPages.includes(pageKey)

  if (isHidden) return <Navigate to="/" replace />

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <Header />
        <main className="min-w-0 flex-1 p-3 sm:p-4 md:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-6xl min-w-0 space-y-4 sm:space-y-6"><Outlet /></div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
