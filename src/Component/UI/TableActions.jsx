import { IconButton, Tooltip } from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import ModeEditIcon from "@mui/icons-material/ModeEdit";
import DeleteIcon from "@mui/icons-material/Delete";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";

/** Row action icons (View, Edit, Delete) matching YuvaDarpan list tables. */
export default function TableActions({
  onView,
  onEdit,
  onCheckIn,
  onDelete,
  disableDelete = false,
  deleteTooltip = "Delete",
}) {
  return (
    <div className="inline-flex items-center justify-end gap-1">
      {onView ? (
        <Tooltip title="View">
          <IconButton
            size="small"
            aria-label="View"
            onClick={onView}
            className="!text-primary hover:!bg-primary-soft"
          >
            <VisibilityIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : null}
      {onCheckIn ? (
        <Tooltip title="Check in">
          <IconButton
            size="small"
            aria-label="Check in"
            onClick={onCheckIn}
            className="!text-primary hover:!bg-primary-soft"
          >
            <HowToRegOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : null}
      {onEdit ? (
        <Tooltip title="Edit">
          <IconButton
            size="small"
            aria-label="Edit"
            onClick={onEdit}
            className="!text-primary hover:!bg-primary-soft"
          >
            <ModeEditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : null}
      {onDelete ? (
        <Tooltip title={deleteTooltip}>
          <span>
            <IconButton
              size="small"
              aria-label="Delete"
              disabled={disableDelete}
              onClick={onDelete}
              className="!text-primary hover:!bg-primary-soft disabled:!opacity-40"
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      ) : null}
    </div>
  );
}
