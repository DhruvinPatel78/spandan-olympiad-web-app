export const TRAVEL_MODE_OPTIONS = [
  "By Air/Flights",
  "By Private Bus",
  "By Gov/Luxury Bus",
  "By Private Car",
  "By Trains/Rail",
].map((mode) => ({ value: mode, label: mode, name: mode }));

const TRAVEL_MODE_ALIASES = {
  "by gov.bus": "By Gov/Luxury Bus",
  "by gov. bus": "By Gov/Luxury Bus",
  "by gov bus": "By Gov/Luxury Bus",
};

export const toTravelModeValue = (value) => {
  const text = String(value || "").trim();
  if (!text) return "";
  const key = text.toLowerCase().replace(/\s+/g, " ");
  const match = TRAVEL_MODE_OPTIONS.find(
    (option) => option.value.toLowerCase() === key,
  );
  return match?.value || TRAVEL_MODE_ALIASES[key] || text;
};

export const toDateInputValue = (value) => {
  const text = String(value || "").trim();
  if (!text || /^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const match = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);
  if (!match) return "";
  const year = match[3].length === 2 ? `20${match[3]}` : match[3];
  return `${year}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
};

export const fromDateInputValue = (value) => {
  const text = String(value || "").trim();
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return text;
  return `${match[3]}-${match[2]}-${match[1].slice(-2)}`;
};

export const toTimeInputValue = (value) => {
  const text = String(value || "").trim();
  if (!text) return "";
  const match = text.match(/^(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*(am|pm))?$/i);
  if (!match) return "";
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toLowerCase();
  if (minutes > 59) return "";
  if (meridiem) {
    if (hours < 1 || hours > 12) return "";
    if (meridiem === "am" && hours === 12) hours = 0;
    else if (meridiem === "pm" && hours !== 12) hours += 12;
  } else if (hours > 23) {
    return "";
  }
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
};

export const formatTravelTime = (value) => {
  const hhmm = toTimeInputValue(value);
  if (!hhmm) return "";
  const [hours24, minutes] = hhmm.split(":").map(Number);
  const meridiem = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  return `${String(hours12).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${meridiem}`;
};

export const emptyTravelFormValues = {
  dateOfArrival: "",
  timeOfArrival: "",
  modeOfTravel: "",
  arrivalStation: "",
  arrivalDetails: "",
  dateOfDeparture: "",
  timeOfDeparture: "",
  departureTravelMode: "",
  departureStation: "",
  departureDetails: "",
};

export const travelFormValuesFromRow = (row) => ({
  dateOfArrival: toDateInputValue(row?.dateOfArrival),
  timeOfArrival: toTimeInputValue(row?.timeOfArrival),
  modeOfTravel: toTravelModeValue(row?.modeOfTravel),
  arrivalStation: row?.arrivalStation || "",
  arrivalDetails: row?.arrivalDetails || "",
  dateOfDeparture: toDateInputValue(row?.dateOfDeparture),
  timeOfDeparture: toTimeInputValue(row?.timeOfDeparture),
  departureTravelMode: toTravelModeValue(row?.departureTravelMode),
  departureStation: row?.departureStation || "",
  departureDetails: row?.departureDetails || "",
});

export const travelPayloadFromValues = (values = {}) => ({
  dateOfArrival: fromDateInputValue(values.dateOfArrival),
  timeOfArrival: String(values.timeOfArrival || "").trim(),
  modeOfTravel: String(values.modeOfTravel || "").trim(),
  arrivalStation: String(values.arrivalStation || "").trim(),
  arrivalDetails: String(values.arrivalDetails || "").trim(),
  dateOfDeparture: fromDateInputValue(values.dateOfDeparture),
  timeOfDeparture: String(values.timeOfDeparture || "").trim(),
  departureTravelMode: String(values.departureTravelMode || "").trim(),
  departureStation: String(values.departureStation || "").trim(),
  departureDetails: String(values.departureDetails || "").trim(),
});
