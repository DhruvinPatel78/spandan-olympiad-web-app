import { Chip } from "@mui/material";

const toneMap = {
  pending: { bg: "#FEF3C7", color: "#92400E" },
  confirmed: { bg: "#D1FAE5", color: "#065F46" },
  cancelled: { bg: "#E5E7EB", color: "#374151" },
  rejected: { bg: "#FEE2E2", color: "#991B1B" },
  unpaid: { bg: "#FFEDD5", color: "#9A3412" },
  paid: { bg: "#DCFCE7", color: "#166534" },
  waived: { bg: "#E0E7FF", color: "#3730A3" },
  refunded: { bg: "#F3E8FF", color: "#6B21A8" },
};

const StatusChip = ({ value }) => {
  const key = String(value || "").toLowerCase();
  const tone = toneMap[key] || { bg: "#E5E7EB", color: "#374151" };
  return (
    <Chip
      size="small"
      label={key || "-"}
      sx={{
        backgroundColor: tone.bg,
        color: tone.color,
        fontWeight: 700,
        textTransform: "capitalize",
      }}
    />
  );
};

export default StatusChip;
