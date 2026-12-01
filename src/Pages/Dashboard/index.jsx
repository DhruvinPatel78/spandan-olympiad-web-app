import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import SportsSoccerOutlinedIcon from "@mui/icons-material/SportsSoccerOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import { PageShell } from "../../Component/layout";
import { PageHeader, StatCard } from "../../Component/UI";
import { getDashboardSummary } from "../../util/dashboardApi";

const formatCount = (value, loading) => {
  if (loading) return "…";
  return typeof value === "number" ? String(value) : "—";
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const role = String(user?.role || "").toLowerCase();
  const canManageUsers = role === "admin" || role === "manager";
  const [counts, setCounts] = useState({
    players: null,
    teams: null,
    events: null,
    users: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getDashboardSummary()
      .then((data) => {
        if (!active) return;
        setCounts({
          players: data?.players ?? null,
          teams: data?.teams ?? null,
          events: data?.events ?? null,
          users: data?.users ?? null,
        });
      })
      .catch(() => {
        if (active) {
          setCounts({ players: null, teams: null, events: null, users: null });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const summary = useMemo(
    () => [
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
        value: formatCount(counts.events, loading),
        icon: EventOutlinedIcon,
      },
      {
        title: "Visitors",
        value: "—",
        icon: VisibilityOutlinedIcon,
      },
      {
        title: "Users",
        value: formatCount(counts.users, loading),
        icon: PeopleAltOutlinedIcon,
        onClick: canManageUsers ? () => navigate("/users") : undefined,
      },
      {
        title: "Logs",
        value: "—",
        icon: HistoryOutlinedIcon,
      },
    ],
    [canManageUsers, counts, loading, navigate],
  );

  return (
    <PageShell>
      <PageHeader title="Dashboard" />
      <div className="grid w-full gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
