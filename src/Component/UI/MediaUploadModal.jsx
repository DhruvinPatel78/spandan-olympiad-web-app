import { useEffect, useState } from "react";
import AppModal from "./AppModal";
import Button from "./Button";
import { REGION_OPTIONS, getRegionLabel } from "../../util/locationOptions";
import {
  generateRegionMediaLinks,
  listRegionMediaLinks,
  regionMediaUrl,
  setRegionMediaLinkActive,
} from "../../util/regionMediaApi";

const linksFromResponse = (rows = []) => {
  const next = {};
  rows.forEach((item) => {
    if (item?.region && item?.token) next[item.region] = item.token;
  });
  return next;
};

const activeFromResponse = (rows = []) => {
  const next = {};
  rows.forEach((item) => {
    if (item?.region) next[item.region] = item.active !== false;
  });
  return next;
};

const photoCountLabel = (count) =>
  `${Number(count?.uploaded) || 0}/${Number(count?.total) || 0}`;

function UploadStatus({ token, active }) {
  if (!token) return <span className="text-ink-muted">—</span>;
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        active ? "bg-green-50 text-green-700" : "bg-red-50 text-error"
      }`}
    >
      {active ? "Upload on" : "View only"}
    </span>
  );
}

export default function MediaUploadModal({ open, onClose }) {
  const [links, setLinks] = useState({});
  const [active, setActive] = useState({});
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [togglingRegion, setTogglingRegion] = useState("");
  const [copiedRegion, setCopiedRegion] = useState("");
  const [error, setError] = useState("");

  const applyResponse = (res) => {
    setLinks(linksFromResponse(res?.data));
    setActive(activeFromResponse(res?.data));
    setCounts(res?.counts && typeof res.counts === "object" ? res.counts : {});
  };

  const handleToggle = async (region) => {
    if (!links[region] || togglingRegion) return;
    setTogglingRegion(region);
    setError("");
    try {
      applyResponse(await setRegionMediaLinkActive(region, !active[region]));
    } catch (err) {
      setError(err.response?.data?.message || "Could not update the link.");
    } finally {
      setTogglingRegion("");
    }
  };

  const toggleButton = (region, extra = {}) => (
    <Button
      variant={active[region] ? "danger" : "primary"}
      disabled={!links[region] || Boolean(togglingRegion)}
      loading={togglingRegion === region}
      onClick={() => handleToggle(region)}
      {...extra}
    >
      {active[region] ? "Disable" : "Enable"}
    </Button>
  );

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setLoading(true);
    setError("");
    setCopiedRegion("");
    listRegionMediaLinks()
      .then((res) => {
        if (cancelled) return;
        applyResponse(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || "Could not load media links.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError("");
    try {
      const res = await generateRegionMediaLinks();
      applyResponse(res);
    } catch (err) {
      setError(err.response?.data?.message || "Could not generate the links.");
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (region) => {
    const token = links[region];
    if (!token) return;
    try {
      await navigator.clipboard.writeText(regionMediaUrl(token));
      setCopiedRegion(region);
    } catch {
      setError("Could not copy the link.");
    }
  };

  const handleShare = async (region) => {
    const token = links[region];
    if (!token) return;
    const label = getRegionLabel(region);
    const url = regionMediaUrl(token);
    if (typeof navigator.share !== "function") {
      setError("Sharing is not available on this device.");
      return;
    }
    try {
      setError("");
      await navigator.share({
        text: `${label}\n${url}`,
      });
    } catch (err) {
      if (err?.name === "AbortError") return;
      setError("Could not share the link.");
    }
  };

  return (
    <AppModal open={open} onClose={onClose} fullScreen>
      <div className="flex min-h-0 flex-1 flex-col p-4 md:p-6">
        <div className="mb-4 flex flex-col gap-3 border-b border-line pb-4 md:flex-row md:items-start md:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-primary">Media Upload</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Create a public link for each region so players can upload photos.
              Disable a link to make it view only.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              loading={generating}
              disabled={loading || generating}
              onClick={handleGenerate}
            >
              Generate
            </Button>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
        {error ? <p className="mb-3 text-sm text-error">{error}</p> : null}
        <div className="min-h-0 flex-1 overflow-auto">
          <div className="grid gap-3 md:hidden">
            {REGION_OPTIONS.map((region) => {
              const token = links[region.value];
              return (
                <div
                  key={region.value}
                  className="rounded-xl border border-line bg-white p-4 shadow-card"
                >
                  <p className="font-semibold text-primary">
                    {getRegionLabel(region.value)}
                  </p>
                  <p className="mt-2 text-sm text-ink">
                    <span className="text-ink-muted">Photos </span>
                    {loading ? "Loading..." : photoCountLabel(counts[region.value])}
                  </p>
                  <div className="mt-2">
                    <UploadStatus token={token} active={active[region.value]} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button
                      variant="secondary"
                      fullWidth
                      disabled={!token}
                      onClick={() => handleCopy(region.value)}
                    >
                      {copiedRegion === region.value ? "Copied" : "Copy"}
                    </Button>
                    <Button
                      variant="secondary"
                      fullWidth
                      disabled={!token}
                      onClick={() => handleShare(region.value)}
                    >
                      Share
                    </Button>
                    {toggleButton(region.value, {
                      fullWidth: true,
                      className: "col-span-2",
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="hidden overflow-auto rounded-xl border border-line md:block">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="sticky top-0 bg-surface-muted text-ink-muted">
                <tr>
                  <th className="px-3 py-3 font-semibold">Region</th>
                  <th className="w-[7.5rem] min-w-[7.5rem] px-3 py-3 text-center font-semibold">Photos</th>
                  <th className="px-3 py-3 font-semibold">Link</th>
                  <th className="px-3 py-3 text-center font-semibold">Upload</th>
                  <th className="px-3 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {REGION_OPTIONS.map((region) => {
                  const token = links[region.value];
                  const url = token ? regionMediaUrl(token) : "";
                  return (
                    <tr key={region.value} className="border-t border-line">
                      <td className="px-3 py-3 font-medium text-ink">
                        {getRegionLabel(region.value)}
                      </td>
                      <td className="w-[7.5rem] min-w-[7.5rem] whitespace-nowrap px-3 py-3 text-center text-ink">
                        {loading ? "Loading..." : photoCountLabel(counts[region.value])}
                      </td>
                      <td className="max-w-[420px] break-all px-3 py-3 text-ink-muted">
                        {loading ? "Loading..." : url || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-center">
                        {loading ? "Loading..." : (
                          <UploadStatus token={token} active={active[region.value]} />
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex gap-2">
                          <Button
                            variant="secondary"
                            disabled={!token}
                            onClick={() => handleCopy(region.value)}
                          >
                            {copiedRegion === region.value ? "Copied" : "Copy"}
                          </Button>
                          {toggleButton(region.value, {
                            className: "min-w-[6rem]",
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppModal>
  );
}
