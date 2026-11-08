import { unstable_cache } from "next/cache";
import { connectDB } from "@/lib/db";
import { Product } from "@/models/Product";
import { Category } from "@/models/Category";
import { Brand } from "@/models/Brand";
import { BlogPost } from "@/models/BlogPost";
import { getSiteSettings } from "@/models/SiteSettings";
import type { ProductCardData } from "@/lib/product-card";
import { mapColorOptions } from "@/lib/product-card";
import { filterPublicCategories } from "@/lib/public-catalog";
import { resolveCatalogCategoryIdsFromList } from "@/lib/catalog-scope";
import { withUsableProductImages } from "@/lib/product-media";
import { DEFAULT_GOOGLE_REVIEWS_URL } from "@/lib/google-reviews";

type LeanBrand = { name?: string; slug?: string } | null;

function toCard(p: {
  _id: unknown;
  title: string;
  slug: string;
  price: number;
  mrp: number;
  images?: string[];
  colorOptions?: { name?: string; swatch?: string; images?: string[] }[];
  ratingAvg?: number;
  ratingCount?: number;
  brand?: LeanBrand;
  onSale?: boolean;
}): ProductCardData {
  const safe = withUsableProductImages(p);
  return {
    _id: String(safe._id),
    title: safe.title,
    slug: safe.slug,
    price: safe.price,
    mrp: safe.mrp,
    images: safe.images,
    colorOptions: mapColorOptions(safe.colorOptions),
    ratingAvg: safe.ratingAvg,
    ratingCount: safe.ratingCount,
    brandName: safe.brand?.name || null,
    onSale: safe.onSale,
  };
}

const fallbackSettings = {
  heroHeadline: "Find the instrument that finds your sound",
  heroSubheadline:
    "Guitars, keys, drums, and studio gear — curated for Indian musicians.",
  heroCtaLabel: "Shop bestsellers",
  heroCtaHref: "/collections/guitars",
  heroImage:
    "https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=1200&q=75",
  storeName: "Gaana Bajana",
  homeCategoriesEyebrow: "Explore",
  homeCategoriesTitle: "Explore By Category",
  homeBestsellersEyebrow: "Curated",
  homeBestsellersTitle: "Best Sellers",
  homeBestsellersSubtitle: "",
  homeBrandsEyebrow: "Trusted names",
  homeBrandsTitle: "Top Brands",
  homeBlogEyebrow: "Learn",
  homeBlogTitle: "Latest Stories",
  homeWhyTitle: "Why Gaana Bajana",
  homeWhyItems: [] as { title: string; body: string }[],
  homeStats: [] as { value: string; label: string }[],
  homeReviewsTitle: "What musicians say",
  homeReviews: [
    {
      quote: "Nice service, good accessories quality — best.",
      source: "Google Review",
    },
    {
      quote:
        "Very cool experience and we got the things at a very suitable price.",
      source: "Google Review",
    },
    {
      quote: "Lovely place and the owner’s behavior is lovely.",
      source: "Google Review",
    },
  ],
  phone: "+91 9563754563, +91 7679586321",
  address: "M9VC F4C Medical More, Kawakhari, West Bengal, 734011, India",
  storeHours: "Open daily until 9:00 PM",
  googleRatingLabel: "4.8+ ★ Google",
  googleReviewsUrl: DEFAULT_GOOGLE_REVIEWS_URL,
  freeShippingThreshold: 1000,
  codEnabled: true,
};

async function loadHomePageData() {
  await connectDB();
  const [settings, hasFeatured, allCategoryDocs, brandDocs, postDocs] =
    await Promise.all([
      getSiteSettings(),
      Product.exists({ isActive: true, featured: true }),
      Category.find({ isActive: true })
        .select("_id name slug parent image description sortOrder")
        .sort({ sortOrder: 1 })
        .lean(),
      Brand.find({ isActive: true }).sort({ name: 1 }).limit(24).lean(),
      BlogPost.find({ published: true })
        .sort({ publishedAt: -1 })
        .limit(3)
        .lean(),
    ]);

  const parents = allCategoryDocs.filter((c) => !c.parent);
  const brands = brandDocs.map((b) => ({
    _id: String(b._id),
    name: b.name,
    slug: b.slug,
    logo: b.logo || undefined,
  }));
  const posts = postDocs.map((p) => ({
    _id: p._id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    coverImage: p.coverImage,
    publishedAt: p.publishedAt,
  }));

  const catalogLite = allCategoryDocs.map((c) => ({
    _id: c._id,
    name: c.name,
    slug: c.slug,
    parent: c.parent ?? null,
  }));

  const shopParents = filterPublicCategories(
    parents.map((c) => ({ ...c, slug: c.slug, name: c.name }))
  );
  const shopParentsEarly = shopParents.slice(0, 5);

  const productsByTab: Record<string, ProductCardData[]> = {};
  const countsByTab: Record<string, number> = {};

  await Promise.all(
    shopParentsEarly.map(async (cat) => {
      const ids = resolveCatalogCategoryIdsFromList(
        {
          _id: String(cat._id),
          name: cat.name,
          slug: cat.slug,
        },
        catalogLite
      );
      const filter = {
        isActive: true,
        categories: { $in: ids },
      };
      const [docs, count] = await Promise.all([
        Product.find(filter)
          .populate("brand", "name slug")
          .sort({ featured: -1, ratingCount: -1, updatedAt: -1 })
          .limit(12)
          .lean(),
        Product.countDocuments(filter),
      ]);
      productsByTab[String(cat._id)] = docs.map((p) =>
        toCard({ ...p, brand: p.brand as LeanBrand })
      );
      countsByTab[String(cat._id)] = count;
    })
  );

  return {
    settings,
    hasFeatured: Boolean(hasFeatured),
    parents: parents.map((c) => ({
      _id: c._id,
      name: c.name,
      slug: c.slug,
      image: c.image,
      description: c.description,
    })),
    brands,
    posts,
    productsByTab,
    countsByTab,
  };
}

export async function getHomePageData() {
  try {
    return await unstable_cache(loadHomePageData, ["home-page-data-v1"], {
      revalidate: 60,
    })();
  } catch {
    return {
      settings: fallbackSettings,
      hasFeatured: false,
      parents: [] as {
        _id: unknown;
        name: string;
        slug: string;
        image?: string;
        description?: string;
      }[],
      brands: [] as {
        _id: string;
        name: string;
        slug: string;
        logo?: string;
      }[],
      posts: [] as {
        _id: unknown;
        title: string;
        slug: string;
        excerpt?: string;
        coverImage?: string;
        publishedAt?: Date;
      }[],
      productsByTab: {} as Record<string, ProductCardData[]>,
      countsByTab: {} as Record<string, number>,
    };
  }
}
