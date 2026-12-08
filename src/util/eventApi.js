import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustEventCaches = () =>
  invalidateCache(
    "event:list",
    "event:info",
    "dashboard:summary",
    "logs:list",
  );

export const listEvents = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listEvents.cacheScope,
    query,
    async () => {
      const response = await axios.get("/event/list", { params: query });
      return response.data;
    },
    signal,
  );
};
listEvents.cacheScope = "event:list";

export const getEvent = async (id) =>
  cachedGet("event:info", { id }, async () => {
    const response = await axios.get(`/event/getInfo/${id}`);
    return response.data;
  });

export const addEvent = async (payload) => {
  bustEventCaches();
  const response = await axios.post("/event/add", payload);
  return response.data;
};

export const updateEvent = async (id, payload) => {
  bustEventCaches();
  const response = await axios.patch(`/event/update/${id}`, payload);
  return response.data;
};

export const checkInEventTeams = async (id, payload) => {
  bustEventCaches();
  const response = await axios.patch(`/event/check-in/${id}`, payload);
  return response.data;
};

export const startEvent = async (id) => {
  bustEventCaches();
  const response = await axios.patch(`/event/start/${id}`);
  return response.data;
};

export const endEvent = async (id, winningTeam) => {
  bustEventCaches();
  const response = await axios.patch(`/event/end/${id}`, { winningTeam });
  return response.data;
};

export const deleteEvents = async (ids) => {
  bustEventCaches();
  const response = await axios.delete("/event/delete", { data: { ids } });
  return response.data;
};
