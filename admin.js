(() => {
  "use strict";

  const sb = window.nordicSupabase;

  const PAYMENT_LABELS = {
    invoice: "Rēķins e-pastā",
    lieliska_davana: "Lieliska Dāvana karte",
    davanu_serviss: "Dāvanu Serviss karte",
    nordic_gift: "Nordic Macaron dāvanu karte"
  };

  const LOC_SHORT = {
    berga: "Berga Bazārs · Franke virtuve",
    avotu: "Studija Avotu ielā 8"
  };

  const LOC_ADDR = {
    berga: "Berga Bazārs (Franke virtuve), Elizabetes iela 85A, Rīga",
    avotu: "Nordic Macaron studija, Avotu iela 8, Rīga"
  };

  const TAB_TITLES = {
    overview: ["Kopsavilkums", "Ātrs pārskats par meistarklasēm un pieteikumiem"],
    sessions: ["Kalendārs & Nodarbības", "Pievieno, rediģē vai atcel meistarklašu datumus un laikus"],
    bookings: ["Klientu pieteikumi", "Visas rezervācijas, dāvanu karšu kodi un dalībnieku sarakstu eksports"],
    inquiries: ["Privātās ballītes", "Vecmeitu ballīšu, dzimšanas dienu un komandu pieprasījumi"],
    cms: ["Lapas saturs & Cenas", "Maini tekstus, cenas, fotogrāfijas un administratora paroli"]
  };

  let currentUser = null;
  let db = {
    content: {},
    classTypes: {},
    sessions: [],
    bookings: [],
    inquiries: []
  };

  const loginView = document.getElementById("login-view");
  const adminView = document.getElementById("admin-view");
  const loginForm = document.getElementById("login-form");
  const loginError = document.getElementById("login-error");
  const loginInfo = document.getElementById("login-info");
  const accessDeniedBox = document.getElementById("access-denied-box");
  const saveToast = document.getElementById("save-toast");

  function showToast(msg = "✓ Izmaiņas saglabātas") {
    saveToast.textContent = msg;
    saveToast.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      saveToast.hidden = true;
    }, 3200);
  }

  function isAdminUser(user) {
    return Boolean(user && user.app_metadata && user.app_metadata.role === "admin");
  }

  // Protected route guard: verify user via server call getUser()
  async function verifyAuthAndRoute() {
    if (!sb) {
      loginError.textContent = "Supabase klients nav ielādēts.";
      loginError.hidden = false;
      return;
    }

    const { data, error } = await sb.auth.getUser();
    if (error || !data?.user) {
      currentUser = null;
      adminView.hidden = true;
      loginView.hidden = false;
      accessDeniedBox.hidden = true;
      loginForm.hidden = false;
      return;
    }

    if (!isAdminUser(data.user)) {
      currentUser = null;
      adminView.hidden = true;
      loginView.hidden = false;
      loginForm.hidden = true;
      accessDeniedBox.hidden = false;
      return;
    }

    currentUser = data.user;
    accessDeniedBox.hidden = true;
    loginForm.hidden = false;
    loginView.hidden = true;
    adminView.hidden = false;
    document.getElementById("logged-user-email").textContent = currentUser.email || "";
    document.getElementById("cms-admin-email").value = currentUser.email || "";
    await loadAdminData();
  }

  async function loadAdminData() {
    const [settingsRes, sessionsRes, bookingsRes, inquiriesRes] = await Promise.all([
      sb.from("site_settings").select("*").eq("id", "default").maybeSingle(),
      sb.from("masterclass_sessions").select("*").order("date_key", { ascending: true }).order("time_start", { ascending: true }),
      sb.from("bookings").select("*").order("created_at", { ascending: false }),
      sb.from("inquiries").select("*").order("created_at", { ascending: false })
    ]);

    if (settingsRes.error) throw settingsRes.error;
    if (sessionsRes.error) throw sessionsRes.error;
    if (bookingsRes.error) throw bookingsRes.error;
    if (inquiriesRes.error) throw inquiriesRes.error;

    db.content = settingsRes.data?.content || {};
    db.classTypes = settingsRes.data?.class_types || {};
    db.sessions = sessionsRes.data || [];
    db.bookings = bookingsRes.data || [];
    db.inquiries = inquiriesRes.data || [];

    renderAll();
    populateCmsForm();
  }

  // Login Handler
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.hidden = true;
    loginInfo.hidden = true;

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    const submitBtn = document.getElementById("login-submit-btn");

    submitBtn.disabled = true;
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    submitBtn.disabled = false;

    if (error) {
      loginError.textContent = "Nepareizs e-pasts vai parole (" + error.message + ")";
      loginError.hidden = false;
      return;
    }

    if (!isAdminUser(data.user)) {
      loginForm.hidden = true;
      accessDeniedBox.hidden = false;
      return;
    }

    await verifyAuthAndRoute();
  });

  // Password Reset Email
  document.getElementById("forgot-password-btn").addEventListener("click", async () => {
    loginError.hidden = true;
    loginInfo.hidden = true;
    const email = document.getElementById("login-email").value.trim();
    if (!email) {
      loginError.textContent = "Vispirms ievadi savu e-pasta adresi augstāk.";
      loginError.hidden = false;
      return;
    }
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.href
    });
    if (error) {
      loginError.textContent = error.message;
      loginError.hidden = false;
      return;
    }
    loginInfo.textContent = `Paroles atiestatīšanas saite nosūtīta uz ${email}.`;
    loginInfo.hidden = false;
  });

  async function handleSignOut() {
    await sb.auth.signOut();
    await verifyAuthAndRoute();
  }

  document.getElementById("logout-btn").addEventListener("click", handleSignOut);
  document.getElementById("denied-signout-btn").addEventListener("click", handleSignOut);

  if (sb) {
    sb.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        currentUser = null;
        adminView.hidden = true;
        loginView.hidden = false;
      } else if (event === "PASSWORD_RECOVERY") {
        verifyAuthAndRoute().then(() => {
          switchTab("cms");
          showToast("Ievadi jaunu paroli sadaļā 'Administratora paroles maiņa'!");
        });
      }
    });
  }

  // Tab Navigation
  function switchTab(tabName) {
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-tab") === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.hidden = panel.id !== `tab-${tabName}`;
    });
    const [h, sub] = TAB_TITLES[tabName] || ["Vadības panelis", ""];
    document.getElementById("page-heading").textContent = h;
    document.getElementById("page-subheading").textContent = sub;
  }

  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-tab")));
  });

  document.querySelectorAll("[data-goto-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-goto-tab")));
  });

  function getSessionTitle(s) {
    if (s.custom_title && s.custom_title.trim()) return s.custom_title.trim();
    const ct = db.classTypes && db.classTypes[s.type];
    return ct ? ct.title : "Meistarklase";
  }

  function formatDateLv(dateKey) {
    if (!dateKey) return "—";
    const [y, m, d] = dateKey.split("-");
    return `${d}.${m}.${y}.`;
  }

  function renderOverview() {
    const activeBookings = (db.bookings || []).filter((b) => b.status !== "cancelled");
    const totalSeats = activeBookings.reduce((s, b) => s + Number(b.seats || 0), 0);
    const voucherBookings = activeBookings.filter((b) => b.payment && b.payment !== "invoice").length;
    const newInquiries = (db.inquiries || []).filter((i) => i.status === "new").length;

    document.getElementById("stat-sessions").textContent = String(db.sessions.length);
    document.getElementById("stat-seats").textContent = String(totalSeats);
    document.getElementById("stat-bookings-sub").textContent = `${activeBookings.length} aktīvas rezervācijas`;
    document.getElementById("stat-vouchers").textContent = String(voucherBookings);
    document.getElementById("stat-inquiries").textContent = String(db.inquiries.length);
    document.getElementById("stat-inquiries-new").textContent = `${newInquiries} jauni neapstrādāti`;

    document.getElementById("nav-count-sessions").textContent = String(db.sessions.length);
    document.getElementById("nav-count-bookings").textContent = String(activeBookings.length);
    document.getElementById("nav-count-inquiries").textContent = String(newInquiries);

    const upEl = document.getElementById("overview-upcoming-list");
    upEl.innerHTML = "";
    db.sessions.slice(0, 5).forEach((s) => {
      const rem = Math.max(0, Number(s.capacity) - Number(s.initial_taken || 0) - Number(s.booked_seats || 0));
      const div = document.createElement("div");
      div.className = "compact-row";
      div.innerHTML = `
        <div>
          <strong>${getSessionTitle(s)}</strong>
          <span>📅 ${formatDateLv(s.date_key)} (${s.time_start}) · ${LOC_SHORT[s.location] || s.location}</span>
        </div>
        <span class="badge ${rem <= 2 ? "badge-warn" : "badge-sage"}">Brīvas: ${rem} / ${s.capacity}</span>
      `;
      upEl.appendChild(div);
    });

    const recEl = document.getElementById("overview-recent-bookings");
    recEl.innerHTML = "";
    if (db.bookings.length === 0) {
      recEl.innerHTML = `<p style="color:var(--muted);font-size:0.85rem">Vēl nav neviena pieteikuma.</p>`;
    } else {
      db.bookings.slice(0, 5).forEach((b) => {
        const div = document.createElement("div");
        div.className = "compact-row";
        div.innerHTML = `
          <div>
            <strong>${b.name} (${b.seats} pers.) — ${b.code}</strong>
            <span>${b.title} · ${formatDateLv(b.date_key)} · ${b.payment_label}</span>
          </div>
          <span class="badge ${b.status === "cancelled" ? "badge-danger" : "badge-sage"}">
            ${b.status === "cancelled" ? "Atcelts" : "Aktīvs"}
          </span>
        `;
        recEl.appendChild(div);
      });
    }
  }

  function renderSessionsTable() {
    const typeFilter = document.getElementById("filter-session-type").value;
    const locFilter = document.getElementById("filter-session-loc").value;
    const monthFilter = document.getElementById("filter-session-month").value;

    const filtered = db.sessions.filter((s) => {
      if (typeFilter !== "all" && s.type !== typeFilter) return false;
      if (locFilter !== "all" && s.location !== locFilter) return false;
      if (monthFilter && !s.date_key.startsWith(monthFilter)) return false;
      return true;
    });

    const tbody = document.getElementById("sessions-tbody");
    tbody.innerHTML = "";

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:2rem">Nav atrasta neviena nodarbība ar šiem filtriem.</td></tr>`;
      return;
    }

    filtered.forEach((s) => {
      const onlineBooked = Number(s.booked_seats || 0);
      const totalTaken = Number(s.initial_taken || 0) + onlineBooked;
      const rem = Math.max(0, Number(s.capacity) - totalTaken);

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>
          <strong>${formatDateLv(s.date_key)}</strong><br />
          <span style="color:var(--muted);font-size:0.8rem">${s.time_start} – ${s.time_end}</span>
        </td>
        <td>
          <strong>${getSessionTitle(s)}</strong><br />
          <span class="badge badge-rose">${s.type}</span>
        </td>
        <td>${LOC_SHORT[s.location] || s.location}</td>
        <td><strong>${s.price} €</strong></td>
        <td>
          <span class="badge ${rem === 0 ? "badge-danger" : rem <= 3 ? "badge-warn" : "badge-sage"}">
            Brīvas ${rem} no ${s.capacity}
          </span>
          ${onlineBooked > 0 ? `<div style="font-size:0.75rem;color:var(--muted);margin-top:3px">Tiešsaistē pieteikti: ${onlineBooked} pers.</div>` : ""}
        </td>
        <td>
          <div class="row-actions">
            <button type="button" class="action-btn" data-edit-sess="${s.id}">Rediģēt</button>
            <button type="button" class="action-btn is-danger" data-del-sess="${s.id}">Dzēst</button>
          </div>
        </td>
      `;

      tr.querySelector("[data-edit-sess]").addEventListener("click", () => openSessionDialog(s));
      tr.querySelector("[data-del-sess]").addEventListener("click", async () => {
        if (!confirm(`Vai tiešām dzēst nodarbību "${getSessionTitle(s)}" (${formatDateLv(s.date_key)})?`)) return;
        const { error } = await sb.from("masterclass_sessions").delete().eq("id", s.id);
        if (error) return alert(error.message);
        await loadAdminData();
        showToast("✓ Nodarbība izdzēsta no kalendāra");
      });

      tbody.appendChild(tr);
    });
  }

  ["filter-session-type", "filter-session-loc", "filter-session-month"].forEach((id) => {
    document.getElementById(id).addEventListener("change", renderSessionsTable);
  });

  // Add / Edit Session Modal
  const sessionDialog = document.getElementById("session-dialog");
  const sessionForm = document.getElementById("session-form");

  function openSessionDialog(existing = null) {
    document.getElementById("session-dialog-title").textContent = existing
      ? "Rediģēt meistarklasi"
      : "Pievienot jaunu meistarklasi";

    if (existing) {
      document.getElementById("sess-id").value = existing.id;
      document.getElementById("sess-type").value = existing.type;
      document.getElementById("sess-location").value = existing.location;
      document.getElementById("sess-custom-title").value = existing.custom_title || "";
      document.getElementById("sess-date").value = existing.date_key;
      document.getElementById("sess-start").value = existing.time_start;
      document.getElementById("sess-end").value = existing.time_end;
      document.getElementById("sess-price").value = existing.price || 50;
      document.getElementById("sess-capacity").value = existing.capacity || 10;
      document.getElementById("sess-taken").value = existing.initial_taken || 0;
    } else {
      sessionForm.reset();
      document.getElementById("sess-id").value = "";
      const tmr = new Date();
      tmr.setDate(tmr.getDate() + 2);
      document.getElementById("sess-date").value = tmr.toISOString().slice(0, 10);
      document.getElementById("sess-start").value = "18:00";
      document.getElementById("sess-end").value = "21:00";
      document.getElementById("sess-price").value = "50";
      document.getElementById("sess-capacity").value = "10";
      document.getElementById("sess-taken").value = "0";
    }
    sessionDialog.showModal();
  }

  document.getElementById("btn-new-session").addEventListener("click", () => openSessionDialog(null));
  document.getElementById("quick-add-session").addEventListener("click", () => {
    switchTab("sessions");
    openSessionDialog(null);
  });

  sessionForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("sess-id").value;
    const dateKey = document.getElementById("sess-date").value;
    const payload = {
      id: id || `nm-${dateKey}-${Date.now().toString().slice(-4)}`,
      date_key: dateKey,
      time_start: document.getElementById("sess-start").value,
      time_end: document.getElementById("sess-end").value,
      type: document.getElementById("sess-type").value,
      custom_title: document.getElementById("sess-custom-title").value.trim(),
      location: document.getElementById("sess-location").value,
      price: Number(document.getElementById("sess-price").value) || 50,
      capacity: Number(document.getElementById("sess-capacity").value) || 10,
      initial_taken: Number(document.getElementById("sess-taken").value) || 0
    };

    const { error } = id
      ? await sb.from("masterclass_sessions").update(payload).eq("id", id)
      : await sb.from("masterclass_sessions").insert(payload);

    if (error) return alert(error.message);

    sessionDialog.close();
    await loadAdminData();
    showToast("✓ Meistarklase saglabāta kalendārā");
  });

  // Render Bookings Table
  function renderBookingsTable() {
    const q = document.getElementById("search-bookings").value.trim().toLowerCase();
    const st = document.getElementById("filter-booking-status").value;

    const list = db.bookings.filter((b) => {
      if (st !== "all" && b.status !== st) return false;
      if (q) {
        const hay = `${b.code} ${b.name} ${b.phone} ${b.email} ${b.voucher} ${b.title}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const tbody = document.getElementById("bookings-tbody");
    tbody.innerHTML = "";

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:2rem">Nav atrasts neviens pieteikums.</td></tr>`;
      return;
    }

    list.forEach((b) => {
      const isCancelled = b.status === "cancelled";
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${b.code}</strong></td>
        <td>
          <strong>${b.title}</strong><br />
          <span style="font-size:0.8rem;color:var(--muted)">📅 ${formatDateLv(b.date_key)} · ${b.time_start}</span>
        </td>
        <td>
          <strong>${b.name}</strong><br />
          <span style="font-size:0.8rem;color:var(--muted)">📞 ${b.phone}${b.email ? ` · ✉️ ${b.email}` : ""}</span>
          ${b.comment ? `<div style="font-size:0.78rem;color:var(--accent);margin-top:2px">💬 ${b.comment}</div>` : ""}
        </td>
        <td><strong>${b.seats} pers.</strong></td>
        <td>
          <span>${b.payment_label || "Rēķins"}</span>
          ${b.voucher ? `<br /><code style="background:#F7EFE3;padding:2px 6px;border-radius:5px;font-size:0.78rem">🎟 ${b.voucher}</code>` : `<br /><strong style="font-size:0.8rem">${b.total_eur || 0} €</strong>`}
        </td>
        <td>
          <span class="badge ${isCancelled ? "badge-danger" : "badge-sage"}">
            ${isCancelled ? "Atcelts" : "Apstiprināts"}
          </span>
        </td>
        <td>
          <div class="row-actions">
            <button type="button" class="action-btn" data-toggle-b="${b.code}">
              ${isCancelled ? "Atjaunot" : "Atcelt"}
            </button>
            <button type="button" class="action-btn is-danger" data-remove-b="${b.code}">Dzēst</button>
          </div>
        </td>
      `;

      tr.querySelector("[data-toggle-b]").addEventListener("click", async () => {
        const nextStatus = isCancelled ? "confirmed" : "cancelled";
        const { error } = await sb.from("bookings").update({ status: nextStatus }).eq("code", b.code);
        if (error) return alert(error.message);
        await loadAdminData();
        showToast("✓ Pieteikuma statuss atjaunots");
      });

      tr.querySelector("[data-remove-b]").addEventListener("click", async () => {
        if (!confirm(`Dzēst rezervāciju ${b.code} (${b.name}) pavisam?`)) return;
        const { error } = await sb.from("bookings").delete().eq("code", b.code);
        if (error) return alert(error.message);
        await loadAdminData();
        showToast("✓ Pieteikums izdzēsts");
      });

      tbody.appendChild(tr);
    });
  }

  document.getElementById("search-bookings").addEventListener("input", renderBookingsTable);
  document.getElementById("filter-booking-status").addEventListener("change", renderBookingsTable);

  // Manual Booking Modal
  const manualBookingDialog = document.getElementById("manual-booking-dialog");
  const manualBookingForm = document.getElementById("manual-booking-form");

  function openManualBookingDialog() {
    const sel = document.getElementById("mb-session");
    sel.innerHTML = "";
    db.sessions.forEach((s) => {
      const rem = Math.max(0, Number(s.capacity) - Number(s.initial_taken || 0) - Number(s.booked_seats || 0));
      const opt = document.createElement("option");
      opt.value = s.id;
      opt.textContent = `${formatDateLv(s.date_key)} (${s.time_start}) — ${getSessionTitle(s)} [Brīvas: ${rem}]`;
      sel.appendChild(opt);
    });
    manualBookingForm.reset();
    manualBookingDialog.showModal();
  }

  document.getElementById("btn-manual-booking").addEventListener("click", openManualBookingDialog);
  document.getElementById("quick-add-booking").addEventListener("click", () => {
    switchTab("bookings");
    openManualBookingDialog();
  });

  manualBookingForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const sessId = document.getElementById("mb-session").value;
    const sess = db.sessions.find((s) => s.id === sessId);
    if (!sess) return;

    const seats = Number(document.getElementById("mb-seats").value) || 1;
    const payment = document.getElementById("mb-payment").value;
    const voucher = document.getElementById("mb-voucher").value.trim();
    const unitPrice = sess.price || 50;

    const { error } = await sb.from("bookings").insert({
      code: `NM-${Math.floor(100000 + Math.random() * 900000)}`,
      session_id: sess.id,
      title: getSessionTitle(sess),
      date_key: sess.date_key,
      time_start: sess.time_start,
      time_end: sess.time_end,
      location_address: LOC_ADDR[sess.location] || sess.location,
      name: document.getElementById("mb-name").value.trim(),
      phone: document.getElementById("mb-phone").value.trim(),
      email: document.getElementById("mb-email").value.trim(),
      seats,
      payment,
      payment_label: PAYMENT_LABELS[payment],
      voucher,
      total_eur: payment !== "invoice" ? 0 : seats * unitPrice,
      comment: "Pievienots manuāli no Admin paneļa",
      status: "confirmed"
    });

    if (error) return alert(error.message);

    manualBookingDialog.close();
    await loadAdminData();
    showToast("✓ Dalībnieks pievienots sarakstam");
  });

  // Export CSV
  document.getElementById("btn-export-csv").addEventListener("click", () => {
    const rows = [
      ["Kods", "Statuss", "Datums", "Laiks", "Meistarklase", "Vards", "Talrunis", "Epasts", "Vietas", "Apmaksa", "DavanuKarte", "SummaEUR", "Komentars"]
    ];
    db.bookings.forEach((b) => {
      rows.push([
        b.code,
        b.status || "confirmed",
        b.date_key,
        `${b.time_start}-${b.time_end}`,
        b.title,
        b.name,
        b.phone,
        b.email,
        b.seats,
        b.payment_label,
        b.voucher || "",
        b.total_eur || 0,
        b.comment || ""
      ]);
    });

    const csvContent =
      "\uFEFF" +
      rows
        .map((r) => r.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(";"))
        .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nordic-macaron-pieteikumi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Render Private Inquiries
  function renderInquiries() {
    const wrap = document.getElementById("inquiries-container");
    wrap.innerHTML = "";

    if (db.inquiries.length === 0) {
      wrap.innerHTML = `<div class="panel-card"><p style="color:var(--muted)">Šobrīd nav privāto pasākumu pieprasījumu.</p></div>`;
      return;
    }

    db.inquiries.forEach((inq) => {
      const statusMap = {
        new: ["Jauns pieprasījums", "badge-warn"],
        contacted: ["Sazinājāmies", "badge-rose"],
        booked: ["Rezervēts!", "badge-sage"],
        archived: ["Arhivēts", "badge-danger"]
      };
      const [stLabel, stClass] = statusMap[inq.status] || statusMap.new;

      const card = document.createElement("article");
      card.className = "inquiry-card";
      card.innerHTML = `
        <div class="inquiry-top">
          <strong>${inq.occasion} · ${inq.theme}</strong>
          <span class="badge ${stClass}">${stLabel}</span>
        </div>
        <div class="inquiry-meta">
          <div>📅 Vēlamais datums: <strong>${formatDateLv(inq.preferred_date)}</strong> · 👥 Viesi: <strong>${inq.guests} pers.</strong> (~${Number(inq.guests) * 50} €)</div>
          <div>👤 <strong>${inq.name}</strong> · 📞 ${inq.phone} · ✉️ ${inq.email}</div>
          ${inq.notes ? `<div>💬 <em>"${inq.notes}"</em></div>` : ""}
        </div>
        <div class="grid-2" style="align-items:center;margin-top:0.35rem">
          <select class="input-sm" data-inq-status="${inq.id}">
            <option value="new" ${inq.status === "new" ? "selected" : ""}>Statuss: Jauns</option>
            <option value="contacted" ${inq.status === "contacted" ? "selected" : ""}>Statuss: Sazinājāmies</option>
            <option value="booked" ${inq.status === "booked" ? "selected" : ""}>Statuss: Rezervēts</option>
            <option value="archived" ${inq.status === "archived" ? "selected" : ""}>Statuss: Arhivēts</option>
          </select>
          <button type="button" class="action-btn is-danger" data-del-inq="${inq.id}">Dzēst pieprasījumu</button>
        </div>
      `;

      card.querySelector("[data-inq-status]").addEventListener("change", async (e) => {
        const { error } = await sb.from("inquiries").update({ status: e.target.value }).eq("id", inq.id);
        if (error) return alert(error.message);
        await loadAdminData();
        showToast("✓ Pieprasījuma statuss saglabāts");
      });

      card.querySelector("[data-del-inq]").addEventListener("click", async () => {
        if (!confirm(`Dzēst pieprasījumu no ${inq.name}?`)) return;
        const { error } = await sb.from("inquiries").delete().eq("id", inq.id);
        if (error) return alert(error.message);
        await loadAdminData();
        showToast("✓ Pieprasījums izdzēsts");
      });

      wrap.appendChild(card);
    });
  }

  // CMS Form Population & Saving
  function populateCmsForm() {
    const c = db.content || {};
    document.getElementById("cms-topbar").value = c.topbarText || "";
    document.getElementById("cms-eyebrow").value = c.heroEyebrow || "";
    document.getElementById("cms-email").value = c.contactEmail || "";
    document.getElementById("cms-hero-title").value = c.heroTitle || "";
    document.getElementById("cms-hero-lead").value = c.heroLead || "";
    document.getElementById("cms-hero-image").value = c.heroImage || "";
    document.getElementById("cms-ig").value = c.instagramUrl || "";
    document.getElementById("cms-fb").value = c.facebookUrl || "";
    document.getElementById("cms-admin-pass").value = "";

    ["macarons", "bento", "donuts"].forEach((key) => {
      const ct = (db.classTypes && db.classTypes[key]) || {};
      document.getElementById(`ct-${key}-title`).value = ct.title || "";
      document.getElementById(`ct-${key}-price`).value = ct.price || 50;
      document.getElementById(`ct-${key}-duration`).value = ct.duration || "";
      document.getElementById(`ct-${key}-pill`).value = ct.pill || "";
      document.getElementById(`ct-${key}-desc`).value = ct.description || "";
      document.getElementById(`ct-${key}-image`).value = ct.image || "";
    });
  }

  document.getElementById("cms-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const updatedContent = Object.assign({}, db.content, {
      topbarText: document.getElementById("cms-topbar").value.trim(),
      heroEyebrow: document.getElementById("cms-eyebrow").value.trim(),
      contactEmail: document.getElementById("cms-email").value.trim(),
      heroTitle: document.getElementById("cms-hero-title").value.trim(),
      heroLead: document.getElementById("cms-hero-lead").value.trim(),
      heroImage: document.getElementById("cms-hero-image").value.trim(),
      instagramUrl: document.getElementById("cms-ig").value.trim(),
      facebookUrl: document.getElementById("cms-fb").value.trim()
    });

    const updatedClassTypes = Object.assign({}, db.classTypes);
    ["macarons", "bento", "donuts"].forEach((key) => {
      updatedClassTypes[key] = Object.assign({}, updatedClassTypes[key], {
        title: document.getElementById(`ct-${key}-title`).value.trim(),
        price: Number(document.getElementById(`ct-${key}-price`).value) || 50,
        duration: document.getElementById(`ct-${key}-duration`).value.trim(),
        pill: document.getElementById(`ct-${key}-pill`).value.trim(),
        description: document.getElementById(`ct-${key}-desc`).value.trim(),
        image: document.getElementById(`ct-${key}-image`).value.trim()
      });
    });

    const { error } = await sb
      .from("site_settings")
      .update({
        content: updatedContent,
        class_types: updatedClassTypes,
        updated_at: new Date().toISOString()
      })
      .eq("id", "default");

    if (error) return alert("Kļūda saglabājot saturu: " + error.message);

    const newPass = document.getElementById("cms-admin-pass").value;
    if (newPass) {
      const { error: pwErr } = await sb.auth.updateUser({ password: newPass });
      if (pwErr) return alert("Saturs saglabāts, bet paroli neizdevās nomainīt: " + pwErr.message);
      document.getElementById("cms-admin-pass").value = "";
    }

    await loadAdminData();
    showToast("✓ Mājaslapas saturs un cenas saglabātas!");
  });

  // Image Uploads directly to Supabase Storage 'media' bucket
  document.querySelectorAll("[data-upload-target]").forEach((fileInput) => {
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const targetId = fileInput.getAttribute("data-upload-target");
      const ext = (file.name.split(".").pop() || "png").toLowerCase();
      const filePath = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

      showToast("⏳ Augšupielādē attēlu...");
      const { error } = await sb.storage.from("media").upload(filePath, file, {
        cacheControl: "3600",
        upsert: true
      });
      if (error) {
        alert("Neizdevās augšupielādēt attēlu: " + error.message);
        return;
      }

      const { data } = sb.storage.from("media").getPublicUrl(filePath);
      if (data?.publicUrl) {
        document.getElementById(targetId).value = data.publicUrl;
        showToast("📷 Attēls ielādēts! Spied 'Saglabāt', lai publicētu.");
      }
    });
  });

  document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.getAttribute("data-close-dialog"))?.close();
    });
  });

  function renderAll() {
    renderOverview();
    renderSessionsTable();
    renderBookingsTable();
    renderInquiries();
  }

  // Initialize Protected Route Check
  verifyAuthAndRoute();
})();
