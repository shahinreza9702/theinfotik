import Link from "next/link";

interface PaginationProps {
  page: number;
  totalPages: number;
  pathname: string;
  query?: Record<string, string | undefined>;
}

export default function Pagination({ page, totalPages, pathname, query = {} }: PaginationProps) {
  if (totalPages <= 1) return null;

  const hrefFor = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value) params.set(key, value);
    }
    if (target > 1) params.set("page", String(target));
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };

  const pages: (number | "…")[] = [];
  for (let i = 1; i <= totalPages; i += 1) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) pages.push(i);
    else if (pages[pages.length - 1] !== "…") pages.push("…");
  }

  return (
    <nav className="pagination" aria-label="Pagination">
      {page > 1 ? (
        <Link className="pagination__link" href={hrefFor(page - 1)} rel="prev">
          ← Previous
        </Link>
      ) : (
        <span className="pagination__link is-disabled" aria-disabled="true">
          ← Previous
        </span>
      )}
      <span className="pagination__pages">
        {pages.map((item, index) =>
          item === "…" ? (
            <span key={`el-${index}`} className="pagination__ellipsis">
              …
            </span>
          ) : (
            <Link
              key={item}
              className={`pagination__link ${item === page ? "is-active" : ""}`}
              href={hrefFor(item)}
              aria-current={item === page ? "page" : undefined}
            >
              {item}
            </Link>
          )
        )}
      </span>
      {page < totalPages ? (
        <Link className="pagination__link" href={hrefFor(page + 1)} rel="next">
          Next →
        </Link>
      ) : (
        <span className="pagination__link is-disabled" aria-disabled="true">
          Next →
        </span>
      )}
    </nav>
  );
}
