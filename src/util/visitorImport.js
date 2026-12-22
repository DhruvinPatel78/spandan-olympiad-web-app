import * as XLSX from "xlsx-js-style";
import {
  fromDateInputValue,
  toDateInputValue,
  toTimeInputValue,
  toTravelModeValue,
} from "./travelUtils";

const HEADER_MAP = {
  "register id": "registerId",
  "family id": "familyId",
  "member name": "memberName",
  "region name": "regionName",
  city: "city",
  "mobile no": "mobileNo",
  "members designation": "membersDesignation",
  "other member": "otherMember",
  "date of arrival": "dateOfArrival",
  "arrival date": "dateOfArrival",
  "time of arrival": "timeOfArrival",
  "arrival time": "timeOfArrival",
  "mode of travel": "modeOfTravel",
  "arrival mode of travel": "modeOfTravel",
  "arrival travel through": "modeOfTravel",
  "arrival station": "arrivalStation",
  "arrival travel details": "arrivalDetails",
  "date of departure": "dateOfDeparture",
  "departure date": "dateOfDeparture",
  "time of departure": "timeOfDeparture",
  "departure time": "timeOfDeparture",
  "departure travel mode": "departureTravelMode",
  "departure mode of travel": "departureTravelMode",
  "departure travel through": "departureTravelMode",
  "departure station": "departureStation",
  "departure travel details": "departureDetails",
  accomodation: "accommodation",
  accommodation: "accommodation",
  "event name": "eventName",
  event: "eventName",
  eventname: "eventName",
};

const normalizeHeader = (value) =>
  String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

const cellText = (value) => {
  if (value === null || value === undefined) return "";
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(value.getDate())}-${pad(value.getMonth() + 1)}-${String(
      value.getFullYear(),
    ).slice(-2)}`;
  }
  return String(value).trim();
};

/** Same date (dd-mm-yy) and time (HH:MM) formats the visitor form saves; unparseable text is kept. */
const normalizeDate = (value) => {
  const text = cellText(value);
  const iso = toDateInputValue(text);
  return iso ? fromDateInputValue(iso) : text;
};

const normalizeTime = (value) => {
  const text = cellText(value);
  return toTimeInputValue(text) || text;
};

const FIELD_NORMALIZERS = {
  dateOfArrival: normalizeDate,
  dateOfDeparture: normalizeDate,
  timeOfArrival: normalizeTime,
  timeOfDeparture: normalizeTime,
  modeOfTravel: (value) => toTravelModeValue(cellText(value)),
  departureTravelMode: (value) => toTravelModeValue(cellText(value)),
};

/** 00001 → 1, 000102 → 102, 000102-1 → 102-1 (keeps a lone 0). */
const normalizeRegisterId = (value) =>
  cellText(value).replace(/^0+(?=\d)/, "");

const parseAccommodation = (value) => {
  const text = cellText(value).toLowerCase();
  if (!text) return false;
  return text === "yes" || text === "y" || text === "true" || text === "1";
};

const isPlaceholderOther = (value) => {
  const text = cellText(value).toLowerCase();
  return !text || text === "0" || text === "n/a" || text === "na" || text === "-";
};

/** Split "Other Member" into names (comma / semicolon / slash / newline). */
const splitOtherNames = (value) => {
  if (isPlaceholderOther(value)) return [];
  return String(value)
    .split(/[,;\n\r|/]+/)
    .map((part) => part.trim())
    .filter((part) => part && !isPlaceholderOther(part));
};

/**
 * Turn parent + other-member names into separate visitors.
 * Child Register Ids: `{parentRegisterId}-1`, `{parentRegisterId}-2`, …
 * Continuation rows (blank Register Id / Member Name, only Other Member) belong
 * to the preceding parent.
 */
const expandOtherMembers = (rows = []) => {
  const visitors = [];
  let index = 0;
  while (index < rows.length) {
    const row = rows[index];
    if (!row.registerId) {
      index += 1;
      continue;
    }

    const otherNames = [...splitOtherNames(row.otherMember)];
    index += 1;
    while (
      index < rows.length &&
      !rows[index].registerId &&
      !rows[index].memberName
    ) {
      otherNames.push(...splitOtherNames(rows[index].otherMember));
      index += 1;
    }

    const parent = { ...row, otherMember: "" };
    visitors.push(parent);
    otherNames.forEach((name, otherIndex) => {
      visitors.push({
        ...parent,
        memberName: name,
        registerId: `${parent.registerId}-${otherIndex + 1}`,
        otherMember: "",
      });
    });
  }
  return visitors;
};

const rowsFromMatrix = (matrix = []) => {
  if (!matrix.length) return [];
  const headerRow = matrix[0] || [];
  const fieldIndexes = [];
  headerRow.forEach((header, index) => {
    const field = HEADER_MAP[normalizeHeader(header)];
    if (field) fieldIndexes.push({ field, index });
  });
  if (!fieldIndexes.some((item) => item.field === "registerId")) {
    throw new Error('Missing required column "Register Id".');
  }
  if (!fieldIndexes.some((item) => item.field === "memberName")) {
    throw new Error('Missing required column "Member Name".');
  }

  const rawRows = [];
  for (let rowIndex = 1; rowIndex < matrix.length; rowIndex += 1) {
    const row = matrix[rowIndex] || [];
    if (!row.some((cell) => cellText(cell))) continue;
    const visitor = {
      registerId: "",
      familyId: "",
      memberName: "",
      regionName: "",
      city: "",
      mobileNo: "",
      membersDesignation: "",
      otherMember: "",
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
      eventName: "",
      hasAccommodation: false,
      accommodation: false,
    };
    fieldIndexes.forEach(({ field, index }) => {
      const raw = row[index];
      if (field === "accommodation") {
        const needs = parseAccommodation(raw);
        visitor.hasAccommodation = needs;
        visitor.accommodation = needs;
      } else if (field === "registerId") {
        visitor.registerId = normalizeRegisterId(raw);
      } else if (FIELD_NORMALIZERS[field]) {
        visitor[field] = FIELD_NORMALIZERS[field](raw);
      } else {
        visitor[field] = cellText(raw);
      }
    });
    const hasOther = !isPlaceholderOther(visitor.otherMember);
    if (!visitor.registerId && !visitor.memberName && !hasOther) continue;
    rawRows.push(visitor);
  }
  return expandOtherMembers(rawRows);
};

const parseTsvText = (text) => {
  const lines = String(text || "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim().length);
  return lines.map((line) => line.split("\t"));
};

const looksLikeTsv = (text) => {
  const first = String(text || "")
    .split(/\r?\n/)
    .find((line) => line.trim().length);
  if (!first) return false;
  const lower = first.toLowerCase();
  return (
    lower.includes("register id") &&
    lower.includes("\t") &&
    lower.includes("member name")
  );
};

/** Header row + data rows from .xls/.xlsx/.csv or TSV-as-.xls. */
const readImportMatrix = async (file) => {
  if (!file) throw new Error("Choose an Excel file to import.");

  const buffer = await file.arrayBuffer();
  const asText = new TextDecoder("utf-8").decode(buffer);

  if (looksLikeTsv(asText)) {
    return parseTsvText(asText);
  }

  try {
    // CSV cells stay as typed text so "06-01-2027" is not guessed as a US date.
    const isCsv = /\.csv$/i.test(file.name || "");
    const workbook = XLSX.read(buffer, {
      type: "array",
      cellDates: true,
      raw: isCsv,
    });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error("The Excel file has no sheets.");
    const sheet = workbook.Sheets[sheetName];
    return XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: "",
      raw: false,
      blankrows: false,
    });
  } catch (error) {
    if (looksLikeTsv(asText)) {
      return parseTsvText(asText);
    }
    throw new Error(
      error?.message || "Could not read that file. Use .xls, .xlsx, or .csv.",
    );
  }
};

/**
 * Parse visitor import files (.xls/.xlsx/.csv or TSV-as-.xls).
 * Returns normalized visitor payloads for bulk-import.
 */
export const parseVisitorImportFile = async (file) =>
  rowsFromMatrix(await readImportMatrix(file));

const PAID_HEADER_FIELDS = new Set([
  "registerId",
  "familyId",
  "memberName",
  "regionName",
  "city",
  "mobileNo",
  "otherMember",
  "dateOfArrival",
  "timeOfArrival",
  "modeOfTravel",
  "arrivalStation",
  "dateOfDeparture",
  "timeOfDeparture",
  "departureTravelMode",
  "departureStation",
  "accommodation",
]);

const PAID_HEADER_MAP = {
  ...Object.fromEntries(
    Object.entries(HEADER_MAP).filter(([, field]) => PAID_HEADER_FIELDS.has(field)),
  ),
  name: "memberName",
  region: "regionName",
  mobile: "mobileNo",
};

/**
 * Paid visitor import: same file formats and Other Member expansion, no member type.
 * Accommodation is Yes only when the cell says DGR.
 */
export const parsePaidVisitorImportFile = async (file) => {
  const matrix = await readImportMatrix(file);
  if (!matrix.length) return [];
  const fieldIndexes = [];
  (matrix[0] || []).forEach((header, index) => {
    const field = PAID_HEADER_MAP[normalizeHeader(header)];
    if (field) fieldIndexes.push({ field, index });
  });
  if (!fieldIndexes.some((item) => item.field === "registerId")) {
    throw new Error('Missing required column "Register Id".');
  }
  if (!fieldIndexes.some((item) => item.field === "memberName")) {
    throw new Error('Missing required column "Member Name".');
  }

  const rawRows = [];
  for (let rowIndex = 1; rowIndex < matrix.length; rowIndex += 1) {
    const row = matrix[rowIndex] || [];
    if (!row.some((cell) => cellText(cell))) continue;
    const visitor = {
      registerId: "",
      familyId: "",
      memberName: "",
      regionName: "",
      city: "",
      mobileNo: "",
      otherMember: "",
      dateOfArrival: "",
      timeOfArrival: "",
      modeOfTravel: "",
      arrivalStation: "",
      dateOfDeparture: "",
      timeOfDeparture: "",
      departureTravelMode: "",
      departureStation: "",
      hasAccommodation: false,
      remarks: "",
    };
    fieldIndexes.forEach(({ field, index }) => {
      const raw = row[index];
      if (field === "accommodation") {
        visitor.hasAccommodation = cellText(raw).toUpperCase() === "DGR";
      } else if (field === "registerId") {
        visitor.registerId = normalizeRegisterId(raw);
      } else if (FIELD_NORMALIZERS[field]) {
        visitor[field] = FIELD_NORMALIZERS[field](raw);
      } else {
        visitor[field] = cellText(raw);
      }
    });
    const hasOther = !isPlaceholderOther(visitor.otherMember);
    if (!visitor.registerId && !visitor.memberName && !hasOther) continue;
    rawRows.push(visitor);
  }
  return expandOtherMembers(rawRows).map(({ otherMember, ...visitor }) => visitor);
};
