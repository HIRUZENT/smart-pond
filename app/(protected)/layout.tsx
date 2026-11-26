import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";

import { getSessionUser } from "@/src/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { LoadingScreen } from "@/components/ui/loading-screen";

async function Authenticated({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  if (user.mustChangePassword) {
    redirect("/change-password");
  }

  return (
    <AppShell
      user={{
        name: user.name,
        role: user.role,
        email: "email" in user && typeof user.email === "string"
          ? user.email
          : null,
      }}
    >
      {children}
    </AppShell>
  );
}

export default function ProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Cookie/session access occurs inside the Suspense boundary.
  // No connection() call is needed because getSessionUser() reads cookies().
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Authenticated>{children}</Authenticated>
    </Suspense>
  );
}
