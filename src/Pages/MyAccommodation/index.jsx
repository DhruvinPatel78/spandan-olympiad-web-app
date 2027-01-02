import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import BadgeOutlinedIcon from "@mui/icons-material/BadgeOutlined";
import { PageShell } from "../../Component/layout";
import { DataTable, PageHeader, SearchToolbar, StatCard } from "../../Component/UI";
import {
  getPublicAccommodationSummary,
  searchPublicAccommodationPeople,
} from "../../util/publicAccommodationApi";
import usePagination from "../../util/usePagination";
import MyAccommodationMobileCard from "./MyAccommodationMobileCard";
import {
  AccommodationStay,
  TypeChip,
  familyIdLabel,
  regionLabel,
} from "./stayDetails";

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
  const [q, setQ] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const {
    page,
    limit,
    loadingMore,
    loadMoreError,
    loadPage,
    loadMore,
    resetScroll,
  } = usePagination();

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

  const loadResults = useCallback(
    async (search, nextPage = 1, nextLimit) => {
      const query = String(search || "").trim();
      if (!query) return;
      setSearchError("");
      const result = await loadPage(
        searchPublicAccommodationPeople,
        { q: query },
        nextPage,
        nextLimit,
        { setLoading: setSearching },
      );
      if (result?.aborted) return;
      setRows(result?.rows || result?.res?.data || []);
      setTotal(Number(result?.total ?? result?.res?.total) || 0);
    },
    [loadPage],
  );

  const applySearch = () => {
    const query = q.trim();
    if (!query) {
      setAppliedQuery("");
      setRows([]);
      setTotal(0);
      setSearchError("");
      resetScroll();
      return;
    }
    setAppliedQuery(query);
    resetScroll();
    loadResults(query, 1).catch((err) => {
      setSearchError(err.response?.data?.message || "Could not search accommodations.");
      setSearching(false);
    });
  };

  const resetSearch = () => {
    setQ("");
    setAppliedQuery("");
    setRows([]);
    setTotal(0);
    setSearchError("");
    setSearching(false);
    resetScroll();
  };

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

  const columns = useMemo(
    () => [
      {
        key: "name",
        label: "Name",
        cardTitle: true,
        minWidth: 180,
        render: (row) => (
          <span className="font-semibold text-ink">{row.name || "—"}</span>
        ),
      },
      {
        key: "type",
        label: "Type",
        minWidth: 140,
        render: (row) => <TypeChip type={row.type} />,
      },
      {
        key: "familyId",
        label: "Family ID",
        nowrap: true,
        render: (row) => familyIdLabel(row),
      },
      {
        key: "region",
        label: "Region",
        nowrap: true,
        render: (row) => regionLabel(row),
      },
      {
        key: "teamName",
        label: "Team",
        minWidth: 140,
        render: (row) =>
          row.teamId && row.teamName ? (
            <Link
              to={`/my-accommodation/teams/${row.teamId}`}
              className="font-semibold text-primary"
            >
              {row.teamName}
            </Link>
          ) : (
            "—"
          ),
      },
      {
        key: "accommodation",
        label: "Accommodation details",
        minWidth: 240,
        render: (row) => <AccommodationStay row={row} compact />,
      },
    ],
    [],
  );

  const showingResults = Boolean(appliedQuery);

  return (
    <PageShell>
      <PageHeader
        title="My Accommodation"
        description="Search by name, family ID, or mobile, or choose Team, Visitors, or Karykarta."
      />
      <SearchToolbar
        placeholder="Name, family ID, or mobile"
        value={q}
        onChange={(event) => setQ(event.target.value)}
        onApply={applySearch}
        onReset={resetSearch}
      />
      {error ? <p className="mb-3 text-sm text-error">{error}</p> : null}
      {searchError ? (
        <p className="mb-3 text-sm text-error">{searchError}</p>
      ) : null}
      {showingResults ? (
        <DataTable
          columns={columns}
          rows={rows}
          loading={searching}
          loadingText="Searching..."
          emptyText="No matching people found."
          renderMobileCard={(row) => <MyAccommodationMobileCard row={row} />}
          pagination={{
            page,
            limit,
            total,
            loadingMore,
            loadMoreError,
            onResetScroll: resetScroll,
            onLoadMore: () => loadMore(setRows, setTotal),
            onPageChange: (nextPage) =>
              loadResults(appliedQuery, nextPage).catch((err) => {
                setSearchError(
                  err.response?.data?.message || "Could not search accommodations.",
                );
                setSearching(false);
              }),
            onLimitChange: (nextLimit) =>
              loadResults(appliedQuery, 1, nextLimit).catch((err) => {
                setSearchError(
                  err.response?.data?.message || "Could not search accommodations.",
                );
                setSearching(false);
              }),
          }}
        />
      ) : (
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
      )}
    </PageShell>
  );
}
