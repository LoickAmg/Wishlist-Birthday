import type { Metadata } from "next";
import { Suspense } from "react";
import { Hourglass } from "@/components/art";

export const metadata: Metadata = { title: "Administration", robots: { index: false, follow: false } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-16">
      <div className="cut w-full max-w-sm bg-nuit p-8">
        <Hourglass ratio={0.35} className="mb-6 h-16 text-givre" id="auth-hg" />
        <Suspense>{children}</Suspense>
      </div>
    </main>
  );
}
