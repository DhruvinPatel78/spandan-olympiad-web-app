import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FormModal } from "./AppModal";
import CustomAutocomplete from "./CustomAutocomplete";
import DataTable from "./DataTable";
import SearchToolbar from "./SearchToolbar";
import { StandaloneExportButton } from "./ExportButton";
import { VisitorPhoneLink } from "./VisitorMobileCard";
import { listOtherMembers } from "../../util/teamApi";
import { formatTShirtLabel } from "../../util/export/exportRecords";
import { hasUserFilters } from "../../util/export/bulkExport";
import {
  COUNCIL_OPTIONS,
  REGION_OPTIONS,
  councilsForRegions,
  getCouncilLabel,
  getRegionCode,
  regionsForCouncils,
} from "../../util/locationOptions";
import usePagination from "../../util/usePagination";
import toPascalCase from "../../util/toPascalCase";

const T_SHIRT_OPTIONS = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "3XL",
  "4XL",
  "5XL",
  "6XL",
  "34",
  "36",
  "38",
  "40",
  "42",
  "44",
  "46",
].map((size) => ({ value: size, label: size }));

const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

const ROLE_OPTIONS = [
  { value: "Captain", label: "Captain" },
  { value: "Vice Captain", label: "Vice Captain" },
  { value: "Manager", label: "Manager" },
  { value: "Coach", label: "Coach" },
  { value: "Caretaker", label: "Caretaker" },
];

const emptyFilters = {
  regions: [],
  councils: [],
  genders: [],
  tShirtSizes: [],
  roles: [],
};

const filtersEmpty = (value = emptyFilters) =>
  !value.regions.length &&
  !value.councils.length &&
  !value.genders.length &&
  !value.tShirtSizes.length &&
  !value.roles.length;

const OtherMemberMobileCard = ({ row }) => (
  <div className="max-w-full min-w-0 overflow-hidden rounded-2xl border border-line bg-white p-3 shadow-card">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
          {row.role || "—"}
        </p>
        <p className="break-words text-[17px] font-semibold leading-tight text-ink">
          {row.name || "—"}
        </p>
      </div>
      <VisitorPhoneLink number={row.mobile} name={row.name || row.role} />
    </div>
    <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
      <div>
        <div className="text-ink-muted">Mobile</div>
        <div className="break-words text-ink">{row.mobile || "—"}</div>
      </div>
      <div>
        <div className="text-ink-muted">Gender</div>
        <div className="capitalize text-ink">{row.gender || "—"}</div>
      </div>
      <div>
        <div className="text-ink-muted">T-shirt</div>
        <div className="text-ink">
          {formatTShirtLabel(row.tShirtSize, row.tShirtQuantity)}
        </div>
      </div>
      <div>
        <div className="text-ink-muted">Region</div>
        <div className="text-ink">{getRegionCode(row.region) || "—"}</div>
      </div>
      <div className="col-span-2">
        <div className="text-ink-muted">Team</div>
        <div className="break-words text-ink">{row.teamName || "—"}</div>
      </div>
      <div className="col-span-2">
        <div className="text-ink-muted">Council</div>
        <div className="break-words text-ink">
          {getCouncilLabel(row.council) || "—"}
        </div>
      </div>
      <div className="col-span-2">
        <div className="text-ink-muted">Accommodation</div>
        <div className="break-words text-ink">
          {row.accommodation || "—"}
          {row.accommodationNote ? ` · ${row.accommodationNote}` : ""}
        </div>
      </div>
    </div>
  </div>
);

export default function OtherMembersModal({ open, onClose }) {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [appliedParams, setAppliedParams] = useState({});
  const [error, setError] = useState("");
  const filtersRef = useRef(emptyFilters);
  const {
    page,
    limit,
    pageRef,
    limitRef,
    loadingMore,
    loadMoreError,
    loadPage,
    loadMore,
    resetScroll,
  } = usePagination();

  const loadMembers = useCallback(
    async (
      search = "",
      activeFilters = filtersRef.current,
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
    ) => {
      const applied = activeFilters || emptyFilters;
      const asList = (items) => (items?.length ? items.join(",") : undefined);
      setError("");
      try {
        const params = {
          q: search || undefined,
          region: asList(applied.regions),
          council: asList(applied.councils),
          gender: asList(applied.genders),
          tShirtSize: asList(applied.tShirtSizes),
          role: asList(applied.roles),
        };
        const result = await loadPage(
          listOtherMembers,
          params,
          nextPage,
          nextLimit,
          { setLoading },
        );
        if (result.aborted) return;
        setAppliedParams(params);
        setRows(result.rows);
        setTotal(result.total);
      } catch (err) {
        setError(err.response?.data?.message || "Could not load other members.");
        setRows([]);
        setTotal(0);
      }
    },
    [limitRef, loadPage, pageRef],
  );

  useEffect(() => {
    if (!open) return;
    setQ("");
    filtersRef.current = emptyFilters;
    setFilters(emptyFilters);
    setAppliedParams({});
    loadMembers("", emptyFilters, 1);
  }, [open, loadMembers]);

  const resetList = () => {
    setQ("");
    filtersRef.current = emptyFilters;
    setFilters(emptyFilters);
    loadMembers("", emptyFilters, 1);
  };

  const commitFilters = (previous, next) => {
    filtersRef.current = next;
    setFilters(next);
    if (!filtersEmpty(previous) && filtersEmpty(next)) {
      resetList();
    }
  };

  const setFilterValues = (key, values) => {
    const previous = filtersRef.current;
    commitFilters(previous, { ...previous, [key]: values });
  };

  const handleRegionFilter = (regions) => {
    const previous = filtersRef.current;
    commitFilters(previous, {
      ...previous,
      regions,
      councils: regions.length ? councilsForRegions(regions) : [],
    });
  };

  const handleCouncilFilter = (councils) => {
    const previous = filtersRef.current;
    const allowed = regionsForCouncils(councils);
    commitFilters(previous, {
      ...previous,
      councils,
      regions: councils.length
        ? previous.regions.filter((code) =>
            allowed.has(String(code).toUpperCase()),
          )
        : previous.regions,
    });
  };

  const regionFilterOptions = useMemo(() => {
    if (!filters.councils.length || filters.regions.length) return REGION_OPTIONS;
    const allowed = regionsForCouncils(filters.councils);
    return REGION_OPTIONS.filter((option) => allowed.has(option.value));
  }, [filters.councils, filters.regions]);

  const columns = [
    {
      key: "name",
      label: "Name",
      cardTitle: true,
      render: (row) => (
        <span className="font-semibold text-ink">{row.name || "—"}</span>
      ),
    },
    { key: "role", label: "Role" },
    {
      key: "mobile",
      label: "Mobile",
      render: (row) => (
        <span className="inline-flex items-center gap-1">
          {row.mobile || "—"}
          <VisitorPhoneLink number={row.mobile} name={row.name || row.role} />
        </span>
      ),
    },
    {
      key: "gender",
      label: "Gender",
      render: (row) => (
        <span className="capitalize">{toPascalCase(row.gender) || "—"}</span>
      ),
    },
    {
      key: "tShirtSize",
      label: "T-shirt",
      render: (row) => formatTShirtLabel(row.tShirtSize, row.tShirtQuantity),
    },
    {
      key: "teamName",
      label: "Team",
      render: (row) => row.teamName || "—",
    },
    {
      key: "region",
      label: "Region",
      render: (row) => getRegionCode(row.region) || "—",
    },
    {
      key: "council",
      label: "Council",
      render: (row) => getCouncilLabel(row.council) || "—",
    },
    {
      key: "accommodation",
      label: "Accommodation",
      render: (row) =>
        row.accommodation
          ? [row.accommodation, row.accommodationNote].filter(Boolean).join(" · ")
          : "—",
    },
  ];

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Other Members"
      fullScreen
      contentClassName="flex min-h-0 flex-col"
    >
      <p className="mb-3 shrink-0 text-sm text-ink-muted">
        {total} captain, vice captain, manager, coach, and caretaker records
      </p>
      <div className="shrink-0">
        <SearchToolbar
          mobileFilterModal
          activeFilterCount={
            filters.regions.length +
            filters.councils.length +
            filters.genders.length +
            filters.tShirtSizes.length +
            filters.roles.length
          }
          exportBefore={
            <StandaloneExportButton
              module="otherMembers"
              params={appliedParams}
              total={total}
              caption={
                hasUserFilters(appliedParams)
                  ? "Export filtered other members"
                  : "Export all other members"
              }
              className="max-md:w-full"
            />
          }
          value={q}
          onChange={(e) => {
            const next = e.target.value;
            setQ(next);
            if (!next.trim() && filtersEmpty(filtersRef.current)) {
              loadMembers("", emptyFilters, 1);
            }
          }}
          onApply={() => {
            if (!q.trim() && filtersEmpty(filtersRef.current)) {
              resetList();
              return;
            }
            loadMembers(q, filtersRef.current, 1);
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
            onChange={handleRegionFilter}
          />
          <CustomAutocomplete
            multiple
            selectOnlyOnMobile
            size="small"
            label="Council"
            placeholder="All councils"
            value={filters.councils}
            options={COUNCIL_OPTIONS}
            onChange={handleCouncilFilter}
          />
          <CustomAutocomplete
            multiple
            selectOnlyOnMobile
            size="small"
            label="Gender"
            placeholder="All genders"
            value={filters.genders}
            options={GENDER_OPTIONS}
            onChange={(next) => setFilterValues("genders", next)}
          />
          <CustomAutocomplete
            multiple
            selectOnlyOnMobile
            size="small"
            label="T-shirt size"
            placeholder="All sizes"
            value={filters.tShirtSizes}
            options={T_SHIRT_OPTIONS}
            onChange={(next) => setFilterValues("tShirtSizes", next)}
          />
          <CustomAutocomplete
            multiple
            selectOnlyOnMobile
            size="small"
            label="Role"
            placeholder="All roles"
            value={filters.roles}
            options={ROLE_OPTIONS}
            onChange={(next) => setFilterValues("roles", next)}
          />
        </SearchToolbar>
      </div>

      {error ? <p className="mb-3 shrink-0 text-sm text-red-600">{error}</p> : null}

      <div className="min-h-0 min-w-0 flex-1">
        <DataTable
          columns={columns}
          rows={rows}
          loading={loading}
          loadingText="Loading other members..."
          emptyText="No other members found."
          pagination={{
            page,
            limit,
            total,
            loadingMore,
            loadMoreError,
            onResetScroll: resetScroll,
            onLoadMore: () => loadMore(setRows, setTotal),
            onPageChange: (nextPage) =>
              loadMembers(q, filtersRef.current, nextPage),
            onLimitChange: (nextLimit) =>
              loadMembers(q, filtersRef.current, 1, nextLimit),
          }}
          renderMobileCard={(row) => <OtherMemberMobileCard row={row} />}
        />
      </div>
    </FormModal>
  );
}
