import AppHeader from "./AppHeader";
import AppFooter from "./AppFooter";

const PageShell = ({ children, dense = false }) => (
  <div className="sp-shell">
    <AppHeader />
    <main className={`flex-1 ${dense ? "py-6" : "py-10"}`}>
      <div className="sp-container">{children}</div>
    </main>
    <AppFooter />
  </div>
);

export default PageShell;
