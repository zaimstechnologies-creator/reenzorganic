import Image from "next/image";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { AdminLoginForm } from "@/components/admin-login-form";
import { resolveStoreImage } from "@/lib/store-images";

export const metadata = { title: "Admin sign in | Reenz Organic" };

export default function AdminLoginPage() {
  return (
    <main className="grid min-h-screen grid-cols-1 bg-reenz-cream text-reenz-ink lg:grid-cols-[minmax(320px,42%)_minmax(0,58%)]">
      <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden border-r border-white/10 bg-reenz-green px-[clamp(2rem,5vw,5.5rem)] py-10 text-reenz-paper lg:flex">
        <Link className="flex w-fit items-center text-reenz-paper no-underline" href="/">
          <Image
            src={resolveStoreImage("/assets/images/logo.png")}
            alt="Reenz Organic"
            width={137}
            height={55}
          />
        </Link>
        <div className="max-w-md">
          <p className="mb-5 text-xs font-semibold tracking-wide text-reenz-gold">Reenz Organic workspace</p>
          <h1 className="font-heading text-[clamp(2.8rem,4vw,4.8rem)] leading-[1.02] font-medium [&_em]:text-reenz-gold [&_em]:not-italic">
            Thoughtful goods.
            <br />
            <em>Thoughtfully managed.</em>
          </h1>
          <p className="mt-6 max-w-sm text-sm leading-6 text-reenz-paper/75">
            Keep your catalog fresh and your store running smoothly.
          </p>
        </div>
        <small className="text-xs text-reenz-paper/55">© Reenz Organic. Crafted with care.</small>
      </section>
      <section className="flex min-h-screen min-w-0 flex-col bg-reenz-cream">
        <div className="flex min-h-[4.5rem] items-center justify-between gap-4 bg-reenz-green px-5 py-3 text-reenz-paper lg:hidden">
          <span className="font-heading text-lg">Reenz Organic</span>
          <span className="text-xs text-reenz-paper/70">Store workspace</span>
        </div>
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-reenz-border px-5 md:h-20 md:px-10">
          <span className="text-sm text-reenz-muted">Store management</span>
          <Link
            className="text-sm font-semibold text-reenz-green no-underline hover:text-reenz-leaf focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-reenz-leaf"
            href="/"
          >
            Return to storefront <span aria-hidden="true">↗</span>
          </Link>
        </header>
        <div className="mx-auto my-auto grid w-full max-w-[460px] gap-4 px-5 py-8">
          <AdminLoginForm />
          <p className="flex items-center justify-center gap-2 text-center text-xs text-reenz-muted">
            <LockKeyhole aria-hidden="true" className="size-4 text-reenz-leaf" />
            Private administrator access
          </p>
        </div>
      </section>
    </main>
  );
}

