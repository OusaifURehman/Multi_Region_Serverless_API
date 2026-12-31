(() => {
  "use strict";
  const apiConfig = window.API_CONFIG || {};
  const nativeFetch = window.fetch.bind(window);
  const metrics = { total: 0, success: 0, failed: 0, retries: 0, latencyTotal: 0, lastLatency: 0, recoveryMs: 0, lastFailureAt: 0 };
  const breaker = { state: "CLOSED", failures: 0, openedAt: 0, resetAfterMs: 15000, threshold: 3 };
  let injected = { mode: "none", remaining: 0 };
  const history = [];
  const isApi = (url) => String(url).includes("execute-api.");
  const endpointKey = (url) => String(url).split("/").slice(0, 3).join("/");
  const record = (ok, latency, label) => {
    metrics.total++;
    metrics.lastLatency = Math.round(latency);
    metrics.latencyTotal += latency;
    if (ok) { metrics.success++; breaker.failures = 0; }
    else { metrics.failed++; breaker.failures++; metrics.lastFailureAt = Date.now(); }
    history.unshift({ at: new Date().toLocaleTimeString(), ok, latency: Math.round(latency), label });
    if (history.length > 30) history.pop();
    if (breaker.failures >= breaker.threshold && breaker.state !== "OPEN") {
      breaker.state = "OPEN"; breaker.openedAt = Date.now();
    }
    render();
  };
  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  window.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    if (!isApi(url)) return nativeFetch(input, init);
    const method = String(init.method || (input.method || "GET")).toUpperCase();
    const retrySafe = ["GET", "HEAD", "OPTIONS"].includes(method) || Boolean(new Headers(init.headers || (input.headers || {})).get("Idempotency-Key"));
    if (breaker.state === "OPEN") {
      if (Date.now() - breaker.openedAt < breaker.resetAfterMs) {
        throw new Error("Circuit breaker OPEN: requests paused for recovery.");
      }
      breaker.state = "HALF-OPEN";
    }
    const headers = new Headers(init.headers || (input.headers || {}));
    if (["POST", "PUT", "PATCH"].includes(method) && !headers.has("Idempotency-Key")) {
      headers.set("Idempotency-Key", crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
    }
    const attempts = retrySafe ? 3 : 1;
    const started = performance.now();
    let lastError;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        if (injected.remaining > 0) {
          injected.remaining--;
          if (injected.mode === "timeout") await sleep(Math.max(6000, Number(apiConfig.timeoutMs) + 1000));
          else if (injected.mode === "server") return new Response(JSON.stringify({success:false,message:"Simulated HTTP 503 failure"}), {status:503, headers:{"Content-Type":"application/json","Access-Control-Allow-Origin":"*"}});
        }
        const response = await nativeFetch(input, { ...init, headers, cache: "no-store" });
        if (!response.ok && response.status >= 500) throw new Error("HTTP " + response.status);
        const latency = performance.now() - started;
        if (breaker.state === "HALF-OPEN") {
          metrics.recoveryMs = Date.now() - breaker.openedAt;
          breaker.state = "CLOSED"; breaker.failures = 0;
        }
        record(true, latency, method + " " + new URL(url).pathname);
        return response;
      } catch (error) {
        lastError = error;
        if (attempt < attempts) {
          metrics.retries++;
          render();
          await sleep(250 * Math.pow(2, attempt - 1));
          continue;
        }
      }
    }
    record(false, performance.now() - started, method + " " + new URL(url).pathname);
    throw lastError || new Error("API request failed");
  };
  function setText(id, value) { const el = document.getElementById(id); if (el) el.textContent = value; }
  function render() {
    setText("relTotal", metrics.total);
    setText("relSuccess", metrics.success);
    setText("relFailed", metrics.failed);
    setText("relRetries", metrics.retries);
    setText("relLatency", metrics.total ? Math.round(metrics.latencyTotal / metrics.total) + " ms" : "—");
    setText("relLastLatency", metrics.total ? metrics.lastLatency + " ms" : "—");
    setText("relBreaker", breaker.state);
    const badge = document.getElementById("relBreaker");
    if (badge) badge.className = "reliability-state " + breaker.state.toLowerCase();
    setText("relRecovery", metrics.recoveryMs ? metrics.recoveryMs + " ms" : "—");
    const list = document.getElementById("reliabilityEvents");
    if (list) {
      list.replaceChildren();
      if (!history.length) list.innerHTML = '<p class="muted">No API requests recorded yet.</p>';
      history.forEach(item => {
        const row = document.createElement("div"); row.className = "reliability-event";
        const label = document.createElement("span"); label.textContent = item.label;
        const status = document.createElement("strong"); status.textContent = item.ok ? "Success" : "Failed";
        status.className = item.ok ? "good-text" : "bad-text";
        const latency = document.createElement("small"); latency.textContent = item.latency + " ms · " + item.at;
        row.append(label, status, latency); list.append(row);
      });
    }
  }
  function resetBreaker() {
    breaker.state = "CLOSED"; breaker.failures = 0; breaker.openedAt = 0; render();
  }
  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("reliabilityNav")?.addEventListener("click", () => {
      document.querySelectorAll(".screen").forEach(el => el.classList.remove("active"));
      document.getElementById("reliability")?.classList.add("active");
      document.querySelectorAll(".nav-link").forEach(el => el.classList.toggle("active", el === document.getElementById("reliabilityNav")));
      const title = document.getElementById("pageTitle"); if (title) title.textContent = "Reliability Center";
      render();
    });
    document.getElementById("injectFailureBtn")?.addEventListener("click", () => {
      injected = { mode: document.getElementById("failureMode").value, remaining: 1 };
      const note = document.getElementById("failureNotice");
      if (note) note.textContent = "One " + injected.mode + " failure is armed for the next API request.";
    });
    document.getElementById("resetBreakerBtn")?.addEventListener("click", resetBreaker);
    document.getElementById("runReliabilityTest")?.addEventListener("click", async () => {
      const note = document.getElementById("failureNotice");
      if (note) note.textContent = "Running a real API health request. Check the request log below.";
      try { await window.fetch(apiConfig.primaryUrl.replace(/\/$/, "") + "/health", {cache:"no-store"}); }
      catch (error) { if (note) note.textContent = error.message; }
      render();
    });
    render();
  });
  window.ReliabilityMetrics = { metrics, breaker, resetBreaker, getHistory: () => history.slice() };
})();