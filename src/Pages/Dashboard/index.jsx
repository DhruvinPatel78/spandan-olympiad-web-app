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
import {ExportMenu, PageHeader, StatCard } from "../../Component/UI";
import { listAccommodations } from "../../util/accommodationApi";
import { listEvents } from "../../util/eventApi";
import { getActivityLogs } from "../../util/logsApi";
import { listPlayers } from "../../util/playerApi";
import { listTeams } from "../../util/teamApi";
import { listUsers } from "../../util/userApi";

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
        const requests = [
          listPlayers({ limit: 1 }),
          listTeams({ limit: 1 }),
          canManageUsers ? listEvents({ limit: 1 }) : Promise.resolve(null),
          canManageUsers
            ? listAccommodations({ limit: 1 })
            : Promise.resolve(null),
          canManageUsers ? listUsers({ limit: 1 }) : Promise.resolve(null),
          isAdmin ? getActivityLogs({ limit: 1 }) : Promise.resolve(null),
        ];
        const [playersRes, teamsRes, eventsRes, accommodationsRes, usersRes, logsRes] =
          await Promise.all(requests);
        if (cancelled) return;
        setCounts({
          players: Number(playersRes?.total) || 0,
          teams: Number(teamsRes?.total) || 0,
          events: canManageUsers ? Number(eventsRes?.total) || 0 : null,
          accommodations: canManageUsers
            ? Number(accommodationsRes?.total) || 0
            : null,
          users: canManageUsers ? Number(usersRes?.total) || 0 : null,
          logs: isAdmin ? Number(logsRes?.total) || 0 : null,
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
      <PageHeader
        title="Dashboard"
        actions={<ExportMenu module="all" label="Export Report" />}
      />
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
