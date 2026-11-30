import Link from "next/link";
import { connection } from "next/server";
import { StorefrontShell } from "@/components/storefront";

export default async function ProductNotFound() {
  await connection();

  return (
    <StorefrontShell currentPage="catalog">
      <main className="grid min-h-[55vh] place-items-center bg-reenz-cream px-4 py-16 text-center">
        <div className="max-w-lg">
          <p className="mb-3 text-sm font-semibold text-reenz-leaf">Product unavailable</p>
          <h1 className="font-heading text-4xl text-reenz-forest">We couldn’t find that item</h1>
          <p className="mt-4 leading-7 text-reenz-muted">
            It may have been removed or is no longer available. Browse the catalog to find
            something you love.
          </p>
          <Link
            className="mt-7 inline-flex min-h-11 items-center justify-center rounded-full bg-reenz-green px-6 py-3 text-sm font-semibold text-white no-underline transition hover:bg-reenz-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reenz-gold"
            href="/catalog"
          >
            Browse the catalog
          </Link>
        </div>
      </main>
    </StorefrontShell>
  );
}
