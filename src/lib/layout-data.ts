import { connectDB } from "@/lib/db";
import { Category } from "@/models/Category";
import { Product } from "@/models/Product";
import { getSiteSettings } from "@/models/SiteSettings";
import { filterPublicCategories } from "@/lib/public-catalog";
import { resolveCatalogCategoryIdsFromList } from "@/lib/catalog-scope";
import { DEFAULT_SHOP_LINKS, type ShopLink } from "@/lib/shop-links";
import { unstable_cache } from "next/cache";

const SHOP_DEFS = [
  {
    label: "Guitars",
    name: "Guitars",
    href: "/collections/guitars",
    slug: "guitars",
  },
  {
    label: "Keyboards",
    name: "Keyboards",
    href: "/collections/keyboards-and-pianos",
    slug: "keyboards-and-pianos",
  },
  {
    label: "Drums",
    name: "Drums",
    href: "/collections/drums-and-percussion",
    slug: "drums-and-percussion",
  },
] as const;

function buildShopLinksFromCategories(
  categories: {
    _id: unknown;
    name: string;
    slug: string;
    parent?: unknown;
  }[],
  productCounts: Map<string, number>,
  dealCount: number
): ShopLink[] {
  const catalogLite = categories.map((c) => ({
    _id: String(c._id),
    name: c.name,
    slug: c.slug,
    parent: (c.parent as string | null | undefined) ?? null,
  }));

  const links: ShopLink[] = SHOP_DEFS.map((d) => {
    const cat = categories.find((c) => c.slug === d.slug);
    let empty = true;
    if (cat) {
      const ids = resolveCatalogCategoryIdsFromList(
        { _id: String(cat._id), name: cat.name, slug: cat.slug },
        catalogLite
      );
      const count = ids.reduce(
        (sum, id) => sum + (productCounts.get(String(id)) || 0),
        0
      );
      empty = count === 0;
    }
    return {
      label: d.label,
      name: cat?.name || d.name,
      href: d.href,
      empty,
    };
  });

  links.push({
    label: "Deals",
    name: "Deals",
    href: "/deals",
    empty: dealCount === 0,
  });

  return links;
}

export async function getLayoutData() {
  return unstable_cache(
    async () => {
      try {
        await connectDB();
        const [categories, settings, countRows, dealCount] = await Promise.all([
          Category.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
          getSiteSettings(),
          Product.aggregate<{ _id: unknown; n: number }>([
            { $match: { isActive: true } },
            { $unwind: "$categories" },
            { $group: { _id: "$categories", n: { $sum: 1 } } },
          ]),
          Product.countDocuments({ isActive: true, onSale: true }),
        ]);

        const productCounts = new Map(
          countRows.map((r) => [String(r._id), r.n])
        );
        const shopLinks = buildShopLinksFromCategories(
          categories,
          productCounts,
          dealCount
        );

        const publicCats = filterPublicCategories(
          categories.map((c) => ({
            _id: String(c._id),
            name: c.name,
            slug: c.slug,
            parent: c.parent ? String(c.parent) : null,
          }))
        );
        const publicIds = new Set(publicCats.map((c) => c._id));
        const categoriesForNav = publicCats.filter(
          (c) => !c.parent || publicIds.has(c.parent)
        );

        return {
          categories: categoriesForNav,
          shopLinks,
          settings: {
            storeName: settings.storeName,
            tagline: settings.tagline,
            phone: settings.phone,
            email: settings.email,
            address: settings.address,
            heroHeadline: settings.heroHeadline,
            heroSubheadline: settings.heroSubheadline,
            heroCtaLabel: settings.heroCtaLabel,
            heroCtaHref: settings.heroCtaHref,
            heroImage: settings.heroImage,
            freeShippingThreshold: settings.freeShippingThreshold,
            shippingFee: settings.shippingFee,
            social: {
              facebook: settings.social?.facebook ?? "",
              instagram: settings.social?.instagram ?? "",
              youtube: settings.social?.youtube ?? "",
              twitter: settings.social?.twitter ?? "",
            },
          },
        };
      } catch {
        return {
          categories: [],
          shopLinks: DEFAULT_SHOP_LINKS,
          settings: {
            storeName: "Gaana Bajana",
            tagline: "Musical instruments & audio gear for every stage",
            phone: "+91 9563754563, +91 7679586321",
            email: "hello@gaanbajana.com",
            address:
              "M9VC F4C Medical More, Kawakhari, West Bengal, 734011, India",
            heroHeadline: "Find the instrument that finds your sound",
            heroSubheadline:
              "Guitars, keys, drums, and studio gear — curated for Indian musicians.",
            heroCtaLabel: "Shop bestsellers",
            heroCtaHref: "/collections/guitars",
            heroImage:
              "https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=1200&q=75",
            freeShippingThreshold: 1000,
            shippingFee: 99,
            social: {},
          },
        };
      }
    },
    ["layout-data-v2"],
    { revalidate: 60 }
  )();
}
