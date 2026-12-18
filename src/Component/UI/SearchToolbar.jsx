import { useState } from "react";
import { TextField } from "@mui/material";
import FilterListIcon from "@mui/icons-material/FilterList";
import Card from "./Card";
import  Button, { FilterActions } from "./Button";
import ExportButton from "./ExportButton";
import { FormModal } from "./AppModal";

/**
 * Search bar with optional filter fields.
 *
 * `mobileFilterModal`: on small screens the filter fields are hidden behind a
 * "Filters" button that opens them in a bottom sheet. `activeFilterCount`
 * shows how many filters are currently set on that button.
 */
const SearchToolbar = ({
  value,
  onChange,
  onApply,
  onReset,
  placeholder = "Search",
  className = "",
  mobileFilterModal = false,
  activeFilterCount = 0,
  // Shows the Export button at the end of the card (page must call useExportRegistration).
  exportable = false,
  // Optional controls rendered immediately before the main Export button.
  exportBefore = null,
  children,
}) => {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const collapseOnMobile = mobileFilterModal && Boolean(children);

  const filterGridClass = "grid gap-3 sm:grid-cols-2 xl:grid-cols-4";

  return (
    <Card padded className={`mb-4 ${className}`}>
      <div className="flex flex-col gap-3">
        {children ? (
          <div
            className={
              collapseOnMobile ? `hidden md:grid ${filterGridClass}` : filterGridClass
            }
          >
            {children}
          </div>
        ) : null}
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          {collapseOnMobile ? (
            <div className="flex items-stretch gap-2 md:contents">
              <TextField
                size="small"
                label={placeholder}
                value={value}
                onChange={onChange}
                fullWidth
                className="md:max-w-sm"
              />
              <Button
                variant="secondary"
                icon={<FilterListIcon fontSize="small" />}
                onClick={() => setFiltersOpen(true)}
                aria-label="Open filters"
                className="shrink-0 md:hidden"
              >
                Filters
                {activeFilterCount > 0 ? (
                  <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-white">
                    {activeFilterCount}
                  </span>
                ) : null}
              </Button>
            </div>
          ) : (
            <TextField
              size="small"
              label={placeholder}
              value={value}
              onChange={onChange}
              fullWidth
              className="md:max-w-sm"
            />
          )}
          <FilterActions onSubmit={onApply} onReset={onReset} showReset />
          {exportable || exportBefore ? (
            <div className="flex w-full flex-col gap-2 md:ml-auto md:w-auto md:flex-row md:items-center">
              {exportBefore}
              {exportable ? <ExportButton className="max-md:w-full" /> : null}
            </div>
          ) : null}
        </div>

      </div>

      {collapseOnMobile ? (
        <FormModal
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          title="Filters"
          maxWidth="480px"
          contentClassName="pb-[env(safe-area-inset-bottom)]"
        >
          <div className="flex flex-col gap-4">
            {children}
            <div className="sticky bottom-0 bg-white pb-1 pt-2">
              <FilterActions
                showReset
                onSubmit={() => {
                  setFiltersOpen(false);
                  onApply?.();
                }}
                onReset={() => {
                  setFiltersOpen(false);
                  onReset?.();
                }}
              />
            </div>
          </div>
        </FormModal>
      ) : null}
    </Card>
  );
};

export default SearchToolbar;
