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
const ICONS = {
  exam: "M7 3h10v18H7zM10 8h4M10 12h4M10 16h2",
  book: "M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-8 15-8 16 0",
};
function icon(name, parent) {
  const el = add("span", "", "icon", parent);
  el.innerHTML = `<svg viewBox="0 0 24 24"><path d="${ICONS[name]}"/></svg>`;
}
function tile(name, title, note, action) {
  const b = button("", action, "tile");
  icon(name, b);
  const t = add("span", "", "", b);
  add("b", title, "", t); add("small", note, "", t);
}
function empty(name, text, label, action) {
  const card = add("div", "", "card empty");
  icon(name, card); add("p", text, "", card);
  if (label) button(label, action, "", card);
}
function brand() {
  const h = add("div", "", "brand");
  add("small", "آکادمی مشاوره", "", h); add("strong", "رادیوم", "", h);
}
// تبدیل تاریخ شمسی (1405/10/20) به زمان
const latin = t => t.replace(/[۰-۹]/g, c => "۰۱۲۳۴۵۶۷۸۹".indexOf(c));
const shamsi = t => new Intl.DateTimeFormat("en-US-u-ca-persian", { year: "numeric", month: "2-digit", day: "2-digit" })
  .formatToParts(t).reduce((o, p) => ({ ...o, [p.type]: p.value }), {});
function fromShamsi(text) {
  const [y, m, d] = latin(text).split("/").map(Number);
  for (let i = -60; i < 800; i++) {
    const t = new Date(); t.setHours(12, 0, 0, 0); t.setDate(t.getDate() + i);
    const p = shamsi(t);
    if (+p.year === y && +p.month === m && +p.day === d) { t.setHours(0); return t.getTime(); }
  }
  return 0;
}
const toShamsi = t => { if (!t) return ""; const p = shamsi(t); return `${p.year}/${p.month}/${p.day}`; };
const fa = n => Number(n).toLocaleString("fa-IR");
const date = t => new Date(t).toLocaleDateString("fa-IR");

function profileForm(user = {}) {
  const first = field("نام", user.first);
  const last = field("نام خانوادگی", user.first ? user.name.slice(user.first.length).trim() : "");
  const grade = field("پایه", user.grade, ["هفتم", "هشتم", "نهم", "دهم", "یازدهم", "دوازدهم", "پشت کنکور", "دانشجو"]);
  const major = field("رشته", user.field, ["عمومی", "ریاضی", "تجربی", "انسانی", "هنر", "زبان", "فنی‌وحرفه‌ای"]);
  const phone = field("شماره موبایل", user.phone);
  const goal = field("هدف مطالعه‌ی روزانه (دقیقه)", user.goal || 120);
  button(user.name ? "ذخیره‌ی تغییرات" : "ثبت‌نام", async () => {
    if (!first.value.trim() || !last.value.trim()) return alert("نام و نام خانوادگی را وارد کن");
    const profile = { first: first.value.trim(), name: `${first.value.trim()} ${last.value.trim()}`, grade: grade.value, field: major.value, phone: phone.value, goal: goal.value };
    if (await api("register", { profile })) await boot();
  });
}

function coachForm(action, p = {}) {
  const name = field("نام و نام خانوادگی", p.name), phone = field("شماره موبایل", p.phone);
  const spec = field("تخصص (اختیاری)", p.spec), bio = field("معرفی کوتاه (اختیاری)", p.bio);
  button(action === "joinc" ? "ثبت درخواست" : "ذخیره", async () => {
    const profile = { name: name.value.trim(), phone: phone.value.trim(), spec: spec.value, bio: bio.value };
    if (await api(action, { profile })) await boot();
  });
}

const PAGES = {
  home: { title: "خانه", async show() {
    add("div", "رادیوم", "logo");
    add("div", `سلام ${me.user.first || me.user.name} 👋`, "card hero");
    if (me.coach) add("div", `مشاور تو: ${me.coach.name} ${me.coach.spec}\n${me.coach.bio}`, "card").style.whiteSpace = "pre-line";
    const box = add("div", "در حال دریافت...", "card");
    const s = await api("stats");
    if (!s || !box.isConnected) return;
    const today = s.week[6].minutes;
    if (s.left > 0) add("div", `⏳ ${fa(s.left)} روز تا کنکور`, "card score");
    if (s.streak) add("div", `🔥 ${fa(s.streak)} روز پشت‌سرهم ${s.streak >= 30 ? "🏆" : s.streak >= 10 ? "🥇" : s.streak >= 3 ? "⭐" : ""}`, "card");
    box.textContent = `مطالعه‌ی امروز: ${fa(today)} از ${fa(me.user.goal)} دقیقه`;
    add("i", "", "", add("div", "", "bar", box)).style.width = Math.min(100, today / me.user.goal * 100) + "%";
    tile("exam", "آزمون‌ها", "خودت را محک بزن", () => open("exams"));
    tile("book", "مطالعه", "امروز چقدر خواندی؟", () => open("study"));
    tile("user", "پروفایل", "مشخصات و اشتراک", () => open("profile"));
    tile("book", "برنامه‌ی هفتگی", "برنامه‌ی مشاورت", () => board("week", "برنامه‌ی هفتگی"));
    tile("user", "پرسش از مشاور", "پرمیوم ✨", () => board("ask", "پرسش و پاسخ"));
    tile("book", "برنامه‌ی من", "کارهای پیشنهادی مشاور", () => board("plan", "برنامه‌ی مطالعاتی"));
    tile("user", "اطلاعیه‌ها", "پیام‌های مشاور", () => board("news", "اطلاعیه‌ها"));
    tile("book", "جزوه و فایل", "منابع تو", () => board("file", "جزوه و فایل"));
    tile("exam", "رزرو مشاوره", "وقت‌های خالی", () => board("slot", "رزرو جلسه"));
    tile("user", "خواب و حال امروز", "اختیاری، فقط تو و مشاورت", () => board("mood", "خواب و حال"));
    tile("book", "گزارش پیشرفت", "درصدها و نقشه‌ی ضعف", () => report());
    button("دعوت دوست (یک هفته پرمیوم)", () => invite("r"), "ghost");
    tile("exam", "مرور غلط‌ها", "بعد از پایان مهلت آزمون", () => review(null));
  }},
  exams: { title: "آزمون‌ها", async show() {
    const title = add("h2", "آزمون‌ها");
    const data = await api("exams");
    if (!data || !title.isConnected) return;
    if (!data.exams.length) empty("exam", "آزمونی وجود ندارد");
    data.exams.forEach(x => {
      const card = add("div", "", "card");
      icon("exam", card); add("b", x.title, "", card);
      add("p", x.score ? `نمره: ${x.score}، رتبه: ${fa(x.rank)} ✨` : x.closed ? "مهلت تمام شده" : `${fa(x.minutes)} دقیقه، فقط یک بار`, "", card);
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
    const tests = field("چند تست زدی؟");
    tests.type = "number";
    let began = 0;
    try { began = Number(localStorage.getItem("timer")); } catch {}
    const watch = button(began ? "پایان تایمر" : "شروع تایمر", () => {
      if (!began) { began = Date.now(); watch.textContent = "پایان تایمر"; }
      else { minutes.value = Math.max(1, Math.round((Date.now() - began) / 60000)); began = 0; watch.textContent = "شروع تایمر"; }
      try { localStorage.setItem("timer", began); } catch {}
    }, "ghost");
    button("ثبت", async () => {
      if (await api("study", { subject: subject.value.trim(), minutes: minutes.value, tests: tests.value })) open("study");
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
    add("p", `شناسه‌ی تو: ${me.id}`, "", card);
    if (!me.mine && !me.counsellor) {
      add("p", `ماهی ${fa(me.price)} تومان، کارت‌به‌کارت به: ${me.card}`, "", card);
      const track = add("input", "", "", card);
      track.placeholder = "شماره پیگیری واریز";
      const coupon = add("input", "", "", card);
      coupon.placeholder = "کد تخفیف (اگر داری). اول کد را وارد کن";
      button("دیدن مبلغ و ثبت کد", async () => {
        const r = await api("coupon", { coupon: coupon.value.trim() });
        if (r) alert(`مبلغ با تخفیف: ${fa(r.price)} تومان`);
      }, "ghost", card);
      button("ثبت پرداخت", async () => {
        if (await api("pay", { track: track.value.trim(), coupon: coupon.value.trim() })) { track.value = ""; alert("ثبت شد. بعد از تأیید فعال می‌شود"); }
      }, "", card);
    }
    profileForm(me.user);
  }},
};

const DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
// لیست شاگردها؛ pick مشخص می‌کند زیر هر اسم چه دکمه‌هایی بیاید
async function studentList(pick) {
  const box = add("div", "در حال دریافت...");
  const d = await api("panel");
  if (!d || !box.isConnected) return;
  box.textContent = "";
  if (!d.students.length) empty("user", "هنوز شاگردی به شما وصل نشده", "کپی لینک دعوت", () => invite("c"));
  d.students.forEach(st => {
    const card = add("details", "", "card", box);
    add("summary", `${st.name} (${st.grade})`, "", card);
    pick(st, card);
  });
}
// برنامه‌ی هفتگی جدولی: هر خط = روز|درس|ساعت|تست
function newWeek(st) {
  page.innerHTML = "";
  add("h2", `برنامه‌ی هفتگی ${st.name}`);
  const rows = [], boxes = DAYS.map(day => {
    const card = add("div", "", "card");
    add("b", day, "", card);
    const list = add("div", "", "", card);
    const addRow = (values = []) => {
      const line = add("div", "", "cells", list);
      const inputs = ["درس", "ساعت", "تست"].map((hint, i) => {
        const el = add("input", "", "", line);
        el.placeholder = hint; el.value = values[i] || ""; el.maxLength = 40;
        return el;
      });
      rows.push({ day, inputs });
    };
    button("+ درس", () => addRow(), "ghost", card);
    return addRow;
  });
  button("کپی از برنامه‌ی قبلی", async () => {
    const d = await api("items", { kind: "week", to: st.id });
    if (!d?.items.length) return alert("برنامه‌ی قبلی نیست");
    d.items[0].text.split("\n").forEach(line => {
      const [day, ...values] = line.split("|");
      const i = DAYS.indexOf(day);
      if (i >= 0) boxes[i](values);
    });
  }, "ghost");
  button("ارسال برنامه", async () => {
    const text = rows.filter(r => r.inputs[0].value.trim())
      .sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day))
      .map(r => [r.day, ...r.inputs.map(i => i.value.replaceAll("|", " ").trim())].join("|")).join("\n");
    if (await api("post", { kind: "week", to: st.id, text })) { alert("برنامه ارسال شد"); open("cweek"); }
  });
}
function weekTable(text, card) {
  const table = add("table", "", "", card);
  ["روز|درس|ساعت|تست", ...text.split("\n")].forEach(line => {
    const tr = add("tr", "", "", table);
    line.split("|").forEach(c => add("td", c, "", tr));
  });
}
async function myExams() {
  const box = add("div");
  const d = await api("myexams");
  if (!d || !box.isConnected) return;
  if (!d.exams.length) empty("exam", "هنوز آزمونی ساخته نشده", "ساخت اولین آزمون", newExam);
  d.exams.forEach(x => button(`✏️ ${x.title}`, () => editExam(x.code), "ghost", box));
}
async function editExam(code) {
  const x = await api("getexam", { code });
  if (!x) return;
  page.innerHTML = "";
  add("h2", "ویرایش و پیش‌نمایش");
  const title = field("عنوان", x.title), minutes = field("زمان (دقیقه)", x.minutes);
  const due = field("مهلت شمسی", toShamsi(x.deadline)), key = field("کلید (یک عدد برای هر سؤال)", x.key);
  button("ذخیره و محاسبه‌ی دوباره‌ی نمره‌ها", async () => {
    const deadline = due.value.trim() ? fromShamsi(due.value.trim()) : 0;
    if (due.value.trim() && !deadline) return alert("تاریخ مهلت درست نیست");
    if (await api("update", { code, title: title.value, minutes: minutes.value, deadline, key: latin(key.value.trim()) })) alert("ذخیره شد");
  });
  button("کپی این آزمون", async () => { if (await api("copy", { code })) open("cexams"); }, "ghost");
  x.questions.forEach((q, i) => {
    const card = add("div", "", "card");
    add("b", `${fa(i + 1)}. ${q.q}`, "", card);
    q.options.forEach((o, k) => add("p", `${Number(x.key[i]) === k + 1 ? "✅" : "▫️"} ${o}`, "", card));
  });
}

let section = "all";
const manage = name => { section = name; page.innerHTML = ""; admin(); };
const COUNSELLOR_PAGES = {
  chome: { title: "خانه", async show() {
    add("div", "رادیوم", "logo");
    add("div", `سلام ${me.user.first || me.cprofile.name.split(" ")[0]} 👋`, "card hero");
    const stats = add("div", "", "card");
    stats.hidden = true;
    if (me.senior) {
      tile("user", "مشاورها", "تأیید، حذف و نظارت", () => manage("c"));
      tile("user", "همه‌ی شاگردها", "تعیین مشاور و پرمیوم", () => manage("s"));
      tile("book", "پرداخت‌ها", "تأیید واریزها", () => manage("p"));
    }
    tile("user", me.senior ? "پرونده‌ی شاگردها" : "شاگردهای من", "آزمون‌ها و گزارش پیشرفت", () => open("panel"));
    tile("exam", "ساخت آزمون", "تستی، PDF یا از بانک", () => open("cexams"));
    tile("book", "برنامه‌ی هفتگی", "تنظیم برای هر شاگرد", () => open("cweek"));
    tile("user", "پیام‌ها و جلسه‌ها", "سؤال‌ها، وقت‌ها و اطلاعیه", () => open("msgs"));
    button("لینک دعوت شاگرد", () => invite("c"), "ghost");
    if (!me.senior) return;
    const d = await api("admin");
    if (!d || !stats.isConnected) return;
    stats.hidden = false;
    stats.textContent = `${fa(d.counsellors.length)} مشاور، ${fa(d.students.length)} کاربر، ${fa(d.payments.length)} پرداخت منتظر تأیید`;
  }},
  panel: { title: "شاگردها", show() {
    add("div", "رادیوم", "logo");
    add("h2", "پنل مشاور");
    button("لینک دعوت شاگرد", () => invite("c"), "ghost");
    studentList((st, card) => {
      add("p", st.phone, "", card);
      if (!st.results.length) add("p", "هنوز آزمونی نزده", "", card);
      st.results.forEach(r => add("p", `${r.title}: ${r.percent === "" ? "-" : fa(r.percent) + "٪"}`, "", card));
      button("گزارش پیشرفت", () => report(st.id), "", card);
      [["plan", "کارها"], ["file", "جزوه (لینک)"], ["news", "پیام و بازخورد"], ["note", "یادداشت خصوصی"]].forEach(([k, t]) =>
        button(t, () => board(k, `${t}: ${st.name}`, st.id), "ghost", card));
    });
  }},
  cexams: { title: "ساخت آزمون", show() {
    add("h2", "آزمون‌سازی");
    tile("exam", "ساخت آزمون جدید", "تستی، عکس‌دار، PDF یا از بانک", newExam);
    myExams();
  }},
  cweek: { title: "برنامه هفتگی", show() {
    add("h2", "تنظیم برنامه‌ی هفتگی");
    studentList((st, card) => {
      button("برنامه‌ی جدید", () => newWeek(st), "", card);
      button("برنامه‌های قبلی", () => board("week", `برنامه‌های ${st.name}`, st.id), "ghost", card);
    });
  }},
  msgs: { title: "پیام‌ها", show() {
    add("h2", "پیام‌ها و جلسه‌ها");
    tile("user", "سؤال‌های شاگردها", "پاسخ بده", () => board("ask", "سؤال‌ها"));
    tile("user", "خواب و حال", "ثبت‌های شاگردها", () => board("mood", "خواب و حال"));
    tile("exam", "وقت‌های مشاوره", "ثبت و دیدن رزروها", () => board("slot", "وقت‌ها"));
    tile("book", "اطلاعیه‌ی گروهی", "به همه‌ی شاگردهایت", () => board("news", "اطلاعیه", "گروه:" + me.id));
  }},
};

function newExam() {
  page.innerHTML = "";
  add("h2", "ساخت آزمون");
  const title = field("عنوان"), minutes = field("زمان (دقیقه)", 10);
  const due = field("مهلت شمسی (اختیاری)، مثلاً 1405/10/20");
  const negative = field("نمره منفی", "", ["ندارد", "دارد"]);
  const show = field("نمایش", "", ["فقط شاگردهای من", "فهرست عمومی"]);
  const file = field("فایل PDF (اختیاری، زیر ۱۰ مگابایت)");
  file.type = "file"; file.accept = "application/pdf";
  const answerKey = field("کلید PDF، مثلاً 1423 (یک عدد برای هر سؤال)");
  add("p", "اگر PDF می‌گذاری، کادرهای سؤال پایین را خالی بگذار.");
  const list = add("div"), inputs = [];
  const more = () => {
    const card = add("div", "", "card", list);
    const make = text => { const i = add("input", "", "", card); i.placeholder = text; return i; };
    const q = make("متن سؤال"), topic = make("مبحث (مثلاً مشتق)");
    const img = make("عکس"); img.type = "file"; img.accept = "image/*"; options = [1, 2, 3, 4].map(n => make(`گزینه ${fa(n)}`));
    const right = add("select", "", "", card);
    [1, 2, 3, 4].forEach(n => add("option", `گزینه‌ی درست: ${fa(n)}`, "", right).value = n);
    inputs.push({ q, topic, img, options, right });
  };
  more();
  button("+ سؤال بعدی", more, "ghost");
  add("h2", "یا از بانک سؤال");
  const bankTopic = field("مبحث (خالی = استفاده نشود)"), bankCount = field("تعداد سؤال", 10);
  button("ثبت آزمون", async () => {
    const questions = inputs.filter(x => x.q.value.trim())
      .map(x => ({ q: x.q.value, topic: x.topic.value, file: x.img.files[0], options: x.options.map(o => o.value), right: x.right.value }));
    const exam = { title: title.value.trim(), minutes: Number(minutes.value), negative: negative.value === "دارد",
      open: show.value === "فهرست عمومی", questions };
    if (due.value.trim() && !(exam.deadline = fromShamsi(due.value.trim()))) return alert("تاریخ مهلت درست نیست");
    const read = f => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.readAsDataURL(f); });
    for (const q of exam.questions) {
      if (q.file?.size > 2e6) return alert("هر عکس باید زیر ۲ مگابایت باشد");
      if (q.file) q.img = await read(q.file);
      delete q.file;
    }
    const f = file.files[0];
    if (f) {
      if (f.size > 1e7) return alert("فایل بزرگ‌تر از ۱۰ مگابایت است");
      exam.pdf = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.readAsDataURL(f); });
      exam.key = answerKey.value.trim(); exam.questions = [];
    }
    if (bankTopic.value.trim() && !exam.pdf)
      exam.bank = { topic: bankTopic.value.trim(), count: Number(bankCount.value) || 10 };
    if (await api("create", { exam })) { alert("آزمون ساخته شد ✨"); open("cexams"); }
  });
}

async function admin(action = "admin", extra = {}) {
  let d = await api(action, extra);
  if (d && !d.counsellors) d = await api("admin");
  if (!d) return;
  page.innerHTML = "";
  add("h2", "مدیریت");
  if (section === "all" || section === "c") {
  button("ساخت لینک دعوت مشاور (یک‌بارمصرف)", async () => {
    const r = await api("cinvite");
    if (r) await invite("m", r.token);
  });
  }
  if (section === "all" || section === "p") {
  add("h2", "پرداخت‌ها");
  if (!d.payments.length) empty("user", "پرداخت تأییدنشده‌ای نیست");
  d.payments.forEach(p => button(`تأیید ${p.name}، پیگیری ${p.track}`, () => admin("approve", { row: p.row })));
  }
  if (section === "all" || section === "c") {
  add("h2", "نظارت بر مشاورها");
  if (!d.counsellors.length) empty("user", "هنوز مشاوری ثبت نشده");
  d.counsellors.forEach(c => {
    const card = add("details", "", "card");
    add("summary", c.pending ? `⏳ ${c.name} (در انتظار تأیید)` : c.name, "", card);
    add("p", `${c.spec} ${c.phone}`, "", card);
    add("p", `${fa(c.students)} شاگرد، ${fa(c.answered)} پاسخ، ${fa(c.waiting)} سؤال بی‌پاسخ`, "", card);
    d.students.filter(st => st.cid === c.id).forEach(st => button(`گزارش ${st.name}`, () => report(st.id), "ghost", card));
    if (c.id === me.id) return;
    if (c.pending) button("تأیید مشاور", () => admin("approvec", { cid: c.id }), "", card);
    button("حذف مشاور", () => confirm(`${c.name} حذف شود؟`) && admin("removec", { cid: c.id }), "ghost", card);
  });
  }
  if (section === "all" || section === "s") {
  add("h2", "دانش‌آموزها");
  d.students.forEach(s => {
    const card = add("div", "", "card");
    add("b", s.name, "", card);
    const pick = add("select", "", "", card);
    add("option", "بدون مشاور", "", pick).value = "";
    d.counsellors.filter(c => !c.pending).forEach(c => add("option", c.name, "", pick).value = c.id);
    pick.value = s.cid;
    pick.onchange = () => admin("assign", { student: s.id, counsellor: pick.value });
    button(s.mine ? "لغو پرمیوم رایگان" : "پرمیوم رایگان (شاگرد مشاوره)",
      () => admin("premium", { student: s.id, on: !s.mine }), "ghost", card);
  });
}

// یک صفحه‌ی مشترک برای پیام‌ها، برنامه، جزوه و وقت‌ها
async function board(kind, title, to = "") {
  page.innerHTML = "";
  add("h2", title);
  const boss = me.counsellor;
  const reload = () => board(kind, title, to);
  const canPost = kind === "week" ? false : kind === "ask" || kind === "mood" ? !to : boss && (to || kind === "slot");
  if (canPost) {
    const input = add("textarea");
    input.placeholder = { slot: "مثلاً شنبه ساعت ۱۷", mood: "چند ساعت خوابیدی؟ حالت چطور است؟", file: "عنوان و لینک فایل" }[kind] || "بنویس...";
    button("ثبت", async () => { if (await api("post", { kind, to, text: input.value.trim() })) reload(); });
  }
  if (kind === "ask" && !boss && !me.coach) add("p", "هنوز مشاوری به تو وصل نشده، پس کسی سؤالت را نمی‌بیند.");
  const d = await api("items", { kind, to });
  if (!d) return;
  if (!d.items.length) empty(kind === "plan" || kind === "file" ? "book" : "user", "هنوز چیزی اینجا نیست");
  d.items.forEach(x => {
    const card = add("div", "", "card");
    add("small", `${x.name} ${date(x.time)}`, "", card);
    if (kind === "week" && x.text.includes("|")) weekTable(x.text, card);
    else add("p", x.text, "", card).style.whiteSpace = "pre-line";
    const link = x.text.match(/https:\/\/\S+/);
    if (link) button("باز کردن لینک", () => tg.openLink(link[0]), "ghost", card);
    if (x.reply) add("b", x.reply, "", card);
    const act = reply => async () => { if (await api("act", { key: x.key, reply })) reload(); };
    if (kind === "plan") x.done ? add("p", "✅ انجام شد", "", card) : !boss && button("انجام دادم", act(), "", card);
    if (kind === "slot" && !boss && !x.reply) button("رزرو", act(), "", card);
    if (kind === "ask" && boss && !x.reply) {
      const answer = add("textarea", "", "", card);
      button("ارسال پاسخ", () => act(answer.value.trim())(), "", card);
    }
  });
  }
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); alert("کپی شد"); }
  catch { add("textarea").value = text; alert("متن را از کادر پایین صفحه کپی کن"); }
}
function invite(type, value) {
  // APP_LINK را در data.js بگذارید
  if (typeof APP_LINK === "undefined") return alert("لینک مینی‌اپ هنوز تنظیم نشده");
  return copy(`${APP_LINK}?startapp=${type}${value || me.id}`);
}
async function report(student) {
  const d = await api("report", { student });
  if (!d) return;
  page.innerHTML = "";
  add("h2", `گزارش ${d.name}`);
  const lines = [`گزارش ${d.name}، ${date(Date.now())}`];
  const section = (title, list, unit, percent) => {
    add("h2", title); lines.push("", title);
    if (!list.length) empty("book", "هنوز داده‌ای نیست");
    list.forEach(([k, v]) => {
      const text = `${k}: ${fa(v)}${unit}`;
      lines.push(text);
      const card = add("div", text, "card");
      if (percent) add("i", "", "", add("div", "", "bar", card)).style.width = Math.max(0, v) + "%";
    });
  };
  section("درصد آزمون‌ها", d.exams, "٪", true);
  section("نقشه‌ی ضعف (ضعیف‌ترین بالا)", d.topics, "٪", true);
  section("مطالعه‌ی هفته", d.subjects, " دقیقه");
  section("علت غلط‌ها", d.why, " بار");
  button("کپی گزارش برای ارسال", () => copy(lines.join("\n")));
}

async function review(code) {
  const d = await api(code ? "review" : "wrong", { code });
  if (!d) return;
  page.innerHTML = "";
  if (!d.items.length) empty("exam", "غلطی برای مرور نیست");
  d.items.forEach(x => {
    const card = add("div", "", "card");
    if (x.due) add("small", "⏰ وقت مرور امروز", "", card);
    add("b", x.q, "", card);
    add("p", `جواب تو: ${x.yours}`, "", card);
    add("p", `جواب درست: ${x.right}`, "", card);
    if (!code) ["بلد نبودم", "بی‌دقتی", "کمبود وقت"].forEach(w => button(w, async () => {
      if (await api("post", { kind: "why", text: `${w}: ${x.q}` })) alert("ثبت شد");
    }, "ghost", card));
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
    page.classList.remove("split");
    clearInterval(timerId);
    body.innerHTML = "";
    const box = add("div", "در حال تصحیح...", "card score", body);
    const r = await api("submit", { code, answers });
    nav.hidden = false;
    if (r) box.textContent = `✨ ${fa(r.percent)}٪ ✨ درست: ${fa(r.score)} از ${fa(r.total)}`;
    else { box.textContent = "نمره ثبت نشد"; button("تلاش دوباره", () => { done = false; return finish(); }, "", body); }
  };
  const next = () => {
    const item = data.questions[n];
    if (!item) return finish();
    body.innerHTML = "";
    add("p", `سؤال ${fa(n + 1)} از ${fa(data.questions.length)}`, "", body);
    add("div", item.q, "card question", body);
    if (item.img) add("img", "", "photo", body).src = `https://drive.google.com/thumbnail?id=${item.img}&sz=w1000`;
    item.options.forEach((o, k) => button(o, () => { answers[item.i] = k + 1; n++; next(); }, "ghost", body));
  };
  const tick = () => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    clock.textContent = `${fa(Math.floor(left / 60))}:${left % 60 < 10 ? "۰" : ""}${fa(left % 60)}`;
    if (!left) finish();
  };
  timerId = setInterval(tick, 500);
  const sheet = () => {
    page.classList.add("split");
    const key = "a_" + code;
    try { Object.assign(answers, JSON.parse(localStorage.getItem(key))); } catch {}
    const view = add("iframe", "", "pdf", body);
    view.src = `https://drive.google.com/file/d/${data.pdf}/preview`;
    const handle = add("div", "⇅ بکش", "handle", body);
    handle.onpointerdown = e => handle.setPointerCapture(e.pointerId);
    handle.onpointermove = e => {
      if (e.buttons) view.style.height = Math.max(80, e.clientY - view.getBoundingClientRect().top) + "px";
    };
    const list = add("div", "", "answers", body);
    data.questions.forEach((item, k) => {
      const row = add("div", "", "row", list);
      add("b", fa(k + 1), "", row);
      const dots = [1, 2, 3, 4].map(v => {
        const dot = add("button", fa(v), answers[item.i] === v ? "dot on" : "dot", row);
        dot.onclick = () => {
          if (answers[item.i] === v) delete answers[item.i]; else answers[item.i] = v;
          dots.forEach((d, j) => d.classList.toggle("on", answers[item.i] === j + 1));
          try { localStorage.setItem(key, JSON.stringify(answers)); } catch {}
        };
        return dot;
      });
    });
    button("ثبت نهایی", () => {
      const blank = data.questions.length - Object.keys(answers).length;
      if (confirm(`${fa(blank)} سؤال بی‌جواب است. ثبت شود؟`)) return finish();
    }, "", list);
  };
  data.pdf ? sheet() : next(); tick();
}

let pages = PAGES;
function open(name) {
  clearInterval(timerId);
  page.classList.remove("split");
  page.innerHTML = "";
  [...nav.children].forEach(b => b.classList.toggle("active", b.dataset.page === name));
  pages[name].show();
}
function buildNav() {
  const coachPages = { ...COUNSELLOR_PAGES, profile: { title: "پروفایل", show() {
    add("h2", "پروفایل مشاور");
    button("کپی لینک دعوت شاگرد", () => invite("c"), "ghost");
    coachForm("cprofile", me.cprofile);
  }}};
  if (me.senior) coachPages.boss = { title: "مدیر", show() { section = "all"; admin(); } };
  pages = me.counsellor ? coachPages : PAGES;
  nav.innerHTML = "";
  const tabs = me.counsellor ? ["chome", "panel", "cexams", me.senior ? "boss" : "msgs", "profile"] : Object.keys(pages);
  tabs.map(name => [name, pages[name]]).forEach(([name, p]) => {
    const b = add("button", p.title, "", nav);
    b.dataset.page = name;
    b.onclick = () => open(name);
  });
}
async function boot() {
  page.innerHTML = "";
  nav.hidden = true;
  brand();
  const d = await api("me");
  if (!d) return button("تلاش دوباره", boot);
  if (d.pending) return add("div", "درخواستت ثبت شد. بعد از تأیید مدیر، پنل مشاور باز می‌شود.", "card");
  if (!d.user && tg?.initDataUnsafe?.start_param?.startsWith("m")) {
    add("h2", "ثبت‌نام مشاور");
    return coachForm("joinc");
  }
  if (!d.user) { add("p", `برای شروع ثبت‌نام کن. ماه اول پرمیوم رایگان است. شناسه‌ی تو: ${d.id}`); return profileForm(); }
  me = d;
  nav.hidden = false;
  buildNav();
  open(me.counsellor ? "chome" : "home");
}
boot();
