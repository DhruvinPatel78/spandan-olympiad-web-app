import { Badge, IconButton, Tooltip } from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import ModeEditIcon from "@mui/icons-material/ModeEdit";
import DeleteIcon from "@mui/icons-material/Delete";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import PlayCircleOutlinedIcon from "@mui/icons-material/PlayCircleOutlined";
import StopCircleOutlinedIcon from "@mui/icons-material/StopCircleOutlined";
import SportsScoreOutlinedIcon from "@mui/icons-material/SportsScoreOutlined";

/** Row action icons (View, Edit, Delete) matching YuvaDarpan list tables. */
export default function TableActions({
  onView,
  onEdit,
  onCheckIn,
  onAccommodation,
  checkInCount = null,
  onStart,
  onEnd,
  onScore,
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
        <Tooltip
          title={
            checkInCount === null
              ? "Check in"
              : `Check in (${checkInCount} of 2 teams checked in)`
          }
        >
          <IconButton
            size="small"
            aria-label="Check in"
            onClick={onCheckIn}
            className="!text-primary hover:!bg-primary-soft"
          >
            {checkInCount === null ? (
              <HowToRegOutlinedIcon fontSize="small" />
            ) : (
              <Badge
                badgeContent={`${checkInCount}/2`}
                showZero
                overlap="circular"
                sx={{
                  "& .MuiBadge-badge": {
                    fontSize: 9,
                    fontWeight: 700,
                    height: 15,
                    minWidth: 24,
                    padding: "0 3px",
                    top: 1,
                    color: checkInCount === 0 ? "#6b6475" : "#fff",
                    backgroundColor:
                      checkInCount === 2
                        ? "#15803d"
                        : checkInCount === 1
                          ? "#d97706"
                          : "#e5e0e8",
                  },
                }}
              >
                <HowToRegOutlinedIcon fontSize="small" />
              </Badge>
            )}
          </IconButton>
        </Tooltip>
      ) : null}
      {onStart ? (
        <Tooltip title="Start event">
          <IconButton
            size="small"
            aria-label="Start event"
            onClick={onStart}
            className="!text-green-700 hover:!bg-green-50"
          >
            <PlayCircleOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : null}
      {onEnd ? (
        <Tooltip title="End event">
          <IconButton
            size="small"
            aria-label="End event"
            onClick={onEnd}
            className="!text-error hover:!bg-red-50"
          >
            <StopCircleOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : null}
      {onScore ? (
        <Tooltip title="Update score">
          <IconButton
            size="small"
            aria-label="Update score"
            onClick={onScore}
            className="!text-primary hover:!bg-primary-soft"
          >
            <SportsScoreOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : null}
      {onAccommodation ? (
        <Tooltip title="Set accommodation">
          <IconButton
            size="small"
            aria-label="Set accommodation"
            onClick={onAccommodation}
            className="!text-primary hover:!bg-primary-soft"
          >
            <HotelOutlinedIcon fontSize="small" />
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
