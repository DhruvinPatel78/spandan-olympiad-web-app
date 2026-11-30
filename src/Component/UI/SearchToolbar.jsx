import { TextField } from "@mui/material";
import Card from "./Card";
import { FilterActions } from "./Button";

const SearchToolbar = ({
  value,
  onChange,
  onApply,
  onReset,
  placeholder = "Search",
  className = "",
}) => (
  <Card padded className={`mb-4 ${className}`}>
    <div className="flex flex-col gap-3 md:flex-row md:items-end">
      <TextField
        size="small"
        label={placeholder}
        value={value}
        onChange={onChange}
        fullWidth
        className="md:max-w-sm"
      />
      <FilterActions onSubmit={onApply} onReset={onReset} showReset />
    </div>
  </Card>
);

export default SearchToolbar;
