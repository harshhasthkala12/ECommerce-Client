export type NavigationChild = {
  label: string;
  href: string;
};

export type NavigationGroup = {
  title: string;
  links: readonly NavigationChild[];
};

export type NavigationItem = {
  label: string;
  href: string;
  groups?: readonly NavigationGroup[];
};

export const navigationItems: readonly NavigationItem[] = [
  { label: "Home", href: "/" },
  { label: "Shop", href: "/products" },
  {
    label: "Categories",
    href: "/categories",
    groups: [
      {
        title: "Shop by collection",
        links: [
          { label: "Frames", href: "/collections/frames" },
          { label: "Gift hampers", href: "/collections/gift-hampers" },
          { label: "Bestsellers", href: "/collections/bestsellers" },
          { label: "New arrivals", href: "/collections/new-arrivals" },
        ],
      },
    ],
  },
  {
    label: "Personalized Gifts",
    href: "/collections/personalized",
    groups: [
      {
        title: "Made for you",
        links: [
          { label: "Portraits", href: "/collections/portraits" },
          { label: "Wallet cards", href: "/collections/wallet-cards" },
          { label: "Photo strips", href: "/collections/photo-strips" },
          { label: "Phone stands", href: "/collections/phone-stands" },
        ],
      },
    ],
  },
  { label: "Corporate Gifts", href: "/collections/corporate-gifts" },
  {
    label: "Occasions",
    href: "/occasions",
    groups: [
      {
        title: "Shop the moment",
        links: [
          { label: "Birthdays", href: "/occasions/birthdays" },
          { label: "Anniversaries", href: "/occasions/anniversaries" },
          { label: "Weddings", href: "/occasions/weddings" },
          { label: "Festivals", href: "/occasions/festivals" },
        ],
      },
    ],
  },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export const accountNavigationItems: readonly NavigationChild[] = [
  { label: "My account", href: "/account" },
  { label: "Orders", href: "/account/orders" },
  { label: "Wishlist", href: "/wishlist" },
];

export const footerNavigation = [
  {
    title: "Shop",
    links: [
      { label: "New arrivals", href: "/collections/new-arrivals" },
      { label: "Bestsellers", href: "/collections/bestsellers" },
      { label: "Gift hampers", href: "/collections/gift-hampers" },
      { label: "All products", href: "/collections/all" },
    ],
  },
  {
    title: "Customer care",
    links: [
      { label: "Contact", href: "/contact" },
      { label: "Track order", href: "/track-order" },
      { label: "FAQ", href: "/faq" },
      { label: "Shipping policy", href: "/policies/shipping" },
    ],
  },
  {
    title: "About",
    links: [
      { label: "Our story", href: "/about" },
      { label: "Journal", href: "/blog" },
      { label: "Privacy policy", href: "/policies/privacy" },
      { label: "Terms & conditions", href: "/policies/terms" },
    ],
  },
] as const;
