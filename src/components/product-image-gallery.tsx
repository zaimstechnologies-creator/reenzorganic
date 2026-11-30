"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { ProductGalleryImage } from "@/lib/products";

type GalleryImage = ProductGalleryImage & { alt: string };

export function ProductImageGallery({
  images,
  productName,
  categoryLabel,
}: {
  images: GalleryImage[];
  productName: string;
  categoryLabel: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const activeImage = images[activeIndex];

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (images.length < 2 || isPaused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % images.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [images.length, isPaused, reducedMotion]);

  function moveBy(offset: number) {
    setActiveIndex((current) => (current + offset + images.length) % images.length);
  }

  return (
    <div
      className="grid content-start gap-3"
      role="region"
      aria-label={`${productName} photos`}
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-reenz-border bg-reenz-sage shadow-sm">
        {activeImage ? (
          <Image
            src={activeImage.src}
            alt={activeImage.alt}
            fill
            loading={activeIndex === 0 ? "eager" : "lazy"}
            sizes="(max-width: 1023px) calc(100vw - 2rem), 48vw"
            quality={90}
            className="object-cover"
          />
        ) : (
          <div className="grid size-full place-items-center bg-reenz-sage px-6 text-center">
            <span className="font-heading text-2xl text-reenz-green">Reenz Organic</span>
          </div>
        )}

        <span className="absolute bottom-4 left-4 rounded-full bg-reenz-paper/95 px-4 py-2 text-xs font-semibold text-reenz-green shadow-sm">
          {categoryLabel}
        </span>
        {images.length > 1 ? (
          <>
            <button
              className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-reenz-paper/95 text-reenz-forest shadow-sm transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reenz-gold disabled:cursor-not-allowed disabled:opacity-70"
              type="button"
              aria-label={
                reducedMotion
                  ? "Slideshow paused because reduced motion is enabled"
                  : isPaused
                    ? "Play product photo slideshow"
                    : "Pause product photo slideshow"
              }
              disabled={reducedMotion}
              onClick={() => setIsPaused((current) => !current)}
            >
              {isPaused || reducedMotion ? (
                <Play aria-hidden="true" size={16} />
              ) : (
                <Pause aria-hidden="true" size={16} />
              )}
            </button>
            <button
              className="absolute left-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-reenz-paper/95 text-reenz-forest shadow-sm transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reenz-gold"
              type="button"
              aria-label="Show previous product photo"
              onClick={() => moveBy(-1)}
            >
              <ChevronLeft aria-hidden="true" size={20} />
            </button>
            <button
              className="absolute right-3 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-reenz-paper/95 text-reenz-forest shadow-sm transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reenz-gold"
              type="button"
              aria-label="Show next product photo"
              onClick={() => moveBy(1)}
            >
              <ChevronRight aria-hidden="true" size={20} />
            </button>
            <span className="absolute bottom-4 right-4 rounded-full bg-reenz-forest/85 px-3 py-1.5 text-xs font-semibold text-reenz-paper">
              {activeIndex + 1} / {images.length}
            </span>
          </>
        ) : null}
      </div>

      {images.length ? (
        <div
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
          role="group"
          aria-label="Choose a product photo"
        >
          {images.map((image, index) => (
            <button
              className={`relative size-[4.5rem] shrink-0 snap-start overflow-hidden rounded-xl border-2 bg-reenz-sage transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reenz-gold ${activeIndex === index ? "border-reenz-forest" : "border-reenz-border hover:border-reenz-leaf"}`}
              type="button"
              key={image.id}
              aria-label={`Show product photo ${index + 1}`}
              aria-pressed={activeIndex === index}
              onClick={() => setActiveIndex(index)}
            >
              <Image
                src={image.src}
                alt=""
                fill
                sizes="72px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
