const tg = window.Telegram && window.Telegram.WebApp;
if (tg) { tg.ready(); tg.expand(); }
const userName = tg?.initDataUnsafe?.user?.first_name || "دوست من";
const page = document.getElementById("page");
const nav = document.getElementById("nav");

// ---------- ارتباط با سرور ----------
async function api(action, extra = {}) {
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({ action, initData: tg?.initData, ...extra }),
    });
    const data = await res.json();
    if (data.error) { alert(data.error); return null; }
    return data;
  } catch { alert("ارتباط برقرار نشد. دوباره امتحان کن"); return null; }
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

  exam: { title: "آزمون", async show() {
    const wait = add("p", "در حال دریافت سؤال‌ها...");
    const data = await api("questions");
    if (!wait.isConnected) return;
    wait.remove();
    if (!data) return;
    const answers = [];
    const next = async () => {
      page.innerHTML = "";
      const item = data.questions[answers.length];
      if (!item) {
        const box = add("div", "در حال تصحیح...");
        box.className = "card";
        const r = await api("submit", { answers });
        box.textContent = r ? `نمره‌ی تو: ${r.score} از ${r.total}` : "نمره ثبت نشد";
        return;
      }
      add("div", item.q).className = "card";
      item.options.forEach((option, n) => {
        const b = add("button", option);
        b.className = "option";
        b.onclick = () => { answers.push(n + 1); next(); };
      });
    };
    next();
  }},

  study: { title: "مطالعه", show() {
    add("h2", "ثبت مطالعه");
    const input = add("input", "");
    input.type = "number";
    input.placeholder = "امروز چند دقیقه خواندی؟";
    const button = add("button", "ثبت");
    button.onclick = async () => {
      button.disabled = true;
      if (await api("study", { minutes: Number(input.value) })) open("report");
      else button.disabled = false;
    };
  }},

  report: { title: "گزارش", async show() {
    const title = add("h2", "گزارش من");
    const data = await api("report");
    if (!data || !title.isConnected) return;
    if (!data.rows.length) add("p", "هنوز چیزی ثبت نشده.");
    data.rows.reverse().forEach(r => {
      const date = new Date(r.date).toLocaleDateString("fa-IR");
      const text = r.type === "آزمون" ? `آزمون ${r.value} از ${r.total}` : `${r.value} دقیقه مطالعه`;
      add("div", `${date}: ${text}`).className = "card";
    });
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
