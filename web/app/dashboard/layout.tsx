import "../dashboard.css"

import type { Metadata } from "next"

import { Shell } from "@/components/dash/shell"

export const metadata: Metadata = { title: { default: "Holdings", template: "%s · Nihility" } }

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>
}
