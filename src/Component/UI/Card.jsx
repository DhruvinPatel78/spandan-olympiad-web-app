export default function Card({
  children,
  className = "",
  padded = true,
  header = null,
  ...rest
}) {
  return (
    <div
      className={`overflow-visible rounded-xl border border-line bg-white shadow-card ${className}`}
      {...rest}
    >
      {header}
      {padded ? <div className="p-4 sm:p-6">{children}</div> : children}
    </div>
  );
}
