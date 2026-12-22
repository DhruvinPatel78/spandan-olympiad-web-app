import CustomInput from "./CustomInput";
import CustomSelect from "./CustomSelect";
import { TRAVEL_MODE_OPTIONS } from "../../util/travelUtils";

const optionsWithValue = (current) =>
  current && !TRAVEL_MODE_OPTIONS.some((option) => option.value === current)
    ? [...TRAVEL_MODE_OPTIONS, { value: current, label: current }]
    : TRAVEL_MODE_OPTIONS;

/** Arrival & departure inputs shared by Visitor and Team forms. */
export default function TravelFieldsGrid({
  formik,
  disabled = false,
  showDetails = true,
  children = null,
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <CustomInput
        label="Date of arrival"
        name="dateOfArrival"
        type="date"
        value={formik.values.dateOfArrival}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        disabled={disabled}
      />
      <CustomInput
        label="Time of arrival"
        name="timeOfArrival"
        type="time"
        value={formik.values.timeOfArrival}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        disabled={disabled}
      />
      <CustomSelect
        label="Arrival Mode of Travel"
        name="modeOfTravel"
        value={formik.values.modeOfTravel}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        disabled={disabled}
        options={optionsWithValue(formik.values.modeOfTravel)}
      />
      <CustomInput
        label="Arrival station"
        name="arrivalStation"
        value={formik.values.arrivalStation}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        disabled={disabled}
      />
      {showDetails ? (
        <div className="sm:col-span-2">
          <CustomInput
            label="Arrival detail"
            name="arrivalDetails"
            placeholder="Optional. e.g. train number, flight, coach"
            value={formik.values.arrivalDetails}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            disabled={disabled}
            multiline
            rows={2}
          />
        </div>
      ) : null}
      <CustomInput
        label="Date of departure"
        name="dateOfDeparture"
        type="date"
        value={formik.values.dateOfDeparture}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        disabled={disabled}
      />
      <CustomInput
        label="Time of departure"
        name="timeOfDeparture"
        type="time"
        value={formik.values.timeOfDeparture}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        disabled={disabled}
      />
      <CustomSelect
        label="Departure travel mode"
        name="departureTravelMode"
        value={formik.values.departureTravelMode}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        disabled={disabled}
        options={optionsWithValue(formik.values.departureTravelMode)}
      />
      <CustomInput
        label="Departure station"
        name="departureStation"
        value={formik.values.departureStation}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        disabled={disabled}
      />
      {showDetails ? (
        <div className="sm:col-span-2">
          <CustomInput
            label="Departure detail"
            name="departureDetails"
            placeholder="Optional. e.g. train number, flight, coach"
            value={formik.values.departureDetails}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            disabled={disabled}
            multiline
            rows={2}
          />
        </div>
      ) : null}
      {children}
    </div>
  );
}
