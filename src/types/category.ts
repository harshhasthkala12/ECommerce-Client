export interface CategoryImage {
  url: string;
}

export interface CategorySeo {
  title?: string;
  description?: string;
  keywords: string[];
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: CategoryImage;
  seo: CategorySeo;
  parent: string | null;
  children: string[];
  level: number;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackendCategory extends Omit<
  Category,
  "id" | "parent" | "children" | "productCount"
> {
  _id: string;
  parent?: string | null;
  children?: string[];
  productCount?: number;
}

export interface BackendCategoryTreeNode extends Omit<
  BackendCategory,
  "children"
> {
  children: BackendCategoryTreeNode[];
}

export interface CategoryTreeNode extends Omit<Category, "children"> {
  children: CategoryTreeNode[];
}
