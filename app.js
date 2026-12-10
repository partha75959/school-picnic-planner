const MENU = ["Fried rice and chilli chicken","Chicken biryani","Alu biryani","Chicken chaap","Regular menu"];
const MONTHS = [{year:2026,month:11,label:"December 2026"},{year:2027,month:0,label:"January 2027"}];
const selected = {preferred:new Set(), unavailable:new Set()};
const dateKey = (y,m,d) => `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
function renderCalendars(){
  const root=document.getElementById("calendars");
  root.innerHTML=MONTHS.map(({year,month,label})=>{
    const first=new Date(year,month,1).getDay(), total=new Date(year,month+1,0).getDate();
    let cells=Array(first).fill('<span class="day blank"></span>').join("");
    for(let d=1;d<=total;d++){
      const key=dateKey(year,month,d);
      const state=selected.preferred.has(key)?"preferred":selected.unavailable.has(key)?"unavailable":"";
      cells+=`<button type="button" class="day ${state}" data-date="${key}" aria-label="${d} ${label}, ${state||"not selected"}">${d}</button>`;
    }
    return `<section class="month"><h4>${label}</h4><div class="days">${["Su","Mo","Tu","We","Th","Fr","Sa"].map(x=>`<span class="day-label">${x}</span>`).join("")}${cells}</div></section>`;
  }).join("");
  root.querySelectorAll(".day[data-date]").forEach(btn=>btn.addEventListener("click",()=>{
    const key=btn.dataset.date;
    if(selected.preferred.has(key)){selected.preferred.delete(key);selected.unavailable.add(key);}
    else if(selected.unavailable.has(key)){selected.unavailable.delete(key);}
    else selected.preferred.add(key);
    renderCalendars();
  }));
}
renderCalendars();

function getClient(){
  const c=window.PICNIC_CONFIG||{};
  if(!c.SUPABASE_URL||c.SUPABASE_URL.includes("PASTE_")||!c.SUPABASE_ANON_KEY||c.SUPABASE_ANON_KEY.includes("PASTE_")) return null;
  return window.supabase.createClient(c.SUPABASE_URL,c.SUPABASE_ANON_KEY);
}
const form=document.getElementById("registration-form"), msg=document.getElementById("form-message"), submit=document.getElementById("submit-btn");
form.addEventListener("submit",async e=>{
  e.preventDefault(); msg.className="message"; msg.textContent="";
  const client=getClient();
  if(!client){showMessage("Please add your Supabase Project URL and Publishable key in config.js before publishing the website.","error");return;}
  const full_name=document.getElementById("full-name").value.trim();
  const contact_number=document.getElementById("contact").value.trim();
  const menu_preferences=[...document.querySelectorAll("#menu-options input:checked")].map(x=>x.value);
  if(!full_name){showMessage("Please enter your name.","error");return;}
  if(!contact_number){showMessage("Please enter your contact number.","error");return;}
  if(!menu_preferences.length){showMessage("Please select at least one menu preference.","error");return;}
  if(!selected.preferred.size){showMessage("Please select at least one date you are available.","error");return;}
  if([...selected.preferred].some(x=>selected.unavailable.has(x))){showMessage("A date cannot be both available and unavailable.","error");return;}
  const payload={full_name,contact_number,menu_preferences,preferred_dates:[...selected.preferred].sort(),unavailable_dates:[...selected.unavailable].sort(),notes:document.getElementById("notes").value.trim()||null};
  submit.disabled=true;submit.textContent="Submitting...";
  const {error}=await client.from("picnic_responses").insert(payload);
  submit.disabled=false;submit.innerHTML='Submit my response <span>→</span>';
  if(error){showMessage("Could not submit your response. Please try again or contact the organiser. ("+error.message+")","error");return;}
  form.reset();selected.preferred.clear();selected.unavailable.clear();renderCalendars();
  showMessage("Thank you! Your response has been submitted successfully.","success");
});
function showMessage(text,type){msg.textContent=text;msg.className="message show "+type;}
