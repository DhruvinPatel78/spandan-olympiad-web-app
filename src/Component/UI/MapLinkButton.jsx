import { IconButton, Tooltip } from "@mui/material";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import { mapDirectionsUrl } from "../../util/mapLink";

export default function MapLinkButton({ mapLocation, fallback = "—" }) {
  const href = mapDirectionsUrl(mapLocation);
  if (!href) return fallback;
  return (
    <Tooltip title="Open in maps">
      <IconButton
        size="small"
        component="a"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Open in maps"
        className="!text-primary hover:!bg-primary-soft"
      >
        <MapOutlinedIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}
