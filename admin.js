
const cfg = window.PICNIC_CONFIG || {};

const ready =
  cfg.SUPABASE_URL &&
  !cfg.SUPABASE_URL.includes("PASTE_") &&
  cfg.SUPABASE_ANON_KEY &&
  !cfg.SUPABASE_ANON_KEY.includes("PASTE_");

const client = ready
  ? window.supabase.createClient(
      cfg.SUPABASE_URL,
      cfg.SUPABASE_ANON_KEY
    )
  : null;

const $ = id => document.getElementById(id);

function message(id, text, type = "error") {
  const el = $(id);
  el.textContent = text;
  el.className = "message show " + type;
}

if (!ready) {
  message(
    "login-message",
    "Add your Supabase Project URL and Publishable key in config.js first."
  );
}


// ORGANISER LOGIN

$("login-form").addEventListener("submit", async e => {
  e.preventDefault();

  if (!client) return;

  const { error } = await client.auth.signInWithPassword({
    email: $("email").value.trim(),
    password: $("password").value
  });

  if (error) {
    let detail = error.message;

    if (/invalid login credentials/i.test(detail)) {
      detail =
        "Email or password is incorrect. Check the organiser account in Supabase Authentication → Users.";
    }

    if (/email not confirmed/i.test(detail)) {
      detail =
        "This organiser email is not confirmed. In Supabase Authentication → Users, open the user and confirm the email.";
    }

    message("login-message", detail);
    return;
  }

  await showDashboard();
});


// SHOW DASHBOARD

async function showDashboard() {
  const {
    data: { session }
  } = await client.auth.getSession();

  if (!session) {
    $("login-view").hidden = false;
    $("dashboard-view").hidden = true;
    return;
  }

  $("login-view").hidden = true;
  $("dashboard-view").hidden = false;

  await loadResponses();
}


// LOAD ALL REGISTRATIONS

async function loadResponses() {
  $("response-rows").innerHTML =
    '<tr><td colspan="8" class="empty">Loading…</td></tr>';

  const { data, error } = await client
    .from("picnic_responses")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("response-rows").innerHTML =
      `<tr><td colspan="8" class="empty">${escapeHtml(error.message)}</td></tr>`;
    return;
  }

  const rows = data || [];

  $("total").textContent = rows.length;

  const menuCounts = {};
  let voteTotal = 0;

  const dateCounts = {};

  rows.forEach(r => {
    (r.menu_preferences || []).forEach(m => {
      menuCounts[m] = (menuCounts[m] || 0) + 1;
      voteTotal++;
    });

    (r.preferred_dates || []).forEach(d => {
      dateCounts[d] = (dateCounts[d] || 0) + 1;
    });
  });

  $("votes").textContent = voteTotal;

  const best = Object.entries(dateCounts)
    .sort((a, b) => b[1] - a[1])[0];

  $("top-date").textContent = best
    ? `${formatDate(best[0])} (${best[1]})`
    : "—";

  $("menu-summary").innerHTML =
    Object.entries(menuCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([m, n]) =>
        `<span style="display:inline-block;background:#f1f5f8;padding:7px 10px;border-radius:8px;margin:4px">
          ${escapeHtml(m)} · <b>${n}</b>
        </span>`
      )
      .join("") || "No menu votes yet.";

  // REGISTRATION TABLE WITH DELETE BUTTON

  $("response-rows").innerHTML = rows.length
    ? rows.map(r => `
        <tr>
          <td><b>${escapeHtml(r.full_name)}</b></td>

          <td>${escapeHtml(r.contact_number || "—")}</td>

          <td>
            ${escapeHtml((r.menu_preferences || []).join(", "))}
          </td>

          <td>
            ${escapeHtml((r.preferred_dates || []).map(formatDate).join(", "))}
          </td>

          <td>
            ${escapeHtml((r.unavailable_dates || []).map(formatDate).join(", "))}
          </td>

          <td>${escapeHtml(r.notes || "—")}</td>

          <td>
            ${r.created_at
              ? new Date(r.created_at).toLocaleString()
              : "—"}
          </td>

          <td>
            <button
              type="button"
              class="btn secondary delete-response"
              data-id="${escapeHtml(r.id)}"
              data-name="${escapeHtml(r.full_name || "this person")}"
              style="color:#b42318;border-color:#f0b7b2"
            >
              Delete
            </button>
          </td>
        </tr>
      `).join("")
    : '<tr><td colspan="8" class="empty">No registrations yet.</td></tr>';

  window.picnicRows = rows;
}


// DELETE A REGISTRATION

$("response-rows").addEventListener("click", async e => {
  const button = e.target.closest(".delete-response");

  if (!button) return;

  const id = button.dataset.id;
  const name = button.dataset.name;

  if (!id) return;

  const confirmed = window.confirm(
    `Are you sure you want to permanently delete ${name}'s registration?\n\nThis cannot be undone.`
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Deleting…";

  const { error } = await client
    .from("picnic_responses")
    .delete()
    .eq("id", id);

  if (error) {
    button.disabled = false;
    button.textContent = "Delete";

    message(
      "dashboard-message",
      "Could not delete this registration: " + error.message,
      "error"
    );

    return;
  }

  message(
    "dashboard-message",
    `${name}'s registration has been deleted successfully.`,
    "success"
  );

  await loadResponses();
});


// DATE FORMATTING

function formatDate(s) {
  return new Date(s + "T00:00:00").toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short"
    }
  );
}


// HTML SAFETY

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}


// REFRESH BUTTON

$("refresh").addEventListener("click", loadResponses);


// SIGN OUT

$("logout").addEventListener("click", async () => {
  await client.auth.signOut();
  showDashboard();
});


// EXPORT CSV

$("export").addEventListener("click", () => {
  const rows = window.picnicRows || [];

  const cols = [
    "full_name",
    "contact_number",
    "menu_preferences",
    "preferred_dates",
    "unavailable_dates",
    "notes",
    "created_at"
  ];

  const csv = [
    cols.join(","),
    ...rows.map(r =>
      cols.map(c =>
        '"' +
        String(
          Array.isArray(r[c])
            ? r[c].join("; ")
            : (r[c] ?? "")
        ).replace(/"/g, '""') +
        '"'
      ).join(",")
    )
  ].join("\r\n");

  const a = document.createElement("a");

  a.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv" })
  );

  a.download = "picnic-registrations.csv";
  a.click();

  URL.revokeObjectURL(a.href);
});


// SESSION CHECK

if (client) {
  client.auth.onAuthStateChange((_event, session) => {
    if (session) {
      showDashboard();
    } else {
      $("login-view").hidden = false;
      $("dashboard-view").hidden = true;
    }
  });

  showDashboard();
}
