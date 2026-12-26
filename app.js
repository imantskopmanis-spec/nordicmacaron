(() => {
  "use strict";

  const STORAGE_KEY_BOOKINGS = "nordic_macaron_my_bookings_v3";

  const MONTHS_LV = [
    "Janvāris", "Februāris", "Marts", "Aprīlis", "Maijs", "Jūnijs",
    "Jūlijs", "Augusts", "Septembris", "Oktobris", "Novembris", "Decembris"
  ];

  const MONTHS_GEN_LV = [
    "janvārī", "februārī", "martā", "aprīlī", "maijā", "jūnijā",
    "jūlijā", "augustā", "septembrī", "oktobrī", "novembrī", "decembrī"
  ];

  const MONTHS_SHORT_LV = [
    "janv.", "febr.", "marts", "apr.", "maijs", "jūn.",
    "jūl.", "aug.", "sept.", "okt.", "nov.", "dec."
  ];

  const WEEKDAYS_SHORT_LV = ["Sv", "Pr", "Ot", "Tr", "Ce", "Pk", "Se"];
  const WEEKDAYS_FULL_LV = [
    "Svētdiena", "Pirmdiena", "Otrdiena", "Trešdiena",
    "Ceturtdiena", "Piektdiena", "Sestdiena"
  ];

  let classTypes = {
    macarons: {
      label: "Franču makarūni",
      title: "Franču makarūnu meistarklase",
      price: 50,
      badgeClass: "type-macarons",
      dotClass: "dot-macarons"
    },
    bento: {
      label: "Bento kūkas",
      title: "Bento kūku meistarklase",
      price: 50,
      badgeClass: "type-bento",
      dotClass: "dot-bento"
    },
    donuts: {
      label: "Virtuļi & Ģimenēm",
      title: "Gourmet virtuļu & desertu meistarklase",
      price: 50,
      badgeClass: "type-donuts",
      dotClass: "dot-donuts"
    }
  };

  const LOCATIONS = {
    berga: {
      short: "Berga Bazārs · Franke virtuve",
      address: "Berga Bazārs (Franke virtuve), Elizabetes iela 85A, Rīga"
    },
    avotu: {
      short: "Studija Avotu ielā 8",
      address: "Nordic Macaron studija, Avotu iela 8, Rīga"
    }
  };

  const PAYMENT_LABELS = {
    invoice: "Rēķins e-pastā",
    lieliska_davana: "Lieliska Dāvana dāvanu karte",
    davanu_serviss: "Dāvanu Serviss dāvanu karte",
    nordic_gift: "Nordic Macaron dāvanu karte"
  };

  function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function generateFallbackSessions() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const sessions = [];
    let counter = 1;

    for (let offset = 1; offset <= 60; offset++) {
      const d = new Date(today);
      d.setDate(today.getDate() + offset);
      const dow = d.getDay();
      const dateKey = toDateKey(d);

      if (dow === 4) {
        sessions.push({
          id: `nm-${dateKey}-${counter++}`,
          dateKey,
          timeStart: "18:00",
          timeEnd: "21:15",
          type: "macarons",
          customTitle: "",
          location: "berga",
          price: 50,
          capacity: 12,
          remainingSpots: 6
        });
      }
      if (dow === 6) {
        sessions.push({
          id: `nm-${dateKey}-${counter++}`,
          dateKey,
          timeStart: "11:00",
          timeEnd: "14:15",
          type: "macarons",
          customTitle: "",
          location: "berga",
          price: 50,
          capacity: 12,
          remainingSpots: 4
        });
      }
    }
    return sessions;
  }

  function loadLocalBookings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_BOOKINGS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveLocalBookings(bookings) {
    try {
      localStorage.setItem(STORAGE_KEY_BOOKINGS, JSON.stringify(bookings));
    } catch {}
  }

  let sessionsData = [];
  let userBookings = loadLocalBookings();
  let contactEmailCurrent = "info@nordicmacaron.lv";

  const now = new Date();
  const state = {
    viewYear: now.getFullYear(),
    viewMonth: now.getMonth(),
    selectedDateKey: null,
    typeFilter: "all",
    locationFilter: "all",
    activeBookingSession: null,
    lastCreatedBooking: null
  };

  function getSessionTitle(session) {
    if (session.customTitle && session.customTitle.trim()) {
      return session.customTitle.trim();
    }
    return classTypes[session.type]?.title || "Meistarklase";
  }

  function getSessionPrice(session) {
    return Number(session.price || classTypes[session.type]?.price || 50);
  }

  function getRemainingSpots(session) {
    return Math.max(0, Number(session.remainingSpots ?? 0));
  }

  function applyCmsContent(content, serverClassTypes) {
    if (content) {
      const topbarEl = document.getElementById("cms-bind-topbar");
      if (topbarEl && content.topbarText) topbarEl.textContent = content.topbarText;

      const eyeEl = document.getElementById("cms-bind-eyebrow");
      if (eyeEl && content.heroEyebrow) eyeEl.textContent = content.heroEyebrow;

      const titleEl = document.getElementById("cms-bind-hero-title");
      if (titleEl && content.heroTitle) titleEl.innerHTML = content.heroTitle;

      const leadEl = document.getElementById("cms-bind-hero-lead");
      if (leadEl && content.heroLead) leadEl.textContent = content.heroLead;

      const heroImgEl = document.getElementById("cms-bind-hero-img");
      if (heroImgEl && content.heroImage) heroImgEl.src = content.heroImage;

      const emailEl = document.getElementById("cms-bind-email");
      if (emailEl && content.contactEmail) {
        contactEmailCurrent = content.contactEmail;
        emailEl.textContent = content.contactEmail;
        emailEl.href = `mailto:${content.contactEmail}`;
      }

      if (content.instagramUrl) {
        document.querySelectorAll("[data-cms-ig]").forEach((a) => (a.href = content.instagramUrl));
      }
      if (content.facebookUrl) {
        document.querySelectorAll("[data-cms-fb]").forEach((a) => (a.href = content.facebookUrl));
      }
    }

    if (serverClassTypes) {
      ["macarons", "bento", "donuts"].forEach((key) => {
        if (!serverClassTypes[key]) return;
        classTypes[key] = Object.assign({}, classTypes[key], serverClassTypes[key]);
        const card = document.querySelector(`[data-class-card="${key}"]`);
        if (!card) return;
        const ct = classTypes[key];
        const img = card.querySelector("[data-card-img]");
        const pill = card.querySelector("[data-card-pill]");
        const dur = card.querySelector("[data-card-duration]");
        const title = card.querySelector("[data-card-title]");
        const desc = card.querySelector("[data-card-desc]");
        const price = card.querySelector("[data-card-price]");

        if (img && ct.image) img.src = ct.image;
        if (pill && ct.pill) pill.textContent = ct.pill;
        if (dur && ct.duration) dur.textContent = ct.duration;
        if (title && ct.title) title.textContent = ct.title;
        if (desc && ct.description) desc.textContent = ct.description;
        if (price && ct.price) price.textContent = `${ct.price} €`;
      });
    }
  }

  async function syncFromSupabase(preserveMonth = false) {
    const sb = window.nordicSupabase;
    if (!sb) {
      sessionsData = generateFallbackSessions();
      renderAll();
      return;
    }

    try {
      const todayKey = toDateKey(new Date());
      const [settingsRes, sessionsRes] = await Promise.all([
        sb.from("site_settings").select("content, class_types").eq("id", "default").maybeSingle(),
        sb
          .from("masterclass_sessions")
          .select("id, date_key, time_start, time_end, type, custom_title, location, price, capacity, initial_taken, booked_seats")
          .gte("date_key", todayKey)
          .order("date_key", { ascending: true })
          .order("time_start", { ascending: true })
      ]);

      if (settingsRes.data) {
        applyCmsContent(settingsRes.data.content, settingsRes.data.class_types);
      }

      if (sessionsRes.error) throw sessionsRes.error;

      sessionsData = (sessionsRes.data || []).map((row) => ({
        id: row.id,
        dateKey: row.date_key,
        timeStart: row.time_start,
        timeEnd: row.time_end,
        type: row.type,
        customTitle: row.custom_title || "",
        location: row.location,
        price: row.price,
        capacity: row.capacity,
        remainingSpots: Math.max(
          0,
          Number(row.capacity) - Number(row.initial_taken || 0) - Number(row.booked_seats || 0)
        )
      }));

      if (!preserveMonth && sessionsData.length > 0) {
        const firstDate = parseDateKey(sessionsData[0].dateKey);
        state.viewYear = firstDate.getFullYear();
        state.viewMonth = firstDate.getMonth();
      }
    } catch (err) {
      console.error("Supabase sync error:", err);
      if (sessionsData.length === 0) {
        sessionsData = generateFallbackSessions();
      }
    }
    renderAll();
  }

  function getFilteredSessions(ignoreSelectedDate = false) {
    return sessionsData.filter((s) => {
      if (state.typeFilter !== "all" && s.type !== state.typeFilter) return false;
      if (state.locationFilter !== "all" && s.location !== state.locationFilter) return false;

      if (!ignoreSelectedDate && state.selectedDateKey) {
        return s.dateKey === state.selectedDateKey;
      }

      const d = parseDateKey(s.dateKey);
      return d.getFullYear() === state.viewYear && d.getMonth() === state.viewMonth;
    });
  }

  // DOM Elements
  const calTitleEl = document.getElementById("cal-month-title");
  const calGridEl = document.getElementById("cal-grid");
  const calPrevBtn = document.getElementById("cal-prev");
  const calNextBtn = document.getElementById("cal-next");
  const calResetBtn = document.getElementById("cal-reset-date");
  const sessionsHeadingEl = document.getElementById("sessions-heading");
  const sessionsSubheadingEl = document.getElementById("sessions-subheading");
  const sessionsCountBadgeEl = document.getElementById("sessions-count-badge");
  const sessionsListEl = document.getElementById("sessions-list");
  const locationSelectEl = document.getElementById("location-select");
  const heroNextClassEl = document.getElementById("hero-next-class");

  const bookingDialog = document.getElementById("booking-dialog");
  const closeBookingBtn = document.getElementById("close-booking-dialog");
  const bookingFormView = document.getElementById("booking-form-view");
  const bookingSuccessView = document.getElementById("booking-success-view");
  const bookingForm = document.getElementById("booking-form");
  const summaryBox = document.getElementById("selected-session-summary");
  const modalBadge = document.getElementById("modal-class-badge");
  const seatsInput = document.getElementById("book-seats");
  const seatsMinusBtn = document.getElementById("seats-minus");
  const seatsPlusBtn = document.getElementById("seats-plus");
  const paymentSelect = document.getElementById("book-payment");
  const voucherField = document.getElementById("voucher-field");
  const voucherInput = document.getElementById("book-voucher");
  const totalDescEl = document.getElementById("total-label-desc");
  const totalPriceEl = document.getElementById("book-total-price");
  const formErrorEl = document.getElementById("booking-form-error");
  const reservationTicketEl = document.getElementById("reservation-ticket");
  const downloadIcsBtn = document.getElementById("download-ics-btn");
  const doneBookingBtn = document.getElementById("done-booking-btn");

  const openMyBookingsBtn = document.getElementById("open-my-bookings");
  const myBookingsCountEl = document.getElementById("my-bookings-count");
  const myBookingsDialog = document.getElementById("my-bookings-dialog");
  const closeMyBookingsBtn = document.getElementById("close-my-bookings");
  const myBookingsListEl = document.getElementById("my-bookings-list");

  function formatLatvianDateFull(dateKey) {
    const d = parseDateKey(dateKey);
    const weekday = WEEKDAYS_FULL_LV[d.getDay()];
    return `${weekday}, ${d.getDate()}. ${MONTHS_GEN_LV[d.getMonth()]}`;
  }

  function updateHeroNextSession() {
    const nextAvailable = sessionsData.find((s) => getRemainingSpots(s) > 0);
    if (!heroNextClassEl) return;
    if (!nextAvailable) {
      heroNextClassEl.textContent = "Skatīt kalendāru";
      return;
    }
    const d = parseDateKey(nextAvailable.dateKey);
    heroNextClassEl.textContent = `${d.getDate()}. ${MONTHS_SHORT_LV[d.getMonth()]} (${nextAvailable.timeStart}) · ${getSessionTitle(nextAvailable)}`;
  }

  function renderCalendar() {
    calTitleEl.textContent = `${MONTHS_LV[state.viewMonth]} ${state.viewYear}`;
    calGridEl.innerHTML = "";

    const firstDayOfMonth = new Date(state.viewYear, state.viewMonth, 1);
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(state.viewYear, state.viewMonth + 1, 0).getDate();

    const monthSessions = getFilteredSessions(true);
    const sessionsByDate = new Map();
    for (const s of monthSessions) {
      if (!sessionsByDate.has(s.dateKey)) sessionsByDate.set(s.dateKey, []);
      sessionsByDate.get(s.dateKey).push(s);
    }

    const todayKey = toDateKey(new Date());

    const prevMonthDays = new Date(state.viewYear, state.viewMonth, 0).getDate();
    for (let i = startOffset - 1; i >= 0; i--) {
      const span = document.createElement("div");
      span.className = "cal-day is-outside";
      span.textContent = String(prevMonthDays - i);
      calGridEl.appendChild(span);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const cellDate = new Date(state.viewYear, state.viewMonth, day);
      const key = toDateKey(cellDate);
      const dayEvents = sessionsByDate.get(key) || [];

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-day";
      if (key === todayKey) btn.classList.add("is-today");
      if (key === state.selectedDateKey) btn.classList.add("is-selected");

      const numSpan = document.createElement("span");
      numSpan.textContent = String(day);
      btn.appendChild(numSpan);

      const dotsWrap = document.createElement("span");
      dotsWrap.className = "cal-dots";

      if (dayEvents.length > 0) {
        btn.classList.add("has-events");
        const uniqueTypes = [...new Set(dayEvents.map((e) => e.type))];
        for (const t of uniqueTypes) {
          const dot = document.createElement("i");
          dot.className = `legend-dot ${classTypes[t]?.dotClass || "dot-macarons"}`;
          dotsWrap.appendChild(dot);
        }
        btn.setAttribute(
          "aria-label",
          `${day}. ${MONTHS_LV[state.viewMonth]}, ${dayEvents.length} meistarklases`
        );
        btn.addEventListener("click", () => {
          state.selectedDateKey = state.selectedDateKey === key ? null : key;
          renderAll();
        });
      } else {
        btn.disabled = true;
      }

      btn.appendChild(dotsWrap);
      calGridEl.appendChild(btn);
    }

    calResetBtn.hidden = !state.selectedDateKey;
  }

  function renderSessionsList() {
    const list = getFilteredSessions(false);

    if (state.selectedDateKey) {
      sessionsHeadingEl.textContent = formatLatvianDateFull(state.selectedDateKey);
      sessionsSubheadingEl.textContent = "Izvēlētās dienas meistarklases";
    } else {
      sessionsHeadingEl.textContent = `${MONTHS_LV[state.viewMonth]} ${state.viewYear}`;
      sessionsSubheadingEl.textContent = "Visas pieejamās meistarklases šajā mēnesī";
    }

    sessionsCountBadgeEl.textContent =
      list.length === 1 ? "1 nodarbība" : `${list.length} nodarbības`;

    sessionsListEl.innerHTML = "";

    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-sessions";
      empty.innerHTML = `
        <p>Šajā periodā ar izvēlētajiem filtriem nodarbību nav.</p>
        <button type="button" class="btn btn-outline btn-sm" id="empty-next-month-btn">Skatīt nākamo mēnesi →</button>
      `;
      sessionsListEl.appendChild(empty);
      document.getElementById("empty-next-month-btn")?.addEventListener("click", () => changeMonth(1));
      return;
    }

    for (const session of list) {
      const d = parseDateKey(session.dateKey);
      const info = classTypes[session.type] || classTypes.macarons;
      const loc = LOCATIONS[session.location] || LOCATIONS.avotu;
      const spots = getRemainingSpots(session);
      const price = getSessionPrice(session);
      const title = getSessionTitle(session);

      let spotsText = `Brīvas ${spots} vietas`;
      let spotsClass = "spots-tag";
      if (spots === 0) {
        spotsText = "Grupa pilna";
        spotsClass = "spots-tag is-full";
      } else if (spots === 1) {
        spotsText = "Pēdējā brīvā vieta!";
        spotsClass = "spots-tag is-low";
      } else if (spots <= 3) {
        spotsText = `Pēdējās ${spots} vietas!`;
        spotsClass = "spots-tag is-low";
      }

      const item = document.createElement("article");
      item.className = "session-item";
      item.innerHTML = `
        <div class="session-date-box">
          <span class="session-weekday">${WEEKDAYS_SHORT_LV[d.getDay()]}</span>
          <span class="session-daynum">${d.getDate()}</span>
          <span class="session-monthshort">${MONTHS_SHORT_LV[d.getMonth()]}</span>
        </div>
        <div class="session-info">
          <div class="session-badges">
            <span class="type-tag ${info.badgeClass}">${info.label}</span>
            <span class="${spotsClass}">● ${spotsText}</span>
          </div>
          <h4>${title}</h4>
          <div class="session-details-line">
            <span>🕒 ${session.timeStart} – ${session.timeEnd}</span>
            <span>📍 ${loc.short}</span>
          </div>
        </div>
        <div class="session-cta">
          <span class="session-price">${price} €</span>
          <button type="button" class="btn ${spots > 0 ? "btn-primary" : "btn-outline"} btn-sm book-trigger-btn" ${spots === 0 ? "disabled" : ""}>
            ${spots > 0 ? "Pieteikties" : "Izpārdots"}
          </button>
        </div>
      `;

      const bookBtn = item.querySelector(".book-trigger-btn");
      if (bookBtn && spots > 0) {
        bookBtn.addEventListener("click", () => openBookingModal(session));
      }

      sessionsListEl.appendChild(item);
    }
  }

  function updateMyBookingsBadge() {
    if (userBookings.length > 0) {
      openMyBookingsBtn.hidden = false;
      myBookingsCountEl.textContent = String(userBookings.length);
    } else {
      openMyBookingsBtn.hidden = true;
    }
  }

  function renderAll() {
    renderCalendar();
    renderSessionsList();
    updateHeroNextSession();
    updateMyBookingsBadge();
  }

  function changeMonth(delta) {
    let m = state.viewMonth + delta;
    let y = state.viewYear;
    if (m > 11) {
      m = 0;
      y++;
    } else if (m < 0) {
      m = 11;
      y--;
    }
    state.viewMonth = m;
    state.viewYear = y;
    state.selectedDateKey = null;
    renderAll();
  }

  calPrevBtn.addEventListener("click", () => changeMonth(-1));
  calNextBtn.addEventListener("click", () => changeMonth(1));
  calResetBtn.addEventListener("click", () => {
    state.selectedDateKey = null;
    renderAll();
  });

  document.querySelectorAll("[data-type-filter]").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll("[data-type-filter]").forEach((c) => c.classList.remove("is-active"));
      chip.classList.add("is-active");
      state.typeFilter = chip.getAttribute("data-type-filter") || "all";
      renderAll();
    });
  });

  document.querySelectorAll("[data-filter-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetType = btn.getAttribute("data-filter-jump") || "all";
      state.typeFilter = targetType;
      state.selectedDateKey = null;
      document.querySelectorAll("[data-type-filter]").forEach((c) => {
        c.classList.toggle("is-active", c.getAttribute("data-type-filter") === targetType);
      });
      renderAll();
      document.getElementById("kalendars")?.scrollIntoView({ behavior: "smooth" });
    });
  });

  locationSelectEl.addEventListener("change", () => {
    state.locationFilter = locationSelectEl.value;
    renderAll();
  });

  function updateBookingPriceSummary() {
    if (!state.activeBookingSession) return;
    const unitPrice = getSessionPrice(state.activeBookingSession);
    const seats = Number(seatsInput.value) || 1;
    const payment = paymentSelect.value;
    const isVoucher = payment !== "invoice";

    voucherField.hidden = !isVoucher;
    if (isVoucher) {
      voucherInput.setAttribute("required", "required");
      totalDescEl.textContent = `Segts ar dāvanu karti (${seats} pers.)`;
      totalPriceEl.textContent = "0,00 € (Dāvanu karte)";
    } else {
      voucherInput.removeAttribute("required");
      totalDescEl.textContent = `Kopā apmaksai (${seats} pers. × ${unitPrice} €)`;
      totalPriceEl.textContent = `${(seats * unitPrice).toFixed(2).replace(".", ",")} €`;
    }
  }

  function openBookingModal(session) {
    state.activeBookingSession = session;
    const info = classTypes[session.type] || classTypes.macarons;
    const loc = LOCATIONS[session.location] || LOCATIONS.avotu;
    const maxSpots = getRemainingSpots(session);

    modalBadge.textContent = info.label;
    document.getElementById("book-session-id").value = session.id;

    summaryBox.innerHTML = `
      <strong>${getSessionTitle(session)}</strong>
      <span>📅 ${formatLatvianDateFull(session.dateKey)} · plkst. ${session.timeStart} – ${session.timeEnd}</span>
      <span>📍 ${loc.address}</span>
      <span>🎟 Pieejamas vēl ${maxSpots} brīvas vietas · Cena: ${getSessionPrice(session)} € / pers.</span>
    `;

    seatsInput.value = "1";
    seatsInput.max = String(maxSpots);
    formErrorEl.hidden = true;
    bookingFormView.hidden = false;
    bookingSuccessView.hidden = true;

    updateBookingPriceSummary();
    bookingDialog.showModal();
  }

  seatsMinusBtn.addEventListener("click", () => {
    const cur = Number(seatsInput.value) || 1;
    if (cur > 1) {
      seatsInput.value = String(cur - 1);
      updateBookingPriceSummary();
    }
  });

  seatsPlusBtn.addEventListener("click", () => {
    if (!state.activeBookingSession) return;
    const maxSpots = getRemainingSpots(state.activeBookingSession);
    const cur = Number(seatsInput.value) || 1;
    if (cur < maxSpots) {
      seatsInput.value = String(cur + 1);
      updateBookingPriceSummary();
    }
  });

  paymentSelect.addEventListener("change", updateBookingPriceSummary);

  function closeDialogOnBackdrop(dialog) {
    dialog.addEventListener("click", (e) => {
      const rect = dialog.getBoundingClientRect();
      const clickedInDialog =
        rect.top <= e.clientY &&
        e.clientY <= rect.top + rect.height &&
        rect.left <= e.clientX &&
        e.clientX <= rect.left + rect.width;
      if (!clickedInDialog) dialog.close();
    });
  }

  closeDialogOnBackdrop(bookingDialog);
  closeDialogOnBackdrop(myBookingsDialog);

  closeBookingBtn.addEventListener("click", () => bookingDialog.close());
  doneBookingBtn.addEventListener("click", () => bookingDialog.close());
  closeMyBookingsBtn.addEventListener("click", () => myBookingsDialog.close());

  bookingForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.activeBookingSession) return;

    const name = document.getElementById("book-name").value.trim();
    const phone = document.getElementById("book-phone").value.trim();
    const email = document.getElementById("book-email").value.trim();
    const seats = Number(seatsInput.value) || 1;
    const payment = paymentSelect.value;
    const voucher = voucherInput.value.trim();
    const comment = document.getElementById("book-comment").value.trim();
    const consent = document.getElementById("book-consent").checked;

    if (!name || !phone || !email) {
      formErrorEl.textContent = "Lūdzu, aizpildi vārdu, tālruņa numuru un e-pasta adresi.";
      formErrorEl.hidden = false;
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      formErrorEl.textContent = "Lūdzu, ievadi korektu e-pasta adresi.";
      formErrorEl.hidden = false;
      return;
    }

    if (payment !== "invoice" && !voucher) {
      formErrorEl.textContent = "Lūdzu, ievadi dāvanu kartes kodu / numuru.";
      formErrorEl.hidden = false;
      return;
    }

    if (!consent) {
      formErrorEl.textContent = "Lūdzu, apstiprini piekrišanu saziņai par rezervāciju.";
      formErrorEl.hidden = false;
      return;
    }

    const session = state.activeBookingSession;
    const loc = LOCATIONS[session.location] || LOCATIONS.avotu;
    const unitPrice = getSessionPrice(session);
    const code = `NM-${Math.floor(100000 + Math.random() * 900000)}`;
    const isVoucher = payment !== "invoice";

    const record = {
      code,
      sessionId: session.id,
      title: getSessionTitle(session),
      dateKey: session.dateKey,
      timeStart: session.timeStart,
      timeEnd: session.timeEnd,
      locationAddress: loc.address,
      name,
      phone,
      email,
      seats,
      paymentLabel: PAYMENT_LABELS[payment],
      voucher: isVoucher ? voucher : "",
      totalEur: isVoucher ? 0 : seats * unitPrice
    };

    const sb = window.nordicSupabase;
    if (sb) {
      const submitBtn = bookingForm.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      const { error } = await sb.from("bookings").insert({
        code: record.code,
        session_id: session.id,
        title: record.title,
        date_key: session.dateKey,
        time_start: session.timeStart,
        time_end: session.timeEnd,
        location_address: record.locationAddress,
        name,
        phone,
        email,
        seats,
        payment,
        payment_label: record.paymentLabel,
        voucher: record.voucher,
        total_eur: record.totalEur,
        comment,
        status: "confirmed"
      });

      if (submitBtn) submitBtn.disabled = false;

      if (error) {
        formErrorEl.textContent = error.message || "Neizdevās veikt rezervāciju. Lūdzu, mēģini vēlreiz.";
        formErrorEl.hidden = false;
        return;
      }

      await syncFromSupabase(true);
    } else {
      session.remainingSpots = Math.max(0, session.remainingSpots - seats);
    }

    userBookings.unshift(record);
    saveLocalBookings(userBookings);
    state.lastCreatedBooking = record;

    reservationTicketEl.innerHTML = `
      <div><strong>Rezervācijas kods:</strong> ${record.code}</div>
      <div><strong>Meistarklase:</strong> ${record.title}</div>
      <div><strong>Laiks:</strong> ${formatLatvianDateFull(record.dateKey)}, ${record.timeStart} – ${record.timeEnd}</div>
      <div><strong>Vieta:</strong> ${record.locationAddress}</div>
      <div><strong>Dalībnieks:</strong> ${record.name} (${record.seats} pers.)</div>
      <div><strong>Apmaksa:</strong> ${record.paymentLabel}${record.voucher ? ` (${record.voucher})` : ` — ${record.totalEur},00 €`}</div>
    `;

    bookingForm.reset();
    document.getElementById("book-consent").checked = true;
    bookingFormView.hidden = true;
    bookingSuccessView.hidden = false;
    renderAll();
  });

  downloadIcsBtn.addEventListener("click", () => {
    const b = state.lastCreatedBooking;
    if (!b) return;

    const cleanDate = b.dateKey.replace(/-/g, "");
    const startClock = b.timeStart.replace(":", "") + "00";
    const endClock = b.timeEnd.replace(":", "") + "00";

    const icsLines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Nordic Macaron//Meistarklases//LV",
      "BEGIN:VEVENT",
      `UID:${b.code}@nordicmacaron.lv`,
      `DTSTAMP:${cleanDate}T090000Z`,
      `DTSTART:${cleanDate}T${startClock}`,
      `DTEND:${cleanDate}T${endClock}`,
      `SUMMARY:Nordic Macaron — ${b.title}`,
      `LOCATION:${b.locationAddress}`,
      `DESCRIPTION:Rezervācijas kods: ${b.code}. Dalībnieku skaits: ${b.seats}.`,
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob([icsLines], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nordic-macaron-${b.code.toLowerCase()}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  });

  function renderMyBookingsModal() {
    myBookingsListEl.innerHTML = "";
    if (userBookings.length === 0) {
      myBookingsListEl.innerHTML = `<p style="color:var(--text-muted)">Tev šobrīd nav saglabātu pieteikumu.</p>`;
      return;
    }

    for (const b of userBookings) {
      const card = document.createElement("div");
      card.className = "my-booking-card";
      card.innerHTML = `
        <div>
          <h4>${b.title} <span style="color:var(--accent)">(${b.code})</span></h4>
          <p>📅 ${formatLatvianDateFull(b.dateKey)} · ${b.timeStart} – ${b.timeEnd}</p>
          <p>📍 ${b.locationAddress}</p>
          <p>👤 ${b.name} · ${b.seats} pers. · ${b.paymentLabel}</p>
          <p style="margin-top:0.35rem;font-size:0.76rem">Lai pārceltu vai atceltu rezervāciju, raksti uz <a href="mailto:${contactEmailCurrent}" style="text-decoration:underline">${contactEmailCurrent}</a>, norādot kodu ${b.code}.</p>
        </div>
        <button type="button" class="btn-cancel-booking" data-hide-code="${b.code}" title="Noņemt no šī saraksta">Paslēpt</button>
      `;

      card.querySelector("[data-hide-code]")?.addEventListener("click", () => {
        userBookings = userBookings.filter((item) => item.code !== b.code);
        saveLocalBookings(userBookings);
        renderMyBookingsModal();
        renderAll();
      });

      myBookingsListEl.appendChild(card);
    }
  }

  openMyBookingsBtn.addEventListener("click", () => {
    renderMyBookingsModal();
    myBookingsDialog.showModal();
  });

  // Private Events Inquiry Form -> Supabase Postgres
  const privGuestsInput = document.getElementById("priv-guests");
  const privGuestsVal = document.getElementById("priv-guests-val");
  const privEstimate = document.getElementById("priv-estimate");
  const privDateInput = document.getElementById("priv-date");
  const privateForm = document.getElementById("private-event-form");
  const privateFeedback = document.getElementById("private-form-feedback");

  if (privDateInput) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    privDateInput.min = toDateKey(tomorrow);
    privDateInput.value = toDateKey(tomorrow);
  }

  if (privGuestsInput) {
    privGuestsInput.addEventListener("input", () => {
      const count = Number(privGuestsInput.value) || 8;
      privGuestsVal.textContent = String(count);
      privEstimate.textContent = `${count * 50} €`;
    });
  }

  if (privateForm) {
    privateForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("priv-name").value.trim();
      const phone = document.getElementById("priv-phone").value.trim();
      const email = document.getElementById("priv-email").value.trim();
      const occasion = document.getElementById("priv-occasion").value;
      const theme = document.getElementById("priv-theme").value;
      const preferredDate = document.getElementById("priv-date").value;
      const guests = Number(privGuestsInput.value) || 8;
      const notes = document.getElementById("priv-notes").value.trim();

      if (!name || !phone || !email) {
        privateFeedback.style.background = "#FCEAEA";
        privateFeedback.style.color = "#B93838";
        privateFeedback.textContent = "Lūdzu, norādi vārdu, tālruni un e-pasta adresi, lai varam sazināties!";
        privateFeedback.hidden = false;
        return;
      }

      const sb = window.nordicSupabase;
      if (sb) {
        const { error } = await sb.from("inquiries").insert({
          id: `INQ-${Math.floor(1000 + Math.random() * 9000)}`,
          occasion,
          theme,
          preferred_date: preferredDate || null,
          guests,
          name,
          phone,
          email,
          notes,
          status: "new"
        });
        if (error) {
          privateFeedback.style.background = "#FCEAEA";
          privateFeedback.style.color = "#B93838";
          privateFeedback.textContent = "Kļūda nosūtot pieprasījumu: " + error.message;
          privateFeedback.hidden = false;
          return;
        }
      }

      privateFeedback.style.background = "var(--sage-soft)";
      privateFeedback.style.color = "var(--sage)";
      privateFeedback.textContent = `Paldies, ${name}! Pieprasījums pasākumam "${occasion}" (${guests} pers.) ir saglabāts mūsu sistēmā. Sazināsimies 24h laikā!`;
      privateFeedback.hidden = false;
      privateForm.reset();
      privGuestsInput.value = "8";
      privGuestsVal.textContent = "8";
      privEstimate.textContent = "400 €";
    });
  }

  // Mobile Menu Toggle
  const mobileToggle = document.getElementById("mobile-toggle");
  const mainNav = document.getElementById("main-nav");
  if (mobileToggle && mainNav) {
    mobileToggle.addEventListener("click", () => {
      const isOpen = mainNav.classList.toggle("is-open");
      mobileToggle.setAttribute("aria-expanded", String(isOpen));
    });
    mainNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        mainNav.classList.remove("is-open");
        mobileToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  const yearEl = document.getElementById("current-year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Initial Load from Supabase
  syncFromSupabase(false);
})();
