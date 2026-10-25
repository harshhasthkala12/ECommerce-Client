import type { Hamper } from "@/types/hamper";

/**
 * UI-only fixtures for the hamper collection.
 *
 * This is the single mock-data boundary for the page. Replace this import at
 * the route level once a backend contract and hamper service are available.
 * The local images are temporary visual stand-ins, not backend product media.
 */
export const mockHampers = [
  {
    _id: "hamper-keepsake-celebration",
    name: "Keepsake Celebration Hamper",
    slug: "keepsake-celebration-hamper",
    shortDescription:
      "A joyful edit of personalised keepsakes, sweet notes, and little surprises.",
    image: {
      url: "/images/banner/banner3.webp",
      altText: "Celebration gift hampers arranged in keepsake boxes",
      objectPosition: "left center",
    },
    pricing: { price: 1_499, compareAtPrice: 1_799 },
    isFeatured: true,
    isAvailable: true,
  },
  {
    _id: "hamper-wrapped-with-love",
    name: "Wrapped With Love",
    slug: "wrapped-with-love",
    shortDescription:
      "Warm, thoughtful details gathered for anniversaries and meaningful milestones.",
    image: {
      url: "/images/home/hero-gifting.png",
      altText: "A premium gift box tied with a deep red ribbon",
      objectPosition: "48% center",
    },
    pricing: { price: 1_299 },
    isFeatured: false,
    isAvailable: true,
  },
  {
    _id: "hamper-her-little-joys",
    name: "Her Little Joys Hamper",
    slug: "her-little-joys-hamper",
    shortDescription:
      "A bright collection of personal favourites chosen to make her feel celebrated.",
    image: {
      url: "/images/home/artisan-story.png",
      altText: "A gift box being carefully finished with a ribbon by hand",
    },
    pricing: { price: 1_099, compareAtPrice: 1_299 },
    isFeatured: false,
    isAvailable: true,
  },
  {
    _id: "hamper-gentlemans-edit",
    name: "The Gentleman’s Edit",
    slug: "the-gentlemans-edit",
    shortDescription:
      "Practical keepsakes with a personal touch, selected for everyday moments.",
    image: {
      url: "/images/home/hero-gifting.png",
      altText: "A warm gifting scene with handcrafted keepsakes",
      objectPosition: "70% center",
    },
    pricing: { price: 1_249 },
    isFeatured: false,
    isAvailable: true,
  },
  {
    _id: "hamper-memory-lane",
    name: "Memory Lane Hamper",
    slug: "memory-lane-hamper",
    shortDescription:
      "Photos, messages, and handcrafted mementos made for stories worth keeping.",
    image: {
      url: "/images/banner/banner3.webp",
      altText: "Personalised memory gifts presented inside hamper boxes",
      objectPosition: "right center",
    },
    pricing: { price: 1_799, compareAtPrice: 2_099 },
    isFeatured: true,
    isAvailable: true,
  },
  {
    _id: "hamper-festive-warmth",
    name: "Festive Warmth Hamper",
    slug: "festive-warmth-hamper",
    shortDescription:
      "A warm festive gathering of handcrafted accents and celebratory keepsakes.",
    image: {
      url: "/images/home/artisan-story.png",
      altText: "A handcrafted gift box being wrapped with care",
    },
    pricing: { price: 1_599 },
    isFeatured: false,
    isAvailable: true,
  },
  {
    _id: "hamper-just-because",
    name: "Just Because Hamper",
    slug: "just-because-hamper",
    shortDescription:
      "An easy, cheerful gift box for turning an ordinary day into a lovely one.",
    image: {
      url: "/images/home/hero-gifting.png",
      altText: "A thoughtful gift box and keepsakes in a warm setting",
      objectPosition: "42% center",
    },
    pricing: { price: 899, compareAtPrice: 999 },
    isFeatured: false,
    isAvailable: true,
  },
] satisfies readonly Hamper[];
