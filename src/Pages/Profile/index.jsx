import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import PersonOutlinedIcon from "@mui/icons-material/PersonOutlined";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import BadgeOutlinedIcon from "@mui/icons-material/BadgeOutlined";
import { PageShell } from "../../Component/layout";
import { Button, Card, PageHeader } from "../../Component/UI";

const Field = ({ label, value, icon: Icon }) => (
  <div className="flex items-start gap-3 rounded-lg border border-line bg-surface-muted/60 px-4 py-3.5">
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
      {Icon ? <Icon fontSize="small" /> : null}
    </span>
    <div className="min-w-0">
      <p className="text-[11px] font-medium tracking-wide text-ink-subtle">
        {label}
      </p>
      <p className="mt-0.5 break-words text-[15px] font-semibold text-primary">
        {value || "—"}
      </p>
    </div>
  </div>
);

const Profile = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const initials = String(user?.name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <PageShell>
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description="Your account details used across Spandan Olympiad."
      />

      <Card padded={false} className="w-full overflow-hidden">
        <div className="bg-hero-brand px-5 py-7 text-white sm:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-xl font-bold backdrop-blur-sm">
              {initials || "U"}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-2xl font-semibold">
                {user?.name || "Participant"}
              </h2>
              <p className="mt-0.5 text-sm capitalize text-white/75">
                {user?.role || "participant"}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-8">
          <Field
            label="Full name"
            value={user?.name}
            icon={PersonOutlinedIcon}
          />
          <Field
            label="Username"
            value={user?.userName}
            icon={BadgeOutlinedIcon}
          />
          <Field
            label="Mobile number"
            value={user?.mobile}
            icon={PhoneOutlinedIcon}
          />
          <Field
            label="Role"
            value={user?.userType || user?.role}
            icon={BadgeOutlinedIcon}
          />
          {user?.email ? (
            <Field label="Email" value={user.email} icon={EmailOutlinedIcon} />
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-line px-5 py-4 sm:px-8">
          <Button onClick={() => navigate("/dashboard")}>Go to dashboard</Button>
          <Button
            variant="secondary"
            onClick={() => navigate("/forgot-password")}
          >
            Change password
          </Button>
        </div>
      </Card>
    </PageShell>
  );
};

export default Profile;
