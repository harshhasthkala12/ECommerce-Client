export interface CategoryImage {
  url: string;
  altText?: string;
}

export interface CategorySeo {
  title?: string;
  description?: string;
  keywords: string[];
  canonicalUrl?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: CategoryImage;
  seo: CategorySeo;
  parentId: string | null;
  ancestorIds: string[];
  level: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackendCategory
  extends Omit<Category, "id" | "parentId" | "ancestorIds"> {
  _id: unknown;
  parent: unknown | null;
  ancestors: unknown[];
}

export interface BackendCategoryTreeNode extends BackendCategory {
  children: BackendCategoryTreeNode[];
}

export interface CategoryTreeNode extends Category {
  children: CategoryTreeNode[];
}
