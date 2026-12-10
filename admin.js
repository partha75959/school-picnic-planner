
const cfg = window.PICNIC_CONFIG || {};

const ready =
  typeof cfg.SUPABASE_URL === "string" &&
  cfg.SUPABASE_URL.startsWith("https://") &&
  typeof cfg.SUPABASE_ANON_KEY === "string" &&
  cfg.SUPABASE_ANON_KEY.length > 20;

const client = ready
  ? window.supabase.createClient(
      cfg.SUPABASE_URL,
      cfg.SUPABASE_ANON_KEY,
      {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false
        }
      }
    )
  : null;

const $ = id => document.getElementById(id);

function message(id, text, type = "error") {
  const el = $(id);
  if (!el) return;

  el.textContent = text;
  el.className = "message show " + type;
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function setDashboardVisible(visible) {
  $("login-view").hidden = visible;
  $("dashboard-view").hidden = !visible;
}

// CONFIGURATION CHECK

if (!ready) {
  message(
    "login-message",
    "Supabase configuration is missing or invalid. Check config.js."
  );
}

// ORGANISER LOGIN

$("login-form").addEventListener("submit", async e => {
  e.preventDefault();

  if (!client) return;

  const button = $("login-form").querySelector(
    'button[type="submit"]'
  );

  button.disabled = true;
  button.textContent = "Signing in...";

  $("login-message").textContent = "";

  try {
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
          "This organiser email is not confirmed. Check Supabase Authentication → Users.";
      }

      if (/network|fetch|timeout/i.test(detail)) {
        detail =
          "Connection problem. Check your internet connection and try again.";
      }

      message("login-message", detail);
    }

    // Successful login is handled by onAuthStateChange.

  } catch (error) {
    message(
      "login-message",
      "Login failed because of a connection problem. Please try again."
    );
  } finally {
    button.disabled = false;
    button.textContent = "Sign in";
  }
});

// LOAD ALL REGISTRATIONS

async function loadResponses() {
  if (!client) return;

  $("response-rows").innerHTML =
    '<tr><td colspan="8" class="empty">Loading...</td></tr>';

  try {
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
    const dateCounts = {};
    let voteTotal = 0;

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

    $("response-rows").innerHTML = rows.length
      ? rows.map(r => `
          <tr>
            <td><b>${escapeHtml(r.full_name)}</b></td>
            <td>${escapeHtml(r.contact_number || "—")}</td>
            <td>${escapeHtml((r.menu_preferences || []).join(", "))}</td>
            <td>${escapeHtml((r.preferred_dates || []).map(formatDate).join(", "))}</td>
            <td>${escapeHtml((r.unavailable_dates || []).map(formatDate).join(", "))}</td>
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

  } catch (error) {
    $("response-rows").innerHTML =
      '<tr><td colspan="8" class="empty">Unable to load registrations. Please refresh.</td></tr>';
  }
}

// DELETE REGISTRATION

$("response-rows").addEventListener("click", async e => {
  const button = e.target.closest(".delete-response");

  if (!button || !client) return;

  const id = button.dataset.id;
  const name = button.dataset.name;

  if (!id) return;

  if (!window.confirm(
    `Are you sure you want to permanently delete ${name}'s registration?\n\nThis cannot be undone.`
  )) return;

  button.disabled = true;
  button.textContent = "Deleting...";

  try {
    const { error } = await client
      .from("picnic_responses")
      .delete()
      .eq("id", id);

    if (error) {
      button.disabled = false;
      button.textContent = "Delete";

      message(
        "dashboard-message",
        "Could not delete registration: " + error.message
      );
      return;
    }

    message(
      "dashboard-message",
      `${name}'s registration deleted successfully.`,
      "success"
    );

    await loadResponses();

  } catch (error) {
    button.disabled = false;
    button.textContent = "Delete";

    message(
      "dashboard-message",
      "Connection problem while deleting registration."
    );
  }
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

// REFRESH BUTTON

$("refresh").addEventListener("click", loadResponses);

// SIGN OUT

$("logout").addEventListener("click", async () => {
  if (!client) return;

  const button = $("logout");
  button.disabled = true;

  try {
    const { error } = await client.auth.signOut();

    if (error) {
      message("dashboard-message", error.message);
    }
  } catch (error) {
    message(
      "dashboard-message",
      "Unable to sign out. Check your connection."
    );
  } finally {
    button.disabled = false;
  }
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

  const blob = new Blob(
    ["\uFEFF" + csv],
    { type: "text/csv;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = "picnic-registrations.csv";
  a.click();

  URL.revokeObjectURL(url);
});

// AUTHENTICATION AND SESSION MANAGEMENT

if (client) {
  client.auth.onAuthStateChange((event, session) => {

    if (session) {
      setDashboardVisible(true);

      if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
        // Run database requests outside the auth callback.
        setTimeout(() => loadResponses(), 0);
      }

    } else {
      setDashboardVisible(false);
      window.picnicRows = [];

      if (event === "SIGNED_OUT") {
        $("login-form").reset();
      }
    }
  });
} else {
  setDashboardVisible(false);
}
