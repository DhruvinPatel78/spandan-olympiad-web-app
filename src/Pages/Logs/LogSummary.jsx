import { Link } from "react-router-dom";

export const ENTITY_PATHS = {
  user: () => "/users",
  player: () => "/players",
  team: (id) => (id ? `/teams/${id}/edit` : "/teams"),
  sport: () => "/events",
  accommodation: () => "/accommodations",
  event: (id) => (id ? `/events/${id}/edit` : "/events"),
  visitor: () => "/visitors",
  paidVisitor: () => "/paid-visitors",
  sportsConvenor: () => "/sports-convenors",
  travel: () => "/travel",
  travelLocation: () => "/travel",
  tshirt: () => "/tshirts",
};

export const formatLogTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = (n) => String(n).padStart(2, "0");
  const hours24 = date.getHours();
  const hours12 = hours24 % 12 || 12;
  const ampm = hours24 >= 12 ? "PM" : "AM";
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(hours12)}:${pad(date.getMinutes())} ${ampm}`;
};

const IdLink = ({ to, children }) => {
  if (!to) {
    return <span className="break-all font-semibold">{children}</span>;
  }
  return (
    <Link
      to={to}
      className="break-all font-semibold text-primary underline underline-offset-2"
      onClick={(event) => event.stopPropagation()}
    >
      {children}
    </Link>
  );
};

export const recordName = (log) => log?.entityLabel || log?.entityId || "—";

export const entityTypeLabel = (entityType) => {
  if (entityType === "visitor") return "Karykarta";
  if (entityType === "paidVisitor") return "Paid Karykarta";
  if (entityType === "sportsConvenor") return "Members";
  if (entityType === "travelLocation") return "Location";
  if (entityType === "tshirt") return "Tshirts";
  const text = String(entityType || "").trim();
  if (!text) return "—";
  return text.replace(/^\w/, (c) => c.toUpperCase());
};

export function ActorId({ log }) {
  const name = log?.actorName || log?.actorId;
  if (!name) return "—";
  return <IdLink to={log.actorId ? "/users" : null}>{name}</IdLink>;
}

export function EntityId({ log, children }) {
  if (!log?.entityId && !log?.entityLabel) return "—";
  const pathBuilder = ENTITY_PATHS[log.entityType];
  const to =
    typeof pathBuilder === "function" ? pathBuilder(log.entityId) : null;
  return <IdLink to={to}>{children || recordName(log)}</IdLink>;
}

export function LogSummary({ log }) {
  if (!log) return "—";
  const when = formatLogTime(log.createdAt);
  const actor = <ActorId log={log} />;
  const entity = <EntityId log={log} />;
  if (log.action === "create") {
    return (
      <>
        {actor} added new {entity}{" "}
        {log.entityType === "visitor"
          ? "karykarta"
          : log.entityType === "paidVisitor"
            ? "paid karykarta"
            : log.entityType}
        .
      </>
    );
  }
  if (log.action === "delete") {
    return (
      <>
        {actor} deleted {entity} at {when}.
      </>
    );
  }
  return (
    <>
      {actor} updated {entity} at {when}.
    </>
  );
}