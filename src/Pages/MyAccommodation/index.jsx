import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import BadgeOutlinedIcon from "@mui/icons-material/BadgeOutlined";
import { PageShell } from "../../Component/layout";
import { PageHeader, StatCard } from "../../Component/UI";
import { getPublicAccommodationSummary } from "../../util/publicAccommodationApi";

const formatCount = (value, loading) =>
  loading ? "—" : Number(value || 0).toLocaleString("en-IN");

export default function MyAccommodation() {
  const navigate = useNavigate();
  const [counts, setCounts] = useState({
    teams: 0,
    visitors: 0,
    karykartas: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getPublicAccommodationSummary()
      .then((res) => {
        if (cancelled) return;
        setCounts({
          teams: Number(res?.data?.teams) || 0,
          visitors: Number(res?.data?.visitors) || 0,
          karykartas: Number(res?.data?.karykartas) || 0,
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || "Could not load accommodations.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const tiles = [
    {
      title: "Team",
      value: formatCount(counts.teams, loading),
      description: "Players, manager, coach, and caretakers",
      icon: GroupsOutlinedIcon,
      path: "/my-accommodation/teams",
    },
    {
      title: "Visitors",
      value: formatCount(counts.visitors, loading),
      description: "Paid visitors",
      icon: HotelOutlinedIcon,
      path: "/my-accommodation/visitors",
    },
    {
      title: "Karykarta",
      value: formatCount(counts.karykartas, loading),
      description: "Yuvasangh karykartas",
      icon: BadgeOutlinedIcon,
      path: "/my-accommodation/karykartas",
    },
  ];

  return (
    <PageShell>
      <PageHeader
        title="My Accommodation"
        description="Choose Team, Visitors, or Karykarta to view stay details."
      />
      {error ? <p className="mb-3 text-sm text-error">{error}</p> : null}
      <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 md:gap-4">
        {tiles.map((tile) => (
          <StatCard
            key={tile.title}
            title={tile.title}
            value={tile.value}
            description={tile.description}
            icon={tile.icon}
            onClick={() => navigate(tile.path)}
          />
        ))}
      </div>
    </PageShell>
  );
}
