import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { useMediaQuery } from "@mui/material";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import SportsSoccerOutlinedIcon from "@mui/icons-material/SportsSoccerOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import DirectionsBusOutlinedIcon from "@mui/icons-material/DirectionsBusOutlined";
import CheckroomOutlinedIcon from "@mui/icons-material/CheckroomOutlined";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import { PageShell } from "../../Component/layout";
import { PageHeader, StatCard } from "../../Component/UI";
import { getDashboardSummary } from "../../util/dashboardApi";
import { getAllAccommodations } from "../../util/accommodationApi";
import { listTeams } from "../../util/teamApi";
import {
  canAccessTravel,
  canAccessVisitors,
  canManageAccommodation,
  canViewAccommodations,
  isAdmin as roleIsAdmin,
  isSamaj as roleIsSamaj,
  isSports as roleIsSports,
  isStaff,
  isTravel as roleIsTravel,
} from "../../util/roles";

const formatCount = (value, loading) => {
  if (loading) return "…";
  if (typeof value !== "number" || Number.isNaN(value)) return "—";
  return String(value);
};

const countTeamOthers = (teams = []) =>
  (Array.isArray(teams) ? teams : []).reduce((sum, team) => {
    const hasManager = Boolean(
      String(team?.managerName || team?.contactPersonName || "").trim(),
    );
    const hasCoach = Boolean(String(team?.coachName || "").trim());
    const caretakerCount = Array.isArray(team?.caretakers)
      ? team.caretakers.filter((item) => String(item?.name || "").trim()).length
      : 0;
    return sum + (hasManager ? 1 : 0) + (hasCoach ? 1 : 0) + caretakerCount;
  }, 0);

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const role = user?.role || user?.userType;
  const staff = isStaff(role);
  const lodging = canManageAccommodation(role);
  const viewAccommodations = canViewAccommodations(role);
  const visitorsOnly = roleIsSamaj(role);
  const hideVisitorBreakdown = roleIsTravel(role);
  const visitorAccess = canAccessVisitors(role);
  const travelAccess = canAccessTravel(role);
  const sports = roleIsSports(role);
  const isAdmin = roleIsAdmin(role);
  const isMobile = useMediaQuery("(max-width:767.95px)");

  const emptyVisitorTypes = {
    SAMAJ: null,
    MAHILASANGH: null,
    YUVASANGH: null,
  };
  const [counts, setCounts] = useState({
    players: null,
    playerOthers: null,
    teams: null,
    events: null,
    accommodations: null,
    visitors: null,
    visitorTypes: emptyVisitorTypes,
    users: null,
    logs: null,
    sportsConvenors: null,
    travel: null,
    tshirts: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadCounts = async () => {
      if (!visitorAccess && !travelAccess && !sports) {
        setCounts({
          players: null,
          playerOthers: null,
          teams: null,
          events: null,
          accommodations: null,
          visitors: null,
          visitorTypes: emptyVisitorTypes,
          users: null,
          logs: null,
          sportsConvenors: null,
          travel: null,
          tshirts: null,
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
        const types = data.visitorTypes || {};
        let playerOthers = toCount(data.playerOthers);
        if (staff && playerOthers === null) {
          try {
            const first = await listTeams({ page: 1, limit: 1000 });
            if (cancelled) return;
            const allTeams = [...(first?.data || [])];
            const totalTeams = Number(first?.total) || allTeams.length;
            const totalPages = Math.ceil(totalTeams / 1000);
            if (totalPages > 1) {
              const rest = await Promise.all(
                Array.from({ length: totalPages - 1 }, (_, i) =>
                  listTeams({ page: i + 2, limit: 1000 }),
                ),
              );
              if (cancelled) return;
              rest.forEach((pageRes) => {
                if (Array.isArray(pageRes?.data)) {
                  allTeams.push(...pageRes.data);
                }
              });
            }
            playerOthers = countTeamOthers(allTeams);
          } catch {
            playerOthers = null;
          }
        }
        let accommodations = toCount(data.accommodations);
        if (viewAccommodations && accommodations === null) {
          try {
            const accRes = await getAllAccommodations();
            if (cancelled) return;
            accommodations = Array.isArray(accRes?.data)
              ? accRes.data.length
              : null;
          } catch {
            accommodations = null;
          }
        }
        setCounts({
          players: toCount(data.players),
          playerOthers,
          teams: toCount(data.teams),
          events: toCount(data.events),
          accommodations,
          visitors: toCount(data.visitors),
          visitorTypes: {
            SAMAJ: toCount(types.SAMAJ),
            MAHILASANGH: toCount(types.MAHILASANGH),
            YUVASANGH: toCount(types.YUVASANGH),
          },
          paidVisitors: toCount(data.paidVisitors),
          users: toCount(data.users),
          logs: toCount(data.logs),
          sportsConvenors: toCount(data.sportsConvenors),
          travel: toCount(data.travel),
          tshirts: toCount(data.tshirts),
        });
      } catch {
        if (!cancelled) {
          setCounts({
            players: null,
            playerOthers: null,
            teams: null,
            events: null,
            accommodations: null,
            visitors: null,
            visitorTypes: emptyVisitorTypes,
            users: null,
            logs: null,
            sportsConvenors: null,
            travel: null,
            tshirts: null,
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
  }, [staff, viewAccommodations, visitorAccess, travelAccess, sports]);

  const summary = useMemo(() => {
    const cards = [];

    if (staff) {
      const totalPlayersAndOthers =
        counts.players !== null && counts.playerOthers !== null
          ? counts.players + counts.playerOthers
          : counts.players;
      cards.push(
        {
          title: "Players + Others",
          value: formatCount(totalPlayersAndOthers, loading),
          icon: SportsSoccerOutlinedIcon,
          onClick: () => navigate("/players"),
          wide: true,
          breakdown: [
            { label: "Player", value: formatCount(counts.players, loading) },
            { label: "Other", value: formatCount(counts.playerOthers, loading) },
          ],
        },
        {
          title: "Teams",
          value: formatCount(counts.teams, loading),
          icon: GroupsOutlinedIcon,
          onClick: () => navigate("/teams"),
        },
        {
          title: "Members",
          value: formatCount(counts.sportsConvenors, loading),
          icon: GroupsOutlinedIcon,
          onClick: () => navigate("/sports-convenors"),
        },
        {
          title: "Sponsor Tshirts",
          value: formatCount(counts.tshirts, loading),
          icon: CheckroomOutlinedIcon,
          onClick: () => navigate("/tshirts"),
        },
        {
          title: "Events",
          value: formatCount(counts.events, loading),
          icon: EventOutlinedIcon,
          onClick: () => navigate("/events"),
        },
      );
    } else if (lodging || sports) {
      cards.push({
        title: "Teams",
        value: formatCount(counts.teams, loading),
        icon: GroupsOutlinedIcon,
        onClick: () => navigate("/teams"),
      });
    }

    if (sports) {
      cards.push({
        title: "Events",
        value: formatCount(counts.events, loading),
        icon: EventOutlinedIcon,
        onClick: () => navigate("/events"),
      });
    }

    if (viewAccommodations) {
      cards.push({
        title: "Accommodations",
        value: formatCount(counts.accommodations, loading),
        icon: HotelOutlinedIcon,
        onClick: () => navigate("/accommodations"),
      });
    }

    if (travelAccess) {
      cards.push({
        title: "Travel",
        value: formatCount(counts.travel, loading),
        icon: DirectionsBusOutlinedIcon,
        onClick: () => navigate("/travel"),
      });
    }

    if (visitorAccess) {
      cards.push({
        title: "Paid Karykartas",
        value: formatCount(counts.paidVisitors, loading),
        icon: PaymentsOutlinedIcon,
        onClick: () => navigate("/paid-visitors"),
      });
    }

    if (staff) {
      cards.push({
        title: "Meeting",
        icon: ForumOutlinedIcon,
        onClick: () => navigate("/meeting"),
      });
    }

    if (visitorAccess) {
      const visitorTypes = counts.visitorTypes || {};
      const visitorBreakdown = hideVisitorBreakdown
        ? undefined
        : [
          { label: "Samaj", value: formatCount(visitorTypes.SAMAJ, loading) },
          {
            label: "Mahila",
            value: formatCount(visitorTypes.MAHILASANGH, loading),
          },
        ];
      if (visitorBreakdown && !visitorsOnly) {
        visitorBreakdown.push({
          label: "Yuvasangh",
          value: formatCount(visitorTypes.YUVASANGH, loading),
        });
      }
      cards.push({
        title: "Karykartas",
        value: formatCount(counts.visitors, loading),
        icon: VisibilityOutlinedIcon,
        onClick: () => navigate("/visitors"),
        wide: Boolean(visitorBreakdown?.length),
        breakdown: visitorBreakdown,
      });
    }

    if (isMobile) {
      const meetingIndex = cards.findIndex((card) => card.title === "Meeting");
      const visitorsIndex = cards.findIndex((card) => card.title === "Karykartas");
      if (meetingIndex !== -1 && visitorsIndex > meetingIndex) {
        const [meeting] = cards.splice(meetingIndex, 1);
        cards.splice(visitorsIndex, 0, meeting);
      }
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
  }, [
    counts,
    isAdmin,
    isMobile,
    loading,
    lodging,
    viewAccommodations,
    navigate,
    sports,
    staff,
    travelAccess,
    visitorAccess,
    visitorsOnly,
    hideVisitorBreakdown,
  ]);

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
            breakdown={card.breakdown}
            className={card.wide ? "col-span-2 xl:col-span-3" : ""}
          />
        ))}
      </div>
    </PageShell>
  );
};

export default Dashboard;
