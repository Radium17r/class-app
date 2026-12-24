const tg = window.Telegram && window.Telegram.WebApp;
if (tg) { tg.ready(); tg.expand(); }
const userName = tg?.initDataUnsafe?.user?.first_name || "دوست من";
const page = document.getElementById("page");
const nav = document.getElementById("nav");

// ---------- ذخیره‌سازی (مرحله‌ی بعد به سرور وصل می‌شود) ----------
function load(key) {
  try { return JSON.parse(localStorage.getItem(key)) || []; }
  catch { return []; }
}
function save(key, item) {
  const list = load(key);
  list.push({ ...item, date: new Date().toLocaleDateString("fa-IR") });
  try { localStorage.setItem(key, JSON.stringify(list)); }
  catch { alert("ذخیره نشد"); }
}

// ---------- ابزار ساخت عنصر ----------
function add(tag, text, parent = page) {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.appendChild(el);
  return el;
}

// ---------- صفحه‌ها: برای صفحه‌ی جدید، یک مورد اینجا اضافه کنید ----------
const PAGES = {
  home: { title: "خانه", show() {
    add("h2", CLASS_NAME);
    add("div", `سلام ${userName}! از پایین صفحه یک بخش را انتخاب کن.`).className = "card";
  }},

  exam: { title: "آزمون", show() {
    let i = 0, score = 0;
    const next = () => {
      page.innerHTML = "";
      if (i === QUESTIONS.length) {
        save("exams", { score, total: QUESTIONS.length });
        add("div", `نمره‌ی تو: ${score} از ${QUESTIONS.length}`).className = "card";
        return;
      }
      const item = QUESTIONS[i];
      add("div", item.q).className = "card";
      item.options.forEach((option, n) => {
        const b = add("button", option);
        b.className = "option";
        b.onclick = () => { if (n === item.answer) score++; i++; next(); };
      });
    };
    next();
  }},

  study: { title: "مطالعه", show() {
    add("h2", "ثبت مطالعه");
    const input = add("input", "");
    input.type = "number";
    input.placeholder = "امروز چند دقیقه خواندی؟";
    add("button", "ثبت").onclick = () => {
      const minutes = Number(input.value);
      if (minutes > 0 && minutes <= 1440) { save("study", { minutes }); open("report"); }
      else alert("عددی بین ۱ تا ۱۴۴۰ وارد کن");
    };
  }},

  report: { title: "گزارش", show() {
    add("h2", "گزارش من");
    const lines = [
      ...load("study").map(s => `${s.date}: ${s.minutes} دقیقه مطالعه`),
      ...load("exams").map(e => `${e.date}: آزمون ${e.score} از ${e.total}`),
    ];
    if (!lines.length) add("p", "هنوز چیزی ثبت نشده. از بخش مطالعه یا آزمون شروع کن.");
    lines.forEach(t => add("div", t).className = "card");
  }},
};

// ---------- جابه‌جایی بین صفحه‌ها ----------
function open(name) {
  page.innerHTML = "";
  [...nav.children].forEach(b => b.classList.toggle("active", b.dataset.page === name));
  PAGES[name].show();
}
Object.entries(PAGES).forEach(([name, p]) => {
  const b = add("button", p.title, nav);
  b.dataset.page = name;
  b.onclick = () => open(name);
});
open("home");
