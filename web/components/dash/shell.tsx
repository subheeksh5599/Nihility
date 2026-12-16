"use client"

import { ArchiveIcon, ArrowUpRightIcon, AtSignIcon, BellIcon, BriefcaseIcon, CompassIcon, FileTextIcon, FlagIcon, ListOrderedIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect } from "react"

import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import { Toaster } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useNihility } from "@/lib/client/store"

import { Mark } from "./mark"

const NAV = [
  { href: "/dashboard", title: "Holdings", icon: BriefcaseIcon },
  { href: "/dashboard/explore", title: "Explore", icon: CompassIcon },
  { href: "/dashboard/check", title: "Check an account", icon: AtSignIcon },
  { href: "/dashboard/ended", title: "Ended", icon: FlagIcon },
  { href: "/dashboard/scoreboard", title: "Scoreboard", icon: ListOrderedIcon },
  { href: "/dashboard/alerts", title: "Alerts", icon: BellIcon },
  { href: "/dashboard/record", title: "Record", icon: ArchiveIcon },
]

function active(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard" || pathname.startsWith("/dashboard/asset") || pathname.startsWith("/dashboard/reason")
  if (href === "/dashboard/check") return pathname === href || pathname.startsWith("/dashboard/trader/")
  return pathname === href || pathname.startsWith(`${href}/`)
}

function Nav() {
  const pathname = usePathname()
  const { setOpenMobile } = useSidebar()
  return (
    <SidebarMenu className="gap-1">
      {NAV.map((item) => (
        <SidebarMenuItem key={item.href}>
          <SidebarMenuButton isActive={active(pathname, item.href)} tooltip={item.title} render={<Link href={item.href} onClick={() => setOpenMobile(false)} />}>
            <item.icon />
            <span>{item.title}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  )
}

export function Shell({ children }: { children: React.ReactNode }) {
  const init = useNihility((s) => s.init)
  useEffect(() => {
    void init()
  }, [init])

  return (
    <TooltipProvider>
      <Toaster>
        <SidebarProvider>
          <Sidebar collapsible="icon">
            <SidebarHeader className="px-2 pt-3">
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton size="lg" render={<a href="/" aria-label="Nihility home page" />}>
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                      <Mark className="h-6 w-auto" />
                    </span>
                    <span className="truncate text-base font-medium group-data-[collapsible=icon]:hidden">Nihility</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarHeader>
            <SidebarContent>
              <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col">
                <SidebarGroup>
                  <SidebarGroupContent>
                    <Nav />
                  </SidebarGroupContent>
                </SidebarGroup>
              </nav>
            </SidebarContent>
            <SidebarFooter className="pb-3">
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton size="sm" tooltip="How it works" render={<a href="/docs/pitch" />}>
                    <FileTextIcon />
                    <span>How it works</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton size="sm" tooltip="Back to site" render={<a href="/" />}>
                    <ArrowUpRightIcon />
                    <span>Back to site</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarFooter>
          </Sidebar>
          <SidebarInset className="min-w-0 bg-page">
            <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4">
              <SidebarTrigger className="-ms-1" />
              <Separator orientation="vertical" className="me-1 data-vertical:h-4 data-vertical:self-center" />
              <HeaderNote />
            </header>
            <div className="mx-auto flex w-full max-w-[1280px] min-w-0 flex-1 flex-col gap-6 p-4 md:p-6">{children}</div>
          </SidebarInset>
        </SidebarProvider>
      </Toaster>
    </TooltipProvider>
  )
}

function HeaderNote() {
  const status = useNihility((s) => s.status)
  if (!status) return <span className="text-sm text-muted-foreground">Reading status</span>
  if (!status.centaur) return <span className="text-sm text-destructive">Live data is off: the server has no Centaur key</span>
  return <span className="truncate text-sm text-muted-foreground"><span className="sm:hidden">Updated once a day</span><span className="hidden sm:inline">Live reasons from traders with positions, updated once a day</span></span>
}
