import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";
import Card from "./Card";

const DataTable = ({
  columns = [],
  rows = [],
  emptyText = "No records found.",
  getRowId = (row) => row.id,
}) => (
  <Card padded={false} className="overflow-auto">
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
                  {typeof col.render === "function"
                    ? col.render(row)
                    : row[col.key] ?? "—"}
                </TableCell>
              ))}
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  </Card>
);

export default DataTable;
