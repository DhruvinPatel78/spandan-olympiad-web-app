import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useFormik } from "formik";
import * as Yup from "yup";
import Switch from "@mui/material/Switch";
import { PageShell } from "../../Component/layout";
import {
  Button,
  Card,
  CustomInput,
  CustomSelect,
  LoadingSpinner,
  PageHeader,
} from "../../Component/UI";
import { addEvent, getEvent, updateEvent } from "../../util/eventApi";
import { getAllSports } from "../../util/sportApi";
import { getAllTeams } from "../../util/teamApi";
import { getRegionLabel } from "../../util/locationOptions";

const emptyForm = {
  eventName: "",
  eventStartDateTime: "",
  team1: "",
  team2: "",
  eventType: "",
  sport: "",
  eventGround: "",
  isTeam1CheckedIn: false,
  isTeam2CheckedIn: false,
  eventStarted: false,
  winningTeam: "",
  eventEnd: false,
};

const eventTypeOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "mixed", label: "Mixed" },
];

const toDateTimeLocal = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const idOf = (value) => {
  if (!value) return "";
  if (typeof value === "object") return String(value.id || value._id || "");
  return String(value);
};

const SwitchField = ({ label, checked, onChange, disabled = false }) => (
  <label
    className={`inline-flex items-center gap-2 rounded-xl border border-line bg-surface-muted/50 px-3 py-2 text-sm ${
      disabled ? "text-ink-muted" : "text-ink"
    }`}
  >
    <Switch
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      disabled={disabled}
      size="small"
      color="primary"
    />
    {label}
  </label>
);

const EventForm = () => {
  const navigate = useNavigate();
  const { id: eventId } = useParams();
  const isEdit = Boolean(eventId);

  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState("");
  const [teams, setTeams] = useState([]);
  const [sports, setSports] = useState([]);

  const formik = useFormik({
    initialValues: emptyForm,
    enableReinitialize: true,
    validateOnMount: true,
    validationSchema: Yup.object({
      eventName: Yup.string().required("Required"),
      eventStartDateTime: Yup.string().required("Required"),
      team1: Yup.string().required("Required"),
      team2: Yup.string()
        .required("Required")
        .notOneOf([Yup.ref("team1")], "Team 2 must be different"),
      eventType: Yup.string()
        .oneOf(["male", "female", "mixed"], "Select Male, Female, or Mixed")
        .required("Required"),
      sport: Yup.string().required("Required"),
      eventGround: Yup.string().required("Required"),
      winningTeam: Yup.string().when("eventEnd", {
        is: true,
        then: (schema) => schema.required("Select winning team"),
        otherwise: (schema) => schema,
      }),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      const payload = {
        eventName: values.eventName.trim(),
        eventStartDateTime: new Date(values.eventStartDateTime).toISOString(),
        team1: values.team1,
        team2: values.team2,
        eventType: values.eventType,
        sport: values.sport,
        eventGround: values.eventGround,
        isTeam1CheckedIn: values.isTeam1CheckedIn,
        isTeam2CheckedIn: values.isTeam2CheckedIn,
        eventStarted: values.eventStarted,
        winningTeam: values.winningTeam || null,
        eventEnd: values.eventEnd,
      };
      try {
        if (isEdit) {
          await updateEvent(eventId, payload);
        } else {
          await addEvent(payload);
        }
        navigate("/events");
      } catch (err) {
        setError(
          err.response?.data?.message ||
            (isEdit ? "Could not update event." : "Could not save event."),
        );
      } finally {
        setSubmitting(false);
      }
    },
  });

  useEffect(() => {
    let cancelled = false;
    const loadOptions = async () => {
      try {
        const [teamsRes, sportsRes] = await Promise.all([
          getAllTeams(),
          getAllSports(),
        ]);
        if (cancelled) return;
        setTeams(Array.isArray(teamsRes) ? teamsRes : teamsRes?.data || []);
        setSports(
          Array.isArray(sportsRes) ? sportsRes : sportsRes?.data || [],
        );
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || "Could not load options.");
        }
      }
    };
    loadOptions();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isEdit) {
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const row = await getEvent(eventId);
        if (cancelled) return;
        formik.resetForm({
          values: {
            eventName: row?.eventName || "",
            eventStartDateTime: toDateTimeLocal(row?.eventStartDateTime),
            team1: idOf(row?.team1),
            team2: idOf(row?.team2),
            eventType: row?.eventType || "",
            sport: idOf(row?.sport),
            eventGround: row?.eventGround || "",
            isTeam1CheckedIn: Boolean(row?.isTeam1CheckedIn),
            isTeam2CheckedIn: Boolean(row?.isTeam2CheckedIn),
            eventStarted: Boolean(row?.eventStarted),
            winningTeam: idOf(row?.winningTeam),
            eventEnd: Boolean(row?.eventEnd),
          },
        });
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || "Could not load event.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, eventId]);

  const { eventType, sport, team1, team2 } = formik.values;

  // A team chosen on a saved event stays listed even if its type or sport
  // no longer matches, so editing does not blank the field.
  const teamOptionsFor = useMemo(() => {
    const matches = (team) =>
      String(team.teamType || "").toLowerCase() ===
        String(eventType || "").toLowerCase() &&
      String(team.sport || "") === String(sport || "");
    return (currentId, otherId) =>
      teams
        .filter((team) => {
          const id = String(team.id);
          if (otherId && id === String(otherId)) return false;
          return id === String(currentId || "") || matches(team);
        })
        .map((team) => ({
          value: String(team.id),
          label: `${team.teamName}${team.region ? ` (${getRegionLabel(team.region)})` : ""}`,
        }));
  }, [teams, eventType, sport]);

  const team1Options = useMemo(
    () => teamOptionsFor(team1, team2),
    [teamOptionsFor, team1, team2],
  );
  const team2Options = useMemo(
    () => teamOptionsFor(team2, team1),
    [teamOptionsFor, team1, team2],
  );
  const teamsLocked = !eventType || !sport;
  const noTeamsHint =
    !teamsLocked && !team1Options.length && !team2Options.length
      ? "No teams match this event type and sport."
      : undefined;

  const sportOptions = useMemo(
    () =>
      sports.map((sport) => ({
        value: String(sport.id),
        label: sport.sportName,
      })),
    [sports],
  );

  const selectedSport = useMemo(
    () =>
      sports.find(
        (sport) => String(sport.id) === String(formik.values.sport),
      ) || null,
    [sports, formik.values.sport],
  );

  const groundOptions = useMemo(
    () =>
      (selectedSport?.grounds || []).map((ground) => ({
        value: ground,
        label: ground,
      })),
    [selectedSport],
  );

  const winningTeamOptions = useMemo(() => {
    const ids = [formik.values.team1, formik.values.team2].filter(Boolean);
    return ids.map((id) => {
      const team = teams.find((row) => String(row.id) === String(id));
      return {
        value: String(id),
        label: team?.teamName || String(id),
      };
    });
  }, [formik.values.team1, formik.values.team2, teams]);

  useEffect(() => {
    if (
      formik.values.eventGround &&
      groundOptions.length &&
      !groundOptions.some((opt) => opt.value === formik.values.eventGround)
    ) {
      formik.setFieldValue("eventGround", "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formik.values.sport, groundOptions]);

  useEffect(() => {
    if (!formik.values.eventEnd && formik.values.winningTeam) {
      formik.setFieldValue("winningTeam", "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formik.values.eventEnd]);

  const goBack = () => navigate("/events");

  return (
    <PageShell>
      <PageHeader
        title={isEdit ? "Edit event" : "Add event"}
        description={
          isEdit ? "Update event record" : "Create a new event record"
        }
        onBack={goBack}
      />

      <Card>
        {loading ? (
          <LoadingSpinner label="Loading event..." />
        ) : (
          <form onSubmit={formik.handleSubmit} className="flex flex-col gap-3">
            {error ? <p className="text-sm text-red-600">{error}</p> : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <CustomInput
                label="Event name"
                name="eventName"
                value={formik.values.eventName}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={formik.touched.eventName && formik.errors.eventName}
                helperText={formik.touched.eventName && formik.errors.eventName}
                required
              />
              <CustomInput
                label="Start date & time"
                name="eventStartDateTime"
                type="datetime-local"
                value={formik.values.eventStartDateTime}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={
                  formik.touched.eventStartDateTime &&
                  formik.errors.eventStartDateTime
                }
                helperText={
                  formik.touched.eventStartDateTime &&
                  formik.errors.eventStartDateTime
                }
                required
              />
              <CustomSelect
                label="Event type"
                name="eventType"
                value={formik.values.eventType}
                onChange={(event) => {
                  formik.handleChange(event);
                  formik.setFieldValue("team1", "");
                  formik.setFieldValue("team2", "");
                  formik.setFieldValue("winningTeam", "");
                }}
                onBlur={formik.handleBlur}
                error={formik.touched.eventType && formik.errors.eventType}
                helperText={formik.touched.eventType && formik.errors.eventType}
                options={eventTypeOptions}
                required
              />
              <CustomSelect
                label="Sport"
                name="sport"
                value={formik.values.sport}
                onChange={(event) => {
                  formik.handleChange(event);
                  formik.setFieldValue("eventGround", "");
                  formik.setFieldValue("team1", "");
                  formik.setFieldValue("team2", "");
                  formik.setFieldValue("winningTeam", "");
                }}
                onBlur={formik.handleBlur}
                error={formik.touched.sport && formik.errors.sport}
                helperText={formik.touched.sport && formik.errors.sport}
                options={sportOptions}
                required
              />
              <CustomSelect
                label="Event ground"
                name="eventGround"
                value={formik.values.eventGround}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={formik.touched.eventGround && formik.errors.eventGround}
                helperText={
                  formik.touched.eventGround && formik.errors.eventGround
                }
                options={groundOptions}
                disabled={!formik.values.sport}
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <CustomSelect
                label="Team 1"
                name="team1"
                value={formik.values.team1}
                onChange={(event) => {
                  formik.handleChange(event);
                  if (formik.values.winningTeam === event.target.value) return;
                  if (
                    formik.values.winningTeam &&
                    formik.values.winningTeam !== formik.values.team2
                  ) {
                    formik.setFieldValue("winningTeam", "");
                  }
                }}
                onBlur={formik.handleBlur}
                error={formik.touched.team1 && formik.errors.team1}
                helperText={
                  (formik.touched.team1 && formik.errors.team1) || noTeamsHint
                }
                options={team1Options}
                disabled={teamsLocked}
                required
              />
              <CustomSelect
                label="Team 2"
                name="team2"
                value={formik.values.team2}
                onChange={(event) => {
                  formik.handleChange(event);
                  if (
                    formik.values.winningTeam &&
                    formik.values.winningTeam !== formik.values.team1 &&
                    formik.values.winningTeam !== event.target.value
                  ) {
                    formik.setFieldValue("winningTeam", "");
                  }
                }}
                onBlur={formik.handleBlur}
                error={formik.touched.team2 && formik.errors.team2}
                helperText={formik.touched.team2 && formik.errors.team2}
                options={team2Options}
                disabled={teamsLocked}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <SwitchField
                label="Team 1 checked in"
                checked={formik.values.isTeam1CheckedIn}
                onChange={(checked) =>
                  formik.setFieldValue("isTeam1CheckedIn", checked)
                }
              />
              <SwitchField
                label="Team 2 checked in"
                checked={formik.values.isTeam2CheckedIn}
                onChange={(checked) =>
                  formik.setFieldValue("isTeam2CheckedIn", checked)
                }
              />
              <SwitchField
                label="Event started"
                checked={formik.values.eventStarted}
                onChange={(checked) =>
                  formik.setFieldValue("eventStarted", checked)
                }
              />
              <SwitchField
                label="Event ended"
                checked={formik.values.eventEnd}
                onChange={(checked) => formik.setFieldValue("eventEnd", checked)}
              />
            </div>

            {formik.values.eventEnd ? (
              <CustomSelect
                label="Winning team"
                name="winningTeam"
                value={formik.values.winningTeam}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={formik.touched.winningTeam && formik.errors.winningTeam}
                helperText={
                  formik.touched.winningTeam && formik.errors.winningTeam
                }
                options={winningTeamOptions}
                required
              />
            ) : null}

            <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                onClick={goBack}
                disabled={formik.isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!formik.isValid}
                loading={formik.isSubmitting}
              >
                {isEdit ? "Update event" : "Save event"}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </PageShell>
  );
};

export default EventForm;
