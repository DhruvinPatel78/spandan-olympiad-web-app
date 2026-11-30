import { useMemo } from "react";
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

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const role = String(user?.role || "").toLowerCase();
  const canManageUsers = role === "admin" || role === "manager";

  const summary = useMemo(
    () => [
      {
        title: "Players",
        value: "2",
        icon: SportsSoccerOutlinedIcon,
        onClick: () => navigate("/players"),
      },
      {
        title: "Teams",
        value: "2",
        icon: GroupsOutlinedIcon,
        onClick: () => navigate("/teams"),
      },
      {
        title: "Events",
        value: "—",
        icon: EventOutlinedIcon,
      },
      {
        title: "Visitors",
        value: "—",
        icon: VisibilityOutlinedIcon,
      },
      {
        title: "Users",
        value: "2",
        icon: PeopleAltOutlinedIcon,
        onClick: canManageUsers ? () => navigate("/users") : undefined,
      },
      {
        title: "Logs",
        value: "—",
        icon: HistoryOutlinedIcon,
      },
    ],
    [canManageUsers, navigate],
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
