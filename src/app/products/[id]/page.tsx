import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ProductGrid, StorefrontShell } from "@/components/storefront";
import { ProductPurchaseControls } from "@/components/product-purchase-controls";
import { getProducts } from "@/lib/database";
import { getProductVideoSource } from "@/lib/product-video";
import { productCategoryLabel } from "@/lib/products";

export const instant = false;

function ProductVideo({
  productName,
  videoUrl,
}: {
  productName: string;
  videoUrl: string;
}) {
  const source = getProductVideoSource(videoUrl);
  if (!source) return null;

  return (
    <section className="mt-14 border-t border-reenz-border pt-10" aria-labelledby="product-video-heading">
      <div className="mb-5 max-w-2xl">
        <p className="mb-2 text-sm font-semibold text-reenz-leaf">A closer look</p>
        <h2 id="product-video-heading" className="font-heading text-3xl text-reenz-forest">
          See it for yourself
        </h2>
      </div>
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-reenz-forest shadow-sm">
        {source.type === "embed" ? (
          <iframe
            className="absolute inset-0 size-full border-0"
            src={source.src}
            title={`${productName} product video`}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : (
          <video className="size-full object-contain" controls preload="metadata" playsInline>
            <source src={source.src} type={source.mimeType} />
            Your browser does not support product videos.
          </video>
        )}
      </div>
    </section>
  );
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [{ id }, products] = await Promise.all([params, getProducts()]);
  const product = products.find((item) => item.id === id);

  if (!product) {
    notFound();
  }

  const title = product.name.replace(/^(?:REENZ\s+|Imperial\s+)/i, "");
  const relatedProducts = [
    ...products.filter(
      (item) => item.id !== product.id && item.category === product.category,
    ),
    ...products.filter(
      (item) => item.id !== product.id && item.category !== product.category,
    ),
  ].slice(0, 4);

  return (
    <StorefrontShell currentPage="catalog">
      <main className="min-h-screen bg-reenz-cream">
        <div className="mx-auto w-full max-w-[1480px] px-4 pb-16 pt-6 sm:px-6 sm:pt-8 md:pb-20 lg:px-8">
          <nav className="mb-6 flex min-w-0 items-center gap-2 text-sm text-reenz-muted" aria-label="Breadcrumb">
            <Link
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-sm text-reenz-green no-underline transition hover:text-reenz-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reenz-green"
              href="/catalog"
            >
              <ArrowLeft aria-hidden="true" size={15} />
              Catalog
            </Link>
            <span aria-hidden="true">/</span>
            <span className="truncate font-medium text-reenz-forest" aria-current="page">
              {title}
            </span>
          </nav>

          <section className="grid gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(360px,0.92fr)] lg:items-stretch lg:gap-12">
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-reenz-border bg-reenz-sage shadow-sm lg:aspect-auto">
              {product.image ? (
                <Image
                  src={product.image}
                  alt={product.alt}
                  fill
                  priority
                  sizes="(max-width: 1023px) 100vw, 58vw"
                  quality={90}
                  className="object-cover"
                />
              ) : (
                <div className="grid size-full place-items-center bg-reenz-sage px-6 text-center">
                  <span className="font-heading text-2xl text-reenz-green">Reenz Organic</span>
                </div>
              )}
              <span className="absolute bottom-4 left-4 rounded-full bg-reenz-paper/95 px-4 py-2 text-xs font-semibold text-reenz-green shadow-sm">
                {productCategoryLabel(product.category)}
              </span>
            </div>

            <div className="grid content-start gap-5 lg:py-3">
              <div>
                <p className="mb-3 text-sm font-semibold text-reenz-leaf">
                  {productCategoryLabel(product.category)}
                </p>
                <h1 className="break-words font-heading text-balance text-4xl leading-tight text-reenz-forest sm:text-5xl">
                  {title}
                </h1>
              </div>
              <p className="max-w-2xl break-words whitespace-pre-line text-base leading-7 text-reenz-muted">
                {product.description || "A thoughtful favorite for your pantry."}
              </p>
              <ProductPurchaseControls key={product.id} product={product} />
              <p className="m-0 text-xs leading-5 text-reenz-muted">
                Questions about this product?{" "}
                <Link
                  className="font-semibold text-reenz-green underline decoration-reenz-gold underline-offset-4 hover:text-reenz-leaf"
                  href="/contact"
                >
                  Talk to our team
                </Link>
              </p>
            </div>
          </section>

          {product.videoUrl ? (
            <ProductVideo productName={title} videoUrl={product.videoUrl} />
          ) : null}

          {relatedProducts.length > 0 ? (
            <section className="mt-14 border-t border-reenz-border pt-10" aria-labelledby="related-products-heading">
              <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="mb-2 text-sm font-semibold text-reenz-leaf">Keep exploring</p>
                  <h2 id="related-products-heading" className="font-heading text-3xl text-reenz-forest">
                    You may also like
                  </h2>
                </div>
                <Link
                  className="inline-flex min-h-10 items-center gap-2 self-start text-sm font-semibold text-reenz-green no-underline transition hover:text-reenz-leaf focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reenz-green sm:self-auto"
                  href="/catalog"
                >
                  Browse all products
                  <ArrowRight aria-hidden="true" size={16} />
                </Link>
              </div>
              <ProductGrid products={relatedProducts} />
            </section>
          ) : null}
        </div>
      </main>
    </StorefrontShell>
  );
}
