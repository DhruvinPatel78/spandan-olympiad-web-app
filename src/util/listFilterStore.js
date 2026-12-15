const MODULE_ROUTE_PATTERNS = {
  teams: /^\/teams(?:\/(?:new|[^/]+\/edit))?\/?$/,
  events: /^\/events(?:\/(?:new|[^/]+\/edit))?\/?$/,
  logs: /^\/logs(?:\/[^/]+)?\/?$/,
};

const filterStateMap = new Map();

export const getListFilterState = (moduleKey) =>
  filterStateMap.get(moduleKey) || null;

export const patchListFilterState = (moduleKey, patch) => {
  const previous = filterStateMap.get(moduleKey) || {};
  filterStateMap.set(moduleKey, { ...previous, ...patch });
};

export const clearListFilterState = (moduleKey) => {
  filterStateMap.delete(moduleKey);
};

export const pruneListFilterStates = (pathname = "") => {
  for (const [moduleKey, pattern] of Object.entries(MODULE_ROUTE_PATTERNS)) {
    if (!pattern.test(pathname)) {
      filterStateMap.delete(moduleKey);
    }
  }
};
