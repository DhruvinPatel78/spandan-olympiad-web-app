import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Alert, CircularProgress } from "@mui/material";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import SportsSoccerOutlinedIcon from "@mui/icons-material/SportsSoccerOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import PageShell from "../../Component/Common/PageShell";
import { PageHeader, StatCard } from "../../Component/UI";
import { getUserList } from "../../util/userApi";

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const role = String(user?.role || "").toLowerCase();
  const canManageUsers = role === "admin" || role === "manager";
  const [userCount, setUserCount] = useState(0);
  const [loading, setLoading] = useState(canManageUsers);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!canManageUsers) {
      setLoading(false);
      return;
    }
    getUserList({ page: 1, limit: 1 })
      .then((data) => setUserCount(Number(data?.total) || 0))
      .catch((err) =>
        setError(err?.response?.data?.message || "Could not load summary."),
      )
      .finally(() => setLoading(false));
  }, [canManageUsers]);

  const summary = useMemo(
    () => [
      {
        title: "Players",
        value: "—",
        description: "Registered players",
        icon: SportsSoccerOutlinedIcon,
      },
      {
        title: "Teams",
        value: "—",
        description: "Active teams",
        icon: GroupsOutlinedIcon,
      },
      {
        title: "Events",
        value: "—",
        description: "Upcoming events",
        icon: EventOutlinedIcon,
      },
      {
        title: "Visitors",
        value: "—",
        description: "Portal traffic",
        icon: VisibilityOutlinedIcon,
      },
      {
        title: "Users",
        value: canManageUsers ? userCount : "—",
        description: "System users",
        icon: PeopleAltOutlinedIcon,
        onClick: canManageUsers ? () => navigate("/users") : undefined,
      },
      {
        title: "Logs",
        value: "—",
        description: "Activity records",
        icon: HistoryOutlinedIcon,
      },
    ],
    [canManageUsers, navigate, userCount],
  );

  return (
    <PageShell>
      <PageHeader
        eyebrow="Overview"
        title={`Welcome${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
        description="Summary of portal activity and users."
      />

      {error ? (
        <Alert severity="error" className="mb-4">
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <div className="flex justify-center py-16">
          <CircularProgress />
        </div>
      ) : (
        <div className="grid w-full gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {summary.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              icon={card.icon}
              onClick={card.onClick}
            />
          ))}
        </div>
      )}
    </PageShell>
  );
};

export default Dashboard;
