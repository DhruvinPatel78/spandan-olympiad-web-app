import CallOutlinedIcon from "@mui/icons-material/CallOutlined";

export const travelContactEntries = (record) =>
  [
    {
      name: String(record?.contactPersonName || "").trim(),
      number: String(record?.contactPersonNumber || "").trim(),
      fallbackName: "Person 1",
    },
    {
      name: String(record?.contactPerson2Name || "").trim(),
      number: String(record?.contactPerson2Number || "").trim(),
      fallbackName: "Person 2",
    },
  ]
    .filter((entry) => entry.name || entry.number)
    .map((entry) => ({
      ...entry,
      displayName: entry.name || entry.fallbackName,
    }));

export default function TravelContactPersons({
  record,
  showLabel = false,
}) {
  const contacts = travelContactEntries(record);

  const body = contacts.length ? (
    <div className="overflow-hidden rounded-xl border border-line">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 bg-primary-soft/60 px-2.5 py-1.5 text-[11px] font-semibold text-ink-muted">
        <span>Name</span>
        <span>Phone number</span>
      </div>
      {contacts.map((contact) => (
        <div
          key={contact.fallbackName}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-line px-2.5 py-2"
        >
          <span className="min-w-0 break-words">{contact.displayName}</span>
          <span className="inline-flex items-center justify-end gap-1.5">
            <span>{contact.number || "—"}</span>
            {contact.number ? (
              <a
                href={`tel:${contact.number}`}
                aria-label={`Call ${contact.displayName}`}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"
                onClick={(event) => event.stopPropagation()}
              >
                <CallOutlinedIcon sx={{ fontSize: 16 }} />
              </a>
            ) : null}
          </span>
        </div>
      ))}
    </div>
  ) : (
    "—"
  );

  if (!showLabel) return body;

  return (
    <div className="text-sm">
      <div className="text-ink-muted">Contact Persons</div>
      <div className={contacts.length ? "mt-1.5" : "mt-0.5 text-ink"}>{body}</div>
    </div>
  );
}
