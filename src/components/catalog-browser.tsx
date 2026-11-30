"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Search, ShoppingCart, X } from "lucide-react";
import {
  productCategories,
  productCategoryLabel,
  type Product,
  type ProductCategory,
} from "@/lib/products";
import { useCartState } from "@/components/use-cart-state";

type CatalogCategory = ProductCategory | "all";

function formatPrice(cents: number): string {
  return `Rs.${new Intl.NumberFormat("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)}`;
}

function formatPriceRange(product: Product): string {
  const prices = product.variants.map((variant) => variant.priceCents);
  const low = Math.min(...prices);
  const high = Math.max(...prices);

  return low === high ? formatPrice(low) : `From ${formatPrice(low)}`;
}

function CatalogProductCard({ product }: { product: Product }) {
  const title = product.name.replace(/^(?:REENZ\s+|Imperial\s+)/i, "");

  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-reenz-border bg-reenz-paper shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <Link
        aria-label={`View details for ${title}`}
        className="group flex h-full flex-1 cursor-pointer flex-col text-reenz-ink no-underline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-reenz-green"
        href={`/products/${encodeURIComponent(product.id)}`}
        prefetch={false}
      >
        <span className="relative block aspect-[4/3] w-full overflow-hidden bg-reenz-sage">
          {product.image ? (
            <Image
              src={product.image}
              alt={product.alt}
              fill
              sizes="(max-width: 639px) calc(100vw - 3rem), (max-width: 1023px) 45vw, (max-width: 1279px) 30vw, 245px"
              quality={90}
              className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
          ) : (
            <span className="grid size-full place-items-center bg-reenz-sage font-heading text-xl text-reenz-leaf" aria-hidden="true">
              Reenz Organic
            </span>
          )}
          <span className="absolute bottom-3 left-3 rounded-full bg-reenz-paper/95 px-3 py-1 text-xs font-semibold text-reenz-green shadow-sm">{productCategoryLabel(product.category)}</span>
        </span>
        <span className="flex flex-1 flex-col p-5 sm:p-6">
        <span className="line-clamp-2 font-heading text-2xl font-medium leading-snug text-reenz-forest" title={product.name}>
            {title}
          </span>
        <span className="mt-3 line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-reenz-muted sm:text-base">
            {product.description || "A thoughtful favorite for your pantry."}
          </span>
        <span className="mt-auto flex items-center justify-start gap-2 border-t border-reenz-border pt-4 text-sm text-reenz-muted">
          <strong className="text-base font-semibold text-reenz-green">{formatPriceRange(product)}</strong>
          </span>
        <span className="mt-4 flex items-center justify-between text-sm font-semibold text-reenz-green">
            View details <ArrowRight aria-hidden="true" size={16} />
          </span>
        </span>
      </Link>
    </article>
  );
}

export function CatalogBrowser({
  products,
  initialCategory = "all",
}: {
  products: Product[];
  initialCategory?: CatalogCategory;
}) {
  const [category, setCategory] = useState<CatalogCategory>(initialCategory);
  const [query, setQuery] = useState("");
  const { lines: cartLines } = useCartState();
  const cartCount = cartLines.reduce((total, line) => total + line.quantity, 0);

  const categories = [
    { value: "all" as const, label: "All products", count: products.length },
    ...productCategories.map(({ value, label }) => ({
      value,
      label,
      count: products.filter((product) => product.category === value).length,
    })),
  ];
  const featuredProducts = [
    ...products.filter((product) => product.homepageFeatured),
    ...products.filter((product) => !product.homepageFeatured),
  ].slice(0, 4);

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const matching = products.filter((product) => {
      const matchesCategory = category === "all" || product.category === category;
      const searchableText = [
        product.name,
        product.description,
        productCategoryLabel(product.category),
        ...product.variants.map((variant) => variant.title),
      ]
        .join(" ")
        .toLocaleLowerCase();

      return matchesCategory && (!normalizedQuery || searchableText.includes(normalizedQuery));
    });

    return matching;
  }, [category, products, query]);

  function clearFilters() {
    setCategory("all");
    setQuery("");
  }

  return (
    <div className="w-full">
      <div className="grid gap-7 lg:grid-cols-12 lg:items-start lg:gap-8">
        <aside className="grid content-start gap-4 rounded-3xl border border-reenz-border/70 bg-reenz-cream/70 p-4 shadow-sm lg:col-span-4 lg:gap-3 lg:p-3 lg:sticky lg:top-24 lg:max-h-[calc(100svh-7rem)] lg:overflow-y-auto lg:pr-4 xl:col-span-4" aria-label="Catalog filters">
          <div className="grid gap-1">
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-reenz-leaf">Browse with ease</p>
            <h2 className="m-0 font-heading text-[1.75rem] leading-tight text-reenz-forest">Find your favorite</h2>
          </div>

          <label className="catalog-search">
            <Search aria-hidden="true" size={19} />
            <span className="sr-only">Search products</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder="Search products"
              autoComplete="off"
              enterKeyHint="search"
            />
            {query && (
              <button
                className="catalog-search-clear"
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <X aria-hidden="true" size={18} />
              </button>
            )}
          </label>

          <section className="grid gap-3 lg:gap-2" aria-labelledby="catalog-categories-heading">
            <h3 id="catalog-categories-heading" className="m-0 font-heading text-xl text-reenz-forest lg:text-2xl">Product categories</h3>
            <nav
              className="m-0 flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain pb-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reenz-gold lg:grid lg:grid-cols-1 lg:gap-1.5 lg:overflow-visible lg:pb-0"
              aria-label="Filter by product category"
              tabIndex={0}
            >
              {categories.map((item) => (
                <button
                  className={`flex min-h-12 min-w-max shrink-0 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition sm:text-sm lg:min-h-9 lg:min-w-0 lg:shrink ${category === item.value ? "border-reenz-forest bg-reenz-forest text-reenz-paper" : "border-reenz-border bg-reenz-paper text-reenz-green hover:border-reenz-leaf hover:bg-reenz-sage"}`}
                  key={item.value}
                  type="button"
                  aria-pressed={category === item.value}
                  onClick={() => setCategory(item.value)}
                >
                  <span className="min-w-0 truncate whitespace-nowrap font-semibold">{item.label}</span>
                  <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${category === item.value ? "bg-reenz-paper/15 text-reenz-paper" : "bg-reenz-sage text-reenz-green"}`}>{item.count}</span>
                </button>
              ))}
            </nav>
          </section>

          <section className="hidden gap-3 sm:grid lg:gap-2" aria-labelledby="catalog-featured-heading">
            <h3 id="catalog-featured-heading" className="m-0 font-heading text-xl text-reenz-forest lg:text-2xl">Featured products</h3>
            {featuredProducts.length > 0 ? (
              <div
                className="flex min-w-0 snap-x snap-proximity gap-3 overflow-x-auto overscroll-x-contain pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-1"
                role="region"
                aria-label="Featured products"
                tabIndex={0}
              >
                {featuredProducts.map((product) => (
                  <Link
                    className="flex min-h-14 min-w-[220px] snap-start items-center gap-2 rounded-xl border border-reenz-border bg-reenz-paper p-1.5 text-left no-underline transition hover:border-reenz-leaf hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reenz-green sm:min-w-0 lg:min-h-12"
                    href={`/products/${encodeURIComponent(product.id)}`}
                    key={product.id}
                    prefetch={false}
                  >
                    {product.image ? (
                      <Image
                        src={product.image}
                        alt=""
                        width={48}
                        height={48}
                        sizes="40px"
                        className="size-10 shrink-0 rounded-lg object-cover lg:size-9"
                      />
                    ) : (
                      <span className="size-10 shrink-0 rounded-lg bg-reenz-sage lg:size-9" aria-hidden="true" />
                    )}
                    <span className="grid min-w-0 flex-1 gap-1">
                      <strong className="line-clamp-1 text-xs font-semibold text-reenz-forest">{product.name.replace(/^(?:REENZ\s+|Imperial\s+)/i, "")}</strong>
                      <span className="text-xs text-reenz-muted">{formatPriceRange(product)}</span>
                    </span>
                    <ArrowRight aria-hidden="true" size={16} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="m-0 rounded-xl border border-dashed border-reenz-border bg-reenz-paper/70 p-3 text-sm leading-6 text-reenz-muted">Featured picks will appear here soon.</p>
            )}
          </section>
        </aside>

        <div className="min-w-0 lg:col-span-8 xl:col-span-8">
          <header className="mb-4 flex flex-col gap-4 border-b border-reenz-border pb-4 md:mb-5 md:flex-row md:items-center md:justify-between md:pb-5">
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-reenz-leaf">Our selection</p>
              <h2 id="catalog-products-heading" className="mb-1 font-heading text-3xl text-reenz-forest">The collection</h2>
              <p className="m-0 text-sm text-reenz-muted" role="status" aria-live="polite">
                Showing {visibleProducts.length} of {products.length}{" "}
                {products.length === 1 ? "product" : "products"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 md:justify-end">
              {cartCount > 0 && (
                <Link
                  aria-label={`View cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
                  className="inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-reenz-sage px-4 py-2 text-sm font-semibold text-reenz-green no-underline transition-colors hover:bg-reenz-leaf/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reenz-green"
                  href="/cart"
                >
                  <ShoppingCart aria-hidden="true" size={16} />
                  {cartCount} in cart
                </Link>
              )}
              {(category !== "all" || query) && (
                <button className="shrink-0 cursor-pointer border-0 bg-transparent text-sm font-semibold text-reenz-green underline decoration-reenz-gold underline-offset-4 hover:text-reenz-leaf" type="button" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </div>
          </header>
          <section className="pt-4" aria-labelledby="catalog-products-heading">
            {visibleProducts.length > 0 ? (
              <div className="w-full px-1 pb-4">
                <div className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleProducts.map((product) => (
                    <CatalogProductCard key={product.id} product={product} />
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid justify-items-center rounded-2xl border border-dashed border-reenz-border bg-reenz-cream/60 px-5 py-12 text-center">
                <span className="mb-4 grid size-12 place-items-center rounded-full bg-reenz-sage text-reenz-leaf" aria-hidden="true">
                  <Search size={20} />
                </span>
                <h3 className="mb-2 font-heading text-2xl text-reenz-forest">{products.length ? "No matches just yet" : "A fresh collection is on its way"}</h3>
                <p className="mb-5 max-w-md text-sm leading-6 text-reenz-muted">
                  {products.length
                    ? "Try another search or category to find what you need."
                    : "There are no available products right now. Please check back soon."}
                </p>
                {(category !== "all" || query) && (
                  <button className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-reenz-green px-5 py-3 text-sm font-semibold text-white no-underline shadow-sm transition hover:bg-reenz-forest" type="button" onClick={clearFilters}>
                    View all products
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
