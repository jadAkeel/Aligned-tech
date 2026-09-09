import type { ProductImage } from "@/lib/domain/product";

interface PexelsSource {
  photoId: number;
  photographer: string;
  altText: string;
}

const PEXELS_SOURCES: Record<string, PexelsSource> = {
  "pace-one": {
    photoId: 8455975,
    photographer: "Mikhail Nilov",
    altText: "Athlete wearing black and coral running shoes on a track",
  },
  "tempo-grid": {
    photoId: 5067702,
    photographer: "Anna Shvets",
    altText: "Runner in performance sneakers standing on a stadium track",
  },
  "aero-mile": {
    photoId: 1257245,
    photographer: "Chiara Caldarola",
    altText: "Close view of running shoes on a red athletics track",
  },
  "daily-step": {
    photoId: 1153838,
    photographer: "Jens Mahnke",
    altText: "Black sneakers with red accents walking on a bright street",
  },
  "city-glide": {
    photoId: 9692145,
    photographer: "Sneep Crew",
    altText: "Blue sneakers with red laces walking on city pavement",
  },
  longway: {
    photoId: 12739982,
    photographer: "Sneep Crew",
    altText: "White mesh sneakers photographed outdoors on stone",
  },
  "core-lift": {
    photoId: 7674491,
    photographer: "cottonbro studio",
    altText: "Black training sneakers beside a barbell on a gym floor",
  },
  "flex-circuit": {
    photoId: 7207545,
    photographer: "cottonbro studio",
    altText: "Light training sneakers on an indoor wooden gym floor",
  },
  "stable-rep": {
    photoId: 30491959,
    photographer: "Sami Abdullah",
    altText: "Bright orange training shoes on a dark gym floor",
  },
  "mono-low": {
    photoId: 32782660,
    photographer: "Shalom Ejiofor",
    altText: "Contemporary sneakers styled on an urban street",
  },
  "canvas-shift": {
    photoId: 15045073,
    photographer: "Liane Cumming",
    altText: "Black casual sneakers on a concrete city street",
  },
  "metro-court": {
    photoId: 6705219,
    photographer: "Montage Art Media",
    altText: "Minimal white low-top sneaker photographed from the side",
  },
  "ridge-grip": {
    photoId: 27852942,
    photographer: "Marek Piwnicki",
    altText: "Orange hiking shoes standing on a muddy rocky trail",
  },
  dustline: {
    photoId: 4761868,
    photographer: "Gantas Vaičiulėnas",
    altText: "Hiking sneakers resting on rocky mountain terrain",
  },
  "terra-run": {
    photoId: 9159954,
    photographer: "Darina Belonogova",
    altText: "Hiking shoes stepping across moss-covered rocks",
  },
  "pivot-high": {
    photoId: 18188539,
    photographer: "Wolrider YURTSEVEN",
    altText: "Basketball sneakers positioned with a ball on an outdoor court",
  },
  "court-drive": {
    photoId: 3731916,
    photographer: "Philipe Moreira",
    altText: "Athletes in sneakers standing together on a basketball court",
  },
  "bounce-guard": {
    photoId: 31606159,
    photographer: "Juan manuel Perez",
    altText: "Monochrome close-up of basketball shoes and a ball on court",
  },
  "deck-low": {
    photoId: 18134109,
    photographer: "Ömer Derinyar",
    altText: "Black low-top skate shoes standing beside a skateboard",
  },
  "gum-classic": {
    photoId: 7946172,
    photographer: "Tima Miroshnichenko",
    altText: "Skater balancing a sneaker on a board at an indoor skatepark",
  },
  "block-90": {
    photoId: 8993109,
    photographer: "Tamara Martina",
    altText: "Black and white skate sneakers riding on city pavement",
  },
};

export function getLicensedProductImage(slug: string, productId: string): ProductImage | null {
  const source = PEXELS_SOURCES[slug];
  if (!source) return null;

  const pageUrl = `https://www.pexels.com/photo/${source.photoId}/`;

  return {
    id: `pexels-${source.photoId}`,
    productId,
    storagePath: `external/pexels-${source.photoId}.jpeg`,
    publicUrl: `https://images.pexels.com/photos/${source.photoId}/pexels-photo-${source.photoId}.jpeg?auto=compress&cs=tinysrgb&w=1200`,
    sourcePageUrl: pageUrl,
    photographer: source.photographer,
    photographerProfileUrl: null,
    sourceLicense: "pexels",
    retrievedAt: "2026-09-06T00:00:00Z",
    altText: source.altText,
    focalPointX: 0.5,
    focalPointY: 0.5,
    isPrimary: true,
  };
}
