(() => {
  "use strict";
  const SUPABASE_URL = "https://dtgspwsxwslntlayqcbe.supabase.co";
  const SUPABASE_KEY = "sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf";
  const ROOT = "/lessons/";
  let path = decodeURIComponent(location.pathname).replace(/^\/lessons\//, "").replace(/^\/+/, "");
  if (/\/test\/?$/i.test(path)) path = path.replace(/\/$/, "") + "/index.html";
  if (!/\/test\/index\.html$/i.test(path)) return;

  const css = document.createElement("style");
  css.textContent = `
    .test-submit-panel{margin:26px 0;padding:22px;border:1px solid var(--bg-black-50,#dce2ea);border-radius:14px;background:var(--bg-black-100,#fff)}
    .test-submit-panel h2{margin:0 0 8px}.test-submit-panel p{margin:8px 0;color:var(--text-black-700,#566174)}
    .test-answer-field{display:grid;gap:8px;margin:16px 0;padding:14px;border:1px solid var(--bg-black-50,#e1e6ee);border-radius:10px;background:var(--bg-black-900,#f7f9fc)}
    .test-answer-field label{font-weight:700}.test-answer-field textarea{width:100%;min-height:110px;padding:11px;border:1px solid #aab5c4;border-radius:8px;background:#fff;color:#182230;font:16px/1.55 "Times New Roman",serif;resize:vertical}
    .test-save-status{min-height:24px;font-size:14px}.test-submit-button{display:inline-block;margin-top:8px;padding:11px 22px;border:0;border-radius:8px;background:var(--skin-color,#2878a8);color:#fff;font-weight:700;cursor:pointer}.test-submit-button:disabled{opacity:.55;cursor:not-allowed}
    .test-result-card{margin-top:14px;padding:14px;border-radius:10px;background:#eef6ff;border:1px solid #c8dff6;color:#183b5b}
    .test-result-card strong{font-size:18px}.test-result-card .test-result-score{font-size:24px;font-weight:800}
    .test-readonly-note{padding:12px;border-radius:8px;background:#f2f4f7;color:#475467}
  `;
  document.head.appendChild(css);

  function create(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  async function init() {
    if (!window.supabase?.createClient) return;
    const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    const { data: { user } } = await db.auth.getUser();
    if (!user) return;
    const { data: profile, error: profileError } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profileError || profile?.role !== "student") {
      const note = create("p", "test-readonly-note", "Students can submit this test from their own account. Teacher and administrator accounts can review submitted results in Students & Assessments.");
      document.querySelector(".main-content")?.append(note);
      return;
    }

    const main = document.querySelector(".main-content") || document.querySelector("main") || document.body;
    const panel = create("section", "test-submit-panel");
    panel.id = "test-submission-panel";
    panel.append(create("h2", "", "Save and submit your test"));
    panel.append(create("p", "", "Your answers are saved automatically while you work. Submit when every section is complete. Your result will appear here and in your teacher’s assessment dashboard."));
    const fieldsHost = create("div", "test-answer-fields");
    panel.append(fieldsHost);
    const status = create("p", "test-save-status", "Preparing your test…");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    panel.append(status);
    const submit = create("button", "test-submit-button", "Submit final test");
    submit.type = "button";
    panel.append(submit);
    const resultHost = create("div", "");
    panel.append(resultHost);
    main.append(panel);

    const sections = Array.from(main.querySelectorAll("section, .part, .lesson-section")).filter(s => !panel.contains(s));
    const answerFields = [];
    let index = 0;
    const usedSections = new Set();
    for (const section of sections) {
      if (usedSections.has(section)) continue;
      const heading = section.querySelector("h2,h3,h4");
      const label = (heading?.textContent || "").trim().replace(/\s+/g, " ");
      if (/^(assessment overview|overview|scoring|score|rubric)$/i.test(label)) continue;
      const controls = Array.from(section.querySelectorAll("textarea,input:not([type=hidden]),select"));
      if (controls.length) {
        controls.forEach((control) => {
          if (control.dataset.testAnswerField) return;
          index += 1;
          const key = "answer_" + index;
          control.dataset.testAnswerField = key;
          if (!control.getAttribute("aria-label")) control.setAttribute("aria-label", label || "Test answer " + index);
          answerFields.push({ key, label: label || "Answer " + index, control });
        });
        usedSections.add(section);
      } else if (label && !/^(total|final score)$/i.test(label)) {
        index += 1;
        const wrap = create("div", "test-answer-field");
        const fieldLabel = create("label", "", label + " — your answer");
        const area = create("textarea", "");
        area.dataset.testAnswerField = "answer_" + index;
        area.placeholder = "Write your answer here. Include the question numbers where appropriate.";
        area.setAttribute("aria-label", label + " answer");
        fieldLabel.htmlFor = "test-answer-" + index;
        area.id = "test-answer-" + index;
        wrap.append(fieldLabel, area);
        section.append(wrap);
        answerFields.push({ key: area.dataset.testAnswerField, label, control: area });
        usedSections.add(section);
      }
    }

    if (!answerFields.length) {
      index += 1;
      const wrap = create("div", "test-answer-field");
      const fieldLabel = create("label", "", "Test answers");
      const area = create("textarea", "");
      area.id = "test-answer-fallback";
      area.dataset.testAnswerField = "answer_" + index;
      area.placeholder = "Enter your answers, using the question numbers.";
      fieldLabel.htmlFor = area.id;
      wrap.append(fieldLabel, area);
      fieldsHost.append(wrap);
      answerFields.push({ key: area.dataset.testAnswerField, label: "Test answers", control: area });
    } else {
      answerFields.forEach(({ key, label, control }) => {
        if (control.tagName === "TEXTAREA") return;
        // Existing interactive controls are retained and included in autosave.
        if (!control.name) control.name = key;
      });
    }

    // Keep a clear, central submission area after the assessment content.
    const controlsInSections = answerFields.filter(x => x.control.closest("section,.part,.lesson-section"));
    if (controlsInSections.length) {
      const info = create("p", "", answerFields.length + " answer field(s) are connected to automatic saving.");
      fieldsHost.append(info);
    }

    function collectAnswers() {
      const answers = {};
      answerFields.forEach(({ key, label, control }) => {
        let value;
        if (control.type === "checkbox") value = Boolean(control.checked);
        else if (control.type === "radio") {
          const selected = document.querySelector('input[type="radio"][name="' + CSS.escape(control.name) + '"]:checked');
          value = selected?.value || "";
        } else value = control.value ?? "";
        answers[key] = { label, value: String(value) };
      });
      return answers;
    }

    function showResult(attempt) {
      resultHost.replaceChildren();
      const card = create("div", "test-result-card");
      if (attempt.score_percent !== null && attempt.score_percent !== undefined) {
        card.append(create("strong", "", "Your score"));
        card.append(create("div", "test-result-score", Number(attempt.score_percent).toFixed(1) + " / 100"));
      } else if (Number(attempt.auto_max_points) > 0) {
        card.append(create("strong", "", "Automatic score: " + Number(attempt.auto_points).toFixed(1) + " / " + Number(attempt.auto_max_points).toFixed(1) + " points"));
      } else {
        card.append(create("strong", "", "Test submitted — awaiting teacher assessment"));
      }
      if (attempt.status === "graded" && attempt.teacher_feedback) card.append(create("p", "", "Teacher feedback: " + attempt.teacher_feedback));
      if (attempt.status !== "graded" && !(Number(attempt.auto_max_points) > 0)) card.append(create("p", "", "Your answers are stored. Your teacher will review the written and speaking parts and enter the final points."));
      resultHost.append(card);
    }

    let saveTimer = null;
    let saving = false;
    let dirty = false;
    let submitted = false;
    async function saveDraft() {
      if (saving || submitted) return;
      saving = true;
      status.textContent = "Saving answers…";
      const { error } = await db.rpc("save_final_test_draft", { p_lesson_path: path, p_answers: collectAnswers() });
      saving = false;
      if (error) {
        status.textContent = "Could not save automatically: " + error.message;
        status.style.color = "#b42318";
        return;
      }
      dirty = false;
      status.textContent = "All answers saved automatically.";
      status.style.color = "#18794e";
    }
    function scheduleSave() {
      if (submitted) return;
      dirty = true;
      status.textContent = "Changes detected — saving shortly…";
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => { void saveDraft(); }, 900);
    }
    answerFields.forEach(({ control }) => {
      control.addEventListener("input", scheduleSave);
      control.addEventListener("change", scheduleSave);
      control.addEventListener("blur", () => { if (dirty) void saveDraft(); });
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && dirty) void saveDraft();
    });

    const { data: draft } = await db.from("student_test_attempts").select("answers,status")
      .eq("student_id", user.id).eq("lesson_path", path).eq("status", "draft")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (draft?.answers) {
      answerFields.forEach(({ key, control }) => {
        const saved = draft.answers[key];
        if (!saved) return;
        const value = typeof saved === "object" && saved !== null ? saved.value : saved;
        if (control.type === "checkbox") control.checked = value === "true" || value === true;
        else if (control.type !== "radio") control.value = value ?? "";
      });
      status.textContent = "Your previous answers have been restored. New changes will be saved automatically.";
    } else {
      status.textContent = "Automatic saving is ready.";
    }

    const { data: previous } = await db.from("student_test_attempts").select("auto_points,auto_max_points,score_percent,status,teacher_feedback,submitted_at")
      .eq("student_id", user.id).eq("lesson_path", path).in("status", ["submitted", "graded"])
      .order("submitted_at", { ascending: false }).limit(1).maybeSingle();
    if (previous) showResult(previous);

    submit.addEventListener("click", async () => {
      if (submitted) return;
      const confirmSubmit = window.confirm("Submit this final test? You will no longer be able to edit this attempt.");
      if (!confirmSubmit) return;
      submit.disabled = true;
      clearTimeout(saveTimer);
      status.textContent = "Submitting test…";
      const { data, error } = await db.rpc("submit_final_test", { p_lesson_path: path, p_answers: collectAnswers() });
      if (error) {
        status.textContent = "Submission failed: " + error.message;
        status.style.color = "#b42318";
        submit.disabled = false;
        return;
      }
      submitted = true;
      answerFields.forEach(({ control }) => { control.disabled = true; });
      submit.textContent = "Test submitted";
      status.textContent = "Your test has been submitted and stored successfully.";
      status.style.color = "#18794e";
      showResult(data || {});
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init().catch(e => console.error("Test autosave", e)), { once: true });
  else init().catch(e => console.error("Test autosave", e));
})();