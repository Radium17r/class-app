const tg = window.Telegram?.WebApp;
tg?.ready(); tg?.expand();
document.documentElement.dataset.theme = tg?.colorScheme || "light";
const page = document.getElementById("page");
const nav = document.getElementById("nav");
let me, timerId;

async function api(action, extra = {}) {
  try {
    const res = await fetch(API_URL, { method: "POST",
      body: JSON.stringify({ action, initData: tg?.initData, ...extra }) });
    const data = await res.json();
    if (data.error) { alert(data.error); return null; }
    return data;
  } catch { alert("ارتباط برقرار نشد. دوباره امتحان کن"); return null; }
}
function add(tag, text = "", cls = "", parent = page) {
  const el = document.createElement(tag);
  el.textContent = text; el.className = cls;
  parent.appendChild(el);
  return el;
}
function button(text, action, cls = "", parent = page) {
  const b = add("button", text, cls, parent);
  b.onclick = async () => { b.disabled = true; await action(); b.disabled = false; };
  return b;
}
function field(label, value = "", options) {
  add("label", label);
  const el = add(options ? "select" : "input");
  options?.forEach(o => add("option", o, "", el).value = o);
  if (value) el.value = value;
  return el;
}
const fa = n => Number(n).toLocaleString("fa-IR");
const date = t => new Date(t).toLocaleDateString("fa-IR");

function profileForm(user = {}) {
  const name = field("نام و نام خانوادگی", user.name);
  const grade = field("پایه", user.grade, ["هفتم", "هشتم", "نهم", "دهم", "یازدهم", "دوازدهم", "پشت کنکور", "دانشجو"]);
  const major = field("رشته", user.field, ["عمومی", "ریاضی", "تجربی", "انسانی", "هنر", "زبان", "فنی‌وحرفه‌ای"]);
  const phone = field("شماره تماس (اختیاری)", user.phone);
  const goal = field("هدف مطالعه‌ی روزانه (دقیقه)", user.goal || 120);
  button(user.name ? "ذخیره‌ی تغییرات" : "ثبت‌نام", async () => {
    const profile = { name: name.value.trim(), grade: grade.value, field: major.value, phone: phone.value, goal: goal.value };
    if (await api("register", { profile })) await boot();
  });
}

const PAGES = {
  home: { title: "خانه", async show() {
    add("div", `سلام ${me.user.name}`, "card hero");
    const box = add("div", "در حال دریافت...", "card");
    const s = await api("stats");
    if (!s || !box.isConnected) return;
    const today = s.week[6].minutes;
    box.textContent = `مطالعه‌ی امروز: ${fa(today)} از ${fa(me.user.goal)} دقیقه`;
    add("i", "", "", add("div", "", "bar", box)).style.width = Math.min(100, today / me.user.goal * 100) + "%";
    button("آزمون‌ها", () => open("exams"));
    button("ثبت مطالعه", () => open("study"));
  }},
  exams: { title: "آزمون‌ها", async show() {
    const title = add("h2", "آزمون‌ها");
    const data = await api("exams");
    if (!data || !title.isConnected) return;
    if (!data.exams.length) add("p", "فعلاً آزمونی نداری.");
    data.exams.forEach(x => {
      const card = add("div", "", "card");
      add("b", x.title, "", card);
      add("p", x.score ? `نمره: ${x.score}` : x.closed ? "مهلت تمام شده" : `${fa(x.minutes)} دقیقه، فقط یک بار`, "", card);
      if (!x.score && !x.closed) button("شروع آزمون", async () => {
        const d = await api("start", { code: x.code });
        if (d && title.isConnected) runExam(x.code, d);
      }, "", card);
      if (x.score && x.closed) button("دیدن پاسخ‌ها", () => review(x.code), "ghost", card);
    });
  }},
  study: { title: "مطالعه", async show() {
    const title = add("h2", "مطالعه");
    const subject = field("درس");
    const minutes = field("چند دقیقه؟");
    minutes.type = "number";
    button("ثبت", async () => {
      if (await api("study", { subject: subject.value.trim(), minutes: minutes.value })) open("study");
    });
    const s = await api("stats");
    if (!s || !title.isConnected) return;
    const chart = add("div", "", "card chart");
    const max = Math.max(1, ...s.week.map(d => d.minutes));
    s.week.forEach(d => {
      const col = add("div", "", "", chart);
      add("small", fa(d.minutes), "", col);
      add("i", "", "", col).style.height = d.minutes / max * 90 + "px";
      add("small", new Date(d.date).toLocaleDateString("fa-IR", { weekday: "narrow" }), "", col);
    });
    add("p", `کل مطالعه: ${fa(s.total)} دقیقه، تعداد آزمون: ${fa(s.exams)}`);
  }},
  profile: { title: "پروفایل", show() {
    add("h2", "پروفایل");
    const card = add("div", "", "card");
    add("b", "اشتراک پرمیوم", "", card);
    add("p", me.mine ? "فعال (شاگرد مشاوره)" : me.premium ? `فعال تا ${date(me.until)}` : "غیرفعال", "", card);
    if (!me.mine) {
      add("p", `ماهی ${fa(me.price)} تومان، کارت‌به‌کارت به: ${me.card}`, "", card);
      const track = add("input", "", "", card);
      track.placeholder = "شماره پیگیری واریز";
      button("ثبت پرداخت", async () => {
        if (await api("pay", { track: track.value.trim() })) { track.value = ""; alert("ثبت شد. بعد از تأیید فعال می‌شود"); }
      }, "", card);
    }
    profileForm(me.user);
  }},
};

async function review(code) {
  const d = await api("review", { code });
  if (!d) return;
  page.innerHTML = "";
  d.items.forEach(x => {
    const card = add("div", "", "card");
    add("b", x.q, "", card);
    add("p", `جواب تو: ${x.yours}`, "", card);
    add("p", `جواب درست: ${x.right}`, "", card);
  });
}

function runExam(code, data) {
  const answers = {};
  let n = 0, done = false;
  const end = Date.now() + data.seconds * 1000;
  page.innerHTML = "";
  nav.hidden = true;
  const clock = add("div", "", "timer");
  const body = add("div");
  const finish = async () => {
    if (done) return;
    done = true;
    clearInterval(timerId);
    body.innerHTML = "";
    const box = add("div", "در حال تصحیح...", "card score", body);
    const r = await api("submit", { code, answers });
    nav.hidden = false;
    if (r) box.textContent = `نمره‌ی تو: ${fa(r.score)} از ${fa(r.total)}`;
    else { box.textContent = "نمره ثبت نشد"; button("تلاش دوباره", () => { done = false; return finish(); }, "", body); }
  };
  const next = () => {
    const item = data.questions[n];
    if (!item) return finish();
    body.innerHTML = "";
    add("p", `سؤال ${fa(n + 1)} از ${fa(data.questions.length)}`, "", body);
    add("div", item.q, "card question", body);
    item.options.forEach((o, k) => button(o, () => { answers[item.i] = k + 1; n++; next(); }, "ghost", body));
  };
  const tick = () => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    clock.textContent = `${fa(Math.floor(left / 60))}:${left % 60 < 10 ? "۰" : ""}${fa(left % 60)}`;
    if (!left) finish();
  };
  timerId = setInterval(tick, 500);
  next(); tick();
}

function open(name) {
  clearInterval(timerId);
  page.innerHTML = "";
  [...nav.children].forEach(b => b.classList.toggle("active", b.dataset.page === name));
  PAGES[name].show();
}
Object.entries(PAGES).forEach(([name, p]) => {
  const b = add("button", p.title, "", nav);
  b.dataset.page = name;
  b.onclick = () => open(name);
});
async function boot() {
  page.innerHTML = "";
  nav.hidden = true;
  add("div", "رادیوم", "card hero");
  const d = await api("me");
  if (!d) return button("تلاش دوباره", boot);
  if (!d.user) { add("p", "برای شروع ثبت‌نام کن. ماه اول پرمیوم رایگان است."); return profileForm(); }
  me = d;
  nav.hidden = false;
  open("home");
}
boot();
