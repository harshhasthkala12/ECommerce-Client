export type HamperImage = {
  url: string;
  altText?: string;
  objectPosition?: string;
};

export type HamperPricing = {
  price: number;
  compareAtPrice?: number;
};

export type Hamper = {
  _id: string;
  name: string;
  slug: string;
  shortDescription: string;
  image: HamperImage;
  pricing: HamperPricing;
  isFeatured?: boolean;
  isAvailable: boolean;
};
