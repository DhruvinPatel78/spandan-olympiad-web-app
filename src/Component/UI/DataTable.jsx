import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";
import Card from "./Card";

const cellValue = (col, row) =>
  typeof col.render === "function" ? col.render(row) : (row[col.key] ?? "—");

const partitionColumns = (columns = []) => {
  const actionCol =
    columns.find(
      (col) =>
        col.cardRole === "action" ||
        col.key === "action" ||
        String(col.label || "").toLowerCase() === "action",
    ) || null;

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

const MobileCards = ({
  columns,
  rows,
  emptyText,
  getRowId,
  renderMobileCard,
}) => {
  if (!rows.length) {
    return (
      <Card className="md:hidden">
        <p className="py-6 text-center text-sm text-ink-muted">{emptyText}</p>
      </Card>
    );
  }

  if (typeof renderMobileCard === "function") {
    return (
      <div className="grid gap-3 md:hidden">
        {rows.map((row) => (
          <div key={getRowId(row)}>{renderMobileCard(row)}</div>
        ))}
      </div>
    );
  }

  const { actionCol, mediaCol, titleCol, detailCols } =
    partitionColumns(columns);

  return (
    <div className="grid gap-3 md:hidden">
      {rows.map((row) => (
        <Card key={getRowId(row)} className="overflow-hidden">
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
      ))}
    </div>
  );
};

const DesktopTable = ({ columns, rows, emptyText, getRowId }) => (
  <Card padded={false} className="hidden overflow-auto md:block">
    <Table size="small">
      <TableHead>
        <TableRow>
          {columns.map((col) => (
            <TableCell key={col.key || col.label} align={col.align}>
              {col.label}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.length === 0 ? (
          <TableRow>
            <TableCell colSpan={columns.length || 1} align="center">
              <span className="block py-10 text-ink-muted">{emptyText}</span>
            </TableCell>
          </TableRow>
        ) : (
          rows.map((row) => (
            <TableRow key={getRowId(row)} hover>
              {columns.map((col) => (
                <TableCell key={col.key || col.label} align={col.align}>
                  {cellValue(col, row)}
                </TableCell>
              ))}
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  </Card>
);

const DataTable = ({
  columns = [],
  rows = [],
  emptyText = "No records found.",
  getRowId = (row) => row.id,
  renderMobileCard,
}) => (
  <>
    <MobileCards
      columns={columns}
      rows={rows}
      emptyText={emptyText}
      getRowId={getRowId}
      renderMobileCard={renderMobileCard}
    />
    <DesktopTable
      columns={columns}
      rows={rows}
      emptyText={emptyText}
      getRowId={getRowId}
    />
  </>
);

export default DataTable;
