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
    label: "Customized Frames",
    href: "/category/customized-frames",
    groups: [
      {
        title: "Customized Frames",
        links: [
          { label: "Acrylic Frames", href: "/categories/acrylic-frames" },
          { label: "Acrylic Plaques", href: "/categories/acrylic-plaques" },
          { label: "Photo Frame", href: "/categories/photo-frame" },
          { label: "Illustration Frames", href: "/categories/illustration-frames" },
          { label: "Spotify Frame", href: "/categories/spotify-frame" },
          { label: "Customised Canvas", href: "/categories/canvas" },
        ],
      },
    ],
  },
  {
    label: "Customized Products",
    href: "/category/customized-products",
    groups: [
      {
        title: "Customized Products",
        links: [
          { label: "Acrylic Cassette", href: "/categories/acrylic-cassette-transparent" },
          { label: "Customized Portrait", href: "/categories/customized-portrait" },
          { label: "Wooden Portrait", href: "/categories/wooden-portrait" },
          { label: "Wallet Card", href: "/categories/wallet-card" },
          { label: "Bottle", href: "/categories/bottle" },
          { label: "Phone Stand", href: "/categories/phone-stand" },
          { label: "Photo Booth Strips", href: "/categories/photo-booth-strips" },
          { label: "Spotify Keychain", href: "/categories/keychain" },
        ],
      },
    ],
  },
  {
    label: "Standardized Products",
    href: "/category/standardized-products", 
    groups: [
      {
        title: "Standardized Products",
        links: [
          { label: "Canvas", href: "/categories/standard-canvas" },
          { label: "Anime Phone Stand", href: "/categories/mobile-phone-stand" },
          { label: "Affirmation Mirrors", href: "/categories/affirmation-mirror" },
          { label: "Acrylic Bookmarks", href: "/categories/bookmarks" },
          { label: "Bottle", href: "/categories/bottle" },
          { label: "Acrylic Keychain", href: "/categories/acrylic-keychain" },
          { label: "Diary", href: "/categories/diary" },
        ],
      },
    ],
  },
  {
    label: "Occasions",
    href: "/occasions",
    groups: [
      {
        title: "Gifts for Loved Ones",
        links: [
          { label: "Gifts for Her", href: "/occasions/gifts-for-her" },
          { label: "Gifts for Him", href: "/occasions/gifts-for-him" },
        ],
      },
    ],
  },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export const accountNavigationItems: readonly NavigationChild[] = [
  { label: "My account", href: "/profile" },
  { label: "Orders", href: "/account/orders" },
  { label: "Wishlist", href: "/wishlist" },
];

export const footerNavigation = [
  {
    title: "Shop",
    links: [
      { label: "Our products", href: "/products" },
      { label: "Categories", href: "/categories" },
      { label: "Gift hampers", href: "/hampers" },
    ],
  },
  {
    title: "Customer care",
    links: [
      { label: "Contact", href: "/contact" },
      { label: "Track order", href: "/profile" },
      { label: "FAQ", href: "/policies/faq" },
      { label: "Corporate Gifts", href: "/corporate-gifts" },
    ],
  },
  {
    title: "About",
    links: [
      { label: "Our story", href: "/about" },
      { label: "Journal", href: "/blog" },
      { label: "Career with HHK", href: "/careers" },
      { label: "Terms & Conditions", href: "/policies/terms" },
    ],
  },
] as const;
