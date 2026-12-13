import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import SportsSoccerOutlinedIcon from "@mui/icons-material/SportsSoccerOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import { PageShell } from "../../Component/layout";
import { PageHeader, StatCard } from "../../Component/UI";
import { getDashboardSummary } from "../../util/dashboardApi";
import {
  canManageAccommodation,
  isAdmin as roleIsAdmin,
  isStaff,
} from "../../util/roles";

const formatCount = (value, loading) => {
  if (loading) return "…";
  if (typeof value !== "number" || Number.isNaN(value)) return "—";
  return String(value);
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const role = user?.role;
  const staff = isStaff(role);
  const lodging = canManageAccommodation(role);
  const isAdmin = roleIsAdmin(role);

  const [counts, setCounts] = useState({
    players: null,
    teams: null,
    events: null,
    accommodations: null,
    visitors: null,
    users: null,
    logs: null,
    sportsConvenors: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadCounts = async () => {
      if (!lodging && !staff) {
        setCounts({
          players: null,
          teams: null,
          events: null,
          accommodations: null,
          visitors: null,
          users: null,
          logs: null,
          sportsConvenors: null,
        });
        setLoading(false);
        return undefined;
      }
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
          events: toCount(data.events),
          accommodations: toCount(data.accommodations),
          visitors: toCount(data.visitors),
          users: toCount(data.users),
          logs: toCount(data.logs),
          sportsConvenors: toCount(data.sportsConvenors),
        });
      } catch {
        if (!cancelled) {
          setCounts({
            players: null,
            teams: null,
            events: null,
            accommodations: null,
            visitors: null,
            users: null,
            logs: null,
            sportsConvenors: null,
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
  }, [lodging, staff]);

  const summary = useMemo(() => {
    const cards = [];

    if (staff) {
      cards.push(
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
          title: "Sports Convenor",
          value: formatCount(counts.sportsConvenors, loading),
          icon: EmojiEventsOutlinedIcon,
          onClick: () => navigate("/sports-convenors"),
        },
        {
          title: "Events",
          value: formatCount(counts.events, loading),
          icon: EventOutlinedIcon,
          onClick: () => navigate("/events"),
        },
      );
    } else if (lodging) {
      cards.push({
        title: "Teams",
        value: formatCount(counts.teams, loading),
        icon: GroupsOutlinedIcon,
        onClick: () => navigate("/teams"),
      });
    }

    if (lodging) {
      cards.push(
        {
          title: "Accommodations",
          value: formatCount(counts.accommodations, loading),
          icon: HotelOutlinedIcon,
          onClick: () => navigate("/accommodations"),
        },
        {
          title: "Visitors",
          value: formatCount(counts.visitors, loading),
          icon: VisibilityOutlinedIcon,
          onClick: () => navigate("/visitors"),
        },
      );
    }

    if (staff) {
      cards.push({
        title: "Meeting",
        value: formatCount(counts.visitors, loading),
        icon: ForumOutlinedIcon,
        onClick: () => navigate("/meeting"),
      });
    }

    if (isAdmin) {
      cards.push(
        {
          title: "Users",
          value: formatCount(counts.users, loading),
          icon: PeopleAltOutlinedIcon,
          onClick: () => navigate("/users"),
        },
        {
          title: "Logs",
          icon: HistoryOutlinedIcon,
          onClick: () => navigate("/logs"),
        },
      );
    }

    return cards;
  }, [counts, isAdmin, loading, lodging, navigate, staff]);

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
