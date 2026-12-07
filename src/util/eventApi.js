import axios from "./useAxios";

export const listEvents = async (params = {}) => {
  const response = await axios.get("/event/list", { params });
  return response.data;
};

export const getEvent = async (id) => {
  const response = await axios.get(`/event/getInfo/${id}`);
  return response.data;
};

export const addEvent = async (payload) => {
  const response = await axios.post("/event/add", payload);
  return response.data;
};

export const updateEvent = async (id, payload) => {
  const response = await axios.patch(`/event/update/${id}`, payload);
  return response.data;
};

export const checkInEventTeams = async (id, payload) => {
  const response = await axios.patch(`/event/check-in/${id}`, payload);
  return response.data;
};

export const startEvent = async (id) => {
  const response = await axios.patch(`/event/start/${id}`);
  return response.data;
};

export const endEvent = async (id, winningTeam, extra = {}) => {
  const response = await axios.patch(`/event/end/${id}`, {
    winningTeam,
    ...extra,
  });
  return response.data;
};

export const cricketToss = async (id, { tossWinner, electedTo }) => {
  const response = await axios.patch(`/event/cricket/toss/${id}`, {
    tossWinner,
    electedTo,
  });
  return response.data;
};

export const cricketOpenInnings = async (id) => {
  const response = await axios.patch(`/event/cricket/open-innings/${id}`);
  return response.data;
};

export const cricketSetPlayers = async (id, payload) => {
  const response = await axios.patch(`/event/cricket/players/${id}`, payload);
  return response.data;
};

export const cricketRecordBall = async (id, payload) => {
  const response = await axios.post(`/event/cricket/ball/${id}`, payload);
  return response.data;
};

export const cricketUndoBall = async (id) => {
  const response = await axios.post(`/event/cricket/undo-ball/${id}`);
  return response.data;
};

export const cricketEndInnings = async (id) => {
  const response = await axios.patch(`/event/cricket/end-innings/${id}`);
  return response.data;
};

export const updateEventScore = async (
  id,
  { team1Score, team2Score, setIndex },
) => {
  const response = await axios.patch(`/event/score/${id}`, {
    team1Score,
    team2Score,
    ...(setIndex === undefined || setIndex === null ? {} : { setIndex }),
  });
  return response.data;
};

export const ensureEventSets = async (id) => {
  const response = await axios.patch(`/event/sets/ensure/${id}`);
  return response.data;
};

export const startEventSet = async (id, setIndex) => {
  const response = await axios.patch(`/event/set/start/${id}`, { setIndex });
  return response.data;
};

export const endEventSet = async (id, setIndex, winningTeam) => {
  const response = await axios.patch(`/event/set/end/${id}`, {
    setIndex,
    winningTeam,
  });
  return response.data;
};

export const resetEventSets = async (id) => {
  const response = await axios.patch(`/event/sets/reset/${id}`);
  return response.data;
};

export const deleteEvents = async (ids) => {
  const response = await axios.delete("/event/delete", { data: { ids } });
  return response.data;
};
