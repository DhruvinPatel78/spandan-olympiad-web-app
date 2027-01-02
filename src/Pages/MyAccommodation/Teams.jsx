import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PageShell } from "../../Component/layout";
import {
  CustomAutocomplete,
  DataTable,
  PageHeader,
  SearchToolbar,
} from "../../Component/UI";
import { listPublicAccommodationTeams } from "../../util/publicAccommodationApi";
import { REGION_OPTIONS, getRegionShortName } from "../../util/locationOptions";
import usePagination from "../../util/usePagination";
import PublicTeamMobileCard from "./TeamMobileCard";
import { regionLabel } from "./stayDetails";
import PhotoIfAvailable from "./PhotoIfAvailable";

const emptyFilters = { regions: [] };

const regionFilterOptions = REGION_OPTIONS.map((option) => {
  const shortName = getRegionShortName(option.value || option.label);
  if (!shortName) return option;
  return { ...option, label: shortName, name: shortName };
});

const initialsFromName = (name = "") => {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "T";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
};

export default function MyAccommodationTeams() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [error, setError] = useState("");
  const filtersRef = useRef(emptyFilters);
  const {
    page,
    limit,
    loadingMore,
    loadMoreError,
    loadPage,
    loadMore,
    resetScroll,
  } = usePagination();

  const loadRows = useCallback(
    async (search = "", nextFilters = filtersRef.current, nextPage = 1, nextLimit) => {
      setError("");
      const params = {};
      if (String(search || "").trim()) params.q = String(search).trim();
      if (nextFilters.regions?.length) params.region = nextFilters.regions.join(",");

      const result = await loadPage(
        listPublicAccommodationTeams,
        params,
        nextPage,
        nextLimit,
        { setLoading },
      );
      if (result?.aborted) return;
      setRows(result?.rows || result?.res?.data || []);
      setTotal(Number(result?.total ?? result?.res?.total) || 0);
    },
    [loadPage],
  );

  useEffect(() => {
    loadRows("", emptyFilters, 1).catch((err) => {
      setError(err.response?.data?.message || "Could not load teams.");
      setLoading(false);
    });
  }, [loadRows]);

  const resetList = () => {
    setQ("");
    filtersRef.current = emptyFilters;
    setFilters(emptyFilters);
    resetScroll();
    loadRows("", emptyFilters, 1).catch((err) => {
      setError(err.response?.data?.message || "Could not load teams.");
      setLoading(false);
    });
  };

  const columns = useMemo(
    () => [
      {
        key: "logo",
        label: "Logo",
        render: (row) => (
          <PhotoIfAvailable
            src={row.logo}
            alt={row.teamName || "Team"}
            className="h-14 w-14 rounded-lg object-cover"
            fallback={
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-lg bg-primary-soft text-sm font-bold text-primary">
                {initialsFromName(row.teamName)}
              </span>
            }
          />
        ),
      },
      {
        key: "teamName",
        label: "Team",
        cardTitle: true,
        minWidth: 180,
        render: (row) => (
          <Link
            to={`/my-accommodation/teams/${row.id}`}
            className="font-semibold text-primary hover:underline"
          >
            {row.teamName || "—"}
          </Link>
        ),
      },
      {
        key: "region",
        label: "Region",
        nowrap: true,
        render: (row) => regionLabel(row),
      },
      {
        key: "memberCount",
        label: "Members",
        nowrap: true,
        render: (row) => Number(row.memberCount) || 0,
      },
    ],
    [],
  );

  const teamLabel = `${total} ${total === 1 ? "team" : "teams"}`;

  return (
    <PageShell>
      <PageHeader
        title="Teams"
        description={`${teamLabel}. Open a team to view member stay details.`}
        onBack={() => navigate("/my-accommodation")}
        backLabel="Back"
      />

      <SearchToolbar
        mobileFilterModal
        placeholder="Team, name, ID, or mobile"
        activeFilterCount={filters.regions?.length || 0}
        value={q}
        onChange={(event) => {
          const next = event.target.value;
          setQ(next);
          if (!next.trim() && !filtersRef.current.regions.length) {
            loadRows("", emptyFilters, 1).catch((err) => {
              setError(err.response?.data?.message || "Could not load teams.");
              setLoading(false);
            });
          }
        }}
        onApply={() => {
          if (!q.trim() && !filtersRef.current.regions.length) {
            resetList();
            return;
          }
          loadRows(q, filtersRef.current, 1).catch((err) => {
            setError(err.response?.data?.message || "Could not load teams.");
            setLoading(false);
          });
        }}
        onReset={resetList}
      >
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
          size="small"
          label="Region"
          placeholder="All regions"
          value={filters.regions}
          options={regionFilterOptions}
          onChange={(next) => {
            const value = {
              ...filtersRef.current,
              regions: Array.isArray(next) ? next : [],
            };
            filtersRef.current = value;
            setFilters(value);
          }}
        />
      </SearchToolbar>

      {error ? <p className="mb-3 text-sm text-error">{error}</p> : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        loadingText="Loading teams..."
        emptyText="No teams found."
        renderMobileCard={(row) => <PublicTeamMobileCard team={row} />}
        pagination={{
          page,
          limit,
          total,
          loadingMore,
          loadMoreError,
          onResetScroll: resetScroll,
          onLoadMore: () => loadMore(setRows, setTotal),
          onPageChange: (nextPage) =>
            loadRows(q, filtersRef.current, nextPage).catch((err) => {
              setError(err.response?.data?.message || "Could not load teams.");
              setLoading(false);
            }),
          onLimitChange: (nextLimit) =>
            loadRows(q, filtersRef.current, 1, nextLimit).catch((err) => {
              setError(err.response?.data?.message || "Could not load teams.");
              setLoading(false);
            }),
        }}
      />
    </PageShell>
  );
}
