import { useEffect, useRef } from "react";
import {
  Checkbox,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  useMediaQuery,
} from "@mui/material";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import Card from "./Card";
import { SelectionExportButtons } from "./ExportButton";
import LoadingSpinner from "./LoadingSpinner";
import SelectionCheckbox from "./SelectionCheckbox";

const SortableHeader = ({ label, sortDirection, onSort }) => (
  <button
    type="button"
    onClick={onSort}
    className="inline-flex items-center gap-1 font-inherit text-inherit hover:text-primary"
    aria-label={`Sort by ${label}`}
  >
    <span>{label}</span>
    {sortDirection === "desc" ? (
      <ArrowDownwardIcon sx={{ fontSize: 14 }} />
    ) : sortDirection === "asc" ? (
      <ArrowUpwardIcon sx={{ fontSize: 14 }} />
    ) : null}
  </button>
);

const cellValue = (col, row) =>
  typeof col.render === "function" ? col.render(row) : (row[col.key] ?? "—");

const isActionColumn = (col) =>
  Boolean(col) &&
  (col.cardRole === "action" ||
    col.key === "action" ||
    String(col.label || "").toLowerCase() === "action");

const stickyActionSx = {
  position: "sticky",
  right: 0,
  zIndex: 2,
  backgroundColor: "var(--color-surface)",
  boxShadow: "-6px 0 8px -6px rgba(15, 23, 42, 0.18)",
};

const columnCellSx = (col) => ({
  ...(isActionColumn(col) ? stickyActionSx : {}),
  ...(col.nowrap ? { whiteSpace: "nowrap" } : {}),
  ...(col.minWidth ? { minWidth: col.minWidth } : {}),
});

const partitionColumns = (columns = []) => {
  const actionCol = columns.find((col) => isActionColumn(col)) || null;

  const mediaCol =
    columns.find(
      (col) =>
        col !== actionCol &&
        (col.cardRole === "media" ||
          col.cardMedia === true ||
          col.key === "photo"),
    ) || null;

  const fieldCols = columns.filter(
    (col) => col !== actionCol && col !== mediaCol && !col.cardHidden,
  );

  const titleCol =
    fieldCols.find((col) => col.cardRole === "title" || col.cardTitle === true) ||
    fieldCols[0] ||
    null;

  const detailCols = fieldCols.filter((col) => col !== titleCol);

  return { actionCol, mediaCol, titleCol, detailCols };
};

/** Wraps a mobile card with its selection checkbox (only when selection is enabled). */
const SelectableCard = ({ selection, id, label, children }) => {
  if (!selection) return children;
  return (
    <div className="flex items-start gap-1">
      <Checkbox
        size="small"
        checked={selection.selected.has(id)}
        onChange={() => selection.toggle(id)}
        slotProps={{ input: { "aria-label": `Select ${label}` } }}
        sx={{ mt: 0.5, p: 0.75 }}
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
};

const MobileCards = ({
  columns,
  rows,
  emptyText,
  loading = false,
  loadingText = "Loading...",
  getRowId,
  getRowClassName,
  renderMobileCard,
  selection,
  embedSelection = false,
}) => {
  if (!rows.length) {
    return (
      <Card className="md:hidden">
        {loading ? (
          <LoadingSpinner label={loadingText} className="py-6" />
        ) : (
          <p className="py-6 text-center text-sm text-ink-muted">{emptyText}</p>
        )}
      </Card>
    );
  }

  const selectAllRow = selection ? (
    embedSelection ? (
      <div className="flex items-center gap-2.5 px-1">
        <SelectionCheckbox
          checked={selection.allSelected}
          indeterminate={selection.someSelected && !selection.allSelected}
          onChange={selection.toggleAll}
          label="Select all rows"
        />
        <button
          type="button"
          onClick={selection.toggleAll}
          className="text-sm font-medium text-ink-muted"
        >
          Select all
        </button>
      </div>
    ) : (
      <label className="flex items-center gap-1 text-sm text-ink-muted">
        <Checkbox
          size="small"
          checked={selection.allSelected}
          indeterminate={selection.someSelected && !selection.allSelected}
          onChange={selection.toggleAll}
          slotProps={{ input: { "aria-label": "Select all rows" } }}
          sx={{ p: 0.75 }}
        />
        Select all
      </label>
    )
  ) : null;

  if (typeof renderMobileCard === "function") {
    return (
      <div className="grid min-w-0 grid-cols-1 gap-3 md:hidden">
        {selectAllRow}
        {rows.map((row) => {
          const id = String(getRowId(row));
          const selectionState = selection
            ? {
                selected: selection.selected.has(id),
                toggle: () => selection.toggle(id),
              }
            : null;
          const card = renderMobileCard(row, selectionState);
          if (embedSelection) {
            return (
              <div key={id} className="min-w-0">
                {card}
              </div>
            );
          }
          return (
            <SelectableCard key={id} selection={selection} id={id} label="row">
              {card}
            </SelectableCard>
          );
        })}
      </div>
    );
  }

  const { actionCol, mediaCol, titleCol, detailCols } =
    partitionColumns(columns);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 md:hidden">
      {selectAllRow}
      {rows.map((row) => {
        const id = String(getRowId(row));
        const rowClassName =
          typeof getRowClassName === "function" ? getRowClassName(row) : "";
        return (
          <SelectableCard key={id} selection={selection} id={id} label="row">
            <Card className={`overflow-hidden ${rowClassName || ""}`}>
              <div className="flex gap-3">
                {mediaCol ? (
                  <div className="shrink-0">{cellValue(mediaCol, row)}</div>
                ) : null}
                <div className="min-w-0 flex-1">
                  {titleCol ? (
                    <div className="text-base font-semibold text-primary">
                      {cellValue(titleCol, row)}
                    </div>
                  ) : null}
                  <div className="mt-2 space-y-1.5">
                    {detailCols.map((col) => (
                      <div
                        key={col.key || col.label}
                        className="flex items-start justify-between gap-3 text-sm"
                      >
                        <span className="shrink-0 text-ink-muted">{col.label}</span>
                        <span className="min-w-0 text-right text-primary">
                          {cellValue(col, row)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              {actionCol ? (
                <div className="mt-3 flex justify-end border-t border-line pt-3">
                  {cellValue(actionCol, row)}
                </div>
              ) : null}
            </Card>
          </SelectableCard>
        );
      })}
    </div>
  );
};

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

const MobileScrollPagination = ({
  pagination,
  rowCount,
  loading,
}) => {
  const isMobile = useMediaQuery("(max-width:767.95px)");
  const sentinelRef = useRef(null);
  const { page = 1, limit = 10, total = 0, loadingMore = false, loadMoreError = "", onLoadMore } =
    pagination || {};
  const onLoadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  const totalCount = Math.max(0, Number(total) || 0);
  const hasMore =
    totalCount > 0 &&
    rowCount > 0 &&
    rowCount < totalCount &&
    page * Math.max(1, Number(limit) || 10) < totalCount;

  useEffect(() => {
    if (
      !isMobile ||
      !hasMore ||
      loading ||
      loadingMore ||
      loadMoreError ||
      typeof onLoadMoreRef.current !== "function"
    ) {
      return undefined;
    }
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMoreRef.current?.();
        }
      },
      { rootMargin: "220px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [isMobile, hasMore, loading, loadingMore, loadMoreError, rowCount]);

  if (!rowCount && !loading) return null;

  return (
    <div className="mt-3 flex flex-col items-center justify-center gap-1.5 py-2 text-center md:hidden">
      {loadingMore ? (
        <LoadingSpinner label="Loading more..." className="py-2" />
      ) : loadMoreError ? (
        <button
          type="button"
          onClick={() => onLoadMore?.()}
          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary-soft"
        >
          Could not load more. Tap to retry
        </button>
      ) : hasMore ? (
        <div
          ref={sentinelRef}
          className="flex w-full flex-col items-center gap-1 py-1 text-xs text-ink-muted"
        >
          <span>
            Showing {rowCount} of {totalCount}
          </span>
          <button
            type="button"
            onClick={() => onLoadMore?.()}
            className="font-semibold text-primary hover:underline"
          >
            Load more
          </button>
        </div>
      ) : totalCount > Math.max(1, Number(limit) || 10) ? (
        <p className="text-xs text-ink-muted">Showing all {totalCount}</p>
      ) : null}
    </div>
  );
};

const PaginationControl = ({ pagination, mobile = false }) => {
  const limit = Math.max(1, Number(pagination.limit) || 10);
  const totalCount = Math.max(0, Number(pagination.total) || 0);
  const maxPage = Math.max(0, Math.ceil(totalCount / limit) - 1);
  const currentPage = Math.min(Math.max(0, (Number(pagination.page) || 1) - 1), maxPage);

  return (
    <TablePagination
      component="div"
      count={totalCount}
      page={currentPage}
      onPageChange={(_, nextPage) => {
        pagination.onResetScroll?.();
        pagination.onPageChange?.(nextPage + 1);
      }}
      rowsPerPage={limit}
      onRowsPerPageChange={(event) => {
        const nextSize = parseInt(event.target.value, 10) || 10;
        pagination.onResetScroll?.();
        pagination.onLimitChange?.(nextSize);
      }}
      rowsPerPageOptions={pagination.pageSizeOptions || DEFAULT_PAGE_SIZE_OPTIONS}
      labelRowsPerPage={mobile ? "" : "Rows per page:"}
      sx={
        mobile
          ? {
              width: "100%",
              "& .MuiTablePagination-toolbar": {
                paddingLeft: 1,
                paddingRight: 1,
              },
            }
          : undefined
      }
    />
  );
};

const DesktopTable = ({
  columns,
  rows,
  emptyText,
  loading = false,
  loadingText = "Loading...",
  getRowId,
  getRowClassName,
  getRowSx,
  selection,
  pagination,
}) => {
  const showPagination = Boolean(
    pagination && (Number(pagination.total) > 0 || rows.length > 0),
  );

  return (
    <Card padded={false} className="hidden overflow-x-auto md:block">
      <Table size="small">
        <TableHead>
          <TableRow>
            {selection ? (
              <TableCell padding="checkbox" sx={{ width: 48 }}>
                <Checkbox
                  size="small"
                  checked={selection.allSelected}
                  indeterminate={selection.someSelected && !selection.allSelected}
                  disabled={!rows.length}
                  onChange={selection.toggleAll}
                  slotProps={{ input: { "aria-label": "Select all rows" } }}
                />
              </TableCell>
            ) : null}
            {columns.map((col) => (
              <TableCell
                key={col.key || col.label}
                align={col.align}
                sx={columnCellSx(col)}
              >
                {col.sortable ? (
                  <SortableHeader
                    label={col.label}
                    sortDirection={col.sortDirection}
                    onSort={col.onSort}
                  />
                ) : (
                  col.label
                )}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={(columns.length || 1) + (selection ? 1 : 0)}
                align="center"
              >
                {loading ? (
                  <LoadingSpinner label={loadingText} />
                ) : (
                  <span className="block py-10 text-ink-muted">{emptyText}</span>
                )}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => {
              const id = String(getRowId(row));
              const isSelected = Boolean(selection?.selected.has(id));
              const rowClassName =
                typeof getRowClassName === "function"
                  ? getRowClassName(row)
                  : "";
              const rowSx =
                typeof getRowSx === "function" ? getRowSx(row) : undefined;
              return (
                <TableRow
                  key={id}
                  hover
                  selected={isSelected}
                  className={rowClassName || undefined}
                  sx={rowSx}
                >
                  {selection ? (
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={isSelected}
                        onChange={() => selection.toggle(id)}
                        slotProps={{ input: { "aria-label": "Select row" } }}
                      />
                    </TableCell>
                  ) : null}
                  {columns.map((col) => (
                    <TableCell
                      key={col.key || col.label}
                      align={col.align}
                      sx={columnCellSx(col)}
                    >
                      {cellValue(col, row)}
                    </TableCell>
                  ))}
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
      {showPagination ? (
        <div className="flex w-full justify-end overflow-x-auto border-t border-line bg-surface p-2">
          <PaginationControl pagination={pagination} />
        </div>
      ) : null}
    </Card>
  );
};

/**
 * Responsive data table. Pass `selectable`, `selectedIds` and `onSelectionChange`
 * to show row checkboxes (the selection bar then offers "Export PDF" / "Export Excel" for the ticked rows).
 * Pass `pagination` (`{ page, limit, total, onPageChange, onLimitChange }`) to show page controls.
 */
const DataTable = ({
  columns = [],
  rows = [],
  emptyText = "No records found.",
  loading = false,
  loadingText = "Loading...",
  getRowId = (row) => row.id,
  getRowClassName,
  getRowSx,
  renderMobileCard,
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  selectionActions = null,
  selectionExportable = true,
  pagination = null,
  embedMobileSelection = false,
}) => {
  let selection = null;
  if (selectable && typeof onSelectionChange === "function") {
    const selected = new Set(selectedIds.map(String));
    const rowIds = rows.map((row) => String(getRowId(row)));
    const selectedOnPage = rowIds.filter((id) => selected.has(id)).length;
    const allSelected = rowIds.length > 0 && selectedOnPage === rowIds.length;
    selection = {
      selected,
      allSelected,
      someSelected: selectedOnPage > 0,
      toggle: (id) => {
        const next = new Set(selected);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        onSelectionChange([...next]);
      },
      toggleAll: () => onSelectionChange(allSelected ? [] : rowIds),
    };
  }

  return (
    <>
      {selection && selectedIds.length > 0 ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/15 bg-primary-soft px-3 py-2.5">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-2 text-xs font-bold text-white">
              {selectedIds.length}
            </span>
            selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {selectionActions}
            {selectionExportable ? <SelectionExportButtons /> : null}
            <button
              type="button"
              onClick={() => onSelectionChange([])}
              className="inline-flex h-9 items-center rounded-lg border border-transparent px-3 text-xs font-semibold text-ink-muted transition-colors hover:border-line hover:bg-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              Clear
            </button>
          </div>
        </div>
      ) : null}
      <MobileCards
        columns={columns}
        rows={rows}
        emptyText={emptyText}
        loading={loading}
        loadingText={loadingText}
        getRowId={getRowId}
        getRowClassName={getRowClassName}
        renderMobileCard={renderMobileCard}
        selection={selection}
        embedSelection={embedMobileSelection}
      />
      {pagination && (Number(pagination.total) > 0 || rows.length > 0) ? (
        typeof pagination.onLoadMore === "function" ? (
          <MobileScrollPagination
            pagination={pagination}
            rowCount={rows.length}
            loading={loading}
          />
        ) : (
          <div className="mt-3 w-full overflow-x-auto rounded-xl border border-line bg-surface md:hidden">
            <PaginationControl pagination={pagination} mobile />
          </div>
        )
      ) : null}
      <DesktopTable
        columns={columns}
        rows={rows}
        emptyText={emptyText}
        loading={loading}
        loadingText={loadingText}
        getRowId={getRowId}
        getRowClassName={getRowClassName}
        getRowSx={getRowSx}
        selection={selection}
        pagination={pagination}
      />
    </>
  );
};

export default DataTable;
