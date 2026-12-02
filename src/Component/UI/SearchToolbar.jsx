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
  children,
}) => (
  <Card padded className={`mb-4 ${className}`}>
    <div className="flex flex-col gap-3">
      {children ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
      ) : null}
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
    </div>
  </Card>
);

export default SearchToolbar;
