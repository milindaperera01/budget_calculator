import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

const API_URL = "https://script.google.com/macros/s/AKfycbxV5L5_W0DeGZwAmLaC6kNtFLZhPVtY4iD2iKfY74LSoKJ6Kocd9llEU3wc07h5w0U3/exec";
const STORAGE_KEY = "budget-app-auth";
const BRAND = "Party Budget";

async function apiRequest(payload) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json();
  if (!data.success) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}

function App() {
  const [route, setRoute] = useState(window.location.hash || "#/");
  const [auth, setAuth] = useState(loadAuth());
  const [authForm, setAuthForm] = useState({ username: "", password: "" });
  const [registerForm, setRegisterForm] = useState({ username: "", password: "" });
  const [loginError, setLoginError] = useState("");
  const [registerError, setRegisterError] = useState("");
  const [registerMessage, setRegisterMessage] = useState("");
  const [loadingLogin, setLoadingLogin] = useState(false);
  const [loadingRegister, setLoadingRegister] = useState(false);
  const [parties, setParties] = useState([]);
  const [partiesLoading, setPartiesLoading] = useState(false);
  const [partiesError, setPartiesError] = useState("");
  const [joiningPartyId, setJoiningPartyId] = useState("");
  const [createPartyName, setCreatePartyName] = useState("");
  const [createPartyLoading, setCreatePartyLoading] = useState(false);
  const [createPartyMessage, setCreatePartyMessage] = useState("");

  useEffect(() => {
    function syncRoute() {
      setRoute(window.location.hash || "#/");
    }

    window.addEventListener("hashchange", syncRoute);
    syncRoute();
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);

  useEffect(() => {
    if (!auth && route !== "#/") {
      navigate("#/");
    }
  }, [auth, route]);

  useEffect(() => {
    if (route === "#/home" && auth) {
      loadParties();
    }
  }, [route, auth]);

  async function handleRegister(event) {
    event.preventDefault();
    setLoadingRegister(true);
    setRegisterError("");
    setRegisterMessage("");

    try {
      const data = await apiRequest({
        action: "registerUser",
        username: registerForm.username,
        password: registerForm.password
      });

      setRegisterMessage(data.message || "Registration completed.");
      setRegisterForm({ username: "", password: "" });
      setAuthForm({
        username: registerForm.username,
        password: registerForm.password
      });
    } catch (error) {
      setRegisterError(error.message);
    } finally {
      setLoadingRegister(false);
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    setLoadingLogin(true);
    setLoginError("");

    try {
      const loginData = await apiRequest({
        action: "loginUser",
        username: authForm.username,
        password: authForm.password
      });

      const nextAuth = {
        username: authForm.username,
        password: authForm.password,
        user_id: loginData.user_id
      };
      saveAuth(nextAuth);
      setAuth(nextAuth);
      navigate("#/home");
    } catch (error) {
      setLoginError(error.message);
    } finally {
      setLoadingLogin(false);
    }
  }

  async function loadParties() {
    if (!auth) {
      return;
    }

    setPartiesLoading(true);
    setPartiesError("");

    try {
      const data = await apiRequest({
        action: "listParties",
        username: auth.username,
        password: auth.password
      });

      setParties(Array.isArray(data.parties) ? data.parties : []);
    } catch (error) {
      setPartiesError(error.message);
    } finally {
      setPartiesLoading(false);
    }
  }

  async function handlePartyClick(party) {
    if (!auth) {
      return;
    }

    if (party.is_member) {
      navigate(`#/party/${party.party_id}`);
      return;
    }

    const confirmed = window.confirm(`Join "${party.party_name}"?`);
    if (!confirmed) {
      return;
    }

    setJoiningPartyId(party.party_id);

    try {
      await apiRequest({
        action: "joinParty",
        username: auth.username,
        password: auth.password,
        party_id: party.party_id
      });

      await loadParties();
    } catch (error) {
      window.alert(error.message);
    } finally {
      setJoiningPartyId("");
    }
  }

  async function handleCreateParty(event) {
    event.preventDefault();
    if (!auth) {
      return;
    }

    setCreatePartyLoading(true);
    setCreatePartyMessage("");
    setPartiesError("");

    try {
      await apiRequest({
        action: "createParty",
        username: auth.username,
        password: auth.password,
        party_name: createPartyName
      });

      setCreatePartyName("");
      setCreatePartyMessage("Party created successfully.");
      await loadParties();
    } catch (error) {
      setPartiesError(error.message);
    } finally {
      setCreatePartyLoading(false);
    }
  }

  function logout() {
    clearAuth();
    setAuth(null);
    setParties([]);
    navigate("#/");
  }

  if (!auth || route === "#/") {
    return React.createElement(LandingPage, {
      authForm,
      registerForm,
      loginError,
      registerError,
      registerMessage,
      loadingLogin,
      loadingRegister,
      onAuthChange: setAuthForm,
      onRegisterChange: setRegisterForm,
      onLogin: handleLogin,
      onRegister: handleRegister
    });
  }

  if (route.startsWith("#/party/")) {
    if (route.endsWith("/items")) {
      const itemsPartyId = route.replace("#/party/", "").replace("/items", "");
      return React.createElement(ItemsPage, {
        auth,
        partyId: itemsPartyId,
        onBack: () => navigate(`#/party/${itemsPartyId}`),
        onLogout: logout
      });
    }

    return React.createElement(PartyPage, {
      auth,
      partyId: route.replace("#/party/", ""),
      onBack: () => navigate("#/home"),
      onLogout: logout
    });
  }

  return React.createElement(HomePage, {
    auth,
    parties,
    partiesLoading,
    partiesError,
    joiningPartyId,
    createPartyName,
    createPartyLoading,
    createPartyMessage,
    onLogout: logout,
    onRefresh: loadParties,
    onPartyClick: handlePartyClick,
    onCreateParty: handleCreateParty,
    onCreatePartyNameChange: setCreatePartyName
  });
}

function LandingPage(props) {
  return React.createElement(
    "main",
    { className: "landing-shell" },
    React.createElement(
      "section",
      { className: "landing-hero" },
      React.createElement("p", { className: "eyebrow" }, BRAND),
      React.createElement("h1", null, "Shared budget tracking for your party"),
    ),
    React.createElement(
      "section",
      { className: "auth-layout" },
      React.createElement(AuthCard, {
        title: "Login",
        form: props.authForm,
        loading: props.loadingLogin,
        error: props.loginError,
        buttonLabel: "Login",
        onChange: props.onAuthChange,
        onSubmit: props.onLogin
      }),
      React.createElement(AuthCard, {
        title: "Register",
        form: props.registerForm,
        loading: props.loadingRegister,
        error: props.registerError,
        message: props.registerMessage,
        buttonLabel: "Register",
        onChange: props.onRegisterChange,
        onSubmit: props.onRegister
      })
    )
  );
}

function AuthCard({ title, subtitle, form, loading, error, message, buttonLabel, onChange, onSubmit }) {
  return React.createElement(
    "form",
    { className: "panel auth-card", onSubmit },
    React.createElement("h2", null, title),
    React.createElement("p", { className: "card-copy" }, subtitle),
    React.createElement(
      "label",
      { className: "field" },
      React.createElement("span", null, "Username"),
      React.createElement("input", {
        value: form.username,
        onChange: (event) => onChange({ ...form, username: event.target.value }),
        required: true,
        placeholder: "username"
      })
    ),
    React.createElement(
      "label",
      { className: "field" },
      React.createElement("span", null, "Password"),
      React.createElement("input", {
        type: "password",
        value: form.password,
        onChange: (event) => onChange({ ...form, password: event.target.value }),
        required: true,
        placeholder: "Your password"
      })
    ),
    error ? React.createElement("p", { className: "status error" }, error) : null,
    message ? React.createElement("p", { className: "status ok" }, message) : null,
    React.createElement("button", { type: "submit", disabled: loading }, loading ? "Working..." : buttonLabel)
  );
}

function HomePage({
  auth,
  parties,
  partiesLoading,
  partiesError,
  joiningPartyId,
  createPartyName,
  createPartyLoading,
  createPartyMessage,
  onLogout,
  onRefresh,
  onPartyClick,
  onCreateParty,
  onCreatePartyNameChange
}) {
  return React.createElement(
    "div",
    { className: "app-shell" },
    React.createElement(Navbar, {
      title: BRAND,
      subtitle: auth.username,
      actions: [
        React.createElement("button", { key: "refresh", className: "nav-button secondary", onClick: onRefresh }, "Refresh"),
        React.createElement("button", { key: "logout", className: "nav-button", onClick: onLogout }, "Logout")
      ]
    }),
    React.createElement(
      "main",
      { className: "page-content" },
      React.createElement(
        "section",
        { className: "page-header" },
        React.createElement("p", { className: "eyebrow" }, "Home"),
        React.createElement("h1", null, "Your parties")
      ),
      React.createElement(
        "section",
        { className: "panel create-party-panel" },
        React.createElement("h2", null, "Create a new party"),
        createPartyMessage ? React.createElement("p", { className: "status ok" }, createPartyMessage) : null,
        React.createElement(
          "form",
          { className: "create-party-form", onSubmit: onCreateParty },
          React.createElement(
            "label",
            { className: "field create-party-field" },
            React.createElement("span", null, "Party name"),
            React.createElement("input", {
              value: createPartyName,
              onChange: (event) => onCreatePartyNameChange(event.target.value),
              required: true,
              placeholder: "Trip Budget"
            })
          ),
          React.createElement(
            "button",
            { type: "submit", className: "create-party-button", disabled: createPartyLoading },
            createPartyLoading ? "Creating..." : "Create party"
          )
        )
      ),
      partiesError ? React.createElement("p", { className: "status error" }, partiesError) : null,
      partiesLoading
        ? React.createElement("p", { className: "muted" }, "Loading parties...")
        : React.createElement(
            "section",
            { className: "party-grid" },
            ...parties.map((party) =>
              React.createElement(
                "button",
                {
                  key: party.party_id,
                  className: party.is_member ? "party-card member" : "party-card non-member",
                  onClick: () => onPartyClick(party),
                  disabled: joiningPartyId === party.party_id
                },
                React.createElement("p", { className: "party-state" }, party.is_member ? "Member" : "Available"),
                React.createElement("h2", null, party.party_name),
                React.createElement(
                  "p",
                  { className: "party-meta" },
                  joiningPartyId === party.party_id
                    ? "Joining..."
                    : party.is_member
                      ? "Open party"
                      : "Tap to join"
                )
              )
            ),
            parties.length === 0
              ? React.createElement(
                  "article",
                  { className: "panel empty-state" },
                  React.createElement("h2", null, "No parties found"),
                )
              : null
          )
    )
  );
}

function PartyPage({ auth, partyId, onBack, onLogout }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [donationAmount, setDonationAmount] = useState("");
  const [donationLoading, setDonationLoading] = useState(false);
  const [donationMessage, setDonationMessage] = useState("");
  const [itemForm, setItemForm] = useState({ item_name: "", price: "", note: "" });
  const [itemLoading, setItemLoading] = useState(false);
  const [itemMessage, setItemMessage] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadSummary() {
      setLoading(true);
      setError("");

      try {
        const data = await apiRequest({
          action: "getPartySummary",
          username: auth.username,
          password: auth.password,
          party_id: partyId
        });

        if (!cancelled) {
          setSummary(data);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadSummary();
    return () => {
      cancelled = true;
    };
  }, [auth.password, auth.username, partyId]);

  async function refreshSummary() {
    const data = await apiRequest({
      action: "getPartySummary",
      username: auth.username,
      password: auth.password,
      party_id: partyId
    });
    setSummary(data);
  }

  async function handleDonate(event) {
    event.preventDefault();
    setDonationLoading(true);
    setDonationMessage("");
    setError("");

    try {
      await apiRequest({
        action: "addTransaction",
        username: auth.username,
        password: auth.password,
        party_id: partyId,
        amount: donationAmount
      });

      setDonationAmount("");
      setDonationMessage("added successfully.");
      await refreshSummary();
    } catch (donationError) {
      setError(donationError.message);
    } finally {
      setDonationLoading(false);
    }
  }

  async function handleAddItem(event) {
    event.preventDefault();
    setItemLoading(true);
    setItemMessage("");
    setError("");

    try {
      await apiRequest({
        action: "addItem",
        username: auth.username,
        password: auth.password,
        party_id: partyId,
        item_name: itemForm.item_name,
        price: itemForm.price,
        note: itemForm.note
      });

      setItemForm({ item_name: "", price: "", note: "" });
      setItemMessage("Item added successfully.");
      await refreshSummary();
    } catch (itemError) {
      setError(itemError.message);
    } finally {
      setItemLoading(false);
    }
  }

  async function handleDeleteParty() {
    const confirmed = window.confirm("Delete this party and all its members, items, and transactions?");
    if (!confirmed) {
      return;
    }

    setDeleteLoading(true);
    setError("");

    try {
      await apiRequest({
        action: "deleteParty",
        username: auth.username,
        password: auth.password,
        party_id: partyId
      });
      navigate("#/home");
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeleteLoading(false);
    }
  }

  return React.createElement(
    "div",
    { className: "app-shell" },
    React.createElement(Navbar, {
      title: BRAND,
      subtitle: auth.username,
      actions: [
        React.createElement("button", { key: "items", className: "nav-button secondary", onClick: () => navigate(`#/party/${partyId}/items`) }, "Items"),
        React.createElement("button", { key: "back", className: "nav-button secondary", onClick: onBack }, "Back"),
        React.createElement("button", { key: "logout", className: "nav-button", onClick: onLogout }, "Logout")
      ]
    }),
    React.createElement(
      "main",
      { className: "page-content" },
      React.createElement(
        "section",
        { className: "page-header" },
        React.createElement("p", { className: "eyebrow" }, "Party"),
        React.createElement("h1", null, summary ? summary.party_name : `Party ${partyId}`),
      ),
      error ? React.createElement("p", { className: "status error" }, error) : null,
      loading
        ? React.createElement("p", { className: "muted" }, "Loading party summary...")
        : summary
          ? React.createElement(
              React.Fragment,
              null,
              React.createElement(
                "section",
                { className: "summary-grid" },
                React.createElement(SummaryCard, {
                  label: "Total budget",
                  value: formatCurrency(summary.total_budget),
                }),
                React.createElement(SummaryCard, {
                  label: "Already spent",
                  value: formatCurrency(summary.total_spent),
                }),
                React.createElement(SummaryCard, {
                  label: "Budget left",
                  value: formatCurrency(summary.budget_left),
                }),
                React.createElement(SummaryCard, {
                  label: "You have given",
                  value: formatCurrency(summary.user_contribution),
                }),
                React.createElement(SummaryCard, {
                  label: "Settlement",
                  value: summary.settlement_text,
                  tone: summary.settlement_value > 0 ? "warning" : summary.settlement_value < 0 ? "success" : "neutral"
                })
              ),
              React.createElement(
                "section",
                { className: "panel donate-panel" },
                React.createElement("h2", null, "Add money to this party"),
                donationMessage ? React.createElement("p", { className: "status ok" }, donationMessage) : null,
                React.createElement(
                  "form",
                  { className: "donate-form", onSubmit: handleDonate },
                  React.createElement(
                    "label",
                    { className: "field donate-field" },
                    React.createElement("span", null, "Amount"),
                    React.createElement("input", {
                      type: "number",
                      step: "0.01",
                      min: "0.01",
                      value: donationAmount,
                      onChange: (event) => setDonationAmount(event.target.value),
                      required: true,
                    })
                  ),
                  React.createElement(
                    "button",
                    { type: "submit", className: "donate-button", disabled: donationLoading },
                    donationLoading ? "Adding..." : "Donate"
                  )
                )
              ),
              React.createElement(
                "section",
                { className: "panel donate-panel" },
                React.createElement("h2", null, "Add item to this party"),
                React.createElement("p", { className: "card-copy" }, "Record a purchased item with its price and an optional note."),
                itemMessage ? React.createElement("p", { className: "status ok" }, itemMessage) : null,
                React.createElement(
                  "form",
                  { className: "item-form", onSubmit: handleAddItem },
                  React.createElement(
                    "label",
                    { className: "field" },
                    React.createElement("span", null, "Item name"),
                    React.createElement("input", {
                      value: itemForm.item_name,
                      onChange: (event) => setItemForm({ ...itemForm, item_name: event.target.value }),
                      required: true,
                      placeholder: "Rice"
                    })
                  ),
                  React.createElement(
                    "label",
                    { className: "field" },
                    React.createElement("span", null, "Price"),
                    React.createElement("input", {
                      type: "number",
                      step: "0.01",
                      min: "0.01",
                      value: itemForm.price,
                      onChange: (event) => setItemForm({ ...itemForm, price: event.target.value }),
                      required: true,
                      placeholder: "1200"
                    })
                  ),
                  React.createElement(
                    "label",
                    { className: "field item-form-wide" },
                    React.createElement("span", null, "Note"),
                    React.createElement("input", {
                      value: itemForm.note,
                      onChange: (event) => setItemForm({ ...itemForm, note: event.target.value }),
                      placeholder: "Optional note"
                    })
                  ),
                  React.createElement(
                    "button",
                    { type: "submit", className: "item-submit", disabled: itemLoading },
                    itemLoading ? "Adding..." : "Add item"
                  )
                )
              ),
              summary.owner_user_id && String(summary.owner_user_id) === String(auth.user_id)
                ? React.createElement(
                    "section",
                    { className: "panel danger-panel" },
                    React.createElement("h2", null, "Delete this party"),
                    React.createElement("p", { className: "card-copy" }, "This removes the party and all related members, items, and transactions. This action cannot be undone."),
                    React.createElement(
                      "button",
                      { type: "button", className: "danger-button", onClick: handleDeleteParty, disabled: deleteLoading },
                      deleteLoading ? "Deleting..." : "Delete party"
                    )
                  )
                : null
            )
          : null
    )
  );
}

function ItemsPage({ auth, partyId, onBack, onLogout }) {
  const [items, setItems] = useState([]);
  const [partyName, setPartyName] = useState(`Party ${partyId}`);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadItems() {
      setLoading(true);
      setError("");

      try {
        const data = await apiRequest({
          action: "getPartyItems",
          username: auth.username,
          password: auth.password,
          party_id: partyId
        });

        if (!cancelled) {
          setItems(Array.isArray(data.items) ? data.items : []);
          setPartyName(data.party_name || `Party ${partyId}`);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadItems();
    return () => {
      cancelled = true;
    };
  }, [auth.password, auth.username, partyId]);

  return React.createElement(
    "div",
    { className: "app-shell" },
    React.createElement(Navbar, {
      title: BRAND,
      subtitle: auth.username,
      actions: [
        React.createElement("button", { key: "back", className: "nav-button secondary", onClick: onBack }, "Back"),
        React.createElement("button", { key: "logout", className: "nav-button", onClick: onLogout }, "Logout")
      ]
    }),
    React.createElement(
      "main",
      { className: "page-content" },
      React.createElement(
        "section",
        { className: "page-header" },
        React.createElement("p", { className: "eyebrow" }, "Items"),
        React.createElement("h1", null, partyName),
        React.createElement("p", { className: "hero-copy" }, "All purchased items in this party, including price, note, and purchaser.")
      ),
      error ? React.createElement("p", { className: "status error" }, error) : null,
      loading
        ? React.createElement("p", { className: "muted" }, "Loading items...")
        : React.createElement(
            "section",
            { className: "items-list" },
            ...items.map((item) =>
              React.createElement(
                "article",
                { key: item.item_id, className: "panel item-card" },
                React.createElement(
                  "div",
                  { className: "item-row" },
                  React.createElement("h2", null, item.item_name),
                  React.createElement("p", { className: "item-price" }, formatCurrency(item.price))
                ),
                React.createElement("p", { className: "item-meta" }, `Purchased by ${item.username}`),
                React.createElement("p", { className: "item-meta" }, item.note || "No note")
              )
            ),
            items.length === 0
              ? React.createElement(
                  "article",
                  { className: "panel empty-state" },
                  React.createElement("h2", null, "No items yet"),
                  React.createElement("p", null, "Items added to this party will appear here.")
                )
              : null
          )
    )
  );
}

function SummaryCard({ label, value, note, tone }) {
  return React.createElement(
    "article",
    { className: `panel summary-card ${tone || "neutral"}` },
    React.createElement("p", { className: "summary-label" }, label),
    React.createElement("h2", { className: "summary-value" }, value),
    React.createElement("p", { className: "summary-note" }, note)
  );
}

function Navbar({ title, subtitle, actions }) {
  return React.createElement(
    "header",
    { className: "navbar" },
    React.createElement(
      "div",
      null,
      React.createElement("p", { className: "eyebrow" }, title),
      React.createElement("h2", { className: "nav-title" }, subtitle)
    ),
    React.createElement("div", { className: "nav-actions" }, ...actions)
  );
}

function navigate(hash) {
  window.location.hash = hash;
}

function loadAuth() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_error) {
    return null;
  }
}

function saveAuth(auth) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
}

function clearAuth() {
  window.localStorage.removeItem(STORAGE_KEY);
}

function formatCurrency(value) {
  const amount = Number(value || 0);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2
  }).format(amount);
}

createRoot(document.getElementById("root")).render(React.createElement(App));
