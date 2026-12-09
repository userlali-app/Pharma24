"use client";

import { RoleGate } from "@/components/RoleGate";
import { Shell } from "@/components/Shell";
import { useAuth } from "@/components/AuthProvider";
import { Alert } from "@/components/ui";

const NAV = [
  { href: "/farmacia", label: "Porositë" },
  { href: "/farmacia/produktet", label: "Produktet" },
  { href: "/farmacia/profili", label: "Profili i farmacisë" },
];

function StatusBanner() {
  const { pharmacy } = useAuth();
  if (!pharmacy) {
    return (
      <div className="mb-6">
        <Alert>Nuk u gjet asnjë farmaci për këtë llogari. Kontaktoni administratorin.</Alert>
      </div>
    );
  }
  if (pharmacy.status === "approved") return null;
  const text = {
    pending: "Farmacia juaj është në pritje të aprovimit. Mund të shtoni produktet që tani; ato do të shfaqen te klientët pas aprovimit.",
    rejected: `Regjistrimi u refuzua${pharmacy.rejection_reason ? `: ${pharmacy.rejection_reason}` : "."} Kontaktoni administratorin.`,
    suspended: "Farmacia është pezulluar përkohësisht. Kontaktoni administratorin.",
  }[pharmacy.status];
  return (
    <div className="mb-6">
      <Alert tone={pharmacy.status === "pending" ? "info" : "error"}>{text}</Alert>
    </div>
  );
}

export default function PharmacyLayout({ children }: { children: React.ReactNode }) {
  const { pharmacy } = useAuth();
  return (
    <RoleGate role="pharmacy">
      <Shell title={pharmacy?.name ?? "Farmacia"} nav={NAV}>
        <StatusBanner />
        {children}
      </Shell>
    </RoleGate>
  );
}
