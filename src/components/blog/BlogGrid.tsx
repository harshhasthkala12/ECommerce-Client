import type { BlogListItem } from "@/types";
import { BlogCard } from "./BlogCard";

export function BlogGrid({ blogs }: { blogs: BlogListItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-14 sm:grid-cols-2 sm:gap-y-16 lg:grid-cols-3 lg:gap-x-8">
      {blogs.map((blog, index) => (
        <BlogCard key={blog.blogId} blog={blog} priority={index < 3} />
      ))}
    </div>
  );
}
