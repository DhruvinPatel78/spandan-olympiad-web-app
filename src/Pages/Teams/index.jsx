import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import { PageShell } from "../../Component/layout";
import {
  Button,
  ConfirmModal,
  DataTable,
  DetailModal,
  getDeleteDescription,
  PageHeader,
  PlayerSelectCard,
  SearchToolbar,
  TableActions,
  TeamMobileCard,
} from "../../Component/UI";
import { deleteTeams, listTeams } from "../../util/teamApi";
import { findPlayerIdByName } from "../../util/teamCaptain";
import { getCouncilLabel, getRegionLabel } from "../../util/locationOptions";
import toPascalCase from "../../util/toPascalCase";

const Teams = () => {
  const navigate = useNavigate();
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [viewRow, setViewRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [previewImage, setPreviewImage] = useState(null);

  const loadTeams = useCallback(async (search = "") => {
    setLoading(true);
    setError("");
    try {
      const res = await listTeams({
        q: search || undefined,
        limit: 100,
      });
      setRows(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load teams.");
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  useEffect(() => {
    if (!previewImage) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setPreviewImage(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewImage]);

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deleteTeams([deleteTarget.id]);
      setDeleteTarget(null);
      await loadTeams(q);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete team.");
      setDeleteTarget(null);
    }
  };

  const columns = [
    {
      key: "photo",
      label: "Photo",
      cardMedia: true,
      render: (row) =>
        row.photo?.url ? (
          <button
            type="button"
            onClick={() =>
              setPreviewImage({
                url: row.photo.url,
                alt: row.teamName || "Team photo",
              })
            }
            className="block cursor-zoom-in rounded-md border border-line p-0"
            aria-label="View team photo full screen"
          >
            <img
              src={row.photo.url}
              alt={row.teamName || "Team"}
              className="h-20 w-20 rounded-md object-cover md:h-24 md:w-22"
            />
          </button>
        ) : (
          <span className="inline-flex h-20 w-20 items-center justify-center rounded-md border border-line bg-surface-muted text-xs text-ink-muted md:h-16 md:w-16">
            —
          </span>
        ),
    },
    {
      key: "teamName",
      label: "Team name",
      cardTitle: true,
      render: (row) => (
        <button
          type="button"
          onClick={() => setViewRow(row)}
          className="cursor-pointer text-left font-semibold text-primary hover:underline"
        >
          {row.teamName}
        </button>
      ),
    },
    {
      key: "teamType",
      label: "Type",
      render: (row) => toPascalCase(row.teamType) || "—",
    },
    {
      key: "sport",
      label: "Sport",
      render: (row) => row.sport?.sportName || "—",
    },
    { key: "sponsor", label: "Sponsor" },
    {
      key: "region",
      label: "Region",
      render: (row) => getRegionLabel(row.region) || "—",
    },
    {
      key: "council",
      label: "Council",
      render: (row) => getCouncilLabel(row.council) || "—",
    },
    { key: "captain", label: "Captain" },
    { key: "viceCaptain", label: "Vice captain" },
    {
      key: "contact",
      label: "Contact person",
      render: (row) => (
        <div>
          <div>{row.contactPersonName}</div>
          <div className="text-xs text-ink-muted">
            {row.contactPersonNumber}
          </div>
        </div>
      ),
    },
    {
      key: "players",
      label: "Players",
      render: (row) => row.players?.length || 0,
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      render: (row) => (
        <TableActions
          onView={() => setViewRow(row)}
          onEdit={
            isAdmin ? () => navigate(`/teams/${row.id}/edit`) : undefined
          }
          onDelete={isAdmin ? () => setDeleteTarget(row) : undefined}
        />
      ),
    },
  ];

  const viewPlayers = Array.isArray(viewRow?.players)
    ? viewRow.players.filter((player) => player && typeof player === "object")
    : [];
  const viewCaptainId = findPlayerIdByName(viewPlayers, viewRow?.captain);
  const viewViceCaptainId = findPlayerIdByName(
    viewPlayers,
    viewRow?.viceCaptain,
  );

  const getViewPlayerRole = (playerId) => {
    if (viewCaptainId && String(playerId) === String(viewCaptainId)) {
      return "captain";
    }
    if (viewViceCaptainId && String(playerId) === String(viewViceCaptainId)) {
      return "viceCaptain";
    }
    return null;
  };

  const viewItems = viewRow
    ? [
        {
          label: "Team type",
          value: toPascalCase(viewRow.teamType) || "—",
        },
        { label: "Sport", value: viewRow.sport?.sportName || "—" },
        { label: "Sponsor", value: viewRow.sponsor },
        { label: "Region", value: getRegionLabel(viewRow.region) },
        { label: "Council", value: getCouncilLabel(viewRow.council) },
        { label: "Captain", value: viewRow.captain },
        { label: "Vice captain", value: viewRow.viceCaptain },
        { label: "Contact person", value: viewRow.contactPersonName },
        { label: "Contact number", value: viewRow.contactPersonNumber },
        {
          label: "Total players",
          value: String(
            Array.isArray(viewRow.players) ? viewRow.players.length : 0,
          ),
        },
      ]
    : [];

  const viewPlayersContent = (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
        Players ({viewPlayers.length})
      </p>
      {viewPlayers.length ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {viewPlayers.map((player) => (
            <PlayerSelectCard
              key={player.id}
              player={player}
              role={getViewPlayerRole(player.id)}
            />
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm text-ink-muted">No players added.</p>
      )}
    </div>
  );

  const viewPhotoContent = viewRow?.photo?.url ? (
    <button
      type="button"
      onClick={() =>
        setPreviewImage({
          url: viewRow.photo.url,
          alt: viewRow.teamName || "Team photo",
        })
      }
      className="mx-auto block cursor-zoom-in rounded-xl border border-line p-0"
      aria-label="View team photo full screen"
    >
      <img
        src={viewRow.photo.url}
        alt={viewRow.teamName || "Team photo"}
        className="h-40 w-40 rounded-xl object-cover"
      />
    </button>
  ) : (
    <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-xl border border-line bg-surface-muted text-sm text-ink-muted">
      No photo
    </div>
  );

  return (
    <PageShell>
      <PageHeader
        title="Teams"
        description={`${total} total teams`}
        actions={
          <Button
            icon={<AddIcon fontSize="small" />}
            onClick={() => navigate("/teams/new")}
          >
            Add team
          </Button>
        }
      />

      <SearchToolbar
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onApply={() => loadTeams(q)}
        onReset={() => {
          setQ("");
          loadTeams("");
        }}
      />

      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <DataTable
        columns={columns}
        rows={rows}
        emptyText={loading ? "Loading teams..." : "No teams found."}
        renderMobileCard={(row) => (
          <TeamMobileCard
            team={row}
            isAdmin={isAdmin}
            onView={() => setViewRow(row)}
            onEdit={() => navigate(`/teams/${row.id}/edit`)}
            onDelete={() => setDeleteTarget(row)}
            onPreviewPhoto={setPreviewImage}
          />
        )}
      />

      <DetailModal
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={viewRow?.teamName || "Team details"}
        items={viewItems}
        topContent={viewRow ? viewPhotoContent : null}
        bottomContent={viewRow ? viewPlayersContent : null}
        maxWidth="720px"
        fullScreenOnMobile
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete team?"
        description={getDeleteDescription(deleteTarget?.teamName)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />

      {previewImage ? (
        <div
          className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Photo preview"
          onClick={() => setPreviewImage(null)}
        >
          <button
            type="button"
            aria-label="Close photo preview"
            className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            onClick={() => setPreviewImage(null)}
          >
            <CloseIcon />
          </button>
          <img
            src={previewImage.url}
            alt={previewImage.alt || "Team photo"}
            className="max-h-[90vh] max-w-[92vw] rounded-lg object-contain shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      ) : null}
    </PageShell>
  );
};

export default Teams;
