/* ---------- 1. DATA ---------- */

// Supabase Connectiom
const SUPABASE_URL = "https://tfciczhabvklbhnvudup.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_VB_AmsUxHvU9TXLCATw2tg_hDZWmI2S";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Below are filled from Supabase when the page opens.

// Venue halls: key, n = name, loc = barangay, cap = max guests, rate = 5-hour rental (PHP)
const HALLS = [];

// Catering packages: key, n = name, rate = price per head (PHP), d = description, pop = "most popular"
const TIERS = [];

// Promotions: k = key, n = name, pct = discount %, on = switched on or off, d = description
const PROMOS = [];

// Reservations (R), loaded from the Supabase "reservations" table.

let R = [];

/* ---------- 2. HELPERS ---------- */
// view = current page, filter = status chip, q = search text,
// calHall = hall shown in calendar, calM = month shown in calendar
const TODAY = new Date();
TODAY.setHours(0, 0, 0, 0);
let view = "dashboard",
  filter = "All",
  q = "",
  calHall = 0,
  calM = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1);
// $ = querySelector, peso = format as PHP money
const $ = (s) => document.querySelector(s),
  peso = (n) => "₱" + Math.round(n).toLocaleString("en-PH");
// D = text date to Date object, fmt = nice display date 
const D = (s) => new Date(s + "T00:00:00"),
  fmt = (s) =>
    D(s).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
// pct = discount % of a promo 
const pct = (k) => {
  const p = PROMOS.find((x) => x.k === k);
  return p && p.on ? p.pct : 0;
};
// gross = hall rate + (guests x catering rate), net = gross after promo discount
const gross = (r) => HALLS[r.hall].rate + r.guests * TIERS[r.tier].rate,
  net = (r) => gross(r) * (1 - pct(r.promo) / 100);
// esc = makes user-typed text safe to show inside HTML
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
// toast = small message that pops up at the bottom for 2 seconds
const toast = (m) => {
  const t = $("#toast");
  t.textContent = m;
  t.classList.add("show");
  clearTimeout(t._);
  t._ = setTimeout(() => t.classList.remove("show"), 2200);
};
// pending = number of reservations still waiting for a decision
const pending = () => R.filter((r) => r.status === "Pending").length;

/* ---------- 3. NAVIGATION AND RENDERING ---------- */

// Sidebar Menu
function nav() {
  const items = [
    ["dashboard", "Dashboard"],
    ["reservations", "Reservations"],
    ["calendar", "Hall calendar"],
    ["rates", "Rates & promos"],
  ];
  $("#nav").innerHTML = items
    .map(
      ([k, l]) =>
        `<a tabindex="0" role="link" class="${view === k ? "on" : ""}" data-v="${k}">${l}${k === "reservations" && pending() ? `<em>${pending()}</em>` : ""}</a>`,
    )
    .join("");
}
// Clicking a menu item switches the page and updates the URL
$("#nav").addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (a) {
    view = a.dataset.v;
    history.replaceState(null, "", "#" + view);
    render();
  }
});
// Lets keyboard users open a menu item with the Enter key
$("#nav").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.dataset.v) e.target.click();
});
// Page title block (heading, subtitle and an optional button on the right)
function head(t, s, btn = "") {
  return `<div class="top"><div><h1>${t}</h1><p>${s}</p></div>${btn}</div>`;
}
// Draws the current page into <main>, then attaches that page's event handlers
function render() {
  nav();
  $("#main").innerHTML = { dashboard: vDash, reservations: vRes, calendar: vCal, rates: vRates }[
    view
  ]();
  if (view === "calendar") bindCal();
  if (view === "rates") bindRates();
  if (view === "reservations") bindRes();
  window.scrollTo(0, 0);
}
/* ---------- 4. PAGES ---------- */

/*  Dashboard: welcome banner, stat cards, next events, pending list, hall occupancy  */
function vDash() {
  const live = R.filter((r) => r.status !== "Cancelled"),
    conf = R.filter((r) => r.status === "Confirmed");
  const up = live
    .filter((r) => D(r.date) >= TODAY)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);
  return (
    `<section class="hero"><h1>Good day, <i>team</i></h1><p>${pending() ? pending() + " reservations are waiting for your decision." : "Everything is up to date."} Let’s make every celebration in Bauan unforgettable.</p>
      <div class="hb"><button class="btn gold" onclick="newRes()">Add walk-in booking</button><button class="btn ghost" onclick="view='reservations';render()">Review reservations</button></div></section>` +
    `<div class="stats"><div class="stat"><small>Awaiting review</small><strong>${pending()}</strong></div>
      <div class="stat"><small>Confirmed events</small><strong>${conf.length}</strong></div>
      <div class="stat"><small>Confirmed revenue</small><strong>${peso(conf.reduce((a, r) => a + net(r), 0))}</strong></div>
      <div class="stat"><small>Total Bookings</small><strong>${live.length}</strong></div></div>
 <div class="grid2"><div class="panel"><h2>Next events</h2>${up.map((r) => `<div class="ev"><div class="dt"><b>${D(r.date).getDate()}</b><span>${D(r.date).toLocaleDateString("en", { month: "short" }).toUpperCase()}</span></div>
   <div style="flex:1;min-width:0"><div class="name">${esc(r.name)}</div>
   <div class="muted">${r.type} · ${HALLS[r.hall].n} · ${r.guests} guests</div></div><span class="pill ${r.status}">${r.status}</span></div>`).join("")}</div>
 <div class="panel"><h2>Needs a decision</h2>${
   R.filter((r) => r.status === "Pending")
     .map(
       (r) =>
         `<div class="ev"><div style="flex:1;min-width:0"><div class="name">${esc(r.name)}</div>
           <div class="muted">${fmt(r.date)} · ${r.pay} deposit${r.pay === "Cash" ? " (48-hr hold)" : ""}</div></div>
           <button class="btn sm dark" onclick="openRes(${r.id})">Review</button></div>`,
     )
     .join("") || '<p class="muted">All caught up. No pending reservations.</p>'
 }</div></div>` +
    `<div class="panel" style="margin-top:18px"><h2>Bookings by hall</h2>${HALLS.map((h, i) => {
      const n = live.filter((r) => r.hall === i).length;
      return `<div class="occ"><span class="name">${h.n}</span><div class="track"><i style="width:${Math.max(6, (n / Math.max(live.length, 1)) * 100)}%"></i></div><b>${n}</b></div>`;
    }).join("")}</div>`
  );
}
/* Reservations: searchable, filterable table of all bookings */
function vRes() {
  return (
    head(
      "Reservations",
      "Every booking from the website, in one place.",
      `<button class="btn gold" onclick="newRes()">Add walk-in booking</button>`,
    ) +
    `<div class="panel"><div class="bar"><input id="q" type="search" placeholder="Search name or event" value="${esc(q)}" aria-label="Search reservations"><div class="chips" id="chips">${["All", "Pending", "Confirmed", "Cancelled"].map((f) => `<button class="${filter === f ? "on" : ""}" data-f="${f}">${f}</button>`).join(" ")}</div></div>
      <div class="tbl"><table><thead><tr><th>Client</th>
      <th>Event</th>
      <th>Hall</th>
      <th>Date</th>
      <th>Guests</th>
      <th>Net total</th>
      <th>Payment</th>
      <th>Status</th></tr></thead><tbody id="tb">${rows()}</tbody></table></div></div>`
  );
}
// Builds the table rows based on the current filter and search text
function rows() {
  const l = R.filter(
    (r) =>
      (filter === "All" || r.status === filter) &&
      (r.name + r.type).toLowerCase().includes(q.toLowerCase()),
  ).sort((a, b) => a.date.localeCompare(b.date));
  return (
    l
      .map(
        (r) =>
          `<tr class="row" onclick="openRes(${r.id})"><td><div class="name">${esc(r.name)}</div>
            <div class="muted">#${r.id}</div></td>
            <td>${r.type}</td>
            <td>${HALLS[r.hall].loc}</td>
            <td>${fmt(r.date)}<div class="muted">${r.slot}</div></td>
            <td>${r.guests}</td>
            <td>${peso(net(r))}</td>
            <td>${r.pay}</td>
            <td><span class="pill ${r.status}">${r.status}</span></td></tr>`,
      )
      .join("") ||
    '<tr><td colspan="8" class="muted">No reservations match. Try another filter or search.</td></tr>'
  );
}
// Search box filters as you type
function bindRes() {
  $("#q").oninput = (e) => {
    q = e.target.value;
    $("#tb").innerHTML = rows();
  };
  $("#chips").onclick = (e) => {
    if (e.target.dataset.f) {
      filter = e.target.dataset.f;
      render();
    }
  };
}
// Opens the pop-up with full booking details and Confirm / Cancel buttons
function openRes(id) {
  const r = R.find((x) => x.id === id),
    p = PROMOS.find((x) => x.k === r.promo);
  $("#dlg").innerHTML =
    `<div class="dlg"><span class="pill ${r.status}">${r.status}</span><h2>${esc(r.name)}</h2>
      <div class="muted">Reservation #${r.id} · ${r.contact}</div>
 <div class="kv"><div>Event</div><div>${r.type}</div><div>Hall</div><div>${HALLS[r.hall].n}</div><div>Date &amp; slot</div><div>${fmt(r.date)} · ${r.slot}</div><div>Guests</div><div>${r.guests} of ${HALLS[r.hall].cap} max</div><div>Catering</div><div>${TIERS[r.tier].n} (${peso(TIERS[r.tier].rate)}/head)</div><div>Promo</div><div>${p ? p.n : "None"} (−${pct(r.promo)}%)</div><div>Net total</div><div>${peso(net(r))}</div><div>Payment</div><div>${r.pay}${r.ref ? " · " + r.ref : ""}</div><div>Deposit</div><div>${peso(DEPOSIT)} to lock the date</div><div>Notes</div><div>${esc(r.notes) || "None"}</div></div>
 ${r.guests > HALLS[r.hall].cap ? '<p style="color:var(--red);font-weight:600">Guest count is over the hall’s capacity.</p>' : ""}
 <div class="acts"><button class="btn" onclick="dlg.close()">Close</button>${r.status !== "Cancelled" ? `<button class="btn" onclick="setS(${id},'Cancelled')">Cancel booking</button>` : ""}${r.status !== "Confirmed" ? `<button class="btn dark" onclick="setS(${id},'Confirmed')">Confirm reservation</button>` : ""}</div></div>`;
  $("#dlg").showModal();
}
// Changes a booking status and saves it to Supabase.
// Blocks confirming if the same hall, date and slot is already confirmed
async function setS(id, s) {
  const r = R.find((x) => x.id === id);
  if (
    s === "Confirmed" &&
    R.some(
      (o) =>
        o.id !== id &&
        o.status === "Confirmed" &&
        o.hall === r.hall &&
        o.date === r.date &&
        o.slot === r.slot,
    )
  ) {
    toast("That hall and slot is already confirmed");
    return;
  }
  const res = await db
    .from("reservations")
    .update({ status: s.toLowerCase() })
    .eq("seq", id)
    .select("seq");
  if (res.error || !res.data || !res.data.length) {
    toast(
      res.error && res.error.code === "23505"
        ? "That hall and slot is already reserved by another booking"
        : "Could not save the status. Please try again.",
    );
    return;
  }
  r.status = s;
  $("#dlg").close();
  render();
  toast(s === "Confirmed" ? "Reservation confirmed" : "Reservation cancelled");
}
// Opens the "Add walk-in booking" form
function newRes() {
  $("#dlg").innerHTML =
    `<div class="dlg"><h2>Add walk-in booking</h2>
      <div class="muted">For clients booking at the Poblacion office.</div>
      <div class="fl"><label class="w">Full name<input id="n_name"></label>
      <label>Mobile or email<input id="n_c"></label>
      <label>Event type<select id="n_t"><option>Wedding Reception<option>Birthday<option>Family Reunion<option>Christening<option>Gala</select></label>
      <label>Hall<select id="n_h">${HALLS.map((h, i) => `<option value="${i}">${h.n}`).join("")}</select></label>
      <label>Event date<input id="n_d" type="date" value="2027-01-30"></label>
      <label>Time slot<select id="n_s"><option>Morning<option>Afternoon<option>Evening</select></label>
      <label>Guests<input id="n_g" type="number" min="1" value="100"></label>
      <label class="w">Catering package<select id="n_p">${TIERS.map((t, i) => `<option value="${i}">${t.n} · ${peso(t.rate)}/head`).join("")}</select></label></div>
      <div class="acts"><button class="btn" onclick="dlg.close()">Cancel</button><button class="btn dark" onclick="addRes()">Save booking</button></div></div>`;
  $("#dlg").showModal();
}

// Returning clients are detected by name and get the repeat-client discount
async function addRes() {
  const name = $("#n_name").value.trim();
  if (!name) {
    toast("Enter the client’s full name");
    return;
  }
  const d = $("#n_d").value,
    hall = +$("#n_h").value,
    slot = $("#n_s").value;
  if (!d) {
    toast("Pick an event date");
    return;
  }
  if (
    R.some((o) => o.status === "Confirmed" && o.hall === hall && o.date === d && o.slot === slot)
  ) {
    toast("That hall and slot is already confirmed");
    return;
  }
  const promo = R.some(
    (r) => r.status !== "Cancelled" && r.name.toLowerCase() === name.toLowerCase(),
  )
    ? "repeat"
    : "first-time";
  const guests = +$("#n_g").value || 1,
    tier = +$("#n_p").value;
  const day = new Date();
  const row = {
    reference:
      "WI-" +
      String(day.getFullYear()).slice(2) +
      String(day.getMonth() + 1).padStart(2, "0") +
      String(day.getDate()).padStart(2, "0") +
      "-" +
      Math.random().toString(36).slice(2, 6).toUpperCase(),
    full_name: name,
    email: $("#n_c").value.trim() || "—",
    event_type: $("#n_t").value,
    hall_key: HALLS[hall].key,
    event_date: d,
    time_slot: slot.toLowerCase(),
    guests: guests,
    package_key: TIERS[tier].key,
    promo_key: promo,
    notes: "Walk-in at Poblacion office.",
    payment_mode: "cash",
    cash_arrangement: "office-visit",
    estimated_total: Math.round(
      (HALLS[hall].rate + guests * TIERS[tier].rate) * (1 - pct(promo) / 100),
    ),
    status: "pending",
  };
  const res = await db.from("reservations").insert(row).select("seq").single();
  if (res.error) {
    toast(
      res.error.code === "23505"
        ? "That hall and slot is already reserved"
        : "Could not save the booking. Please try again.",
    );
    return;
  }
  R.push(rowToR(Object.assign({ seq: res.data.seq }, row)));
  $("#dlg").close();
  view = "reservations";
  render();
  toast("Booking saved as a 48-hour hold");
}
/* Hall calendar: one month per hall, gold = confirmed, dashed = on hold */
function vCal() {
  const y = calM.getFullYear(),
    m = calM.getMonth(),
    first = new Date(y, m, 1).getDay(),
    days = new Date(y, m + 1, 0).getDate(),
    t = TODAY;
  let c = "";
  ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach(
    (d) => (c += `<div class="h">${d}</div>`),
  );
  for (let i = 0; i < first; i++) c += '<div class="day off"></div>';
  for (let d = 1; d <= days; d++) {
    const ds = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      ev = R.filter((r) => r.hall === calHall && r.date === ds && r.status !== "Cancelled");
    c += `<div class="day ${new Date(y, m, d).getTime() === t.getTime() ? "today" : ""}"><b>${d}</b>${ev.map((r) => `<span class="chip ${r.status}" title="${esc(r.name)} · ${r.slot}">${esc(r.name)}</span>`).join("")}</div>`;
  }
  return (
    head(
      "Hall calendar",
      "Gold is confirmed. Dashed is on hold.",
      `<div class="bar"><select id="ch" aria-label="Hall">${HALLS.map((h, i) => `<option value="${i}" ${i === calHall ? "selected" : ""}>${h.n}`).join("")}</select><button class="btn" id="pm">Previous</button><button class="btn" id="nm">Next</button></div>`,
    ) +
    `<div class="panel"><h2>${calM.toLocaleDateString("en", { month: "long", year: "numeric" })}</h2>
      <div class="cal">${c}</div></div>`
  );
}
// Hall dropdown and Previous / Next month buttons
function bindCal() {
  $("#ch").onchange = (e) => {
    calHall = +e.target.value;
    render();
  };
  $("#pm").onclick = () => {
    calM = new Date(calM.getFullYear(), calM.getMonth() - 1, 1);
    render();
  };
  $("#nm").onclick = () => {
    calM = new Date(calM.getFullYear(), calM.getMonth() + 1, 1);
    render();
  };
}
/* Rates & promos: edit hall rates, catering prices and promotions */
function vRates() {
  return (
    head(
      "Rates & promos",
      "Changes apply to new totals right away. The highest single discount wins.",
    ) +
    `<div class="panel" style="margin-bottom:18px"><h2>Venue session rates (5 hours)</h2>
      <div class="cards">${HALLS.map((h, i) => `<div class="rc"><h3>${h.n}</h3><div class="muted">${h.loc}, Bauan · up to ${h.cap} guests</div>
      <div class="money">₱<input type="number" min="0" step="500" value="${h.rate}" data-h="${i}" aria-label="${h.n} rate"></div></div>`).join("")}</div></div>
 <div class="panel" style="margin-bottom:18px"><h2>Catering per head</h2>
   <div class="cards">${TIERS.map((t, i) => `<div class="rc ${t.pop ? "pop" : ""}"><h3>${t.n}</h3><div class="muted">${t.d}</div>
   <div class="money">₱<input type="number" min="0" step="10" value="${t.rate}" data-t="${i}" aria-label="${t.n} price"> /head</div></div>`).join("")}</div></div>
 <div class="panel"><h2>Promotions</h2>${PROMOS.map((p, i) => `<div class="promo"><div><div class="name">${p.n}</div>
   <div class="muted">${p.d}</div></div>
   <label class="money" style="margin:0"><input type="number" min="0" max="50" style="width:70px" value="${p.pct}" data-p="${i}" aria-label="${p.n} percent">%</label>
   <label class="sw"><input type="checkbox" ${p.on ? "checked" : ""} data-o="${i}" aria-label="${p.n} active"><i></i></label></div>`).join("")}</div>`
  );
}
// Saves each change to Supabase straight away

async function saveRow(table, key, patch) {
  const res = await db.from(table).update(patch).eq("key", key).select("key");
  return !res.error && res.data && res.data.length > 0;
}
function bindRates() {
  document.querySelectorAll("[data-h]").forEach(
    (i) =>
      (i.onchange = async () => {
        const h = HALLS[i.dataset.h],
          v = +i.value;
        if (!(v >= 0) || !(await saveRow("halls", h.key, { rate: v }))) {
          i.value = h.rate;
          toast("Could not save the venue rate");
          return;
        }
        h.rate = v;
        toast("Venue rate updated");
      }),
  );
  document.querySelectorAll("[data-t]").forEach(
    (i) =>
      (i.onchange = async () => {
        const t = TIERS[i.dataset.t],
          v = +i.value;
        if (!(v >= 0) || !(await saveRow("packages", t.key, { price_per_head: v }))) {
          i.value = t.rate;
          toast("Could not save the catering price");
          return;
        }
        t.rate = v;
        toast("Catering price updated");
      }),
  );
  document.querySelectorAll("[data-p]").forEach(
    (i) =>
      (i.onchange = async () => {
        const p = PROMOS[i.dataset.p],
          v = +i.value;
        if (!(v >= 0 && v <= 100) || !(await saveRow("promos", p.k, { percent: v }))) {
          i.value = p.pct;
          toast("Could not save the promo");
          return;
        }
        p.pct = v;
        toast("Promo updated");
      }),
  );
  document.querySelectorAll("[data-o]").forEach(
    (i) =>
      (i.onchange = async () => {
        const p = PROMOS[i.dataset.o],
          on = i.checked;
        if (!(await saveRow("promos", p.k, { active: on }))) {
          i.checked = p.on;
          toast("Could not save the promo");
          return;
        }
        p.on = on;
        toast(on ? "Promo turned on" : "Promo turned off");
      }),
  );
}

/* ---------- 5. DASHBOARD LINE CHARTS ---------- */

// Totals per month, from the first to the last booking month (cancelled bookings excluded)
// count = number of reservations, rev = confirmed revenue after promo discount
function monthly() {
  const live = R.filter((r) => r.status !== "Cancelled");
  if (!live.length) return [];
  const keys = live.map((r) => r.date.slice(0, 7)).sort();
  let [y, m] = keys[0].split("-").map(Number);
  const [ey, em] = keys[keys.length - 1].split("-").map(Number);
  const out = [];
  while (y < ey || (y === ey && m <= em)) {
    const k = `${y}-${String(m).padStart(2, "0")}`;
    out.push({
      label: new Date(y, m - 1, 1).toLocaleDateString("en", { month: "short", year: "2-digit" }),
      count: live.filter((r) => r.date.startsWith(k)).length,
      rev: live
        .filter((r) => r.status === "Confirmed" && r.date.startsWith(k))
        .reduce((a, r) => a + net(r), 0),
    });
    if (++m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

// Short peso labels for chart axis 
const short = (n) => (n >= 1e6 ? "₱" + (n / 1e6).toFixed(1) + "M" : "₱" + Math.round(n / 1000) + "K");

// Draws one SVG line chart with hover.
// id = unique name, f = axis label formatter, isCount = whole-number axis, tf = tooltip text
function lineChart(id, labels, vals, f, isCount, tf) {
  const W = 600, H = 230, pl = 52, pr = 18, pt = 16, pb = 32;
  const max = Math.max(...vals, 1);
  const top = isCount ? Math.max(4, Math.ceil(max / 4) * 4) : max * 1.15;
  const x = (i) => pl + (i * (W - pl - pr)) / Math.max(vals.length - 1, 1);
  const y = (v) => pt + (H - pt - pb) * (1 - v / top);
  const band = (W - pl - pr) / Math.max(vals.length - 1, 1);
  const line = "M" + vals.map((v, i) => `${x(i)},${y(v)}`).join(" L");
  const area = `${line} L${x(vals.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  let grid = "";
  for (let t = 0; t <= 4; t++) {
    const v = (top / 4) * t;
    grid += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}"/>
      <text class="gt" x="${pl - 8}" y="${y(v) + 4}" text-anchor="end">${f(v)}</text>`;
  }
  // One hover column per month: invisible hit area + guide line + dot
  const points = vals
    .map(
      (v, i) => `<g class="pt p${i}">
      <rect class="hit" x="${x(i) - band / 2}" y="${pt}" width="${band}" height="${H - pt - pb}"/>
      <line class="guide" x1="${x(i)}" x2="${x(i)}" y1="${pt}" y2="${y(0)}"/>
      <circle class="dot" cx="${x(i)}" cy="${y(v)}" r="5"/></g>`,
    )
    .join("");

  const tips = vals
    .map((v, i) => {
      const txt = tf(v),
        w = Math.max(txt.length, labels[i].length) * 8 + 24,
        h = 42;
      const bx = Math.min(Math.max(x(i) - w / 2, 2), W - w - 2);
      const by = y(v) - h - 14 < 0 ? y(v) + 14 : y(v) - h - 14;
      return `<g class="tip t${i}"><rect x="${bx}" y="${by}" width="${w}" height="${h}" rx="10"/>
      <text class="tl" x="${bx + 12}" y="${by + 16}">${labels[i]}</text>
      <text class="tv" x="${bx + 12}" y="${by + 34}">${txt}</text></g>`;
    })
    .join("");
  // Shows only the month being hovered
  const css = vals
    .map((_, i) => `#${id}-svg:has(.p${i}:hover) .t${i}{opacity:1;transform:none}`)
    .join("");
  return `<svg id="${id}-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Line chart">
    <style>${css}</style>
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" style="stop-color:var(--gold);stop-opacity:.4"/>
      <stop offset="1" style="stop-color:var(--gold);stop-opacity:0"/>
    </linearGradient></defs>
    ${grid}
    <path d="${area}" fill="url(#${id})"/>
    <path class="ln" d="${line}"/>
    ${points}
    ${labels.map((l, i) => `<text class="gt" x="${x(i)}" y="${H - 10}" text-anchor="middle">${l}</text>`).join("")}
    ${tips}
  </svg>`;
}

const _vDash = vDash;
vDash = function () {
  const mo = monthly();
  const charts = mo.length
    ? `<div class="charts">
        <div class="panel"><h2>Reservations per month</h2>${lineChart("gc", mo.map((m) => m.label), mo.map((m) => m.count), (v) => Math.round(v), true, (v) => v + (v === 1 ? " reservation" : " reservations"))}</div>
        <div class="panel"><h2>Confirmed revenue per month</h2>${lineChart("gr", mo.map((m) => m.label), mo.map((m) => m.rev), short, false, peso)}</div>
      </div>`
    : "";
  return _vDash().replace('<div class="grid2">', charts + '<div class="grid2">');
};

/* ---------- 6. START-UP ---------- */

// dlg = the pop-up window used by booking details and the walk-in form
const dlg = $("#dlg");

// If the URL has a page name (e.g. dashboard.html#calendar), open that page first
const h = location.hash.slice(1);
if (["dashboard", "reservations", "calendar", "rates"].includes(h)) view = h;

// ----- Loading data from Supabase -----
const SLOT_LABEL = { morning: "Morning", afternoon: "Afternoon", evening: "Evening" };
const PAY_LABEL = { gcash: "GCash", maya: "Maya", bank: "Bank Transfer" };

// Turns one database row into the shape the pages above expect.

function rowToR(x) {
  const hall = HALLS.findIndex((h) => h.key === x.hall_key),
    tier = TIERS.findIndex((t) => t.key === x.package_key);
  if (hall < 0 || tier < 0) return null; // unknown hall or package, skip it
  const st = x.status === "rejected" ? "cancelled" : String(x.status || "pending");
  return {
    id: x.seq,
    name: String(x.full_name || ""),
    contact: esc(x.email || "—"),
    type: esc(x.event_type || "Event"),
    hall,
    date: x.event_date,
    slot: esc(SLOT_LABEL[x.time_slot] || x.time_slot),
    guests: x.guests,
    tier,
    promo: x.promo_key,
    pay: x.payment_mode === "online" ? esc(PAY_LABEL[x.online_channel] || "Online") : "Cash",
    ref: esc(x.payment_ref || ""),
    status: st.charAt(0).toUpperCase() + st.slice(1),
    notes: String(x.notes || ""),
  };
}

// Halls, catering packages and promos
async function loadPricing() {
  const [hr, pr, cr] = await Promise.all([
    db.from("halls").select("*").order("sort"),
    db.from("packages").select("*").order("sort"),
    db.from("promos").select("*").order("sort"),
  ]);
  const err = hr.error || pr.error || cr.error;
  if (err) throw err;
  HALLS.splice(0, HALLS.length, ...hr.data.map((x) => ({
    key: x.key, n: x.name, loc: x.barangay, cap: x.capacity, rate: Number(x.rate),
  })));
  TIERS.splice(0, TIERS.length, ...pr.data.map((x) => ({
    key: x.key, n: x.name, rate: Number(x.price_per_head), d: x.description || "", pop: x.popular ? 1 : 0,
  })));
  PROMOS.splice(0, PROMOS.length, ...cr.data.map((x) => ({
    k: x.key, n: x.name, pct: Number(x.percent), on: x.active, d: x.description || "",
  })));
}

// All reservations 
async function loadReservations() {
  const res = await db.from("reservations").select("*").order("event_date");
  if (res.error) throw res.error;
  R.splice(0, R.length, ...res.data.map(rowToR).filter(Boolean));
}

// Draw the first page once the data has arrived
nav();
$("#main").innerHTML = '<p class="muted">Loading…</p>';
loadPricing()
  .then(loadReservations)
  .then(render)
  .catch((err) => {
    console.error("Could not load the dashboard data:", err);
    $("#main").innerHTML =
      '<p class="muted">Could not load data from the database. (' +
      esc((err && err.message) || err) +
      ")</p>";
  });

// Pick up new customer bookings when the admin comes back to this browser tab
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState !== "visible" || view === "rates" || $("#dlg").open) return;
  try {
    await loadReservations();
    render();
  } catch (e) {}
});

// Show the signed-in admin's name and handle the Sign out button
(function () {
  var SESSION_KEY = "okasyonest_session";
  var LOGIN_URL = "admin.html";

  var s = null;

  try {
    s = JSON.parse(sessionStorage.getItem(SESSION_KEY));
  } catch (e) {}

  var me = document.getElementById("me");

  if (me && s && s.name) {
    me.textContent = s.name;
  }

  var btn = document.getElementById("signout");

  if (btn) {
    btn.addEventListener("click", function () {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);

      window.location.replace(LOGIN_URL);
    });
  }
})();
