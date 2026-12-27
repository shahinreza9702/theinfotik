"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Category } from "@/lib/api";
import { Button } from "@/components/ui/button";

interface VideoCategoryFilterProps {
  categories: Category[];
  currentCategory: string | null;
}

export default function VideoCategoryFilter({
  categories,
  currentCategory,
}: VideoCategoryFilterProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function handleCategoryChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const categoryId = event.target.value;
    const params = new URLSearchParams(searchParams.toString());
    if (categoryId) {
      params.set("category", categoryId);
    } else {
      params.delete("category");
    }
    params.set("page", "1");
    router.push(`/videos?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="video-category-filter" className="text-xs font-medium text-muted-foreground">
        Category
      </label>
      <select
        id="video-category-filter"
        defaultValue={currentCategory ?? ""}
        onChange={handleCategoryChange}
        className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground shadow-sm transition-colors focus:border-primary focus:ring-1 focus:ring-ring"
        aria-label="Filter videos by category"
      >
        <option value="">All categories</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>
      {currentCategory && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            const params = new URLSearchParams(searchParams.toString());
            params.delete("category");
            params.set("page", "1");
            router.push(`/videos?${params.toString()}`, { scroll: false });
          }}
        >
          Clear
        </Button>
      )}
    </div>
  );
}
