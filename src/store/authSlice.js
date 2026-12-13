import { createSlice } from "@reduxjs/toolkit";
import { clearApiCache } from "../util/apiCache";
import {
  clearPwaActiveMark,
  shouldLogoutAfterPwaClose,
} from "../util/pwaInstall";

if (shouldLogoutAfterPwaClose()) {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  clearPwaActiveMark();
  clearApiCache();
}

const savedUser = (() => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
})();

const initialState = {
  loggedIn: Boolean(localStorage.getItem("token") && savedUser),
  user: savedUser,
  token: localStorage.getItem("token") || "",
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    login(state, action) {
      const { user, token } = action.payload;
      state.loggedIn = true;
      state.user = user;
      state.token = token;
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
    },
    setUser(state, action) {
      state.user = action.payload;
      state.loggedIn = Boolean(action.payload && state.token);
      if (action.payload) {
        localStorage.setItem("user", JSON.stringify(action.payload));
      }
    },
    logout(state) {
      state.loggedIn = false;
      state.user = null;
      state.token = "";
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      clearPwaActiveMark();
      clearApiCache();
    },
  },
});

export const { login, setUser, logout } = authSlice.actions;
export default authSlice.reducer;
