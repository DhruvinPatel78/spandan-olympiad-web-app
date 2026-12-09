import AppFooter from "./AppFooter";
import AppHeader from "./AppHeader";

const PageShell = ({ children, dense = false, className = "" }) => (
  <div className="sp-shell">
    <AppHeader />
    <main
      className={`min-w-0 w-full flex-1 px-4 md:px-6 ${
        dense ? "py-3 md:py-5" : "py-4 md:py-6"
      } ${className}`}
    >
      {children}
    </main>
    <AppFooter />
  </div>
);

export default PageShell;
