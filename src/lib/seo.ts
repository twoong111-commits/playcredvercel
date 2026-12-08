import { GameItem } from '../types/store';
import { HERO_IMAGE_PATH } from '../data/games';

export const PRODUCTION_ORIGIN = 'https://playcredvercel-six.vercel.app';

export const DEFAULT_SEO = {
  title: 'PLAYCRED | ร้านเติมเกมออนไลน์ 24 ชม.',
  description:
    'PLAYCRED ร้านเติมเกมออนไลน์อัตโนมัติ 24 ชม. เติมเพชร Free Fire, คูปอง RoV, Robux Roblox, VP VALORANT, Genshin และ PUBG ผ่าน UID เข้าทันที รองรับ PromptPay',
  image: HERO_IMAGE_PATH,
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let element = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function upsertCanonical(url: string): void {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function upsertGameJsonLd(game: GameItem | null, canonicalUrl: string, imageUrl: string): void {
  const existing = document.getElementById('playcred-game-jsonld');
  if (!game) {
    existing?.remove();
    return;
  }

  const prices = game.packages.map((pkg) => pkg.price);
  const lowPrice = Math.min(...prices);
  const highPrice = Math.max(...prices);

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `เติมเกม ${game.name} — ${game.currencyName}`,
    description: game.description,
    image: imageUrl,
    brand: {
      '@type': 'Brand',
      name: game.publisher,
    },
    category: game.categoryLabel,
    url: canonicalUrl,
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'THB',
      lowPrice: lowPrice.toFixed(2),
      highPrice: highPrice.toFixed(2),
      offerCount: game.packages.length,
      availability: 'https://schema.org/InStock',
      seller: {
        '@type': 'Organization',
        name: 'PLAYCRED',
      },
    },
  };

  let script = existing as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'playcred-game-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(schema);
}

export function applySeoMetadata(game: GameItem | null): void {
  const origin = PRODUCTION_ORIGIN;
  const rawPathname = window.location.pathname || '/';
  const pathname = rawPathname === '/' ? '/' : rawPathname.replace(/\/+$/, '');
  const canonicalUrl = `${origin}${pathname}`;

  const title = game
    ? `เติม ${game.name} (${game.currencyName}) | PLAYCRED`
    : DEFAULT_SEO.title;

  const description = (game ? game.description : DEFAULT_SEO.description) || DEFAULT_SEO.description;
  const rawImage = (game ? game.imagePath : DEFAULT_SEO.image) || DEFAULT_SEO.image;
  const absoluteImage = rawImage.startsWith('http') ? rawImage : `${origin}${rawImage}`;

  document.title = title;
  upsertCanonical(canonicalUrl);

  upsertMeta('name', 'description', description);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', absoluteImage);
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', absoluteImage);

  upsertGameJsonLd(game, canonicalUrl, absoluteImage);
}
