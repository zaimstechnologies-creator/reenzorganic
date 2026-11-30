import { connection } from "next/server";
import { CatalogBrowser } from "@/components/catalog-browser";
import { StorefrontShell } from "@/components/storefront";
import { getProducts } from "@/lib/database";
import { productCategories } from "@/lib/products";

export const instant = false;

type CatalogSearchParams = {
  category?: string | string[];
};

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  await connection();
  const [products, params] = await Promise.all([getProducts(), searchParams]);
  const requestedCategory = typeof params.category === "string" ? params.category : "all";
  const initialCategory =
    productCategories.find((category) => category.value === requestedCategory)?.value ?? "all";

  return (
    <StorefrontShell currentPage="catalog">
      <main className="min-h-screen bg-reenz-cream">
        <section className="pt-8 pb-12 md:pt-10 md:pb-16" aria-labelledby="catalog-heading">
          <div className="mx-auto w-full max-w-7xl px-4 md:px-8">
            <header className="mb-5 flex flex-col gap-6 border-b border-reenz-border pb-5 md:flex-row md:items-center md:justify-between">
              <div className="max-w-3xl">
                <h1 id="catalog-heading" className="mb-3 font-heading text-4xl leading-tight text-reenz-forest [&_em]:font-normal [&_em]:text-reenz-leaf">
                  Shop our <em>collection</em>
                </h1>
                <p className="m-0 max-w-2xl leading-7 text-reenz-muted">
                  Discover everyday favorites, carefully selected for good food and good
                  moments.
                </p>
              </div>
            </header>
            <CatalogBrowser products={products} initialCategory={initialCategory} />
          </div>
        </section>
      </main>
    </StorefrontShell>
  );
}
