/* Timson's Community Feed + Admin-curated Music Playlist */
(() => {
  "use strict";

  const SUPABASE_URL = "https://dtgspwsxwslntlayqcbe.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_squK4xnTjeRDy-I88MuWeQ_V3YUd3cf";
  const PAGE_SIZE = 12;
  const MAX_PHOTOS = 5;
  const MAX_PHOTO_BYTES = 6 * 1024 * 1024;
  const ALLOWED_IMAGES = ["image/jpeg", "image/png", "image/webp"];
  const $ = (id) => document.getElementById(id);
  const clientFactory = window.supabase && window.supabase.createClient;
  if (!clientFactory) return;

  const client = clientFactory(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  let session = null;
  let profile = null;
  let offset = 0;
  let loadingFeed = false;
  let hasMore = true;
  let selectedFiles = [];
  let realtimeChannel = null;
  let initializedUserId = "__not_initialized__";
  let musicControlsReady = false;
  let tracks = [];
  let currentTrackIndex = -1;
  let signedAudioUrl = "";
  let signedCoverUrl = "";

  const feed = $("community-post-list");
  const composer = $("community-composer");
  const authNotice = $("community-auth-notice");
  const postForm = $("community-post-form");
  const photoInput = $("community-photo-input");
  const photoPreview = $("community-photo-preview");
  const postMessage = $("community-post-message");
  const loadMore = $("community-load-more");
  const musicPanel = $("community-music-panel");
  const audio = $("community-audio");

  function setMessage(node, message, isError) {
    if (!node) return;
    node.textContent = message || "";
    node.classList.toggle("is-error", Boolean(isError));
    node.classList.toggle("is-success", Boolean(message) && !isError);
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function iconButton(icon, label, className) {
    const button = make("button", className || "community-icon-button");
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.title = label;
    const glyph = make("i", "fas " + icon);
    glyph.setAttribute("aria-hidden", "true");
    button.append(glyph);
    return button;
  }

  function initials(name) {
    return String(name || "Member").trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || "M";
  }

  function avatar(profileData, sizeClass) {
    const wrap = make("span", "community-avatar " + (sizeClass || ""));
    if (profileData && profileData.avatar_url) {
      const img = make("img");
      img.src = profileData.avatar_url;
      img.alt = "";
      img.loading = "lazy";
      wrap.append(img);
    } else {
      wrap.textContent = initials(profileData && profileData.display_name);
    }
    return wrap;
  }

  function roleLabel(role) {
    return role === "admin" ? "Admin" : role === "teacher" ? "Teacher" : "Student";
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  }

  function countValue(value) {
    if (!Array.isArray(value) || !value.length) return 0;
    if (typeof value[0].count === "number") return value[0].count;
    return value.length;
  }

  function signedImage(path) {
    return client.storage.from("community-images").createSignedUrl(path, 3600)
      .then((result) => result.data && result.data.signedUrl ? result.data.signedUrl : "")
      .catch(() => "");
  }

  function showLightbox(src, alt) {
    const overlay = make("div", "community-lightbox");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Photograph viewer");
    const close = iconButton("fa-times", "Close photograph", "community-lightbox-close");
    const image = make("img");
    image.src = src;
    image.alt = alt || "Community photograph";
    overlay.append(close, image);
    close.addEventListener("click", () => overlay.remove());
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) overlay.remove();
    });
    document.addEventListener("keydown", function onKey(event) {
      if (event.key === "Escape") {
        overlay.remove();
        document.removeEventListener("keydown", onKey);
      }
    });
    document.body.append(overlay);
  }

  function showProfile(profileData) {
    const overlay = make("div", "community-profile-overlay");
    const dialog = make("section", "community-profile-dialog");
    const close = iconButton("fa-times", "Close profile", "community-profile-close");
    const head = make("div", "community-profile-heading");
    head.append(avatar(profileData, "community-avatar-large"));
    const identity = make("div");
    identity.append(make("h3", "", profileData.display_name || "Community member"));
    identity.append(make("span", "community-role", roleLabel(profileData.role)));
    head.append(identity, close);
    dialog.append(head);
    if (profileData.bio) dialog.append(make("p", "community-profile-bio", profileData.bio));
    if (profileData.created_at) dialog.append(make("small", "community-muted", "Member since " + new Date(profileData.created_at).toLocaleDateString()));
    if (session && profileData.user_id === session.user.id) {
      const editBio = make("button", "community-small-button", "Edit biography");
      editBio.type = "button";
      editBio.addEventListener("click", async () => {
        const next = window.prompt("Your short public biography (up to 240 characters)", profileData.bio || "");
        if (next === null || next.length > 240) return;
        const { error } = await client.from("community_profiles").update({ bio: next.trim() || null }).eq("user_id", session.user.id);
        if (error) window.alert(error.message);
        else {
          profileData.bio = next.trim();
          if (profile && profile.user_id === session.user.id) profile.bio = profileData.bio;
          const oldBio = dialog.querySelector(".community-profile-bio");
          if (oldBio) oldBio.remove();
          if (profileData.bio) dialog.insertBefore(make("p", "community-profile-bio", profileData.bio), postsTitle);
        }
      });
      dialog.append(editBio);
    }
    const postsTitle = make("h4", "community-profile-posts-title", "Recent posts");
    const postsBox = make("div", "community-profile-posts");
    dialog.append(postsTitle, postsBox);
    overlay.append(dialog);
    close.addEventListener("click", () => overlay.remove());
    overlay.addEventListener("click", (event) => { if (event.target === overlay) overlay.remove(); });
    document.body.append(overlay);
    client.from("community_posts").select("content,created_at")
      .eq("user_id", profileData.user_id).eq("status", "published")
      .order("created_at", { ascending: false }).limit(5)
      .then(({ data, error }) => {
        if (error || !data || !data.length) {
          postsBox.append(make("p", "community-muted", "No published posts yet."));
          return;
        }
        data.forEach((item) => {
          const post = make("article", "community-profile-post");
          post.append(make("p", "", item.content || "Photo post"));
          post.append(make("small", "community-muted", formatDate(item.created_at)));
          postsBox.append(post);
        });
      });
  }

  function clearPreview() {
    selectedFiles.forEach((file) => {
      if (file.previewUrl) URL.revokeObjectURL(file.previewUrl);
    });
    selectedFiles = [];
    if (photoPreview) photoPreview.replaceChildren();
    if (photoInput) photoInput.value = "";
  }

  function renderPreview() {
    if (!photoPreview) return;
    photoPreview.replaceChildren();
    selectedFiles.forEach((file, index) => {
      const item = make("div", "community-preview-item");
      const image = make("img");
      image.src = file.previewUrl;
      image.alt = file.name;
      const remove = iconButton("fa-times", "Remove selected photograph", "community-preview-remove");
      remove.addEventListener("click", () => {
        URL.revokeObjectURL(file.previewUrl);
        selectedFiles.splice(index, 1);
        renderPreview();
      });
      item.append(image, remove);
      photoPreview.append(item);
    });
  }

  photoInput && photoInput.addEventListener("change", () => {
    const files = Array.from(photoInput.files || []);
    if (selectedFiles.length + files.length > MAX_PHOTOS) {
      setMessage(postMessage, "You can attach up to five photographs to one post.", true);
      photoInput.value = "";
      return;
    }
    for (const file of files) {
      if (profile && profile.is_suspended) {
        setMessage(postMessage, "Your community posting privileges are currently suspended.", true);
        photoInput.value = "";
        return;
      }
      if (!ALLOWED_IMAGES.includes(file.type) || file.size > MAX_PHOTO_BYTES) {
        setMessage(postMessage, "Use JPG, PNG or WebP images up to 6 MB each.", true);
        continue;
      }
      file.previewUrl = URL.createObjectURL(file);
      selectedFiles.push(file);
    }
    renderPreview();
    setMessage(postMessage, "");
    photoInput.value = "";
  });

  async function optimizeImage(file) {
    if (file.size < 1024 * 1024 || typeof createImageBitmap !== "function") return file;
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close && bitmap.close();
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp", lastModified: Date.now() });
    } catch (_) {
      return file;
    }
  }

  async function uploadPostImages(postId) {
    const uploaded = [];
    for (let i = 0; i < selectedFiles.length; i += 1) {
      const original = selectedFiles[i];
      const file = await optimizeImage(original);
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = session.user.id + "/" + postId + "/" + crypto.randomUUID() + "." + extension;
      const { error: uploadError } = await client.storage.from("community-images").upload(path, file, {
        contentType: file.type,
        upsert: false
      });
      if (uploadError) throw uploadError;
      uploaded.push(path);
      const { error: rowError } = await client.from("community_post_images").insert({
        post_id: postId, storage_path: path, display_order: i
      });
      if (rowError) throw rowError;
    }
    return uploaded;
  }

  postForm && postForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!session || !profile) {
      setMessage(postMessage, "Sign in to create a community post.", true);
      return;
    }
    if (profile.is_suspended) {
      setMessage(postMessage, "Your community posting privileges are currently suspended.", true);
      return;
    }
    const input = $("community-post-text");
    const content = input ? input.value.trim() : "";
    if (!content && !selectedFiles.length) {
      setMessage(postMessage, "Write a message or attach at least one photograph.", true);
      return;
    }
    if (content.length > 5000) {
      setMessage(postMessage, "Your post must be 5,000 characters or fewer.", true);
      return;
    }
    const submit = $("community-publish-button");
    if (submit) { submit.disabled = true; submit.textContent = "Posting…"; }
    let postId = null;
    let uploadedPaths = [];
    try {
      const { data, error } = await client.from("community_posts")
        .insert({ user_id: session.user.id, content: content })
        .select("id").single();
      if (error) throw error;
      postId = data.id;
      uploadedPaths = await uploadPostImages(postId);
      if (input) input.value = "";
      clearPreview();
      setMessage(postMessage, "Your post has been published.");
      offset = 0;
      await loadFeed(true);
    } catch (error) {
      if (uploadedPaths.length) await client.storage.from("community-images").remove(uploadedPaths);
      if (postId) await client.from("community_posts").delete().eq("id", postId);
      setMessage(postMessage, error.message || "The post could not be published. Please try again.", true);
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = "Post"; }
    }
  });

  async function loadLikedPostIds(postIds) {
    if (!session || !postIds.length) return new Set();
    const { data } = await client.from("community_likes").select("post_id")
      .eq("user_id", session.user.id).in("post_id", postIds);
    return new Set((data || []).map((row) => row.post_id));
  }

  async function loadFeed(reset) {
    if (!feed || !session || loadingFeed) return;
    if (reset) {
      offset = 0;
      hasMore = true;
      feed.replaceChildren();
    }
    if (!hasMore) return;
    loadingFeed = true;
    if (loadMore) { loadMore.disabled = true; loadMore.textContent = "Loading…"; }
    try {
      const { data, error } = await client.from("community_posts")
        .select("id,user_id,content,status,created_at,updated_at,community_profiles(display_name,role,avatar_url,bio,created_at),community_post_images(id,storage_path,display_order),community_comments(count),community_likes(count)")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) throw error;
      const rows = data || [];
      const liked = await loadLikedPostIds(rows.map((row) => row.id));
      for (const post of rows) {
        await renderPost(post, liked.has(post.id));
      }
      offset += rows.length;
      hasMore = rows.length === PAGE_SIZE;
      if (!rows.length && offset === 0) {
        feed.append(make("div", "community-empty", "No posts yet. Be the first to share an idea with the community."));
      }
    } catch (error) {
      feed.append(make("p", "community-error", error.message || "Could not load community posts."));
    } finally {
      loadingFeed = false;
      if (loadMore) {
        loadMore.disabled = !hasMore;
        loadMore.hidden = !hasMore;
        loadMore.textContent = "Load more posts";
      }
    }
  }

  async function renderPost(post, isLiked) {
    const card = make("article", "community-post-card");
    card.id = "post-" + post.id;
    const author = post.community_profiles || {};
    const top = make("header", "community-post-header");
    const identity = make("div", "community-post-author");
    const authorButton = make("button", "community-author-button");
    authorButton.type = "button";
    authorButton.append(avatar(author));
    const authorText = make("span", "community-author-text");
    authorText.append(make("strong", "", author.display_name || "Community member"));
    authorText.append(make("small", "", roleLabel(author.role) + " · " + formatDate(post.created_at)));
    authorButton.append(authorText);
    authorButton.addEventListener("click", () => showProfile(Object.assign({ user_id: post.user_id }, author)));
    identity.append(authorButton);
    const menu = make("div", "community-post-menu");
    const menuButton = iconButton("fa-ellipsis-h", "Post options");
    const menuItems = make("div", "community-post-menu-items");
    menuItems.hidden = true;
    menuButton.addEventListener("click", () => { menuItems.hidden = !menuItems.hidden; });
    if (post.user_id === session.user.id || profile.role === "admin") {
      const edit = make("button", "", "Edit text");
      edit.type = "button";
      edit.addEventListener("click", async () => {
        const next = window.prompt("Edit your post", post.content || "");
        if (next === null) return;
        const { error } = await client.from("community_posts").update({ content: next.trim() }).eq("id", post.id);
        if (error) window.alert(error.message); else loadFeed(true);
      });
      menuItems.append(edit);
      const remove = make("button", "", "Delete post");
      remove.type = "button";
      remove.addEventListener("click", async () => {
        if (!window.confirm("Delete this post and its comments?")) return;
        const { data: imageRows } = await client.from("community_post_images").select("storage_path").eq("post_id", post.id);
        const paths = (imageRows || []).map((row) => row.storage_path);
        if (paths.length) await client.storage.from("community-images").remove(paths);
        const { error } = await client.from("community_posts").delete().eq("id", post.id);
        if (error) window.alert(error.message); else card.remove();
      });
      menuItems.append(remove);
    }
    if (profile.role === "admin") {
      const visibility = make("button", "", "Hide post");
      visibility.type = "button";
      visibility.addEventListener("click", async () => {
        const { error } = await client.from("community_posts").update({ status: "hidden" }).eq("id", post.id);
        if (error) window.alert(error.message); else card.remove();
      });
      menuItems.append(visibility);
    } else if (post.user_id !== session.user.id) {
      const report = make("button", "", "Report post");
      report.type = "button";
      report.addEventListener("click", () => reportContent({ post_id: post.id }));
      menuItems.append(report);
    }
    menu.append(menuButton, menuItems);
    top.append(identity, menu);
    card.append(top);
    if (post.content) card.append(make("p", "community-post-content", post.content));

    const imageRows = (post.community_post_images || []).slice().sort((a, b) => a.display_order - b.display_order);
    if (imageRows.length) {
      const gallery = make("div", "community-post-gallery gallery-count-" + Math.min(imageRows.length, 5));
      for (const imageRow of imageRows) {
        const src = await signedImage(imageRow.storage_path);
        if (!src) continue;
        const image = make("img");
        image.src = src;
        image.alt = "Photograph shared by " + (author.display_name || "a community member");
        image.loading = "lazy";
        image.addEventListener("click", () => showLightbox(src, image.alt));
        gallery.append(image);
      }
      if (gallery.childElementCount) card.append(gallery);
    }

    const stats = make("div", "community-post-stats");
    const likeCount = make("span", "community-like-count", String(countValue(post.community_likes)));
    const commentCount = make("span", "community-comment-count", String(countValue(post.community_comments)) + " comments");
    stats.append(likeCount, commentCount);
    card.append(stats);

    const actions = make("div", "community-post-actions");
    const likeButton = iconButton("fa-thumbs-up", "Like post", "community-action-button" + (isLiked ? " is-liked" : ""));
    likeButton.append(make("span", "", isLiked ? "Liked" : "Like"));
    likeButton.addEventListener("click", async () => {
      likeButton.disabled = true;
      if (isLiked) {
        const { error } = await client.from("community_likes").delete()
          .eq("post_id", post.id).eq("user_id", session.user.id);
        if (!error) { isLiked = false; likeCount.textContent = String(Math.max(0, Number(likeCount.textContent) - 1)); likeButton.classList.remove("is-liked"); likeButton.querySelector("span").textContent = "Like"; }
      } else {
        const { error } = await client.from("community_likes").insert({ post_id: post.id, user_id: session.user.id });
        if (!error) { isLiked = true; likeCount.textContent = String(Number(likeCount.textContent) + 1); likeButton.classList.add("is-liked"); likeButton.querySelector("span").textContent = "Liked"; }
      }
      likeButton.disabled = false;
    });
    const commentButton = iconButton("fa-comment", "Show comments", "community-action-button");
    commentButton.append(make("span", "", "Comment"));
    const shareButton = iconButton("fa-share", "Copy post link", "community-action-button");
    shareButton.append(make("span", "", "Share"));
    shareButton.addEventListener("click", async () => {
      const url = window.location.origin + window.location.pathname + "#post-" + post.id;
      try {
        await navigator.clipboard.writeText(url);
        shareButton.querySelector("span").textContent = "Copied";
      } catch (_) {
        window.prompt("Copy this post link", url);
      }
    });
    actions.append(likeButton, commentButton, shareButton);
    card.append(actions);

    const commentsBox = make("section", "community-comments");
    commentsBox.hidden = true;
    commentButton.addEventListener("click", async () => {
      commentsBox.hidden = !commentsBox.hidden;
      if (!commentsBox.hidden && !commentsBox.dataset.loaded) await loadComments(post, commentsBox, commentCount);
    });
    card.append(commentsBox);
    feed.append(card);
    if (window.location.hash === "#post-" + post.id) {
      setTimeout(() => card.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    }
  }

  async function loadComments(post, box, countNode) {
    box.dataset.loaded = "true";
    box.replaceChildren();
    const { data, error } = await client.from("community_comments")
      .select("id,post_id,user_id,parent_comment_id,content,created_at,updated_at,community_profiles(display_name,role,avatar_url,bio)")
      .eq("post_id", post.id).order("created_at", { ascending: true });
    if (error) {
      box.append(make("p", "community-error", error.message));
      return;
    }
    const rows = data || [];
    countNode.textContent = rows.length + " comments";
    const rootRows = rows.filter((row) => !row.parent_comment_id);
    rootRows.forEach((row) => {
      const comment = make("article", "community-comment");
      const line = make("div", "community-comment-line");
      line.append(avatar(row.community_profiles, "community-avatar-small"));
      const body = make("div", "community-comment-body");
      const author = make("strong", "", row.community_profiles && row.community_profiles.display_name || "Member");
      const text = make("p", "", row.content);
      const time = make("small", "community-muted", formatDate(row.created_at));
      body.append(author, text, time);
      line.append(body);
      comment.append(line);
      const tools = make("div", "community-comment-tools");
      if (row.user_id === session.user.id) {
        const edit = make("button", "", "Edit");
        edit.type = "button";
        edit.addEventListener("click", async () => {
          const next = window.prompt("Edit comment", row.content);
          if (next === null) return;
          const { error: updateError } = await client.from("community_comments").update({ content: next.trim() }).eq("id", row.id);
          if (updateError) window.alert(updateError.message); else loadComments(post, box, countNode);
        });
        tools.append(edit);
      }
      if (row.user_id === session.user.id || profile.role === "admin") {
        const remove = make("button", "", "Delete");
        remove.type = "button";
        remove.addEventListener("click", async () => {
          if (!window.confirm("Delete this comment?")) return;
          const { error: deleteError } = await client.from("community_comments").delete().eq("id", row.id);
          if (deleteError) window.alert(deleteError.message); else loadComments(post, box, countNode);
        });
        tools.append(remove);
      }
      const reply = make("button", "", "Reply");
      reply.type = "button";
      reply.addEventListener("click", () => addCommentForm(post, box, countNode, row.id, row.community_profiles && row.community_profiles.display_name));
      tools.append(reply);
      if (row.user_id !== session.user.id) {
        const report = make("button", "", "Report");
        report.type = "button";
        report.addEventListener("click", () => reportContent({ comment_id: row.id }));
        tools.append(report);
      }
      comment.append(tools);
      rows.filter((child) => child.parent_comment_id === row.id).forEach((child) => {
        const replyNode = make("div", "community-comment-reply");
        replyNode.append(avatar(child.community_profiles, "community-avatar-small"));
        const replyBody = make("div");
        replyBody.append(make("strong", "", child.community_profiles && child.community_profiles.display_name || "Member"));
        replyBody.append(make("p", "", child.content));
        replyBody.append(make("small", "community-muted", formatDate(child.created_at)));
        replyNode.append(replyBody);
        if (child.user_id === session.user.id) {
          const editReply = make("button", "", "Edit");
          editReply.type = "button";
          editReply.addEventListener("click", async () => {
            const next = window.prompt("Edit reply", child.content);
            if (next === null || !next.trim()) return;
            const { error: updateError } = await client.from("community_comments").update({ content: next.trim() }).eq("id", child.id);
            if (updateError) window.alert(updateError.message); else loadComments(post, box, countNode);
          });
          replyNode.append(editReply);
        }
        if (child.user_id === session.user.id || profile.role === "admin") {
          const removeReply = make("button", "", "Delete");
          removeReply.type = "button";
          removeReply.addEventListener("click", async () => {
            if (!window.confirm("Delete this reply?")) return;
            const { error: deleteError } = await client.from("community_comments").delete().eq("id", child.id);
            if (deleteError) window.alert(deleteError.message); else loadComments(post, box, countNode);
          });
          replyNode.append(removeReply);
        }
        comment.append(replyNode);
      });
      box.append(comment);
    });
    if (!rows.length) box.append(make("p", "community-muted", "No comments yet. Start the discussion."));
    addCommentForm(post, box, countNode, null, null);
  }

  function addCommentForm(post, box, countNode, parentId, replyTo) {
    if (profile.is_suspended) {
      box.append(make("p", "community-muted", "Your community posting privileges are currently suspended."));
      return;
    }
    const old = box.querySelector(".community-comment-form");
    if (old) old.remove();
    const form = make("form", "community-comment-form");
    const input = make("textarea", "");
    input.rows = 2;
    input.maxLength = 2000;
    input.placeholder = replyTo ? "Reply to " + replyTo + "…" : "Write a comment…";
    const submit = make("button", "community-small-button", replyTo ? "Reply" : "Comment");
    submit.type = "submit";
    form.append(input, submit);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const content = input.value.trim();
      if (!content) return;
      submit.disabled = true;
      const { error } = await client.from("community_comments").insert({
        post_id: post.id, user_id: session.user.id, parent_comment_id: parentId, content: content
      });
      if (error) {
        window.alert(error.message);
        submit.disabled = false;
        return;
      }
      await loadComments(post, box, countNode);
    });
    box.append(form);
    input.focus();
  }

  async function reportContent(target) {
    const reason = window.prompt("Why are you reporting this content? (Spam, offensive content, unwanted advertising, or other)");
    if (!reason || reason.trim().length < 3) return;
    const payload = Object.assign({ reporter_id: session.user.id, reason: reason.trim() }, target);
    const { error } = await client.from("community_reports").insert(payload);
    window.alert(error ? error.message : "Thank you. Your report has been sent to the administrator.");
  }

  async function loadReports() {
    const box = $("community-reports-list");
    if (!box || profile.role !== "admin") return;
    box.replaceChildren();
    const { data, error } = await client.from("community_reports")
      .select("id,post_id,comment_id,reason,status,created_at,community_profiles(display_name,role)")
      .order("created_at", { ascending: false }).limit(50);
    if (error) { box.append(make("p", "community-error", error.message)); return; }
    if (!data || !data.length) { box.append(make("p", "community-muted", "No reports have been submitted.")); return; }
    data.forEach((report) => {
      const item = make("article", "community-report-item");
      item.append(make("strong", "", (report.community_profiles && report.community_profiles.display_name || "Member") + " · " + report.status));
      item.append(make("p", "", report.reason));
      item.append(make("small", "community-muted", formatDate(report.created_at)));
      if (report.status === "pending") {
        const resolve = make("button", "community-small-button", "Mark reviewed");
        resolve.type = "button";
        resolve.addEventListener("click", async () => {
          const { error: updateError } = await client.from("community_reports").update({ status: "reviewed" }).eq("id", report.id);
          if (updateError) window.alert(updateError.message); else loadReports();
        });
        item.append(resolve);
      }
      box.append(item);
    });
  }

  async function loadCommunityMembers() {
    const box = $("community-members-list");
    if (!box || profile.role !== "admin") return;
    box.replaceChildren(make("p", "community-muted", "Loading members…"));
    const { data, error } = await client.from("community_profiles")
      .select("user_id,display_name,role,is_suspended")
      .order("role", { ascending: true }).order("display_name", { ascending: true });
    if (error) { box.replaceChildren(make("p", "community-error", error.message)); return; }
    box.replaceChildren();
    (data || []).forEach((member) => {
      const row = make("div", "community-member-row");
      const identity = make("div", "community-member-identity");
      identity.append(make("strong", "", member.display_name || "Member"));
      identity.append(make("small", "community-muted", roleLabel(member.role) + (member.is_suspended ? " · Posting suspended" : " · Active")));
      const action = make("button", member.is_suspended ? "community-small-button community-restore-member" : "community-small-button community-suspend-member", member.is_suspended ? "Restore posting" : "Suspend posting");
      action.type = "button";
      action.disabled = member.user_id === session.user.id;
      action.title = action.disabled ? "You cannot suspend your own administrator account." : "";
      action.addEventListener("click", async () => {
        action.disabled = true;
        const { error: updateError } = await client.from("community_profiles")
          .update({ is_suspended: !member.is_suspended }).eq("user_id", member.user_id);
        if (updateError) window.alert(updateError.message);
        else loadCommunityMembers();
        action.disabled = false;
      });
      row.append(identity, action);
      box.append(row);
    });
  }

  async function loadCommunitySettings() {
    const rulesBox = $("community-rules");
    const rulesInput = $("community-rules-input");
    const { data, error } = await client.from("community_settings")
      .select("rules_text").eq("id", 1).maybeSingle();
    if (error || !data) return;
    if (rulesBox) {
      rulesBox.hidden = !data.rules_text;
      rulesBox.textContent = "Community guidelines: " + data.rules_text;
    }
    if (rulesInput && profile.role === "admin" && document.activeElement !== rulesInput) {
      rulesInput.value = data.rules_text || "";
    }
  }

  function setupCommunityRulesEditor() {
    const form = $("community-rules-form");
    if (!form || profile.role !== "admin" || form.dataset.communityReady === "true") return;
    form.dataset.communityReady = "true";
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const input = $("community-rules-input");
      const message = $("community-rules-message");
      const rules = input.value.trim();
      if (!rules || rules.length > 3000) {
        setMessage(message, "Enter community rules of up to 3,000 characters.", true);
        return;
      }
      const button = form.querySelector("button[type=submit]");
      button.disabled = true;
      const { error } = await client.from("community_settings")
        .update({ rules_text: rules, updated_by: session.user.id }).eq("id", 1);
      if (error) setMessage(message, error.message, true);
      else {
        setMessage(message, "Community rules saved.");
        await loadCommunitySettings();
      }
      button.disabled = false;
    });
  }

  function setupAdminModeration() {
    const toggle = $("community-reports-toggle");
    const panel = $("community-reports-panel");
    if (!toggle || !panel) return;
    toggle.hidden = profile.role !== "admin";
    if (profile.role !== "admin" || toggle.dataset.communityReady === "true") return;
    toggle.dataset.communityReady = "true";
    toggle.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      if (!panel.hidden) {
        loadReports();
        loadCommunityMembers();
        loadCommunitySettings();
      }
    });
  }

  function setMusicPanelOpen(open) {
    if (!musicPanel) return;
    musicPanel.hidden = !open;
    const playlistToggle = $("community-playlist-toggle");
    if (playlistToggle) playlistToggle.setAttribute("aria-expanded", String(open));
    const uploadToggle = $("community-upload-toggle");
    if (uploadToggle) uploadToggle.setAttribute("aria-expanded", String(open));
  }

  function setupMusic() {
    const toggle = $("community-playlist-toggle");
    const uploadToggle = $("community-upload-toggle");
    const close = $("community-music-close");
    if (!toggle || !musicPanel || !audio) return;
    if (uploadToggle) uploadToggle.hidden = profile.role !== "admin";
    if (!musicControlsReady) {
      musicControlsReady = true;
      toggle.addEventListener("click", async () => {
        const open = musicPanel.hidden;
        setMusicPanelOpen(open);
        if (open) await loadPlaylist();
      });
      uploadToggle && uploadToggle.addEventListener("click", async () => {
        if (!profile || profile.role !== "admin") return;
        setMusicPanelOpen(true);
        await loadPlaylist();
        const titleInput = $("community-music-upload-title");
        if (titleInput) titleInput.focus();
      });
      close && close.addEventListener("click", () => setMusicPanelOpen(false));
      $("community-music-play") && $("community-music-play").addEventListener("click", togglePlayback);
      $("community-music-prev") && $("community-music-prev").addEventListener("click", () => selectTrack(currentTrackIndex - 1, true));
      $("community-music-next") && $("community-music-next").addEventListener("click", () => selectTrack(currentTrackIndex + 1, true));
      $("community-music-volume") && $("community-music-volume").addEventListener("input", (event) => { audio.volume = Number(event.target.value); });
      $("community-music-progress") && $("community-music-progress").addEventListener("input", (event) => {
        if (audio.duration) audio.currentTime = Number(event.target.value) / 100 * audio.duration;
      });
      audio.addEventListener("timeupdate", updateProgress);
      audio.addEventListener("ended", () => selectTrack(currentTrackIndex + 1, true));
      audio.addEventListener("play", () => updatePlayIcon(true));
      audio.addEventListener("pause", () => updatePlayIcon(false));
    }
    setupMusicAdmin();
  }

  function updatePlayIcon(playing) {
    const button = $("community-music-play");
    if (!button) return;
    button.innerHTML = '<i class="fas ' + (playing ? "fa-pause" : "fa-play") + '" aria-hidden="true"></i>';
    button.setAttribute("aria-label", playing ? "Pause music" : "Play music");
  }

  function updateProgress() {
    const progress = $("community-music-progress");
    const current = $("community-music-current");
    const duration = $("community-music-duration");
    if (progress) progress.value = audio.duration ? audio.currentTime / audio.duration * 100 : 0;
    if (current) current.textContent = formatTime(audio.currentTime);
    if (duration) duration.textContent = formatTime(audio.duration);
  }

  function formatTime(value) {
    if (!Number.isFinite(value)) return "0:00";
    const minutes = Math.floor(value / 60);
    const seconds = Math.floor(value % 60).toString().padStart(2, "0");
    return minutes + ":" + seconds;
  }

  async function reorderMusicTracks(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= tracks.length) return;
    const reordered = tracks.slice();
    const moved = reordered[index];
    reordered[index] = reordered[target];
    reordered[target] = moved;
    const updates = await Promise.all(reordered.map((track, position) =>
      client.from("community_music").update({ display_order: position }).eq("id", track.id)
    ));
    const failed = updates.find((result) => result.error);
    if (failed) window.alert(failed.error.message);
    else await loadPlaylist();
  }

  async function loadPlaylist() {
    const list = $("community-music-list");
    if (!list || !session) return;
    list.replaceChildren(make("p", "community-muted", "Loading playlist…"));
    const { data, error } = await client.from("community_music").select("*")
      .order("display_order", { ascending: true }).order("created_at", { ascending: false });
    if (error) { list.replaceChildren(make("p", "community-error", error.message)); return; }
    tracks = data || [];
    list.replaceChildren();
    if (!tracks.length) list.append(make("p", "community-muted", "The playlist is empty. The administrator will add music here."));
    tracks.forEach((track, index) => {
      const item = make("div", "community-track" + (index === currentTrackIndex ? " is-current" : ""));
      const play = iconButton("fa-play", "Play " + track.title, "community-track-play");
      play.addEventListener("click", () => selectTrack(index, true));
      const details = make("div", "community-track-details");
      details.append(make("strong", "", track.title), make("small", "", track.artist || "Timson's playlist"));
      item.append(play, details);
      if (profile.role === "admin") {
        const edit = make("button", "community-track-admin", "Edit details");
        edit.type = "button";
        edit.addEventListener("click", async () => {
          const title = window.prompt("Track title", track.title);
          if (title === null || !title.trim()) return;
          const artist = window.prompt("Artist / composer", track.artist || "");
          if (artist === null) return;
          const { error: editError } = await client.from("community_music")
            .update({ title: title.trim(), artist: artist.trim() || null }).eq("id", track.id);
          if (editError) window.alert(editError.message); else loadPlaylist();
        });
        const up = make("button", "community-track-admin", "↑");
        up.type = "button";
        up.disabled = index === 0;
        up.setAttribute("aria-label", "Move track up");
        up.addEventListener("click", () => reorderMusicTracks(index, -1));
        const down = make("button", "community-track-admin", "↓");
        down.type = "button";
        down.disabled = index === tracks.length - 1;
        down.setAttribute("aria-label", "Move track down");
        down.addEventListener("click", () => reorderMusicTracks(index, 1));
        item.append(edit, up, down);
        const publish = make("button", "community-track-admin", track.is_published ? "Unpublish" : "Publish");
        publish.type = "button";
        publish.addEventListener("click", async () => {
          const { error: updateError } = await client.from("community_music")
            .update({ is_published: !track.is_published }).eq("id", track.id);
          if (updateError) window.alert(updateError.message); else loadPlaylist();
        });
        const remove = iconButton("fa-trash", "Delete track", "community-track-delete");
        remove.addEventListener("click", async () => {
          if (!window.confirm("Delete this track from the playlist?")) return;
          await client.storage.from("community-music").remove([track.storage_path]);
          if (track.cover_path) await client.storage.from("community-music-covers").remove([track.cover_path]);
          const { error: deleteError } = await client.from("community_music").delete().eq("id", track.id);
          if (deleteError) window.alert(deleteError.message);
          if (currentTrackIndex === index) { audio.pause(); audio.removeAttribute("src"); currentTrackIndex = -1; }
          loadPlaylist();
        });
        item.append(publish, remove);
      }
      list.append(item);
    });
  }

  async function selectTrack(index, autoplay) {
    if (!tracks.length) return;
    if (index < 0) index = tracks.length - 1;
    if (index >= tracks.length) index = 0;
    currentTrackIndex = index;
    const track = tracks[index];
    const { data, error } = await client.storage.from("community-music").createSignedUrl(track.storage_path, 3600);
    if (error || !data || !data.signedUrl) { window.alert("This audio file is not available."); return; }
    signedAudioUrl = data.signedUrl;
    audio.src = signedAudioUrl;
    audio.load();
    const title = $("community-music-title");
    const artist = $("community-music-artist");
    const cover = $("community-music-cover");
    if (title) title.textContent = track.title;
    if (artist) artist.textContent = track.artist || "Timson's playlist";
    if (cover) {
      cover.removeAttribute("src");
      if (track.cover_path) {
        const result = await client.storage.from("community-music-covers").createSignedUrl(track.cover_path, 3600);
        if (result.data && result.data.signedUrl) cover.src = result.data.signedUrl;
      }
    }
    if (autoplay) {
      try { await audio.play(); } catch (_) { updatePlayIcon(false); }
    }
    const list = $("community-music-list");
    if (list) list.querySelectorAll(".community-track").forEach((node, i) => node.classList.toggle("is-current", i === index));
  }

  async function togglePlayback() {
    if (!audio.src) {
      if (tracks.length) await selectTrack(0, true);
      return;
    }
    if (audio.paused) {
      try { await audio.play(); } catch (_) {}
    } else audio.pause();
  }

  function setupMusicAdmin() {
    const form = $("community-music-upload-form");
    const adminBox = $("community-music-admin");
    if (!form || !adminBox) return;
    adminBox.hidden = profile.role !== "admin";
    if (profile.role !== "admin" || form.dataset.communityReady === "true") return;
    form.dataset.communityReady = "true";
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const title = $("community-music-upload-title").value.trim();
      const artist = $("community-music-upload-artist").value.trim();
      const audioFile = $("community-music-upload-audio").files[0];
      const coverFile = $("community-music-upload-cover").files[0];
      const message = $("community-music-upload-message");
      if (!title || !audioFile || audioFile.type !== "audio/mpeg" || audioFile.size > 25 * 1024 * 1024) {
        setMessage(message, "Enter a title and choose an MP3 file up to 25 MB.", true);
        return;
      }
      if (coverFile && (!ALLOWED_IMAGES.includes(coverFile.type) || coverFile.size > 3 * 1024 * 1024)) {
        setMessage(message, "The cover must be JPG, PNG or WebP up to 3 MB.", true);
        return;
      }
      const submit = form.querySelector("button[type=submit]");
      submit.disabled = true;
      setMessage(message, "Uploading music…");
      const audioPath = session.user.id + "/" + crypto.randomUUID() + ".mp3";
      let coverPath = null;
      try {
        const upload = await client.storage.from("community-music").upload(audioPath, audioFile, { contentType: "audio/mpeg", upsert: false });
        if (upload.error) throw upload.error;
        if (coverFile) {
          const ext = coverFile.type === "image/png" ? "png" : coverFile.type === "image/webp" ? "webp" : "jpg";
          coverPath = session.user.id + "/" + crypto.randomUUID() + "." + ext;
          const coverUpload = await client.storage.from("community-music-covers").upload(coverPath, coverFile, { contentType: coverFile.type, upsert: false });
          if (coverUpload.error) throw coverUpload.error;
        }
        const { error } = await client.from("community_music").insert({
          title: title, artist: artist || null, storage_path: audioPath,
          cover_path: coverPath, uploaded_by: session.user.id, is_published: true, display_order: tracks.length
        });
        if (error) throw error;
        form.reset();
        setMessage(message, "Track uploaded and published.");
        await loadPlaylist();
      } catch (error) {
        await client.storage.from("community-music").remove([audioPath]);
        if (coverPath) await client.storage.from("community-music-covers").remove([coverPath]);
        setMessage(message, error.message || "Upload failed.", true);
      } finally {
        submit.disabled = false;
      }
    });
  }

  function renderAuthState() {
    const ready = Boolean(session && profile);
    const suspended = ready && Boolean(profile.is_suspended);
    if (composer) composer.hidden = !ready || suspended;
    if (authNotice) {
      authNotice.hidden = ready && !suspended;
      if (suspended) authNotice.textContent = "Your community posting privileges are currently suspended. You can still read posts and listen to the playlist.";
      else if (session && !profile) authNotice.textContent = "Your account profile is still being prepared. Please refresh or contact the administrator.";
    }
    if (loadMore) loadMore.hidden = !ready || !hasMore;
    const reportToggle = $("community-reports-toggle");
    if (reportToggle) reportToggle.hidden = !ready || profile.role !== "admin";
    if ((!session || !profile) && feed) {
      feed.replaceChildren();
      const empty = make("div", "community-signin-card");
      empty.append(make("h3", "", session ? "Community profile unavailable" : "Join the Timson's community"));
      empty.append(make("p", "", session
        ? "Your account is signed in, but its community profile is not available yet. Please refresh or contact the administrator."
        : "Sign in or create an account to share ideas, upload photographs, comment and connect with other learners."));
      if (!session) {
        const link = make("a", "community-signin-link", "Sign in or create an account");
        link.href = "account.html#signin";
        empty.append(link);
      }
      feed.append(empty);
    }
  }
  async function initializeSession() {
    const result = await client.auth.getSession();
    const nextSession = result.data && result.data.session || null;
    const nextUserId = nextSession ? nextSession.user.id : null;
    // Auth can fire before the account/profile sync trigger finishes.
    // Retry initialization for the same signed-in user until a community profile exists.
    if (nextUserId === initializedUserId && (nextUserId === null || profile)) return;
    initializedUserId = nextUserId;
    if (realtimeChannel) {
      client.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }
    if (!nextSession && audio) {
      audio.pause();
      audio.removeAttribute("src");
      currentTrackIndex = -1;
      tracks = [];
      if (musicPanel) musicPanel.hidden = true;
      setMusicPanelOpen(false);
      const uploadToggle = $("community-upload-toggle");
      if (uploadToggle) uploadToggle.hidden = true;
      const musicAdmin = $("community-music-admin");
      if (musicAdmin) musicAdmin.hidden = true;
      const reportsPanel = $("community-reports-panel");
      if (reportsPanel) reportsPanel.hidden = true;
    }
    session = nextSession;
    profile = null;
    if (session) {
      let { data: communityProfile, error: communityProfileError } = await client.from("community_profiles")
        .select("user_id,display_name,role,avatar_url,bio,created_at,is_suspended")
        .eq("user_id", session.user.id).maybeSingle();

      // Repair legacy/new accounts whose community row was not created by the
      // profile-sync trigger. Updating the existing account profile's name
      // fires that trigger without granting clients direct community-profile inserts.
      if (!communityProfile && !communityProfileError) {
        const { data: accountForRepair } = await client.from("profiles")
          .select("id,name,role").eq("id", session.user.id).maybeSingle();
        if (accountForRepair && ["admin", "teacher", "student"].includes(accountForRepair.role)) {
          await client.from("profiles").update({
            name: accountForRepair.name || "Member"
          }).eq("id", session.user.id);
          const repaired = await client.from("community_profiles")
            .select("user_id,display_name,role,avatar_url,bio,created_at,is_suspended")
            .eq("user_id", session.user.id).maybeSingle();
          communityProfile = repaired.data || null;
          communityProfileError = repaired.error || null;
        }
      }
      profile = communityProfile || null;
      if (communityProfileError) {
        console.error("Timson's community profile could not be loaded:", communityProfileError);
      }
      if (profile) {
        const { data: accountProfile } = await client.from("profiles").select("name").eq("id", session.user.id).maybeSingle();
        const displayName = accountProfile && accountProfile.name || session.user.user_metadata && session.user.user_metadata.full_name;
        const avatarUrl = session.user.user_metadata && session.user.user_metadata.avatar_url || null;
        const identityUpdate = {};
        if (displayName && displayName !== profile.display_name) identityUpdate.display_name = displayName;
        if (avatarUrl !== (profile.avatar_url || null)) identityUpdate.avatar_url = avatarUrl;
        if (Object.keys(identityUpdate).length) {
          const { error: identityError } = await client.from("community_profiles").update(identityUpdate).eq("user_id", session.user.id);
          if (!identityError) Object.assign(profile, identityUpdate);
        }
      }
      const legacyAvatar = session.user.user_metadata && session.user.user_metadata.avatar_url;
      if (profile && !profile.avatar_url && typeof legacyAvatar === "string" && /^https:\/\//i.test(legacyAvatar)) {
        const { error: avatarError } = await client.from("community_profiles")
          .update({ avatar_url: legacyAvatar }).eq("user_id", session.user.id);
        if (!avatarError) profile.avatar_url = legacyAvatar;
      }
    }
    renderAuthState();
    if (session && profile) {
      setupAdminModeration();
      setupCommunityRulesEditor();
      setupMusic();
      await loadCommunitySettings();
      await loadFeed(true);
      realtimeChannel = client.channel("timsons-community-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "community_posts" }, () => loadFeed(true))
        .on("postgres_changes", { event: "*", schema: "public", table: "community_comments" }, () => loadFeed(true))
        .on("postgres_changes", { event: "*", schema: "public", table: "community_likes" }, () => loadFeed(true))
        .subscribe();
    }
  }

  loadMore && loadMore.addEventListener("click", () => loadFeed(false));
  client.auth.onAuthStateChange(() => {
    window.setTimeout(() => initializeSession(), 0);
  });
  document.addEventListener("DOMContentLoaded", initializeSession, { once: true });
  if (document.readyState !== "loading") initializeSession();
})();
