/* Student lesson completion control — placed immediately before Homework. */
(() => {
  "use strict";

  const SUPABASE_URL = "https://dtgspwsxwslntlayqcbe.supabase.co";
  const SUPABASE_KEY = "sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf";
  const rawPath = location.pathname;
  const marker = "/lessons/";
  const path = rawPath.includes(marker)
    ? rawPath.slice(rawPath.indexOf(marker) + marker.length)
    : rawPath.split("/").filter(Boolean).join("/");
  const parts = path.split("/").filter(Boolean);

  if (parts.length < 2 || parts.some(part => part.toLowerCase() === "test")) return;

  const level = parts[0];
  const lessonPath = parts.join("/");

  const styles = document.createElement("style");
  styles.textContent = `
    .lesson-complete-control {
      display:flex;
      align-items:center;
      justify-content:space-between;
      flex-wrap:wrap;
      gap:14px;
      width:min(100% - 32px, 1040px);
      margin:28px auto 30px;
      padding:18px 22px;
      border:1px solid var(--bg-black-50, #e2e8f0);
      border-left:4px solid var(--skin-color, #2878a8);
      border-radius:14px;
      background:var(--bg-black-100, #fff);
      color:var(--text-black-900, #263244);
      box-shadow:0 7px 22px rgba(20,30,60,.08);
      font:600 16px/1.45 "Times New Roman", Times, serif;
    }
    .lesson-complete-copy { min-width:0; }
    .lesson-complete-copy strong { display:block; font-size:17px; }
    .lesson-complete-copy small {
      display:block;
      margin-top:3px;
      color:var(--text-black-700, #667085);
      font-size:14px;
      font-weight:400;
    }
    .lesson-complete-control button {
      min-height:44px;
      padding:10px 19px;
      border:0;
      border-radius:9px;
      background:var(--skin-color, #2878a8);
      color:#fff;
      font:700 15px/1.2 "Times New Roman", Times, serif;
      cursor:pointer;
      transition:transform .18s ease,filter .18s ease,opacity .18s ease;
    }
    .lesson-complete-control button:hover:not(:disabled) { transform:translateY(-1px); filter:brightness(1.06); }
    .lesson-complete-control button:focus-visible { outline:3px solid color-mix(in srgb,var(--skin-color,#2878a8) 35%,transparent); outline-offset:3px; }
    .lesson-complete-control button:disabled { opacity:.75; cursor:default; }
    .lesson-complete-control.is-complete { border-left-color:#198754; }
    .lesson-complete-control.is-complete button { background:#198754; }
    @media(max-width:560px) {
      .lesson-complete-control { width:calc(100% - 24px); margin:22px auto; padding:15px; }
      .lesson-complete-control button { width:100%; }
    }
    @media(prefers-reduced-motion:reduce) {
      .lesson-complete-control button { transition:none; }
    }
  `;
  document.head.append(styles);

  function findHomeworkSection() {
    const headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")];
    const heading = headings.find(item => /^homework(?:\s|$|:)/i.test((item.textContent || "").trim()));
    if (!heading) return null;
    return heading.closest("section, article, .homework-section") || heading.parentElement;
  }

  function insertBeforeHomework(control) {
    const homework = findHomeworkSection();
    if (homework?.parentNode) {
      homework.parentNode.insertBefore(control, homework);
      return true;
    }

    // Some legacy lessons use a wrapper rather than a semantic section.
    const content = document.querySelector("main, .main-content, .container, .content") || document.body;
    content.append(control);
    console.warn("Homework heading was not found; lesson completion control was placed at the end of lesson content.");
    return false;
  }

  async function boot() {
    if (!window.supabase?.createClient) return;

    const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });

    const { data: sessionData, error: sessionError } = await db.auth.getSession();
    if (sessionError) throw sessionError;
    const user = sessionData.session?.user;
    if (!user) return;

    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (profile?.role !== "student") return;

    const wrap = document.createElement("section");
    wrap.className = "lesson-complete-control";
    wrap.setAttribute("aria-label", "Lesson completion");

    const copy = document.createElement("div");
    copy.className = "lesson-complete-copy";

    const title = document.createElement("strong");
    title.textContent = "Lesson complete?";
    const detail = document.createElement("small");
    detail.textContent = "Mark this lesson as complete to update your learning progress.";
    copy.append(title, detail);

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Mark lesson complete";
    button.setAttribute("aria-label", "Mark this lesson as complete");

    wrap.append(copy, button);
    insertBeforeHomework(wrap);

    const { data: existing, error: existingError } = await db
      .from("student_lesson_progress")
      .select("completed_at")
      .eq("student_id", user.id)
      .eq("lesson_path", lessonPath)
      .maybeSingle();

    if (existingError) {
      detail.textContent = "Progress status could not be loaded. You can still try marking this lesson complete.";
      console.warn("Lesson completion lookup failed:", existingError);
    } else if (existing?.completed_at) {
      wrap.classList.add("is-complete");
      button.disabled = true;
      button.textContent = "Lesson completed ✓";
      detail.textContent = "Completed on " + new Date(existing.completed_at).toLocaleDateString();
      return;
    }

    button.addEventListener("click", async () => {
      button.disabled = true;
      button.textContent = "Saving…";
      detail.textContent = "Saving your progress to your Student Dashboard.";

      const now = new Date().toISOString();
      const { error } = await db.from("student_lesson_progress").upsert({
        student_id: user.id,
        level_slug: level,
        lesson_path: lessonPath,
        completed_at: now,
        updated_at: now
      }, { onConflict: "student_id,lesson_path" });

      if (error) {
        button.disabled = false;
        button.textContent = "Try again";
        detail.textContent = "We could not save your progress. Please try again.";
        console.error("Lesson completion save failed:", error);
        return;
      }

      wrap.classList.add("is-complete");
      button.textContent = "Lesson completed ✓";
      detail.textContent = "Saved to your Student Dashboard.";
    });
  }

  function start() {
    boot().catch(error => console.warn("Lesson progress setup failed:", error));
  }

  if (window.supabase?.createClient) {
    start();
  } else {
    const loader = document.createElement("script");
    loader.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
    loader.onload = start;
    loader.onerror = () => console.warn("Supabase client unavailable for lesson progress");
    document.head.append(loader);
  }
})();
