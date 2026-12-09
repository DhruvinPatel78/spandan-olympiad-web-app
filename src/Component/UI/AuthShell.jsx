import { Link } from "react-router-dom";
import Card from "./Card";

const AuthShell = ({
  children,
  maxWidthClass = "max-w-[420px]",
  showBrand = true,
  title,
  subtitle,
}) => (
  <div className="auth-pattern relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-surface-muted px-3 py-8 md:px-4 md:py-12">
    {showBrand ? (
      <Link to="/login" className="mb-6 flex flex-col items-center gap-2 px-2">
        <div className="text-center">
          <p className="text-xl font-semibold leading-none text-primary">
            Kushal Neo Yuva Khel Mahotsav 2027
          </p>
          <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-muted">
            Olympiad (7,8,9,10 Jan 2027)
          </p>
        </div>
      </Link>
    ) : null}

    <Card
      padded={false}
      className={`w-full ${maxWidthClass} !border-0 shadow-raised`}
    >
      <div className="p-5 sm:p-8">
        {title ? (
          <div className="mb-6 text-center">
            <h1 className="text-[22px] font-semibold leading-tight text-primary">
              {title}
            </h1>
            {subtitle ? (
              <p className="mx-auto mt-1.5 max-w-[280px] text-sm leading-relaxed text-ink-muted">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}
        {children}
      </div>
    </Card>

    <p className="mt-8 text-center text-xs leading-relaxed text-ink-muted">
      © {new Date().getFullYear()} Spandan Olympiad
      <br />
      Developed By Dhruvin Ragani - Bardoli (DGR)
    </p>
  </div>
);

export default AuthShell;
