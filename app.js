
const MONTHS = [
  {year:2026, month:11, label:"December 2026"},
  {year:2027, month:0, label:"January 2027"}
];

const selected = {
  preferred: new Set(),
  unavailable: new Set()
};

const dateKey = (y,m,d) =>
  `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;

function renderCalendars(){
  const root = document.getElementById("calendars");

  root.innerHTML = MONTHS.map(({year,month,label}) => {
    const first = new Date(year,month,1).getDay();
    const total = new Date(year,month+1,0).getDate();

    let cells = Array(first)
      .fill('<span class="day blank"></span>')
      .join("");

    for(let d=1; d<=total; d++){
      const key = dateKey(year,month,d);

      const state = selected.preferred.has(key)
        ? "preferred"
        : selected.unavailable.has(key)
        ? "unavailable"
        : "";

      cells += `
        <button
          type="button"
          class="day ${state}"
          data-date="${key}"
          aria-label="${d} ${label}, ${state || "not selected"}"
        >${d}</button>
      `;
    }

    return `
      <section class="month">
        <h4>${label}</h4>
        <div class="days">
          ${["Su","Mo","Tu","We","Th","Fr","Sa"]
            .map(x => `<span class="day-label">${x}</span>`)
            .join("")}
          ${cells}
        </div>
      </section>
    `;
  }).join("");

  root.querySelectorAll(".day[data-date]").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.date;

      if(selected.preferred.has(key)){
        selected.preferred.delete(key);
        selected.unavailable.add(key);
      }
      else if(selected.unavailable.has(key)){
        selected.unavailable.delete(key);
      }
      else{
        selected.preferred.add(key);
      }

      renderCalendars();
    });
  });
}

renderCalendars();


// SUPABASE CONNECTION

function getClient(){
  const c = window.PICNIC_CONFIG || {};

  if(
    !c.SUPABASE_URL ||
    c.SUPABASE_URL.includes("PASTE_") ||
    !c.SUPABASE_ANON_KEY ||
    c.SUPABASE_ANON_KEY.includes("PASTE_")
  ){
    return null;
  }

  return window.supabase.createClient(
    c.SUPABASE_URL,
    c.SUPABASE_ANON_KEY
  );
}


// PUBLIC DATE VOTING RESULTS

const voteResultsRoot = document.getElementById("vote-results");
const voteSummaryRoot = document.getElementById("vote-summary");
const voteUpdatedRoot = document.getElementById("vote-updated");

let voteRefreshTimer = null;

function formatPicnicDate(value){
  const parts = String(value || "").split("-").map(Number);

  if(parts.length !== 3 || parts.some(Number.isNaN)){
    return String(value || "");
  }

  const date = new Date(parts[0],parts[1]-1,parts[2]);

  return new Intl.DateTimeFormat("en-IN",{
    weekday:"short",
    day:"numeric",
    month:"short",
    year:"numeric"
  }).format(date);
}

async function loadVoteResults(){
  const client = getClient();

  if(!client){
    voteSummaryRoot.innerHTML =
      '<span class="vote-total">Voting totals unavailable</span>';

    voteResultsRoot.innerHTML =
      '<p class="empty-results">Please try again later.</p>';

    return;
  }

  const {data,error} = await client.rpc("get_picnic_vote_totals");

  if(error){
    voteSummaryRoot.innerHTML =
      '<span class="vote-total">Voting totals unavailable</span>';

    voteResultsRoot.innerHTML =
      '<p class="empty-results">We could not load the date totals right now.</p>';

    return;
  }

  const rows = Array.isArray(data) ? data : [];

  const totalResponses = rows.length
    ? Number(rows[0].total_responses || 0)
    : 0;

  voteSummaryRoot.innerHTML = `
    <div class="vote-total-card">
      <strong>${totalResponses}</strong>
      <span>Total responses</span>
    </div>

    <div class="vote-total-card">
      <strong>${rows.length}</strong>
      <span>Dates with votes</span>
    </div>
  `;

  if(!rows.length){
    voteResultsRoot.innerHTML =
      '<p class="empty-results">No votes have been submitted yet. Be the first to register!</p>';
  }
  else{
    const maxVotes = Math.max(
      ...rows.map(row => Number(row.vote_count || 0)),
      1
    );

    voteResultsRoot.innerHTML = rows.map(row => {
      const count = Number(row.vote_count || 0);
      const width = Math.round((count / maxVotes) * 100);

      return `
        <div class="vote-row">
          <div class="vote-row-top">
            <span class="vote-date">
              ${formatPicnicDate(row.picnic_date)}
            </span>

            <strong>
              ${count} ${count === 1 ? "vote" : "votes"}
            </strong>
          </div>

          <div
            class="vote-track"
            role="img"
            aria-label="${count} votes"
          >
            <span style="width:${width}%"></span>
          </div>
        </div>
      `;
    }).join("");
  }

  voteUpdatedRoot.textContent =
    "Automatically refreshes every 30 seconds.";
}

function startVoteRefresh(){
  loadVoteResults();

  if(voteRefreshTimer){
    clearInterval(voteRefreshTimer);
  }

  voteRefreshTimer = setInterval(loadVoteResults,30000);
}

startVoteRefresh();


// REGISTRATION FORM

const form = document.getElementById("registration-form");
const msg = document.getElementById("form-message");
const submit = document.getElementById("submit-btn");

form.addEventListener("submit",async e => {
  e.preventDefault();

  msg.className = "message";
  msg.textContent = "";

  const client = getClient();

  if(!client){
    showMessage(
      "Please add your Supabase Project URL and Publishable key in config.js before publishing the website.",
      "error"
    );
    return;
  }

  const full_name = document
    .getElementById("full-name")
    .value
    .trim();

  const contact_number = document
    .getElementById("contact")
    .value
    .trim();


  // ONLY ONE MENU CAN BE SELECTED

  const selectedMenu = document.querySelector(
    '#menu-options input[name="menu_preference"]:checked'
  );

  if(!full_name){
    showMessage("Please enter your name.","error");
    return;
  }

  if(!contact_number){
    showMessage("Please enter your contact number.","error");
    return;
  }

  if(!selectedMenu){
    showMessage("Please select one menu preference.","error");
    return;
  }

  // Keep the Supabase column as an array,
  // but save only the one selected menu.

  const menu_preferences = [selectedMenu.value];

  if(!selected.preferred.size){
    showMessage(
      "Please select at least one date you are available.",
      "error"
    );
    return;
  }

  if(
    [...selected.preferred].some(
      x => selected.unavailable.has(x)
    )
  ){
    showMessage(
      "A date cannot be both available and unavailable.",
      "error"
    );
    return;
  }

  const payload = {
    full_name,
    contact_number,
    menu_preferences,
    preferred_dates:[...selected.preferred].sort(),
    unavailable_dates:[...selected.unavailable].sort(),
    notes:document.getElementById("notes").value.trim() || null
  };

  submit.disabled = true;
  submit.textContent = "Submitting...";

  const {error} = await client
    .from("picnic_responses")
    .insert(payload);

  submit.disabled = false;
  submit.innerHTML = 'Submit my response <span>→</span>';

  if(error){
    showMessage(
      "Could not submit your response. Please try again or contact the organiser. (" + error.message + ")",
      "error"
    );
    return;
  }

  form.reset();

  selected.preferred.clear();
  selected.unavailable.clear();

  renderCalendars();

  showMessage(
    "Thank you! Your response has been submitted successfully.",
    "success"
  );

  loadVoteResults();
});


// MESSAGE DISPLAY

function showMessage(text,type){
  msg.textContent = text;
  msg.className = "message show " + type;
}
