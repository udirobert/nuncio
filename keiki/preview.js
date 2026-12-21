/* nuncio — Keiki × Monid local preview. All rendering via textContent/value. */
(() => {
  "use strict";

  const feed = document.getElementById("feed");
  const scroll = document.getElementById("scroll");
  const form = document.getElementById("searchForm");
  const searchText = document.getElementById("searchText");
  const priorityText = document.getElementById("priorityText");
  const keywordsText = document.getElementById("keywordsText");
  const findBtn = document.getElementById("findBtn");
  const resetBtn = document.getElementById("resetBtn");
  const modeBadge = document.getElementById("modeBadge");
  const quotaNote = document.getElementById("quotaNote");
  const ledgerSearch = document.getElementById("ledgerSearch");
  const ledgerProfiles = document.getElementById("ledgerProfiles");
  const ledgerCost = document.getElementById("ledgerCost");

  const state = { live: null, busy: false, searches: 0, profiles: 0, reported: true };

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };

  const scrollToBottom = () => { scroll.scrollTop = scroll.scrollHeight; };
  const scrollTo = (node) => node.scrollIntoView({ block: "start" });

  const agent = (text) => {
    const msg = el("div", "msg agent");
    msg.append(el("p", null, text));
    feed.append(msg);
    scrollToBottom();
    return msg;
  };
  const user = (text) => {
    const msg = el("div", "msg user");
    msg.append(el("p", null, text));
    feed.append(msg);
    scrollTo(msg);
    return msg;
  };
  const fail = (text, retry) => {
    const msg = el("div", "msg error");
    msg.append(el("p", null, text));
    if (retry) {
      const btn = el("button", "chip", "Try again");
      btn.type = "button";
      btn.addEventListener("click", () => { msg.remove(); run(retry); });
      msg.append(btn);
    }
    feed.append(msg);
    scrollToBottom();
  };

  function paintReceipt() {
    ledgerSearch.textContent = state.searches ? String(state.searches) : "—";
    ledgerProfiles.textContent = state.profiles ? String(state.profiles) : "—";
    ledgerCost.textContent = state.live === false
      ? "Sample · no calls"
      : state.searches + state.profiles === 0
        ? "—"
        : state.reported ? "$0.00" : "Not reported";
  }

  function record(action, costUsd) {
    state[action]++;
    state.reported &&= costUsd === 0;
    paintReceipt();
  }

  /* One busy guard for every action — nothing competes, nothing goes stale. */
  function setBusy(on) {
    state.busy = on;
    findBtn.disabled = on || state.live === null;
    resetBtn.disabled = on;
    for (const btn of feed.querySelectorAll("button")) {
      if (on && !btn.disabled) { btn.disabled = true; btn.dataset.busy = "1"; }
      if (!on && btn.dataset.busy) { btn.disabled = false; delete btn.dataset.busy; }
    }
  }
  async function run(work) {
    if (state.busy || state.live === null) return;
    setBusy(true);
    try {
      await work();
    } catch {
      fail("The preview request failed — nothing was sent. Try again.", work);
    } finally {
      setBusy(false);
    }
  }

  // "Find [1-10] [role] [at company] [in location]" — anchored, no loose parsing.
  const QUERY_RE = /^find\s+(?:(\d+)\s+)?(.+?)(?:\s+at\s+(.+?))?(?:\s+in\s+(.+?))?$/i;
  const SINGULAR = [
    [/^heads of (.+)$/i, (m) => `Head of ${m[1]}`],
    [/^(founder|engineer|director|manager)s$/i, (m) => m[1]],
  ];

  function parseQuery(text) {
    const m = QUERY_RE.exec(text.trim());
    if (!m) return null;
    let title = m[2].trim();
    for (const [re, fix] of SINGULAR) {
      const p = re.exec(title);
      if (p) { title = fix(p); break; }
    }
    if (m[1] !== undefined) {
      const n = Number(m[1]);
      if (!Number.isInteger(n) || n < 1 || n > 10) return null;
      return { title, company: m[3]?.trim(), location: m[4]?.trim(), limit: n };
    }
    return { title, company: m[3]?.trim(), location: m[4]?.trim(), limit: 5 };
  }

  async function call(path, input) {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    const body = await res.json().catch(() => ({}));
    return { status: res.status, body };
  }

  async function doSearch() {
    const parsed = parseQuery(searchText.value);
    if (!parsed) {
      fail("Read it like “Find 3 Heads of Growth in San Francisco” — find, a number 1–10, a role, optionally “at company” and “in location”.");
      return;
    }
    const keywords = keywordsText.value.trim();
    const priority = priorityText.value.trim(); // captured now — never re-read later
    feed.replaceChildren(); // previous results belong to the old search

    const asked = searchText.value.trim();
    user(`${/[.!?]$/.test(asked) ? asked : `${asked}.`}${priority ? ` Prioritize ${priority}.` : ""}`);
    const thinking = agent("Searching public profiles…");

    const input = { ...parsed, ...(keywords ? { keywords } : {}), ...(priority ? { priority } : {}) };
    const { status, body } = await call("/search", input)
      .finally(() => thinking.remove());

    if (status !== 200 || !body.ok) {
      fail(body.error || "Search unavailable.", doSearch);
      return;
    }

    record("searches", body.monid?.costUsd ?? null);
    agent(`${body.people.length} matches. Here’s how they fit.`);
    renderPeople(body.people, priority);
  }

  function renderPeople(people, priority) {
    const list = el("div", "people");
    people.forEach((person, i) => {
      const card = el("div", "person-card");
      card.style.animationDelay = `${i * 70}ms`;

      const top = el("div", "person-top");
      top.append(el("span", "person-num", String(i + 1).padStart(2, "0")));
      top.append(el("span", "person-name", person.name));
      top.append(el("span", "person-role", [person.title, person.company].filter(Boolean).join(" · ")));
      card.append(top);
      card.append(el("div", "person-reason", person.reason));

      const detail = el("div", "person-headline");
      detail.append(el("span", null, person.headline
        ? `Profile headline: ${person.headline}`
        : `Profile: ${[person.title, person.company, person.location].filter(Boolean).join(" · ")}`));
      if (state.live) {
        const link = el("a", null, "LinkedIn profile");
        link.href = person.url;
        link.target = "_blank";
        link.rel = "noreferrer";
        detail.append(el("br"), link);
      }
      card.append(detail);

      const actions = el("div", "person-actions");
      const why = el("button", "chip", "Why this person?");
      why.type = "button";
      why.setAttribute("aria-expanded", "false");
      why.addEventListener("click", () => {
        const open = card.classList.toggle("open");
        why.setAttribute("aria-expanded", String(open));
      });
      const pick = el("button", "person-select", `Draft for ${person.name.split(/\s+/)[0]}`);
      pick.type = "button";
      pick.addEventListener("click", () => run(() => doDraft(person, priority)));
      actions.append(why, pick);
      card.append(actions);
      list.append(card);
    });
    feed.append(list);
    scrollTo(list.firstElementChild);
  }

  async function doDraft(person, priority) {
    const topic = priority || "your work";
    user(`Draft for ${person.name}`);
    const thinking = agent("Looking up the profile and drafting…");

    const { status, body } = await call("/draft", { url: person.url, senderBrief: topic })
      .finally(() => thinking.remove());

    if (status !== 200 || !body.ok) {
      fail(body.error || "Drafting unavailable.", () => doDraft(person, priority));
      return;
    }

    record("profiles", body.monid?.costUsd ?? null);

    const intro = agent(`Reason to reach out — ${body.hook}.`);
    if (state.live) {
      const link = el("a", null, "LinkedIn profile");
      link.href = body.source;
      link.target = "_blank";
      link.rel = "noreferrer";
      intro.append(link);
    }
    renderDraft(person, topic, body.draft);
  }

  function renderDraft(person, topic, draft) {
    const card = el("div", "draft-card");
    card.append(el("div", "draft-label", "Local draft · Review before sending"));

    const text = el("textarea", "draft-text");
    text.value = draft;
    text.maxLength = 299;
    text.setAttribute("aria-label", "Editable draft message");
    text.spellcheck = false;
    card.append(text);

    const meta = el("div", "draft-meta");
    const count = el("span", "char-count", `${draft.length}/299`);
    meta.append(count);
    card.append(meta);

    const actions = el("div", "draft-actions");
    const copy = el("button", "chip", "Copy");
    copy.type = "button";
    const update = () => {
      count.textContent = `${text.value.length}/299`;
      copy.disabled = !text.value.trim() || text.value.length > 299;
    };
    text.addEventListener("input", update);
    update();

    const first = person.name.split(/\s+/)[0];
    const edits = [
      ["Shorter", `Hi ${first}, open to comparing notes on ${topic}?`],
      ["Warmer", `Hey ${first}! I'd love to trade notes on ${topic}. Coffee sometime?`],
      ["Original", draft],
    ];
    for (const [label, editText] of edits) {
      const btn = el("button", "chip", label);
      btn.type = "button";
      btn.addEventListener("click", () => { text.value = editText; update(); });
      actions.append(btn);
    }
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text.value);
        copy.textContent = "Copied";
        setTimeout(() => { copy.textContent = "Copy"; }, 1200);
      } catch {
        copy.textContent = "Select + ⌘C";
      }
    });
    actions.append(copy);
    card.append(actions);
    card.append(el("div", "draft-note", "Edit by hand — check the facts before you send it anywhere."));
    feed.append(card);
    scrollToBottom();
  }

  function reset() {
    form.reset();
    feed.replaceChildren();
    state.searches = 0;
    state.profiles = 0;
    state.reported = true;
    paintReceipt();
    scroll.scrollTop = 0;
    searchText.focus();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    run(doSearch);
  });
  resetBtn.addEventListener("click", () => { if (!state.busy) reset(); });
  resetBtn.disabled = true;

  fetch("/mode").then((r) => {
    if (!r.ok) throw new Error("mode");
    return r.json();
  }).then(({ live }) => {
    state.live = !!live;
    resetBtn.disabled = false;
    findBtn.disabled = false;
    modeBadge.textContent = live ? "Local preview · Live Monid" : "Local preview · Sample data";
    quotaNote.textContent = live
      ? "Uses free Monid quota when you search."
      : "Sample data — no calls.";
    paintReceipt();
  }).catch(() => {
    state.live = null;
    modeBadge.textContent = "Preview unavailable";
    quotaNote.textContent = "Could not load preview mode — refresh to retry.";
  });
})();
