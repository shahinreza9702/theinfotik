export default function Loading() {
  return (
    <div className="page-loading" role="status">
      <div className="skeleton skeleton--title" />
      <div className="skeleton skeleton--hero" />
      <span className="sr-only">Loading...</span>
    </div>
  );
}
