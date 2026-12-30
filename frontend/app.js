
"use strict";

const config = window.API_CONFIG;

const state = {
  user: "",
  primaryAvailable: true,
  secondaryAvailable: false,
  activeRegion: "Asia Pacific (Sydney)",
  failoverCount: 0,
  responseTime: null,
  records: [],
  activity: [],
  lastHealthCheck: null
};

const $ = (id) => document.getElementById(id);

const titles = {
  dashboard: "Overview",
  regions: "Regional Overview",
  endpoints: "API Endpoints",
  health: "API Health Check",
  failover: "Failover Management",
  database: "Database Overview",
  records: "API Records",
  monitoring: "Monitoring & Logs",
  settings: "Settings"
};

let toastTimer;

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

function timeNow() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function dateNow() {
  return new Date().toLocaleString();
}

function addActivity(title, description) {
  state.activity.unshift({
    title,
    description,
    time: timeNow()
  });

  state.activity = state.activity.slice(0, 100);
  renderActivity();
}

function navigate(screenName) {
  const screen = $(screenName);
  if (!screen) return;

  document.querySelectorAll(".screen").forEach((item) => {
    item.classList.remove("active");
  });

  screen.classList.add("active");

  document.querySelectorAll(".nav-link").forEach((button) => {
    button.classList.toggle(
      "active",
      button.dataset.screen === screenName
    );
  });

  if ($("pageTitle")) {
    $("pageTitle").textContent = titles[screenName] || "Overview";
  }

  if (screenName === "records") renderRecords();
  if (screenName === "monitoring") renderActivity();
}

function getAvailableRegion() {
  if (state.primaryAvailable) {
    return { name: "Asia Pacific (Sydney)", id: config.primaryRegion };
  }
  if (config.secondaryUrl && state.secondaryAvailable) {
    return { name: "Secondary Region", id: config.secondaryRegion };
  }
  return null;
}

function updateActiveRegion() {
  const available = getAvailableRegion();

  state.activeRegion = available
    ? available.name
    : "Unavailable";

  renderDashboard();
  renderRegionStatuses();
}

function renderRegionStatuses() {
  const primaryText = state.primaryAvailable
    ? "Online"
    : "Offline";

  const secondaryText = config.secondaryUrl
    ? (state.secondaryAvailable ? "Online" : "Offline")
    : "Not Deployed";

  const primaryIds = [
    "primaryStatus",
    "regionPrimaryStatus",
    "endpointPrimaryStatus"
  ];

  const secondaryIds = [
    "secondaryStatus",
    "regionSecondaryStatus",
    "endpointSecondaryStatus"
  ];

  primaryIds.forEach((id) => {
    const element = $(id);
    if (!element) return;

    element.textContent = primaryText;
    element.classList.toggle("offline", !state.primaryAvailable);
    element.classList.toggle("online", state.primaryAvailable);
  });

  secondaryIds.forEach((id) => {
    const element = $(id);
    if (!element) return;

    element.textContent = secondaryText;
    element.classList.toggle("offline", !state.secondaryAvailable);
    element.classList.toggle("online", state.secondaryAvailable);
  });

  if ($("failoverPrimaryState")) {
    $("failoverPrimaryState").textContent = primaryText;
  }

  if ($("failoverSecondaryState")) {
    $("failoverSecondaryState").textContent = secondaryText;
  }

  if ($("failoverActiveRegion")) {
    $("failoverActiveRegion").textContent = state.activeRegion;
  }

  if ($("failoverTotal")) {
    $("failoverTotal").textContent = state.failoverCount;
  }

  const failureButton = $("simulateFailureBtn");

  if (failureButton) {
    if (!state.primaryAvailable) {
      failureButton.textContent = "Primary Region Offline";
      failureButton.disabled = true;
    } else {
      failureButton.textContent = "Simulate Primary Failure";
      failureButton.disabled = false;
    }

    failureButton.style.opacity =
      failureButton.disabled ? ".6" : "1";
  }

  if ($("primaryEndpointDisplay")) {
    $("primaryEndpointDisplay").textContent =
      config.primaryUrl || "Not configured";
  }

  if ($("secondaryEndpointDisplay")) {
    $("secondaryEndpointDisplay").textContent =
      config.secondaryUrl || "Not configured";
  }
}

function renderDashboard() {
  if ($("activeRegion")) {
    $("activeRegion").textContent = state.activeRegion;
  }

  if ($("responseTime")) {
    $("responseTime").textContent =
      state.responseTime === null
        ? "-- ms"
        : `${state.responseTime} ms`;
  }

  if ($("failoverCount")) {
    $("failoverCount").textContent = state.failoverCount;
  }

  if ($("recordCount")) {
    $("recordCount").textContent = state.records.length;
  }

  if ($("failoverTotal")) {
    $("failoverTotal").textContent = state.failoverCount;
  }

  if ($("failoverActiveRegion")) {
    $("failoverActiveRegion").textContent = state.activeRegion;
  }
}

function renderRecords() {
  const table = $("recordsTable");
  if (!table) return;

  const search = ($("recordSearch")?.value || "").toLowerCase();
  const filtered = state.records.filter((record) => {
    return (
      (record.title || record.name || "").toLowerCase().includes(search) ||
      (record.description || "").toLowerCase().includes(search)
    );
  });

  table.innerHTML = "";

  if (filtered.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 5;
    cell.className = "empty-state";
    cell.textContent = "No records found.";
    row.appendChild(cell);
    table.appendChild(row);
  } else {
    filtered.forEach((record) => {
      const row = document.createElement("tr");
      const titleCell = document.createElement("td");
      const descriptionCell = document.createElement("td");
      const dateCell = document.createElement("td");
      const regionCell = document.createElement("td");
      const actionsCell = document.createElement("td");

      titleCell.textContent = record.title || record.name || "Untitled";
      descriptionCell.textContent = record.description || "—";
      dateCell.textContent = record.updatedAt
        ? new Date(record.updatedAt).toLocaleString() + " (updated)"
        : (record.createdAt ? new Date(record.createdAt).toLocaleString() : "—");
      regionCell.textContent = record.createdInRegion || record.region || "—";

      const viewButton = document.createElement("button");
      viewButton.type = "button";
      viewButton.className = "btn btn-small btn-secondary";
      viewButton.textContent = "View";
      viewButton.dataset.action = "view";
      viewButton.dataset.id = record.id;

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "btn btn-small btn-secondary";
      editButton.textContent = "Edit";
      editButton.dataset.action = "edit";
      editButton.dataset.id = record.id;

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "btn btn-small btn-danger";
      deleteButton.textContent = "Delete";
      deleteButton.dataset.action = "delete";
      deleteButton.dataset.id = record.id;

      actionsCell.className = "record-actions";
      actionsCell.append(viewButton, editButton, deleteButton);
      row.append(titleCell, descriptionCell, dateCell, regionCell, actionsCell);
      table.appendChild(row);
    });
  }

  if ($("recordsLabel")) {
    $("recordsLabel").textContent = `${filtered.length} of ${state.records.length} record(s) shown`;
  }
  if ($("recordCount")) $("recordCount").textContent = state.records.length;
}

function renderActivity() {
  const dashboardList = $("dashboardActivity");
  const fullList = $("activityList");

  if (!dashboardList || !fullList) return;

  const makeActivityItem = (item) => {
    const article = document.createElement("div");
    article.className = "activity-item";

    const marker = document.createElement("span");
    marker.className = "activity-marker";

    const content = document.createElement("div");

    const heading = document.createElement("strong");
    heading.textContent = item.title;

    const description = document.createElement("p");
    description.textContent = item.description;

    content.append(heading, description);

    const time = document.createElement("time");
    time.textContent = item.time;

    article.append(marker, content, time);

    return article;
  };

  dashboardList.innerHTML = "";
  fullList.innerHTML = "";

  if (state.activity.length === 0) {
    dashboardList.innerHTML =
      '<div class="empty-state">No recent activity.</div>';

    fullList.innerHTML =
      '<div class="empty-state">No activity logs available.</div>';

    return;
  }

  state.activity.slice(0, 5).forEach((item) => {
    dashboardList.appendChild(makeActivityItem(item));
  });

  state.activity.forEach((item) => {
    fullList.appendChild(makeActivityItem(item));
  });
}

// DEMO MODE REQUEST

function mockRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const region = getAvailableRegion();

      if (!region) {
        reject(new Error("Both regions are unavailable."));
        return;
      }

      if (method === "GET" && path === "/health") {
        resolve({
          success: true,
          status: "healthy",
          region: region.name
        });
        return;
      }

      if (method === "GET" && path === "/items") {
        resolve({
          success: true,
          items: [...state.records],
          region: region.name
        });
        return;
      }

      if (method === "POST" && path === "/items") {
        const newRecord = {
          id: crypto.randomUUID
            ? crypto.randomUUID()
            : String(Date.now()),
          title: body.title,
          description: body.description,
          createdAt: new Date().toISOString(),
          createdInRegion: region.name
        };

        state.records.unshift(newRecord);

        resolve({
          success: true,
          message: "Record created",
          item: newRecord,
          region: region.name
        });

        return;
      }

      reject(new Error("Unknown API route."));
    }, 250);
  });
}

// REAL API REQUEST WITH AUTOMATIC FAILOVER



async function realRequest(method, path, body = null) {
  const regions = [{
    name: "Asia Pacific (Sydney)",
    id: config.primaryRegion,
    url: config.primaryUrl,
    isPrimary: true
  }];

  if (config.secondaryUrl) {
    regions.push({
      name: "Secondary Region",
      id: config.secondaryRegion,
      url: config.secondaryUrl,
      isPrimary: false
    });
  }

  const ordered = [...regions].sort((a, b) => {
    if (a.name === state.activeRegion) return -1;
    if (b.name === state.activeRegion) return 1;
    return 0;
  });

  let lastError = null;

  for (const region of ordered) {
    if (!region.url) continue;

    let controller;
    let timeout;

    try {
      controller = new AbortController();

      timeout = setTimeout(() => {
        controller.abort();
      }, config.timeoutMs);

      const response = await fetch(
        region.url.replace(/\/$/, "") + path,
        {
          method,
          headers: {
            "Content-Type": "application/json"
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: controller.signal
        }
      );

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(
          result.message || `HTTP ${response.status}`
        );
      }

      const previousRegion = state.activeRegion;

      if (region.isPrimary) {
        state.primaryAvailable = true;
      } else {
        state.secondaryAvailable = true;
      }

      state.activeRegion = region.name;

      if (!region.isPrimary && previousRegion !== "Secondary Region") {
        state.failoverCount++;
        addActivity("Automatic failover triggered", "Primary endpoint failed. Traffic switched to the configured secondary endpoint.");
        showToast("Automatic failover: secondary endpoint is active.");
      }

      if (result.item) {
        result.item.createdInRegion =
          result.item.createdInRegion || region.id;
      }

      result.region = region.name;
      result.regionId = region.id;

      renderRegionStatuses();
      renderDashboard();

      return result;

    } catch (error) {
      lastError = error;

      if (region.isPrimary) {
        state.primaryAvailable = false;
      } else {
        state.secondaryAvailable = false;
      }

      addActivity(
        `${region.name} endpoint failed`,
        error.message || "Endpoint did not respond."
      );

      renderRegionStatuses();

    } finally {
      clearTimeout(timeout);
    }
  }

  updateActiveRegion();

  throw lastError || new Error(
    "No configured API endpoint is available."
  );
}



// COMMON API FUNCTION

async function apiRequest(method, path, body = null) {
  const started = performance.now();

  const result = config.mockMode
    ? await mockRequest(method, path, body)
    : await realRequest(method, path, body);

  state.responseTime = Math.round(
    performance.now() - started
  );

  renderDashboard();

  return result;
}

// ACTUAL HEALTH CHECK FOR BOTH REGIONS

async function runHealthCheck() {
  $("healthSummary").textContent =
    "Checking both API endpoints...";

  $("healthPrimary").textContent = "Checking...";
  $("healthSecondary").textContent = "Checking...";

  const checkRegion = async (url) => {
    if (!url) return false;

    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, config.timeoutMs);

    try {
      const response = await fetch(
        url.replace(/\/$/, "") + "/health",
        { signal: controller.signal }
      );

      if (!response.ok) return false;

      const result = await response.json();

      return result.status === "healthy";

    } catch (error) {
      return false;
    } finally {
      clearTimeout(timeout);
    }
  };

  const start = performance.now();

  let primaryResult;
  let secondaryResult;

  if (config.mockMode) {
    primaryResult = state.primaryAvailable;
    secondaryResult = state.secondaryAvailable;
  } else {
    [primaryResult, secondaryResult] = await Promise.all([
      checkRegion(config.primaryUrl),
      checkRegion(config.secondaryUrl)
    ]);
  }

  const oldActiveRegion = state.activeRegion;

  state.primaryAvailable = primaryResult;
  state.secondaryAvailable = secondaryResult;

  const selected = getAvailableRegion();

  state.lastHealthCheck = dateNow();

  $("healthPrimary").textContent =
    primaryResult ? "Available" : "Unavailable";

  $("healthPrimary").className =
    `health-result ${primaryResult ? "good" : "bad"}`;

  $("healthSecondary").textContent =
    secondaryResult ? "Available" : "Unavailable";

  $("healthSecondary").className =
    `health-result ${secondaryResult ? "good" : "bad"}`;

  $("healthTime").textContent = state.lastHealthCheck;

  $("healthRegion").textContent =
    selected ? selected.name : "None";

  $("healthLatency").textContent =
    `${Math.round(performance.now() - start)} ms`;

  if (selected) {
    if (
      oldActiveRegion !== selected.name &&
      oldActiveRegion !== "Unavailable"
    ) {
      if (
        selected.name === "Secondary Region" &&
        oldActiveRegion !== "Secondary Region"
      ) {
        state.failoverCount++;
      }
    }

    $("healthSummary").textContent =
      `At least one region is available. ${selected.name} can serve requests.`;

    addActivity(
      "Health check completed",
      `Sydney: ${primaryResult ? "Online" : "Offline"}, secondary: ${config.secondaryUrl ? (secondaryResult ? "Online" : "Offline") : "Not Deployed"}.`
    );

  } else {
    $("healthSummary").textContent =
      "Both regions are unavailable. API service cannot continue.";

    addActivity(
      "Health check warning",
      "Both regional endpoints are unavailable."
    );
  }

  updateActiveRegion();
}

// LOAD RECORDS FROM BACKEND

async function loadRecords() {
  try {
    const result = await apiRequest("GET", "/items");

    if (Array.isArray(result.items)) {
      state.records = result.items;
    }

    renderRecords();
    renderDashboard();

    addActivity(
      "Records loaded",
      `${state.records.length} record(s) loaded from ${result.region || "backend"}.`
    );

  } catch (error) {
    showToast("Could not load records: " + error.message);

    addActivity(
      "Records loading failed",
      error.message
    );
  }
}

// SIMULATED PRIMARY FAILURE BUTTON

function simulatePrimaryFailure() {
  if (!state.primaryAvailable) return;

  state.primaryAvailable = false;

  if (config.secondaryUrl && state.secondaryAvailable) {
    state.failoverCount++;
    state.activeRegion = "Secondary Region";
    $("simulationMessage").textContent = "Sydney is unavailable. Traffic switched to the configured secondary endpoint.";
    addActivity("Failover simulation", "Sydney became unavailable. Requests switched to the configured secondary endpoint.");
    showToast("Secondary endpoint is active.");
  } else {
    state.activeRegion = "Unavailable";
    $("simulationMessage").textContent = "Sydney is unavailable and no secondary AWS region is deployed. This is a simulation only.";
    addActivity("Service unavailable (simulation)", "No deployed secondary endpoint is configured.");
    showToast("No secondary endpoint is configured.");
  }
  updateActiveRegion();
}

// RESTORE PRIMARY REGION

function restorePrimary() {
  const wasOffline = !state.primaryAvailable;

  state.primaryAvailable = true;
  state.activeRegion = "Asia Pacific (Sydney)";

  $("simulationMessage").textContent =
    "Asia Pacific (Sydney) has been restored. Primary region is available again.";

  if (wasOffline) {
    addActivity(
      "Primary region restored",
      "Asia Pacific (Sydney) is available again. New requests will use the primary region."
    );
  }

  updateActiveRegion();

  showToast("Primary region restored.");
}

// CREATE RECORD THROUGH API

function createRecord(title, description) {
  return apiRequest("POST", "/items", {
    title,
    description
  }).then((result) => {
    if (result.item) {
      const existingIndex = state.records.findIndex(
        (record) => record.id === result.item.id
      );

      if (existingIndex === -1) {
        state.records.unshift(result.item);
      }
    }

    renderRecords();
    renderDashboard();

    addActivity(
      "Record created",
      `"${title}" was created in ${result.region || "the API region"}.`
    );

    return result;
  });
}

// READ, UPDATE AND DELETE INDIVIDUAL RECORDS

async function openRecordView(id) {
  try {
    const result = await apiRequest("GET", `/items/${encodeURIComponent(id)}`);
    const record = result.item;
    if (!record) throw new Error("Record was not returned by the API.");

    $("recordModalTitle").textContent = "Record details";
    $("recordModalForm").classList.add("hidden");
    $("recordModalBody").classList.remove("hidden");
    $("recordModalBody").textContent =
      `Title: ${record.title || record.name || "Untitled"}\n\nDescription: ${record.description || "—"}\n\nID: ${record.id}\n\nCreated: ${record.createdAt ? new Date(record.createdAt).toLocaleString() : "—"}\n\nUpdated: ${record.updatedAt ? new Date(record.updatedAt).toLocaleString() : "Not updated"}\n\nRegion: ${record.createdInRegion || record.region || "—"}`;
    $("recordModal").classList.remove("hidden");
  } catch (error) {
    showToast("Could not view record: " + error.message);
  }
}

function openRecordEdit(id) {
  const record = state.records.find((item) => String(item.id) === String(id));
  if (!record) {
    showToast("Record not found. Refresh and try again.");
    return;
  }

  $("recordModalTitle").textContent = "Update record";
  $("recordModalBody").classList.add("hidden");
  $("recordModalForm").classList.remove("hidden");
  $("editRecordId").value = record.id;
  $("editRecordTitle").value = record.title || record.name || "";
  $("editRecordDescription").value = record.description || "";
  $("recordModal").classList.remove("hidden");
}

function closeRecordModal() {
  $("recordModal").classList.add("hidden");
}

async function saveRecordChanges(event) {
  event.preventDefault();
  const id = $("editRecordId").value;
  const title = $("editRecordTitle").value.trim();
  const description = $("editRecordDescription").value.trim();

  if (!title || !description) {
    showToast("Title and description are required.");
    return;
  }

  const saveButton = $("saveRecordBtn");
  saveButton.disabled = true;
  saveButton.textContent = "Saving...";

  try {
    await apiRequest("PUT", `/items/${encodeURIComponent(id)}`, { title, description });
    closeRecordModal();
    await loadRecords();
    showToast("Record updated successfully.");
    addActivity("Record updated", `"${title}" was updated in DynamoDB.`);
  } catch (error) {
    showToast("Update failed: " + error.message);
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "Save changes";
  }
}

async function deleteRecord(id) {
  const record = state.records.find((item) => String(item.id) === String(id));
  if (!record) {
    showToast("Record not found. Refresh and try again.");
    return;
  }

  if (!window.confirm(`Permanently delete "${record.title || record.name || "this record"}"?`)) return;

  try {
    await apiRequest("DELETE", `/items/${encodeURIComponent(id)}`);
    state.records = state.records.filter((item) => String(item.id) !== String(id));
    renderRecords();
    renderDashboard();
    showToast("Record deleted successfully.");
    addActivity("Record deleted", `"${record.title || record.name || id}" was deleted from DynamoDB.`);
  } catch (error) {
    showToast("Delete failed: " + error.message);
  }
}

// SETTINGS

function loadSettings() {
  const saved = localStorage.getItem("haApiSettings");

  if (saved) {
    try {
      const values = JSON.parse(saved);

      config.primaryUrl =
        values.primaryUrl || config.primaryUrl || "";

      config.secondaryUrl =
        values.secondaryUrl || config.secondaryUrl || "";

      config.timeoutMs =
        Number(values.timeoutMs) || config.timeoutMs || 3500;

      config.tableName =
        values.tableName || config.tableName || "ProjectRecords";

    } catch (error) {
      console.warn("Could not load saved settings.", error);
    }
  }

  $("primaryUrl").value = config.primaryUrl || "";
  $("secondaryUrl").value = config.secondaryUrl || "";
  $("timeoutMs").value = config.timeoutMs || 3500;
  $("tableName").value =
    config.tableName || "ProjectRecords";

  $("primaryEndpointDisplay").textContent =
    config.primaryUrl || "Not configured";

  $("secondaryEndpointDisplay").textContent =
    config.secondaryUrl || "Not configured";
}

function saveSettings(event) {
  event.preventDefault();

  const primaryUrl = $("primaryUrl").value.trim();
  const secondaryUrl = $("secondaryUrl").value.trim();
  const timeoutMs = Number($("timeoutMs").value);
  const tableName = $("tableName").value.trim();

  if (
    timeoutMs < 500 ||
    timeoutMs > 30000 ||
    !Number.isFinite(timeoutMs)
  ) {
    showToast("Timeout must be between 500 and 30000 milliseconds.");
    return;
  }

  if (!tableName) {
    showToast("Please enter a table name.");
    return;
  }

  config.primaryUrl = primaryUrl;
  config.secondaryUrl = secondaryUrl;
  config.timeoutMs = timeoutMs;
  config.tableName = tableName;

  localStorage.setItem(
    "haApiSettings",
    JSON.stringify({
      primaryUrl,
      secondaryUrl,
      timeoutMs,
      tableName
    })
  );

  renderRegionStatuses();

  showToast("Settings saved in this browser.");

  addActivity(
    "Settings updated",
    "Local application settings were saved."
  );
}

function resetSettings() {
  localStorage.removeItem("haApiSettings");

  config.primaryUrl = "https://we5hbm8hrk.execute-api.ap-southeast-2.amazonaws.com";
  config.secondaryUrl = "";
  config.timeoutMs = 5000;
  config.tableName = "ProjectRecords";

  loadSettings();
  renderRegionStatuses();

  showToast("Settings reset to AWS Sydney defaults.");

  addActivity(
    "Settings reset",
    "AWS Sydney API endpoint settings restored."
  );
}

// APPLICATION START

function startApplication() {
  $("loginScreen").classList.add("hidden");
  $("appShell").classList.remove("hidden");

  $("displayUser").textContent = state.user;

  $("userAvatar").textContent =
    state.user.charAt(0).toUpperCase();

  navigate("dashboard");

  renderDashboard();
  renderRecords();
  renderActivity();
  renderRegionStatuses();

  showToast(`Welcome, ${state.user}.`);

  // Load actual records after login.
  loadRecords();
}

function logout() {
  state.user = "";

  $("appShell").classList.add("hidden");
  $("loginScreen").classList.remove("hidden");
  $("userName").value = "";
}

// INITIALISE APPLICATION

function initialise() {
  loadSettings();

  document.querySelectorAll(".nav-link").forEach((button) => {
    button.addEventListener("click", () => {
      navigate(button.dataset.screen);
    });
  });

  document.querySelectorAll("[data-go]").forEach((button) => {
    button.addEventListener("click", () => {
      navigate(button.dataset.go);
    });
  });

  $("loginForm").addEventListener("submit", (event) => {
    event.preventDefault();

    state.user = $("userName").value.trim();

    if (!state.user) return;

    startApplication();
  });

  $("logoutBtn").addEventListener("click", logout);

  $("dashboardRefresh").addEventListener("click", async () => {
    await runHealthCheck();
    await loadRecords();

    showToast("Dashboard refreshed.");
  });

  $("testApiBtn").addEventListener("click", runHealthCheck);

  $("simulateFailureBtn").addEventListener(
    "click",
    simulatePrimaryFailure
  );

  $("restorePrimaryBtn").addEventListener(
    "click",
    restorePrimary
  );

  $("recordForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const title = $("recordTitle").value.trim();
    const description = $("recordDescription").value.trim();

    if (!title || !description) {
      showToast("Please complete both record fields.");
      return;
    }

    try {
      await createRecord(title, description);

      $("recordForm").reset();

      showToast("Record created successfully.");

    } catch (error) {
      showToast(error.message);

      addActivity(
        "Record creation failed",
        error.message
      );
    }
  });

  $("recordsTable").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const { action, id } = button.dataset;
    if (action === "view") openRecordView(id);
    if (action === "edit") openRecordEdit(id);
    if (action === "delete") deleteRecord(id);
  });

  $("recordModalClose").addEventListener("click", closeRecordModal);
  $("recordModalCancel").addEventListener("click", closeRecordModal);
  $("recordModal").addEventListener("click", (event) => {
    if (event.target === $("recordModal")) closeRecordModal();
  });
  $("recordModalForm").addEventListener("submit", saveRecordChanges);

  $("recordSearch").addEventListener(
    "input",
    renderRecords
  );

  $("refreshBtn").addEventListener("click", loadRecords);

  $("clearLogsBtn").addEventListener("click", () => {
    state.activity = [];

    renderActivity();

    showToast("Activity logs cleared.");
  });

  $("settingsForm").addEventListener(
    "submit",
    saveSettings
  );

  $("resetSettingsBtn").addEventListener(
    "click",
    resetSettings
  );

  addActivity(
    "Application started",
    config.mockMode
      ? "Frontend opened in demo mode."
      : "Frontend connected to local API configuration."
  );

  updateActiveRegion();
  renderRecords();
}

document.addEventListener(
  "DOMContentLoaded",
  initialise
);
