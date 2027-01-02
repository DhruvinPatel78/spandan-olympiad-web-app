import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageShell } from "../../Component/layout";
import {
  CustomAutocomplete,
  DataTable,
  PageHeader,
  SearchToolbar,
} from "../../Component/UI";
import {
  listPublicAccommodationLocations,
  listPublicAccommodations,
} from "../../util/publicAccommodationApi";
import { REGION_OPTIONS, getRegionShortName } from "../../util/locationOptions";
import usePagination from "../../util/usePagination";
import MyAccommodationMobileCard from "./MyAccommodationMobileCard";
import {
  AccommodationStay,
  TypeChip,
  familyIdLabel,
  genderLabel,
  regionLabel,
} from "./stayDetails";

const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

const MEMBER_TYPE_OPTIONS = [
  { value: "player", label: "Player" },
  { value: "manager", label: "Manager" },
  { value: "coach", label: "Coach" },
  { value: "caretaker", label: "Caretaker" },
  { value: "karykarta", label: "Karykarta" },
  { value: "visitor", label: "Visitor" },
];

const emptyFilters = {
  regions: [],
  memberTypes: [],
  genders: [],
  accommodations: [],
};

const filtersEmpty = (value = emptyFilters) =>
  !value.regions.length &&
  !value.memberTypes.length &&
  !value.genders.length &&
  !value.accommodations.length;

const filterCount = (value = emptyFilters) =>
  (value.regions?.length || 0) +
  (value.memberTypes?.length || 0) +
  (value.genders?.length || 0) +
  (value.accommodations?.length || 0);

const regionFilterOptions = REGION_OPTIONS.map((option) => {
  const shortName = getRegionShortName(option.value || option.label);
  if (!shortName) return option;
  return { ...option, label: shortName, name: shortName };
});

export default function MyAccommodation() {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [locationOptions, setLocationOptions] = useState([]);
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

  const setFilterValues = (key, next) => {
    const value = { ...filtersRef.current, [key]: Array.isArray(next) ? next : [] };
    filtersRef.current = value;
    setFilters(value);
  };

  const loadRows = useCallback(
    async (search = "", nextFilters = filtersRef.current, nextPage = 1, nextLimit) => {
      setError("");
      const params = {};
      if (String(search || "").trim()) params.q = String(search).trim();
      if (nextFilters.regions?.length) params.region = nextFilters.regions.join(",");
      if (nextFilters.memberTypes?.length) {
        params.type = nextFilters.memberTypes.join(",");
      }
      if (nextFilters.genders?.length) params.gender = nextFilters.genders.join(",");
      if (nextFilters.accommodations?.length) {
        params.accommodation = nextFilters.accommodations.join(",");
      }

      const result = await loadPage(
        listPublicAccommodations,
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
      setError(err.response?.data?.message || "Could not load accommodations.");
      setLoading(false);
    });
  }, [loadRows]);

  useEffect(() => {
    listPublicAccommodationLocations()
      .then((res) => {
        const options = (Array.isArray(res?.data) ? res.data : [])
          .map((item) => ({
            value: String(item.id || ""),
            label: item.name || "",
          }))
          .filter((item) => item.value && item.label);
        setLocationOptions(options);
      })
      .catch(() => {
        setLocationOptions([]);
      });
  }, []);

  const resetList = () => {
    setQ("");
    filtersRef.current = emptyFilters;
    setFilters(emptyFilters);
    resetScroll();
    loadRows("", emptyFilters, 1).catch((err) => {
      setError(err.response?.data?.message || "Could not load accommodations.");
      setLoading(false);
    });
  };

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
        key: "familyId",
        label: "Family ID",
        nowrap: true,
        render: (row) => familyIdLabel(row),
      },
      {
        key: "gender",
        label: "Gender",
        nowrap: true,
        render: (row) => genderLabel(row),
      },
      {
        key: "region",
        label: "Region",
        nowrap: true,
        render: (row) => regionLabel(row),
      },
      {
        key: "type",
        label: "Type",
        minWidth: 140,
        render: (row) => <TypeChip type={row.type} />,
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

  const peopleLabel = `${total} ${total === 1 ? "person" : "people"}`;

  return (
    <PageShell>
      <PageHeader
        title="My Accommodation"
        description={`${peopleLabel}. Look up stay details by name, family ID, YSK no, or mobile.`}
      />

      <SearchToolbar
        mobileFilterModal
        placeholder="Name, family ID, YSK no, or mobile"
        activeFilterCount={filterCount(filters)}
        value={q}
        onChange={(event) => {
          const next = event.target.value;
          setQ(next);
          if (!next.trim() && filtersEmpty(filtersRef.current)) {
            loadRows("", emptyFilters, 1).catch((err) => {
              setError(
                err.response?.data?.message || "Could not load accommodations.",
              );
              setLoading(false);
            });
          }
        }}
        onApply={() => {
          if (!q.trim() && filtersEmpty(filtersRef.current)) {
            resetList();
            return;
          }
          loadRows(q, filtersRef.current, 1).catch((err) => {
            setError(
              err.response?.data?.message || "Could not load accommodations.",
            );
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
          onChange={(next) => setFilterValues("regions", next)}
        />
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
          size="small"
          label="Member Type"
          placeholder="All types"
          value={filters.memberTypes}
          options={MEMBER_TYPE_OPTIONS}
          onChange={(next) => setFilterValues("memberTypes", next)}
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
          label="Accommodation Location"
          placeholder="All locations"
          value={filters.accommodations}
          options={locationOptions}
          onChange={(next) => setFilterValues("accommodations", next)}
        />
      </SearchToolbar>

      {error ? <p className="mb-3 text-sm text-error">{error}</p> : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        loadingText="Loading accommodations..."
        emptyText="No accommodation records found."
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
            loadRows(q, filtersRef.current, nextPage).catch((err) => {
              setError(
                err.response?.data?.message || "Could not load accommodations.",
              );
              setLoading(false);
            }),
          onLimitChange: (nextLimit) =>
            loadRows(q, filtersRef.current, 1, nextLimit).catch((err) => {
              setError(
                err.response?.data?.message || "Could not load accommodations.",
              );
              setLoading(false);
            }),
        }}
      />
    </PageShell>
  );
}
