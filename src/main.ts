import { effort, fields, held, labels, questions } from "./model";
import type { Field, Graded, Snapshot } from "./model";

declare const __FICTIONAL_SNAPSHOT__: Snapshot;
const data = __FICTIONAL_SNAPSHOT__;
const get = <T extends HTMLElement = HTMLElement>(id: string) => {
  const el = document.getElementById(id);
  if (!el) throw new Error("Missing panel element " + id);
  return el as T;
};
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
const picker = get<HTMLSelectElement>("scenario");
const record = get("record");
const dateLabel = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});
const dateText = (iso: string) => dateLabel.format(new Date(iso + "T00:00:00Z"));
const money = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const dollars = (cents: number) => money.format(cents / 100);

function payEvidence(el: HTMLElement, result: Graded) {
  const [count, total] = result.counts.pay;
  const grid = node("div", "", "grid");
  grid.setAttribute("aria-hidden", "true");
  const legend = node("ul", "", "legend");
  const amounts = [
    [count, "Met the pay terms", "met"],
    [result.missing, "No range in the ad", "missing"],
    [result.below, "Offer below range", "below"],
  ] as const;
  if (count + result.missing + result.below !== total) throw new Error("Incomplete pay summary");
  for (const [amount, label, name] of amounts) {
    if (!amount) continue;
    for (let n = 0; n < amount; n++) grid.append(node("span", "", name));
    const row = node("li");
    row.append(node("i", "", name), node("span", label), node("b", String(amount)));
    legend.append(row);
  }
  el.append(grid, legend);
  if (result.example) {
    const { published, delivered, minimumCents, maximumCents, offeredCents } = result.example;
    const comparison = node("dl", "", "prices");
    const pair = (a: string, b: string) => {
      const div = node("div");
      div.append(node("dt", a), node("dd", b));
      comparison.append(div);
    };
    pair("Advertised annual base", dollars(minimumCents) + "–" + dollars(maximumCents));
    pair("Two offers", dollars(offeredCents) + " each");
    el.append(comparison);
    const detail = node("details", "", "trace");
    const dates = node("dl");
    dates.append(
      node("dt", dateText(published)),
      node("dd", "The original ad and the approved budget both listed " +
        dollars(minimumCents) + "–" + dollars(maximumCents) + " in annual base pay."),
      node("dt", dateText(delivered)),
      node("dd", "The written offer for that same role, level and location reached the applicant. Its base pay was " +
        dollars(offeredCents) + ", a gap of " + dollars(minimumCents - offeredCents) + "."),
    );
    detail.append(node("summary", "Trace one of the two offers"), dates);
    el.append(detail);
  }
  el.append(node("p", "The pay check covers each hiring campaign once. We checked the first ad against the approved range and any comparable written offers. Bonuses stay separate.", "note"));
}

function explain(el: HTMLElement, key: Field, result: Graded) {
  const [yes, total] = result.counts[key];
  const heading = {
    opening: "Every opening had approval",
    pay: yes + " of " + total + " campaigns met the pay terms",
    process: "One extra assignment",
    update: "Four applicants heard back late",
    decision: "Two decisions missed the deadline",
  };
  const evidence = {
    opening: [
      "All 40 hiring campaigns had approval, a working application route and evidence that the employer considered applicants.",
      "The first ads matched the role, work location, hours and employment type. Each hiring campaign counts once, including any reposts.",
    ],
    process: [
      "For 39 of 40 campaigns, the employer stayed within the steps and time it had disclosed.",
      "One ad listed a 15-minute screen and a 45-minute interview. Applicants on one hiring path also had to complete a four-hour assignment.",
    ],
    update: [
      "The employer promised an update within 14 days of applying. For 196 of 200 applications, a specific next step or answer arrived in time.",
      "The other four arrived on day 18. Automatic receipts and generic holding messages do not qualify as updates.",
    ],
    decision: [
      "For 48 of 50 first interviews, the employer delivered a final answer within the promised 30 days.",
      "One answer arrived on day 35. One internal decision never reached the applicant within the deadline. The check uses the date of delivery to the right applicant.",
    ],
  };
  const title = node("h3", heading[key]);
  el.replaceChildren(node("h2", labels[key] + " evidence"), title);
  if (key === "pay") payEvidence(el, result);
  else for (const text of evidence[key]) el.append(node("p", text));

  const ask = node("div", "", "ask");
  ask.append(node("h3", "Ask before applying"), node("p", questions[key]));
  el.append(ask);
}

function showEvidence(result: Graded) {
  const items = node("section", "", "ledger");
  const proof = node("section", "", "proof");
  const list = node("div", "", "rows");
  const title = node("h2", "Hiring record");
  title.id = "ledgerTitle";
  items.setAttribute("aria-labelledby", title.id);
  proof.id = "proof";
  proof.tabIndex = -1;
  proof.setAttribute("aria-label", "Selected evidence");
  const caption = node("div", "", "columns");
  caption.append(node("span", "Check"), node("span", "Met / total"), node("span", "Rate"));
  items.append(title, caption, list);
  const buttons = new Map<Field, HTMLButtonElement>();
  function select(key: Field, interaction: boolean) {
    for (const [field, item] of buttons) item.setAttribute("aria-pressed", String(field === key));
    explain(proof, key, result);
    if (interaction) {
      get("announce").textContent = labels[key] + " evidence. " + proof.querySelector("h3")!.textContent;
      if (window.matchMedia("(max-width: 759px)").matches) {
        proof.focus({ preventScroll: true });
        proof.scrollIntoView({ block: "start" });
      }
    }
  }
  for (const key of ["pay", ...fields.filter(f => f !== "pay")] as Field[]) {
    const [yes, total] = result.counts[key];
    const rate = ((100 * yes) / total).toLocaleString("en-US", {maximumFractionDigits: 1}) + "%";
    const btn = node("button");
    btn.type = "button";
    btn.dataset.field = key;
    btn.setAttribute("aria-controls", proof.id);
    btn.append(node("span", labels[key]), node("span", yes + " / " + total), node("span", rate));
    btn.addEventListener("click", () => select(key, true));
    buttons.set(key, btn);
    list.append(btn);
  }
  items.append(node("p", "Select a check to see the records behind it.", "aside"));
  record.className = "evidence";
  record.append(items, proof);
  select("pay", false);
}

function display(id: string) {
  record.replaceChildren();
  record.className = "";
  get("reviewed").textContent = "";
  get("letter").textContent = "";
  get("letter").removeAttribute("aria-label");
  get("revision").hidden = true;
  get("change").textContent = "";
  get("compare").textContent = "";
  get("reason").textContent = "";
  get("context").textContent = "";
  const result = Object.hasOwn(data.cases, id) ? data.cases[id] : { hold: "identity" as const };
  picker.value = id;
  get("employer").textContent = id === "unmatched" ? "Unknown employer" : "Employer 07";
  if ("hold" in result) {
    const [title, why] = held[result.hold];
    get("letter").hidden = true;
    get("reason").textContent = "No grade";
    get("context").textContent = title;
    const reason = node("section", "", "hold");
    const reset = node("button", "Return to the example", "plain");
    reset.type = "button";
    reset.addEventListener("click", () => {
      display("original");
      picker.focus();
    });
    reason.append(node("h2", "Why the grade is unavailable"), node("p", why),
      node("p", "You can still apply. An unavailable grade says nothing about the quality of the employer.", "note"), reset);
    record.append(reason);
  } else {
    get("letter").hidden = false;
    get("letter").textContent = result.grade;
    get("letter").setAttribute("aria-label", "Employer grade " + result.grade);
    get("reviewed").textContent = "Reviewed " + dateText(result.reviewed);
    get("reason").textContent = result.example
      ? "Two offers were each " + dollars(result.example.minimumCents - result.example.offeredCents) + " below the minimum"
      : result.grade === "A" ? "Every check reached 95% or higher" : "Three ads omitted the pay range";
    get("context").textContent = result.within + " of " + result.offers +
      " written offers were in range. " + (result.grade === "A"
        ? "Two ads still lacked a range." : "Base pay set the grade.");
    if (id === "before" || id === "corrected") {
      get("revision").hidden = false;
      get("change").textContent = id === "before"
        ? "Separate example. A reviewer missed a pay section in the original ad."
        : "Separate example. On Dec 9, a reviewer found the range in the original ad. Pay moved from 37 to 38 of 40 and the grade rose from B to A.";
      get("compare").textContent = id === "before" ? "See the correction" : "See the prior review";
    }
    showEvidence(result);
  }
  get("announce").textContent = [get("employer").textContent,
    "grade" in result ? "Grade " + result.grade : "No grade", get("reason").textContent,
    get("context").textContent].join(". ");
}

function calculate() {
  const flags = ["allTime", "required", "samePath"].map(id => get<HTMLInputElement>(id).checked);
  const x = effort(flags[0], flags[1], flags[2]);
  const text = x.over
    ? "That is " + x.over + " minutes over the limit. Ask whether the assignment is required and included in the cap."
    : "The required work fits the stated limit under these terms.";
  get("time").textContent = "Up to " + x.duration + " minutes in total. " + x.counted +
      " count toward the 90-minute limit. " + text;
}

picker.addEventListener("change", () => display(picker.value));
get("compare").addEventListener("click", () => display(picker.value === "before" ? "corrected" : "before"));
get("worksheet").addEventListener("change", calculate);
const [a, b, c] = data.thresholds;
get("cuts").textContent = "A starts at " + a + "% on every check, B at " + b + "% and C at " + c +
  "%. Below that is D. A also requires a complete offer history and at least " + a +
  "% in range for each team with offers. A small sample is weak evidence.";
get("version").textContent = "Method " + data.method;
display("original");
calculate();
get("failure").hidden = true;
get("app").hidden = false;
