const DB_KEY = "shiftflow_db_v1";
const SESSION_KEY = "shiftflow_session_v1";

function seedDatabase() {
  return {
    users: [
      { id: "u1", name: "Maya Patel", email: "manager@demo.com", password: "1234", role: "manager" },
      { id: "u2", name: "Divya Rao", email: "divya@demo.com", password: "1234", role: "employee" },
      { id: "u3", name: "Alex Kumar", email: "alex@demo.com", password: "1234", role: "employee" },
      { id: "u4", name: "Sara Lee", email: "sara@demo.com", password: "1234", role: "employee" }
    ],
    shifts: [
      { id: "s1", date: "2026-12-26", time: "09:00 - 17:00", type: "Morning", location: "Front Desk", employeeId: "u2", swapped: false },
      { id: "s2", date: "2026-12-26", time: "14:00 - 22:00", type: "Evening", location: "Operations", employeeId: "u3", swapped: false },
      { id: "s3", date: "2026-12-27", time: "09:00 - 17:00", type: "Morning", location: "Support", employeeId: "u4", swapped: false },
      { id: "s4", date: "2026-12-28", time: "14:00 - 22:00", type: "Evening", location: "Front Desk", employeeId: "u2", swapped: false },
      { id: "s5", date: "2026-12-28", time: "09:00 - 17:00", type: "Morning", location: "Operations", employeeId: "u3", swapped: false },
      { id: "s6", date: "2026-12-29", time: "09:00 - 17:00", type: "Morning", location: "Support", employeeId: "u4", swapped: false }
    ],
    requests: []
  };
}

function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      const seeded = seedDatabase();
      saveDB(seeded);
      return seeded;
    }
    return JSON.parse(raw);
  } catch {
    const seeded = seedDatabase();
    saveDB(seeded);
    return seeded;
  }
}

function saveDB(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function getCurrentUser(db) {
  const userId = localStorage.getItem(SESSION_KEY);
  if (!userId) return null;
  return db.users.find((u) => u.id === userId) || null;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getUserName(db, id) {
  const user = db.users.find((u) => u.id === id);
  return user ? user.name : "Unknown";
}

function getShiftLabel(db, shift) {
  if (!shift) return "Removed shift";
  return `${shift.date} | ${shift.time} (${shift.type} - ${shift.location})`;
}

// DOM refs
const authView = document.getElementById("authView");
const appView = document.getElementById("appView");
const loginTab = document.getElementById("loginTab");
const registerTab = document.getElementById("registerTab");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const loginError = document.getElementById("loginError");
const regError = document.getElementById("regError");

const welcomeText = document.getElementById("welcomeText");
const roleBadge = document.getElementById("roleBadge");
const logoutBtn = document.getElementById("logoutBtn");
const pendingCountBadge = document.getElementById("pendingCountBadge");

const scheduleFilter = document.getElementById("scheduleFilter");
const scheduleTable = document.getElementById("scheduleTable");
const dashboardShifts = document.getElementById("dashboardShifts");
const dashboardActivity = document.getElementById("dashboardActivity");

const exchangeForm = document.getElementById("exchangeForm");
const myShiftSelect = document.getElementById("myShiftSelect");
const targetShiftSelect = document.getElementById("targetShiftSelect");
const exchangeReason = document.getElementById("exchangeReason");
const exchangeMsg = document.getElementById("exchangeMsg");
const myRequestsList = document.getElementById("myRequestsList");
const approvalsList = document.getElementById("approvalsList");
const draftReasonBtn = document.getElementById("draftReasonBtn");

draftReasonBtn.addEventListener("click", async () => {
  const reason = exchangeReason.value.trim();
  if (!reason) {
    exchangeReason.focus();
    exchangeMsg.textContent = "Enter a brief reason first.";
    exchangeMsg.className = "form-msg form-msg-error";
    exchangeMsg.classList.remove("hidden");
    return;
  }

  draftReasonBtn.disabled = true;
  draftReasonBtn.textContent = "Drafting...";
  exchangeMsg.classList.add("hidden");

  try {
    const response = await fetch("/api/shift-assist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reason,
        ownShift: myShiftSelect.selectedOptions[0]?.textContent || "",
        targetShift: targetShiftSelect.selectedOptions[0]?.textContent || ""
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not draft the reason.");
    exchangeReason.value = data.draft;
  } catch (error) {
    exchangeMsg.textContent = error.message;
    exchangeMsg.className = "form-msg form-msg-error";
    exchangeMsg.classList.remove("hidden");
  } finally {
    draftReasonBtn.disabled = false;
    draftReasonBtn.textContent = "Draft reason with AI";
  }
});

// Auth tabs
loginTab.addEventListener("click", () => {
  loginTab.classList.add("active");
  registerTab.classList.remove("active");
  loginForm.classList.remove("hidden");
  registerForm.classList.add("hidden");
  loginError.classList.add("hidden");
});

registerTab.addEventListener("click", () => {
  registerTab.classList.add("active");
  loginTab.classList.remove("active");
  registerForm.classList.remove("hidden");
  loginForm.classList.add("hidden");
  regError.classList.add("hidden");
});

// Login
loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const db = loadDB();
  const email = document.getElementById("loginEmail").value.trim().toLowerCase();
  const password = document.getElementById("loginPassword").value;

  const user = db.users.find((u) => u.email.toLowerCase() === email && u.password === password);
  if (!user) {
    loginError.textContent = "Invalid email or password.";
    loginError.classList.remove("hidden");
    return;
  }

  localStorage.setItem(SESSION_KEY, user.id);
  loginForm.reset();
  loginError.classList.add("hidden");
  renderApp();
});

// Register
registerForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const db = loadDB();
  const name = document.getElementById("regName").value.trim();
  const email = document.getElementById("regEmail").value.trim().toLowerCase();
  const password = document.getElementById("regPassword").value;
  const role = document.getElementById("regRole").value;

  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    regError.textContent = "An account with this email already exists.";
    regError.classList.remove("hidden");
    return;
  }

  const newUser = {
    id: "u" + Date.now(),
    name,
    email,
    password,
    role
  };
  db.users.push(newUser);

  // Give new employees a starter shift so they can test exchanges right away
  if (role === "employee") {
    db.shifts.push({
      id: "s" + Date.now(),
      date: "2026-12-30",
      time: "09:00 - 17:00",
      type: "Morning",
      location: "Operations",
      employeeId: newUser.id,
      swapped: false
    });
  }

  saveDB(db);
  localStorage.setItem(SESSION_KEY, newUser.id);
  registerForm.reset();
  regError.classList.add("hidden");
  renderApp();
});

logoutBtn.addEventListener("click", () => {
  localStorage.removeItem(SESSION_KEY);
  renderApp();
});

// Navigation
function switchSection(sectionName) {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.section === sectionName);
  });
  document.querySelectorAll(".section").forEach((sec) => {
    sec.classList.toggle("hidden", sec.id !== `section-${sectionName}`);
  });
}

document.querySelectorAll(".nav-tab").forEach((btn) => {
  btn.addEventListener("click", () => switchSection(btn.dataset.section));
});

document.addEventListener("click", (e) => {
  const gotoBtn = e.target.closest("[data-goto]");
  if (gotoBtn) {
    switchSection(gotoBtn.dataset.goto);
  }
});

scheduleFilter.addEventListener("change", () => renderApp());

function renderShiftTableHtml(db, shifts) {
  if (shifts.length === 0) {
    return '<div class="empty">No shifts found.</div>';
  }
  const rows = shifts
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
    .map(
      (s) => `
      <tr>
        <td>${escapeHtml(s.date)}</td>
        <td>${escapeHtml(s.time)}</td>
        <td>${escapeHtml(s.type)}</td>
        <td>${escapeHtml(s.location)}</td>
        <td>
          ${escapeHtml(getUserName(db, s.employeeId))}
          ${s.swapped ? '<span class="badge badge-updated">Updated</span>' : ""}
        </td>
      </tr>
    `
    )
    .join("");

  return `
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Time</th>
          <th>Shift</th>
          <th>Location</th>
          <th>Assigned Employee</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function renderDashboard(db, user) {
  const myShifts = db.shifts.filter((s) => s.employeeId === user.id);
  const pendingReqs = db.requests.filter((r) => r.status === "pending");
  const approvedReqs = db.requests.filter((r) => r.status === "approved");

  document.getElementById("stat1Label").textContent = user.role === "manager" ? "Total Shifts" : "My Shifts";
  document.getElementById("stat1Value").textContent = String(
    user.role === "manager" ? db.shifts.length : myShifts.length
  );
  document.getElementById("stat2Value").textContent = String(
    user.role === "manager"
      ? pendingReqs.length
      : pendingReqs.filter((r) => r.requesterId === user.id).length
  );
  document.getElementById("stat3Value").textContent = String(approvedReqs.length);

  dashboardShifts.innerHTML = renderShiftTableHtml(
    db,
    user.role === "manager" ? db.shifts.slice(0, 5) : myShifts
  );

  const recent = user.role === "manager"
    ? db.requests.slice(0, 4)
    : db.requests.filter((r) => r.requesterId === user.id || r.targetEmployeeId === user.id).slice(0, 4);

  if (recent.length === 0) {
    dashboardActivity.innerHTML = '<div class="empty">No exchange activity yet.</div>';
    return;
  }

  dashboardActivity.innerHTML = recent
    .map(
      (r) => `
      <div class="request-card">
        <div class="request-top">
          <strong>${escapeHtml(getUserName(db, r.requesterId))} &harr; ${escapeHtml(getUserName(db, r.targetEmployeeId))}</strong>
          <span class="badge badge-${escapeHtml(r.status)}">${escapeHtml(r.status)}</span>
        </div>
        <div class="request-detail">Reason: ${escapeHtml(r.reason)}</div>
      </div>
    `
    )
    .join("");
}

function renderSchedule(db, user) {
  const mode = scheduleFilter.value;
  const list = mode === "MINE" ? db.shifts.filter((s) => s.employeeId === user.id) : db.shifts;
  scheduleTable.innerHTML = renderShiftTableHtml(db, list);
}

function renderExchange(db, user) {
  const myShifts = db.shifts.filter((s) => s.employeeId === user.id);
  const otherShifts = db.shifts.filter((s) => s.employeeId !== user.id);

  myShiftSelect.innerHTML = myShifts.length
    ? myShifts.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(getShiftLabel(db, s))}</option>`).join("")
    : '<option value="">No shifts assigned to you</option>';

  targetShiftSelect.innerHTML = otherShifts.length
    ? otherShifts
        .map(
          (s) =>
            `<option value="${escapeHtml(s.id)}">${escapeHtml(getUserName(db, s.employeeId))} — ${escapeHtml(
              getShiftLabel(db, s)
            )}</option>`
        )
        .join("")
    : '<option value="">No colleague shifts available</option>';

  const myReqs = db.requests.filter((r) => r.requesterId === user.id);
  if (myReqs.length === 0) {
    myRequestsList.innerHTML = '<div class="empty">You have not submitted any exchange requests yet.</div>';
    return;
  }

  myRequestsList.innerHTML = myReqs
    .map((r) => {
      const s1 = db.shifts.find((s) => s.id === r.requesterShiftId);
      const s2 = db.shifts.find((s) => s.id === r.targetShiftId);
      return `
        <div class="request-card">
          <div class="request-top">
            <strong>Swap with ${escapeHtml(getUserName(db, r.targetEmployeeId))}</strong>
            <span class="badge badge-${escapeHtml(r.status)}">${escapeHtml(r.status)}</span>
          </div>
          <div class="request-detail"><strong>Your shift:</strong> ${escapeHtml(getShiftLabel(db, s1))}</div>
          <div class="request-detail"><strong>Requested shift:</strong> ${escapeHtml(getShiftLabel(db, s2))}</div>
          <div class="request-detail"><strong>Reason:</strong> ${escapeHtml(r.reason)}</div>
        </div>
      `;
    })
    .join("");
}

function renderApprovals(db) {
  const pending = db.requests.filter((r) => r.status === "pending");
  if (pending.length > 0) {
    pendingCountBadge.textContent = String(pending.length);
    pendingCountBadge.classList.remove("hidden");
  } else {
    pendingCountBadge.classList.add("hidden");
  }

  if (db.requests.length === 0) {
    approvalsList.innerHTML = '<div class="empty">No shift exchange requests in the queue.</div>';
    return;
  }

  approvalsList.innerHTML = db.requests
    .map((r) => {
      const s1 = db.shifts.find((s) => s.id === r.requesterShiftId);
      const s2 = db.shifts.find((s) => s.id === r.targetShiftId);
      const actions =
        r.status === "pending"
          ? `
            <div class="request-actions">
              <button class="btn btn-success btn-sm" data-action="approve" data-id="${escapeHtml(r.id)}">Approve &amp; Update Schedule</button>
              <button class="btn btn-danger btn-sm" data-action="reject" data-id="${escapeHtml(r.id)}">Reject</button>
            </div>
          `
          : "";
      return `
        <div class="request-card">
          <div class="request-top">
            <strong>${escapeHtml(getUserName(db, r.requesterId))} &harr; ${escapeHtml(getUserName(db, r.targetEmployeeId))}</strong>
            <span class="badge badge-${escapeHtml(r.status)}">${escapeHtml(r.status)}</span>
          </div>
          <div class="request-detail"><strong>${escapeHtml(getUserName(db, r.requesterId))}'s shift:</strong> ${escapeHtml(getShiftLabel(db, s1))}</div>
          <div class="request-detail"><strong>${escapeHtml(getUserName(db, r.targetEmployeeId))}'s shift:</strong> ${escapeHtml(getShiftLabel(db, s2))}</div>
          <div class="request-detail"><strong>Reason:</strong> ${escapeHtml(r.reason)}</div>
          ${actions}
        </div>
      `;
    })
    .join("");
}

exchangeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const db = loadDB();
  const user = getCurrentUser(db);
  if (!user) return;

  const myShiftId = myShiftSelect.value;
  const targetShiftId = targetShiftSelect.value;
  const reason = exchangeReason.value.trim();

  const myShift = db.shifts.find((s) => s.id === myShiftId);
  const targetShift = db.shifts.find((s) => s.id === targetShiftId);
  if (!myShift || !targetShift || !reason) return;

  db.requests.unshift({
    id: "r" + Date.now(),
    requesterId: user.id,
    requesterShiftId: myShift.id,
    targetEmployeeId: targetShift.employeeId,
    targetShiftId: targetShift.id,
    reason,
    status: "pending",
    createdAt: new Date().toISOString()
  });

  saveDB(db);
  exchangeReason.value = "";
  exchangeMsg.textContent = "Exchange request submitted for manager approval.";
  exchangeMsg.classList.remove("hidden");
  renderApp();
});

approvalsList.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const db = loadDB();
  const req = db.requests.find((r) => r.id === btn.dataset.id);
  if (!req || req.status !== "pending") return;

  if (btn.dataset.action === "approve") {
    const s1 = db.shifts.find((s) => s.id === req.requesterShiftId);
    const s2 = db.shifts.find((s) => s.id === req.targetShiftId);
    if (s1 && s2) {
      const temp = s1.employeeId;
      s1.employeeId = s2.employeeId;
      s2.employeeId = temp;
      s1.swapped = true;
      s2.swapped = true;
    }
    req.status = "approved";
  } else {
    req.status = "rejected";
  }

  saveDB(db);
  renderApp();
});

function renderApp() {
  const db = loadDB();
  const user = getCurrentUser(db);

  if (!user) {
    authView.classList.remove("hidden");
    appView.classList.add("hidden");
    return;
  }

  authView.classList.add("hidden");
  appView.classList.remove("hidden");

  welcomeText.textContent = `Welcome, ${user.name}`;
  roleBadge.textContent = user.role;

  document.querySelectorAll(".manager-only").forEach((el) => {
    el.classList.toggle("hidden", user.role !== "manager");
  });

  renderDashboard(db, user);
  renderSchedule(db, user);
  renderExchange(db, user);
  if (user.role === "manager") {
    renderApprovals(db);
  }
}

renderApp();
