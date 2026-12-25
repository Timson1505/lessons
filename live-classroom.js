import { Room, RoomEvent } from "https://esm.sh/livekit-client@2.15.6";

const SUPABASE_URL = "https://dtgspwsxwslntlayqcbe.supabase.co";
const SUPABASE_KEY = "sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf";
const $ = (id) => document.getElementById(id);
const db = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
const state = { user: null, profile: null, classes: [], students: [], teachers: [], room: null, activeClass: null, chatSubscription: null, heartbeat: null, mic: true, camera: true, sharing: false };

function message(text, error = false) {
  const node = $("lc-message");
  if (!node) return;
  node.textContent = text || "";
  node.classList.toggle("error", Boolean(error));
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
}
function fmt(date) { return new Date(date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }); }
function classStatus(c) {
  if (c.status === "cancelled" || c.status === "completed" || c.status === "missed") return c.status;
  const now = Date.now(), start = new Date(c.scheduled_start).getTime(), end = new Date(c.scheduled_end).getTime();
  if (c.status === "live") return now > end + 15 * 60_000 ? "completed" : "live";
  if (now > end) return "missed";
  if (now >= start - 10 * 60_000) return "starting soon";
  return "scheduled";
}
function canManage(c) { return state.profile?.role === "admin" || (state.profile?.role === "teacher" && c.teacher_id === state.user.id); }

async function loadPeople() {
  if (state.profile.role === "teacher") {
    const { data, error } = await db.rpc("teacher_list_linked_students");
    if (error) throw error;
    state.students = (data || []).map(x => ({ id: x.student_id, name: x.full_name || x.email || "Student" }));
  } else if (state.profile.role === "admin") {
    const { data, error } = await db.from("profiles").select("id,name,role").in("role", ["teacher", "student"]).order("name").limit(1000);
    if (error) throw error;
    state.students = (data || []).filter(x => x.role === "student");
    state.teachers = (data || []).filter(x => x.role === "teacher");
    $("lc-teacher-picker").hidden = false;
    $("lc-teacher-select").innerHTML = '<option value="' + escapeHtml(state.user.id) + '">Myself — Administrator</option>' + state.teachers.map(x => '<option value="' + escapeHtml(x.id) + '">' + escapeHtml(x.name || "Teacher") + '</option>').join("");
  }
  $("lc-student-options").innerHTML = state.students.length
    ? state.students.map(s => '<label class="lc-student-option"><input type="checkbox" name="student_ids" value="' + escapeHtml(s.id) + '"><span>' + escapeHtml(s.name || "Student") + '</span></label>').join("")
    : '<p class="muted">No connected students are available to invite.</p>';
}

function renderClass(c) {
  const status = classStatus(c);
  const manager = canManage(c);
  const actions = [];
  const now = Date.now(), startAt = new Date(c.scheduled_start).getTime(), endAt = new Date(c.scheduled_end).getTime();
  const joinOpens = state.profile.role === "admin" ? startAt - 30 * 60_000 : startAt - (state.profile.role === "teacher" ? 30 : 10) * 60_000;
  const joinAllowed = !["cancelled","completed","missed"].includes(status) && (state.profile.role === "admin" || (now >= joinOpens && now <= endAt + 15 * 60_000));
  if (joinAllowed) actions.push('<button data-join="' + c.id + '">Join classroom</button>');
  if (manager && c.status !== "cancelled" && c.status !== "completed" && c.status !== "missed") {
    if (c.status === "live" || status !== "missed") actions.push('<button class="secondary" data-complete="' + c.id + '">Mark completed</button>');
    if (status !== "completed" && status !== "missed") actions.push('<button class="danger" data-cancel="' + c.id + '">Cancel</button>');
  }
  return '<article class="lc-class-card"><div><h3>' + escapeHtml(c.title) + '</h3><div class="lc-class-meta">' +
    escapeHtml(c.subject) + ' · ' + escapeHtml(c.level) + ' · ' + escapeHtml(c.class_type.replaceAll("_"," ")) + '<br>' +
    escapeHtml(fmt(c.scheduled_start)) + ' · ' + Math.round((new Date(c.scheduled_end)-new Date(c.scheduled_start))/60000) + ' min<br>' +
    (state.profile.role === "admin" ? "Teacher: " + escapeHtml(c.teacher_name || "Teacher") + " · " : "") +
    '<span class="lc-status ' + (status === "live" ? "live" : status === "cancelled" ? "cancelled" : "") + '">' + escapeHtml(status) + '</span></div></div><div class="lc-class-actions">' + actions.join("") + '</div></article>';
}

async function loadClasses() {
  message("Refreshing class list…");
  const { data, error } = await db.from("live_classes").select("*").order("scheduled_start", { ascending: true }).limit(500);
  if (error) throw error;
  state.classes = data || [];
  const teacherIds = [...new Set(state.classes.map(c => c.teacher_id))];
  const profiles = teacherIds.length ? await db.from("profiles").select("id,name").in("id", teacherIds) : { data: [] };
  const names = new Map((profiles.data || []).map(p => [p.id, p.name || "Teacher"]));
  state.classes.forEach(c => c.teacher_name = names.get(c.teacher_id) || "Teacher");
  const upcoming = state.classes.filter(c => !["completed","cancelled","missed"].includes(classStatus(c)));
  const history = state.classes.filter(c => ["completed","cancelled","missed"].includes(classStatus(c)));
  $("lc-class-list").innerHTML = upcoming.length ? upcoming.map(renderClass).join("") : '<p class="muted">No upcoming classes have been scheduled.</p>';
  $("lc-history-list").innerHTML = history.length ? history.map(renderClass).join("") : '<p class="muted">No completed classes yet.</p>';
  const next = upcoming[0];
  $("lc-next-title").textContent = next?.title || "No upcoming class";
  $("lc-next-time").textContent = next ? fmt(next.scheduled_start) : "Your next scheduled class will appear here.";
  $("lc-next-countdown").textContent = next ? countdown(next.scheduled_start) : "";
  message("");
}
function countdown(date) {
  const diff = new Date(date).getTime() - Date.now();
  if (diff <= 0) return "Starting now";
  const days = Math.floor(diff / 86400000), hours = Math.floor(diff % 86400000 / 3600000), mins = Math.floor(diff % 3600000 / 60000);
  return days ? days + "d " + hours + "h remaining" : hours ? hours + "h " + mins + "m remaining" : mins + "m remaining";
}

async function createClass(event) {
  event.preventDefault();
  const form = event.currentTarget, values = new FormData(form);
  const teacherId = state.profile.role === "admin" ? values.get("teacher_id") : state.user.id;
  const start = new Date(values.get("scheduled_start"));
  if (!Number.isFinite(start.getTime()) || start.getTime() < Date.now() + 2 * 60_000) {
    message("Choose a start time at least two minutes in the future.", true); return;
  }
  const end = new Date(start.getTime() + Number(values.get("duration")) * 60_000);
  const studentIds = values.getAll("student_ids").filter(Boolean);
  if (!studentIds.length) { message("Invite at least one connected student to this class.", true); return; }
  if (values.get("class_type") === "individual" && studentIds.length !== 1) {
    message("An individual lesson requires exactly one invited student.", true); return;
  }
  const { data: conflicts, error: conflictError } = await db.from("live_classes")
    .select("id,title,scheduled_start,scheduled_end")
    .eq("teacher_id", teacherId).in("status", ["scheduled","live"]);
  if (conflictError) { message(conflictError.message, true); return; }
  const overlap = (conflicts || []).find(x => start < new Date(x.scheduled_end) && end > new Date(x.scheduled_start));
  if (overlap) { message("This teacher already has a class during that time: " + overlap.title, true); return; }
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = "Scheduling…";
  try {
    const { data: created, error } = await db.from("live_classes").insert({
      teacher_id: teacherId, created_by: state.user.id, title: String(values.get("title")).trim(),
      description: String(values.get("description") || "").trim(), subject: values.get("subject"),
      level: String(values.get("level")).trim(), class_type: values.get("class_type"),
      scheduled_start: start.toISOString(), scheduled_end: end.toISOString(),
      timezone: String(values.get("timezone") || "UTC"), max_participants: Number(values.get("max_participants") || 10),
    }).select("*").single();
    if (error) throw error;
    if (studentIds.length) {
      const { error: inviteError } = await db.from("live_class_participants").insert(studentIds.map(user_id => ({
        class_id: created.id, user_id, invited_by: state.user.id, invitation_status: "invited",
      })));
      if (inviteError) throw inviteError;
    }
    form.reset();
    $("lc-timezone").value = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    message("Class scheduled. Invited students can now see it in My Live Classes.");
    await loadClasses();
  } catch (error) {
    message(error.message || "The class could not be scheduled.", true);
  } finally {
    button.disabled = false; button.textContent = "Schedule classroom";
  }
}

function addVideoTile(identity, label) {
  const grid = $("lc-video-grid");
  let tile = grid.querySelector('[data-identity="' + CSS.escape(identity) + '"]');
  if (tile) return tile;
  if (grid.querySelector(".lc-video-placeholder")) grid.replaceChildren();
  tile = document.createElement("div"); tile.className = "lc-video-tile"; tile.dataset.identity = identity;
  const caption = document.createElement("span"); caption.textContent = label || identity;
  tile.append(caption); grid.append(tile); return tile;
}
function attachTrack(track, participant) {
  const tile = addVideoTile(participant.identity, participant.name || participant.identity);
  const element = track.kind === "video" ? document.createElement("video") : document.createElement("audio");
  element.autoplay = true; element.playsInline = true;
  if (track.kind === "audio") element.muted = false;
  track.attach(element); tile.prepend(element);
}
async function openRoom(classId) {
  const c = state.classes.find(x => x.id === classId);
  if (!c) return;
  state.activeClass = c;
  state.mic = true; state.camera = true; state.sharing = false;
  $("lc-mic").textContent = "Turn microphone off";
  $("lc-camera").textContent = "Turn camera off";
  $("lc-share").textContent = "Share screen";
  $("lc-room").hidden = false; $("lc-room-title").textContent = c.title; $("lc-room-status").textContent = "Authorizing…";
  $("lc-video-grid").innerHTML = '<div class="lc-video-placeholder">Connecting to the classroom…</div>';
  try {
    const { data, error } = await db.functions.invoke("livekit-token", { body: { classId, action: "token" } });
    if (error) throw new Error(data?.error || error.message);
    if (!data?.token || !data?.serverUrl) throw new Error(data?.error || "Video service did not return connection details.");
    const room = new Room({ adaptiveStream: true, dynacast: true });
    state.room = room;
    room.on(RoomEvent.Connected, () => { $("lc-room-status").textContent = "Connected"; });
    room.on(RoomEvent.Disconnected, () => { $("lc-room-status").textContent = "Disconnected"; });
    room.on(RoomEvent.ParticipantConnected, p => addVideoTile(p.identity, p.name || p.identity));
    room.on(RoomEvent.ParticipantDisconnected, p => $("lc-video-grid").querySelector('[data-identity="' + CSS.escape(p.identity) + '"]')?.remove());
    room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => attachTrack(track, participant));
    room.on(RoomEvent.TrackUnsubscribed, (track, publication, participant) => track.detach().forEach(el => el.remove()));
    await room.connect(data.serverUrl, data.token);
    $("lc-room-status").textContent = "Connected · " + room.remoteParticipants.size + " other participants";
    await room.localParticipant.setMicrophoneEnabled(true);
    await room.localParticipant.setCameraEnabled(true);
    for (const publication of room.localParticipant.videoTrackPublications.values()) if (publication.track) attachTrack(publication.track, room.localParticipant);
    for (const publication of room.localParticipant.audioTrackPublications.values()) if (publication.track) attachTrack(publication.track, room.localParticipant);
    room.remoteParticipants.forEach(p => {
      addVideoTile(p.identity, p.name || p.identity);
      p.trackPublications.forEach(pub => { if (pub.track) attachTrack(pub.track, p); });
    });
    await loadChat(classId);
    state.chatSubscription = db.channel("lc-chat-" + classId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "live_class_messages", filter: "class_id=eq." + classId }, payload => appendChat(payload.new))
      .subscribe();
    state.heartbeat = window.setInterval(() => {
      void db.functions.invoke("livekit-token", { body: { classId, action: "heartbeat" } });
    }, 45_000);
  } catch (error) {
    $("lc-room-status").textContent = "Unable to connect";
    message(error.message || "Could not connect to LiveKit.", true);
  }
}
function appendChat(row) {
  if (!row || $("lc-chat-messages").querySelector('[data-message-id="' + row.id + '"]')) return;
  const node = document.createElement("article"); node.className = "lc-chat-message"; node.dataset.messageId = row.id;
  const name = document.createElement("strong"); name.textContent = row.sender_id === state.user.id ? "You" : "Participant";
  const text = document.createElement("p"); text.textContent = row.message;
  const time = document.createElement("time"); time.textContent = new Date(row.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  node.append(name, text, time); $("lc-chat-messages").append(node);
  $("lc-chat-messages").scrollTop = $("lc-chat-messages").scrollHeight;
  $("lc-chat-count").textContent = $("lc-chat-messages").children.length + " messages";
}
async function loadChat(classId) {
  const { data, error } = await db.from("live_class_messages").select("*").eq("class_id", classId).order("created_at").limit(100);
  if (error) throw error;
  $("lc-chat-messages").replaceChildren(); (data || []).forEach(appendChat);
}
async function sendChat(event) {
  event.preventDefault();
  if (!state.activeClass) return;
  const input = event.currentTarget.elements.message, value = input.value.trim();
  if (!value) return;
  const { error } = await db.from("live_class_messages").insert({ class_id: state.activeClass.id, sender_id: state.user.id, message: value });
  if (error) message(error.message, true); else input.value = "";
}
async function closeRoom() {
  const classId = state.activeClass?.id;
  if (state.heartbeat) clearInterval(state.heartbeat);
  state.heartbeat = null;
  if (state.chatSubscription) await db.removeChannel(state.chatSubscription);
  state.chatSubscription = null;
  if (state.room) { try { await state.room.disconnect(); } catch (_) {} }
  state.room = null;
  if (classId) await db.functions.invoke("livekit-token", { body: { classId, action: "leave" } });
  state.activeClass = null;
  state.mic = true; state.camera = true; state.sharing = false;
  $("lc-room").hidden = true;
  $("lc-video-grid").replaceChildren();
  await loadClasses();
}
async function toggleMic() {
  if (!state.room) return;
  state.mic = !state.mic; await state.room.localParticipant.setMicrophoneEnabled(state.mic);
  $("lc-mic").textContent = state.mic ? "Turn microphone off" : "Turn microphone on";
}
async function toggleCamera() {
  if (!state.room) return;
  state.camera = !state.camera; await state.room.localParticipant.setCameraEnabled(state.camera);
  $("lc-camera").textContent = state.camera ? "Turn camera off" : "Turn camera on";
}
async function toggleShare() {
  if (!state.room) return;
  state.sharing = !state.sharing;
  await state.room.localParticipant.setScreenShareEnabled(state.sharing);
  $("lc-share").textContent = state.sharing ? "Stop sharing" : "Share screen";
}

async function init() {
  if (!db) { message("Supabase could not load. Refresh the page and try again.", true); return; }
  const { data: { session }, error } = await db.auth.getSession();
  if (error || !session) { window.location.replace("account.html#signin"); return; }
  state.user = session.user;
  const { data: profile, error: profileError } = await db.from("profiles").select("id,name,role").eq("id", session.user.id).maybeSingle();
  if (profileError || !profile || !["admin","teacher","student"].includes(profile.role)) {
    message("Live Classroom is available to authorized Admin, Teacher and Student accounts only.", true); return;
  }
  state.profile = profile;
  $("lc-role").textContent = profile.role.charAt(0).toUpperCase() + profile.role.slice(1);
  $("dashboard-back").href = ({ admin:"admin.html", teacher:"teacher.html", student:"student.html" })[profile.role];
  $("lc-timezone").value = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  $("lc-create-link").hidden = profile.role === "student";
  $("lc-create").hidden = profile.role === "student";
  if (profile.role !== "student") await loadPeople();
  await loadClasses();
  const requestedClass = new URLSearchParams(window.location.search).get("class");
  if (requestedClass && state.classes.some(c => c.id === requestedClass)) await openRoom(requestedClass);
  $("lc-create-form").addEventListener("submit", createClass);
  $("lc-refresh").addEventListener("click", () => loadClasses().catch(e => message(e.message, true)));
  $("lc-class-list").addEventListener("click", async event => {
    const join = event.target.closest("[data-join]"), cancel = event.target.closest("[data-cancel]"), complete = event.target.closest("[data-complete]");
    try {
      if (join) await openRoom(join.dataset.join);
      if (cancel || complete) {
        const id = (cancel || complete).dataset[cancel ? "cancel" : "complete"];
        const status = cancel ? "cancelled" : "completed";
        const { error } = await db.from("live_classes").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
        if (error) throw error;
        await loadClasses();
      }
    } catch (e) { message(e.message || "Action failed.", true); }
  });
  $("lc-history-list").addEventListener("click", async event => {
    const join = event.target.closest("[data-join]"); if (join) await openRoom(join.dataset.join);
  });
  $("lc-chat-form").addEventListener("submit", sendChat);
  $("lc-room-close").addEventListener("click", closeRoom);
  $("lc-leave").addEventListener("click", closeRoom);
  $("lc-mic").addEventListener("click", () => toggleMic().catch(e => message(e.message, true)));
  $("lc-camera").addEventListener("click", () => toggleCamera().catch(e => message(e.message, true)));
  $("lc-share").addEventListener("click", () => toggleShare().catch(e => message(e.message, true)));
  window.setInterval(() => { const next = state.classes.find(c => !["completed","cancelled","missed"].includes(classStatus(c))); if (next) $("lc-next-countdown").textContent = countdown(next.scheduled_start); }, 30_000);
}
init().catch(error => message(error.message || "Live Classroom could not be initialized.", true));
