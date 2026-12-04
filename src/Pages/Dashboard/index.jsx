import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import SportsSoccerOutlinedIcon from "@mui/icons-material/SportsSoccerOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import { PageShell } from "../../Component/layout";
import { PageHeader, StatCard } from "../../Component/UI";
import { getDashboardSummary } from "../../util/dashboardApi";

const formatCount = (value, loading) => {
  if (loading) return "…";
  if (typeof value !== "number" || Number.isNaN(value)) return "—";
  return String(value);
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const role = String(user?.role || "").toLowerCase();
  const canManageUsers = role === "admin" || role === "manager";
  const isAdmin = role === "admin";

  const [counts, setCounts] = useState({
    players: null,
    teams: null,
    events: null,
    accommodations: null,
    users: null,
    logs: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadCounts = async () => {
      setLoading(true);
      try {
        const res = await getDashboardSummary();
        if (cancelled) return;
        const data = res?.data || {};
        const toCount = (value) =>
          value === null || value === undefined ? null : Number(value) || 0;
        setCounts({
          players: toCount(data.players),
          teams: toCount(data.teams),
          events: canManageUsers ? toCount(data.events) : null,
          accommodations: canManageUsers ? toCount(data.accommodations) : null,
          users: canManageUsers ? toCount(data.users) : null,
          logs: isAdmin ? toCount(data.logs) : null,
        });
      } catch {
        if (!cancelled) {
          setCounts({
            players: null,
            teams: null,
            events: null,
            accommodations: null,
            users: null,
            logs: null,
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadCounts();
    return () => {
      cancelled = true;
    };
  }, [canManageUsers, isAdmin]);

  const summary = useMemo(() => {
    const cards = [
      {
        title: "Players",
        value: formatCount(counts.players, loading),
        icon: SportsSoccerOutlinedIcon,
        onClick: () => navigate("/players"),
      },
      {
        title: "Teams",
        value: formatCount(counts.teams, loading),
        icon: GroupsOutlinedIcon,
        onClick: () => navigate("/teams"),
      },
      {
        title: "Events",
        value: canManageUsers ? formatCount(counts.events, loading) : "—",
        icon: EventOutlinedIcon,
        onClick: canManageUsers ? () => navigate("/events") : undefined,
      },
      {
        title: "Accommodations",
        value: canManageUsers
          ? formatCount(counts.accommodations, loading)
          : "—",
        icon: HotelOutlinedIcon,
        onClick: canManageUsers ? () => navigate("/accommodations") : undefined,
      },
      {
        title: "Visitors",
        value: "—",
        icon: VisibilityOutlinedIcon,
      },
      {
        title: "Users",
        value: canManageUsers ? formatCount(counts.users, loading) : "—",
        icon: PeopleAltOutlinedIcon,
        onClick: canManageUsers ? () => navigate("/users") : undefined,
      },
    ];

    if (isAdmin) {
      cards.push({
        title: "Logs",
        value: formatCount(counts.logs, loading),
        icon: HistoryOutlinedIcon,
        onClick: () => navigate("/logs"),
      });
    }

    return cards;
  }, [canManageUsers, counts, isAdmin, loading, navigate]);

  return (
    <PageShell>
      <PageHeader title="Dashboard" />
      <div className="grid w-full grid-cols-2 gap-3 md:gap-4 xl:grid-cols-3">
        {summary.map((card) => (
          <StatCard
            key={card.title}
            title={card.title}
            value={card.value}
            icon={card.icon}
            onClick={card.onClick}
          />
        ))}
      </div>
    </PageShell>
  );
};

export default Dashboard;
