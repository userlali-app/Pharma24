"use client";

import { RoleGate } from "@/components/RoleGate";
import { Shell } from "@/components/Shell";

const NAV = [
  { href: "/admin", label: "Farmacitë" },
  { href: "/admin/korrieret", label: "Korrierët" },
  { href: "/admin/porosite", label: "Porositë" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGate role="admin">
      <Shell title="Administrimi" nav={NAV}>
        {children}
      </Shell>
    </RoleGate>
  );
}
