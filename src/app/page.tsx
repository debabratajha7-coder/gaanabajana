import Link from "next/link";
import dynamic from "next/dynamic";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { HeroStage } from "@/components/home/HeroStage";
import { BrandLogoGrid } from "@/components/home/BrandLogoGrid";
import { CategoryCarousel } from "@/components/home/CategoryCarousel";
import { StatsStrip } from "@/components/home/StatsStrip";
import { TrustStrip } from "@/components/home/TrustStrip";
import { filterPublicCategories } from "@/lib/public-catalog";
import { resolveGoogleReviewsUrl } from "@/lib/google-reviews";
import { optimizedRemoteImage } from "@/lib/product-image";
import { getHomePageData } from "@/lib/home-data";

/** Cache homepage HTML/data briefly — big TTFB win vs force-dynamic. */
export const revalidate = 60;

const BestsellerTabs = dynamic(
  () =>
    import("@/components/home/BestsellerTabs").then((m) => m.BestsellerTabs),
  {
    loading: () => (
      <div className="min-h-[36rem] animate-pulse rounded-[1.75rem] bg-white/5" />
    ),
  }
);
const WhyUsGrid = dynamic(
  () => import("@/components/home/WhyUsGrid").then((m) => m.WhyUsGrid)
);
const ReviewsStrip = dynamic(
  () => import("@/components/home/ReviewsStrip").then((m) => m.ReviewsStrip)
);
const VisitStoreBand = dynamic(
  () =>
    import("@/components/home/VisitStoreBand").then((m) => m.VisitStoreBand)
);

export default async function HomePage() {
  const {
    settings,
    hasFeatured,
    parents,
    brands,
    posts,
    productsByTab,
    countsByTab,
  } = await getHomePageData();

  const shopParents = filterPublicCategories(
    parents.map((c) => ({ ...c, slug: c.slug, name: c.name }))
  );

  const CATEGORY_BLURBS: Record<string, string> = {
    guitars: "Warm acoustics to stage-ready electrics.",
    "ukuleles-and-violins": "Compact starters and strings for every level.",
    "keyboards-and-pianos": "Learn, practice, and perform.",
    "studio-and-recording": "Mics, interfaces, and monitors.",
    "drums-and-percussion": "Kits, cajons, and the essentials.",
    other: "Live sound, wind, and more.",
  };

  const tabs = shopParents.slice(0, 5).map((c) => ({
    id: String(c._id),
    label: c.name,
    href: `/collections/${c.slug}`,
  }));

  const whyItems = (settings.homeWhyItems || []).map(
    (i: { title: string; body: string }) => ({
      title: i.title,
      body: i.body,
    })
  );
  const stats = (settings.homeStats || []).map(
    (s: { value: string; label: string }) => ({
      value: s.value,
      label: s.label,
    })
  );
  const reviews = (settings.homeReviews || []).map(
    (r: { quote: string; source?: string }) => ({
      quote: r.quote,
      source: r.source,
    })
  );

  const googleReviewsUrl = resolveGoogleReviewsUrl({
    url: settings.googleReviewsUrl,
    storeName: settings.storeName,
    address: settings.address,
  });

  const heroPreload = optimizedRemoteImage(settings.heroImage, { width: 720 });

  return (
    <>
      {/* Discover LCP image early (mobile PSI). */}
      <link
        rel="preload"
        as="image"
        href={heroPreload}
        fetchPriority="high"
      />
      <HeroStage
        image={settings.heroImage}
        storeName={settings.storeName || "Gaana Bajana"}
        headline={settings.heroHeadline}
        subheadline={settings.heroSubheadline}
        ctaLabel={settings.heroCtaLabel}
        ctaHref={settings.heroCtaHref}
        visitHref="/stores"
        ratingLabel={settings.googleRatingLabel || "4.8+ ★ Google"}
        ratingHref={googleReviewsUrl}
      />

      <section>
        <div className="container-gb section-gb">
          <Reveal>
            <SectionHeader
              title={settings.homeCategoriesTitle || "Explore By Category"}
              centered
            />
          </Reveal>
          <Reveal delay={0.05}>
            <CategoryCarousel
              categories={shopParents.slice(0, 10).map((c) => ({
                _id: String(c._id),
                name: c.name,
                slug: c.slug,
                image: c.image,
                description:
                  c.description || CATEGORY_BLURBS[c.slug] || undefined,
              }))}
            />
          </Reveal>
        </div>
      </section>

      <section className="bestsellers-stage relative isolate overflow-hidden border-t border-[var(--line)] bg-black text-[var(--footer-fg)]">
        <div className="container-gb section-gb relative z-10">
          <Reveal>
            <SectionHeader
              title={settings.homeBestsellersTitle || "Best Sellers"}
              centered
            />
          </Reveal>
          <Reveal delay={0.05}>
            <BestsellerTabs
              tabs={tabs}
              productsByTab={productsByTab}
              countsByTab={countsByTab}
            />
          </Reveal>
          <TrustStrip
            freeShippingThreshold={settings.freeShippingThreshold ?? 1000}
            codEnabled={settings.codEnabled !== false}
          />
          {!hasFeatured &&
            !Object.values(productsByTab).some((a) => a.length) && (
              <p className="mt-6 text-center text-[var(--fg-muted)]">
                Products will appear here once the catalog is connected.
              </p>
            )}
        </div>
      </section>

      <WhyUsGrid
        title={settings.homeWhyTitle || "Why Gaana Bajana"}
        items={whyItems}
      />

      <ReviewsStrip
        title={settings.homeReviewsTitle || "What musicians say"}
        ratingLabel={settings.googleRatingLabel}
        reviewsUrl={googleReviewsUrl}
        reviews={reviews}
      />

      <section>
        <div className="container-gb section-gb">
          <Reveal>
            <SectionHeader
              title={settings.homeBrandsTitle || "Top Brands"}
              centered
            />
          </Reveal>
          <Reveal delay={0.05}>
            <BrandLogoGrid brands={brands} />
          </Reveal>
        </div>
      </section>

      <StatsStrip items={stats} />

      <VisitStoreBand
        storeName={settings.storeName || "Gaana Bajana"}
        address={settings.address}
        phone={settings.phone}
        hours={settings.storeHours}
        image="/home/visit-store.jpg"
      />

      {posts.length > 0 && (
        <section>
          <div className="container-gb section-gb">
            <Reveal>
              <SectionHeader
                title={settings.homeBlogTitle || "Latest Stories"}
                href="/blog"
                centered
              />
            </Reveal>
            <div className="grid gap-4 md:grid-cols-2">
              {posts.map((post, i) => (
                <Reveal key={String(post._id)} delay={i * 0.06}>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="glass-panel group flex flex-col overflow-hidden transition hover:border-[var(--line-strong)] sm:flex-row"
                  >
                    {post.coverImage && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={optimizedRemoteImage(post.coverImage, {
                          width: 480,
                        })}
                        alt=""
                        className="aspect-[16/10] w-full object-cover sm:w-44 sm:shrink-0"
                        loading="lazy"
                      />
                    )}
                    <div className="flex flex-1 flex-col justify-center p-4 sm:p-5">
                      <h3 className="text-lg font-semibold leading-snug group-hover:text-[var(--accent)]">
                        {post.title}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-sm text-[var(--fg-muted)]">
                        {post.excerpt}
                      </p>
                      <span className="mt-3 text-sm font-medium underline underline-offset-2">
                        Read More
                      </span>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
