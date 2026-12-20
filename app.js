(function () {
  "use strict";

  const C = window.SITE_CONTENT;
  if (!C) return;

  const $ = (id) => document.getElementById(id);
  const folder = C.gallery.folderPath || "Foto";
  const photos = C.gallery.photos || [];

  function photoSrc(file) {
    return `${folder}/${encodeURIComponent(file)}`;
  }

  function indexByFile(file) {
    const idx = photos.findIndex((p) => p.file === file);
    return idx >= 0 ? idx : 0;
  }

  // =========================================================================
  // 1. HYDRATE CONTENT FROM content.js
  // =========================================================================
  function hydrateContent() {
    document.title = `Happy belated birthday, ${C.recipientName} — ${C.birthdayDate}`;

    // Intro gate
    $("intro-title").textContent = C.intro.title;
    $("intro-subtitle").textContent = C.intro.subtitle;
    $("passcode-hint").textContent = C.intro.passcodeHint;
    $("intro-open-text").textContent = C.intro.openButtonText;

    if (!C.intro.requirePasscode) {
      $("passcode-block").classList.add("hidden");
      $("direct-open-block").classList.remove("hidden");
    }

    // Section 1: Opening
    $("brand-name").textContent = C.recipientName;
    $("opening-title").textContent = C.opening.title;
    $("opening-context").textContent = C.opening.context;
    $("opening-action").textContent = C.opening.actionLabel;
    const openImg = $("opening-photo");
    openImg.src = photoSrc(C.opening.photoFile);
    openImg.alt = C.opening.photoAlt;
    $("opening-work").addEventListener("click", () =>
      openLightboxByGlobalIndex(indexByFile(C.opening.photoFile), $("opening-work"))
    );

    // Section 2: Lead Pair
    const leadImg = $("lead-photo");
    leadImg.src = photoSrc(C.leadPair.photoFile);
    leadImg.alt = C.leadPair.photoAlt;
    $("lead-statement").textContent = C.leadPair.statement;
    bindPhotoTrigger($("lead-photo-wrap"), C.leadPair.photoFile);

    // Section 3: Wide Feature + Adoration Index
    $("adore-heading").textContent = C.adoration.heading;
    const featImg = $("adore-feature-photo");
    featImg.src = photoSrc(C.adoration.featurePhotoFile);
    featImg.alt = C.adoration.featurePhotoAlt;
    bindPhotoTrigger($("adore-feature-wrap"), C.adoration.featurePhotoFile);
    $("extra-btn-label").textContent = C.adoration.extraButtonLabel;

    // Section 4: Scale Contrast Pair
    const largeImg = $("scale-large-photo");
    largeImg.src = photoSrc(C.scalePair.largePhotoFile);
    largeImg.alt = C.scalePair.largePhotoAlt;
    bindPhotoTrigger($("scale-large-wrap"), C.scalePair.largePhotoFile);

    const smallImg = $("scale-small-photo");
    smallImg.src = photoSrc(C.scalePair.smallPhotoFile);
    smallImg.alt = C.scalePair.smallPhotoAlt;
    bindPhotoTrigger($("scale-small-wrap"), C.scalePair.smallPhotoFile);

    $("scale-context").textContent = C.scalePair.context;

    // Section 5: Diptych
    const leftImg = $("diptych-left-photo");
    leftImg.src = photoSrc(C.diptych.leftPhotoFile);
    leftImg.alt = C.diptych.leftPhotoAlt;
    bindPhotoTrigger($("diptych-left-wrap"), C.diptych.leftPhotoFile);

    const rightImg = $("diptych-right-photo");
    rightImg.src = photoSrc(C.diptych.rightPhotoFile);
    rightImg.alt = C.diptych.rightPhotoAlt;
    bindPhotoTrigger($("diptych-right-wrap"), C.diptych.rightPhotoFile);

    // Section 6: Full Belated Letter
    $("letter-dateline").textContent = C.letter.dateLine;
    $("letter-salutation").textContent = C.letter.salutation;
    const letterBody = $("letter-body");
    letterBody.innerHTML = "";
    C.letter.paragraphs.forEach((text) => {
      const p = document.createElement("p");
      p.textContent = text;
      letterBody.appendChild(p);
    });
    $("letter-closing").textContent = C.letter.closing;
    $("letter-signature").textContent = C.letter.signature;
    $("letter-ps").textContent = C.letter.postscript;

    // Section 7: Gallery Header & Counts
    $("gallery-heading").textContent = C.gallery.heading;
    $("gallery-subtitle").textContent = C.gallery.subtitle;
    const portraitCount = photos.filter((p) => p.orientation === "portrait").length;
    const landscapeCount = photos.filter((p) => p.orientation === "landscape").length;
    $("count-all").textContent = photos.length;
    $("count-portrait").textContent = portraitCount;
    $("count-landscape").textContent = landscapeCount;

    // Section 8: Wish
    $("wish-heading").textContent = C.wish.heading;
    $("wish-subtitle").textContent = C.wish.subtitle;
    $("blow-btn").textContent = C.wish.blowButtonText;
    $("wish-after-title").textContent = C.wish.afterBlowTitle;
    $("wish-after-message").textContent = C.wish.afterBlowMessage;
    $("hug-btn-text").textContent = C.wish.hugButtonText;

    // Music dock & footer
    if (C.music) {
      $("track-title").textContent = C.music.trackTitle || "Background Song";
      $("track-artist").textContent = C.music.trackArtist || "";
      if (C.music.youtubeUrl) {
        $("dock-yt-link").href = C.music.youtubeUrl;
      } else {
        $("dock-yt-link").classList.add("hidden");
      }
    }
    $("footer-names").textContent = `${C.senderName} · For ${C.recipientName}`;
  }

  function bindPhotoTrigger(el, file) {
    if (!el) return;
    el.addEventListener("click", () => openLightboxByGlobalIndex(indexByFile(file), el));
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openLightboxByGlobalIndex(indexByFile(file), el);
      }
    });
  }

  // =========================================================================
  // 2. AUDIO ENGINE (LOCAL MP3 -> YOUTUBE IFRAME API -> SOFT MUSIC BOX)
  // =========================================================================
  const audioEl = $("bg-audio");
  const musicToggle = $("music-toggle");
  const musicLabel = $("music-label");
  const dockPlayBtn = $("dock-play-btn");
  const trackStatus = $("track-status");

  let isPlayingMusic = false;
  let audioCtx = null;
  let synthTimer = null;
  let synthStep = 0;

  let ytPlayer = null;
  let ytReady = false;
  let ytFailed = false;
  let ytPendingPlay = false;

  const hasLocalAudio = Boolean(C.music && C.music.audioSrc);
  const hasYouTubeAudio = Boolean(!hasLocalAudio && C.music && C.music.youtubeVideoId);

  function showTrackStatus(msg) {
    if (!trackStatus) return;
    if (!msg) {
      trackStatus.classList.add("hidden");
      trackStatus.textContent = "";
    } else {
      trackStatus.textContent = msg;
      trackStatus.classList.remove("hidden");
    }
  }

  function initYouTubePlayer() {
    if (!hasYouTubeAudio) return;

    if (window.location.protocol === "file:") {
      ytFailed = true;
      showTrackStatus("Local file · open YT Music to listen");
      return;
    }

    const mountPlayer = () => {
      try {
        ytPlayer = new window.YT.Player("yt-player", {
          height: "200",
          width: "200",
          videoId: C.music.youtubeVideoId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            loop: 1,
            playlist: C.music.youtubeVideoId,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              ytReady = true;
              if (ytPendingPlay) {
                ytPendingPlay = false;
                playYouTube();
              }
            },
            onStateChange: (event) => {
              if (event.data === window.YT.PlayerState.PLAYING) {
                showTrackStatus("");
                setMusicUI(true);
              } else if (
                event.data === window.YT.PlayerState.PAUSED ||
                event.data === window.YT.PlayerState.ENDED
              ) {
                setMusicUI(false);
              }
            },
            onError: () => {
              ytFailed = true;
              ytReady = false;
              showTrackStatus("Use YT Music link on the right");
              if (ytPendingPlay || isPlayingMusic) {
                ytPendingPlay = false;
                startSynthFallback();
              }
            },
          },
        });
      } catch {
        ytFailed = true;
      }
    };

    if (window.YT && window.YT.Player) {
      mountPlayer();
    } else {
      window.onYouTubeIframeAPIReady = mountPlayer;
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      tag.async = true;
      tag.onerror = () => {
        ytFailed = true;
        showTrackStatus("Offline · soft music box active");
      };
      document.head.appendChild(tag);
    }
  }

  function playYouTube() {
    if (!ytPlayer || !ytReady) return false;
    try {
      ytPlayer.unMute();
      ytPlayer.setVolume(75);
      ytPlayer.playVideo();
      setMusicUI(true);
      return true;
    } catch {
      return false;
    }
  }

  const melodyHz = [
    523.25, 659.25, 783.99, 987.77, 783.99, 659.25,
    440.0, 523.25, 659.25, 783.99, 659.25, 523.25,
    349.23, 440.0, 523.25, 659.25, 523.25, 440.0,
    392.0, 493.88, 587.33, 783.99, 587.33, 493.88,
  ];

  function playMusicBoxNote(freq) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.04, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 1.55);
  }

  function startSynthFallback() {
    if (synthTimer) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === "suspended") audioCtx.resume();
      setMusicUI(true);
      playMusicBoxNote(melodyHz[synthStep % melodyHz.length]);
      synthStep++;
      synthTimer = setInterval(() => {
        playMusicBoxNote(melodyHz[synthStep % melodyHz.length]);
        synthStep++;
      }, 680);
    } catch {
      setMusicUI(false);
    }
  }

  function startMusic() {
    if (isPlayingMusic) return;

    if (hasLocalAudio) {
      audioEl.src = C.music.audioSrc;
      audioEl.volume = 0.6;
      audioEl
        .play()
        .then(() => {
          showTrackStatus("");
          setMusicUI(true);
        })
        .catch(() => setMusicUI(false));
      return;
    }

    if (hasYouTubeAudio && !ytFailed) {
      if (ytReady) {
        playYouTube();
      } else {
        ytPendingPlay = true;
        showTrackStatus("Loading song...");
      }
      return;
    }

    startSynthFallback();
  }

  function stopMusic() {
    ytPendingPlay = false;
    if (hasLocalAudio) audioEl.pause();
    if (ytPlayer && ytReady && typeof ytPlayer.pauseVideo === "function") {
      try {
        ytPlayer.pauseVideo();
      } catch {
        // ignore
      }
    }
    if (synthTimer) {
      clearInterval(synthTimer);
      synthTimer = null;
    }
    setMusicUI(false);
  }

  function setMusicUI(playing) {
    isPlayingMusic = playing;
    musicToggle.classList.toggle("is-playing", playing);
    musicToggle.setAttribute("aria-pressed", String(playing));
    musicLabel.textContent = playing ? "Pause song" : "Play song";
    if (dockPlayBtn) dockPlayBtn.textContent = playing ? "Pause" : "Play";
  }

  function toggleMusic() {
    if (isPlayingMusic) stopMusic();
    else startMusic();
  }

  musicToggle.addEventListener("click", toggleMusic);
  if (dockPlayBtn) dockPlayBtn.addEventListener("click", toggleMusic);
  initYouTubePlayer();

  // =========================================================================
  // 3. INTRO GATE & 2309 PASSCODE LOGIC
  // =========================================================================
  const introOverlay = $("intro-overlay");
  const dotsWrap = $("passcode-dots");
  const dots = dotsWrap ? Array.from(dotsWrap.querySelectorAll(".dot")) : [];
  const errorEl = $("passcode-error");
  let codeInput = "";

  function openGift() {
    introOverlay.classList.add("is-opened");
    document.body.classList.remove("locked");
    startMusic();
  }

  function updateDots() {
    dots.forEach((dot, idx) => dot.classList.toggle("filled", idx < codeInput.length));
  }

  function handlePasscodeDigit(key) {
    if (introOverlay.classList.contains("is-opened")) return;
    errorEl.textContent = "";

    if (key === "clear") {
      codeInput = "";
      updateDots();
      return;
    }
    if (key === "back") {
      codeInput = codeInput.slice(0, -1);
      updateDots();
      return;
    }
    if (!/^\d$/.test(key) || codeInput.length >= 4) return;

    codeInput += key;
    updateDots();

    if (codeInput.length === 4) {
      if (codeInput === C.intro.passcode) {
        setTimeout(openGift, 180);
      } else {
        dotsWrap.classList.remove("shake");
        void dotsWrap.offsetWidth;
        dotsWrap.classList.add("shake");
        errorEl.textContent = "Try September 23 as four digits (2309).";
        setTimeout(() => {
          codeInput = "";
          updateDots();
        }, 420);
      }
    }
  }

  document.querySelectorAll(".key-btn").forEach((btn) => {
    btn.addEventListener("click", () => handlePasscodeDigit(btn.dataset.key));
  });

  window.addEventListener("keydown", (e) => {
    if (!introOverlay.classList.contains("is-opened") && C.intro.requirePasscode) {
      if (/^\d$/.test(e.key)) handlePasscodeDigit(e.key);
      else if (e.key === "Backspace") handlePasscodeDigit("back");
      else if (e.key === "Escape") handlePasscodeDigit("clear");
    }
  });

  const directOpenBtn = $("direct-open-btn");
  if (directOpenBtn) directOpenBtn.addEventListener("click", openGift);

  // =========================================================================
  // 4. SECTION 3: INTERACTIVE ADORATION INDEX
  // =========================================================================
  function renderAdorationIndex() {
    const list = $("adoration-list");
    const readerTitle = $("reader-title");
    const readerNote = $("reader-note");
    const items = C.adoration.items || [];
    list.innerHTML = "";

    function selectItem(idx) {
      const item = items[idx];
      if (!item) return;
      readerTitle.textContent = item.title;
      readerNote.textContent = item.note;
      list.querySelectorAll(".adoration-tab").forEach((tab, i) => {
        const active = i === idx;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
      });
    }

    items.forEach((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "adoration-tab";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", idx === 0 ? "true" : "false");
      btn.textContent = item.title;
      btn.addEventListener("click", () => selectItem(idx));
      list.appendChild(btn);
    });

    selectItem(0);
  }

  const extraReasons = C.adoration.extraReasons || [];
  let extraIdx = -1;
  $("extra-reason-btn").addEventListener("click", () => {
    if (!extraReasons.length) return;
    extraIdx = (extraIdx + 1) % extraReasons.length;
    const display = $("extra-reason-display");
    display.textContent = `“${extraReasons[extraIdx]}”`;
    display.classList.remove("hidden");
    $("extra-reason-counter").textContent = `${extraIdx + 1} of ${extraReasons.length}`;
  });

  // =========================================================================
  // 5. SECTION 7: COMPLETE 34-PHOTO COLLAGE ARCHIVE
  // =========================================================================
  let currentView = "masonry";
  let currentFilter = "all";
  let activeFilteredList = photos.map((p, idx) => ({ ...p, globalIndex: idx }));
  const tilts = [-1.6, 1.3, -0.9, 1.5, -1.2, 0.8, -1.4, 1.1];

  function renderCollage() {
    const grid = $("collage-grid");
    grid.className = `collage-wrapper view-${currentView}`;
    grid.innerHTML = "";

    activeFilteredList = photos
      .map((p, idx) => ({ ...p, globalIndex: idx }))
      .filter((p) => currentFilter === "all" || p.orientation === currentFilter);

    activeFilteredList.forEach((photo, idx) => {
      const item = document.createElement("article");
      item.className = "collage-item";
      item.style.setProperty("--tilt", `${tilts[idx % tilts.length]}deg`);
      item.tabIndex = 0;
      item.setAttribute("role", "button");
      item.setAttribute("aria-label", `Open photo ${idx + 1}: ${photo.caption}`);
      item.innerHTML = `
        <div class="collage-photo-box">
          <img src="${photoSrc(photo.file)}" alt="Memory ${idx + 1}" loading="lazy" decoding="async" />
        </div>
      `;

      item.addEventListener("click", () => openLightboxByFilteredIndex(idx, item));
      item.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openLightboxByFilteredIndex(idx, item);
        }
      });

      grid.appendChild(item);
    });
  }

  document.querySelectorAll(".tool-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tool-btn").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      currentView = btn.dataset.view;
      renderCollage();
    });
  });

  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentFilter = btn.dataset.filter;
      renderCollage();
    });
  });

  // =========================================================================
  // 6. FULLSCREEN LIGHTBOX (WITH FOCUS RESTORATION & SWIPE)
  // =========================================================================
  const lightbox = $("lightbox");
  const lbImg = $("lightbox-img");
  const lbCounter = $("lightbox-counter");
  const lbClose = $("lightbox-close");

  let lbList = [];
  let lbIndex = 0;
  let lastTriggerEl = null;
  let touchStartX = 0;

  function showLightboxSlide(index) {
    if (!lbList.length) return;
    lbIndex = (index + lbList.length) % lbList.length;
    const item = lbList[lbIndex];
    lbImg.src = photoSrc(item.file);
    lbImg.alt = `Photo ${lbIndex + 1} of ${lbList.length}`;
    lbCounter.textContent = `${lbIndex + 1} / ${lbList.length}`;
  }

  function openLightbox(list, index, triggerEl) {
    lbList = list;
    lastTriggerEl = triggerEl || document.activeElement;
    showLightboxSlide(index);
    lightbox.classList.remove("hidden");
    document.body.classList.add("locked");
    lbClose.focus();
  }

  function openLightboxByFilteredIndex(filteredIdx, triggerEl) {
    openLightbox(activeFilteredList, filteredIdx, triggerEl);
  }

  function openLightboxByGlobalIndex(globalIdx, triggerEl) {
    openLightbox(photos, globalIdx, triggerEl);
  }

  function closeLightbox() {
    lightbox.classList.add("hidden");
    if (introOverlay.classList.contains("is-opened")) {
      document.body.classList.remove("locked");
    }
    if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
    }
  }

  lbClose.addEventListener("click", closeLightbox);
  $("lightbox-backdrop").addEventListener("click", closeLightbox);
  $("lightbox-prev").addEventListener("click", () => showLightboxSlide(lbIndex - 1));
  $("lightbox-next").addEventListener("click", () => showLightboxSlide(lbIndex + 1));

  window.addEventListener("keydown", (e) => {
    if (lightbox.classList.contains("hidden")) return;
    if (e.key === "Escape") closeLightbox();
    else if (e.key === "ArrowLeft") showLightboxSlide(lbIndex - 1);
    else if (e.key === "ArrowRight") showLightboxSlide(lbIndex + 1);
  });

  lightbox.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.changedTouches[0].screenX;
    },
    { passive: true }
  );

  lightbox.addEventListener(
    "touchend",
    (e) => {
      const diff = e.changedTouches[0].screenX - touchStartX;
      if (Math.abs(diff) > 45) {
        if (diff > 0) showLightboxSlide(lbIndex - 1);
        else showLightboxSlide(lbIndex + 1);
      }
    },
    { passive: true }
  );

  // =========================================================================
  // 7. SECTION 8: BLOW THE CANDLE & VIRTUAL HUG
  // =========================================================================
  const cakeIllustration = $("cake-illustration");
  const blowBtn = $("blow-btn");
  const wishReveal = $("wish-reveal");
  let isCandleBlown = false;

  function toggleCandle() {
    isCandleBlown = !isCandleBlown;
    cakeIllustration.classList.toggle("is-blown", isCandleBlown);

    if (isCandleBlown) {
      blowBtn.textContent = C.wish.relightButtonText;
      wishReveal.classList.remove("hidden");
      launchConfetti(85);
    } else {
      blowBtn.textContent = C.wish.blowButtonText;
    }
  }

  $("cake-trigger").addEventListener("click", toggleCandle);
  blowBtn.addEventListener("click", toggleCandle);

  let hugCount = 0;
  const hugNotes = [
    "Warmest hug sent to Anshelma.",
    "Second hug — staying right here a little longer.",
    "Third hug — never forget how loved and safe you are.",
    "Unlimited hugs reserved for you, in all 1,000 lifetimes.",
  ];

  $("hug-btn").addEventListener("click", () => {
    hugCount++;
    const note = hugNotes[Math.min(hugCount - 1, hugNotes.length - 1)];
    $("hug-status").textContent = `${note} (${hugCount}×)`;
  });

  // =========================================================================
  // 8. BRIEF CELEBRATION CONFETTI (ONLY ON CANDLE BLOW-OUT)
  // =========================================================================
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const confettiCanvas = $("confetti-canvas");
  const confettiCtx = confettiCanvas.getContext("2d");
  let confettiParticles = [];
  let confettiRunning = false;

  function resizeConfetti() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }
  resizeConfetti();
  window.addEventListener("resize", resizeConfetti);

  function launchConfetti(amount = 80) {
    if (reduceMotion) return;
    const palette = ["#8f3d5c", "#d99ab0", "#f2dce2", "#e4c2a2", "#5f414e"];
    for (let i = 0; i < amount; i++) {
      confettiParticles.push({
        x: window.innerWidth * (0.2 + Math.random() * 0.6),
        y: window.innerHeight * 0.35 + (Math.random() - 0.5) * 80,
        vx: (Math.random() - 0.5) * 8,
        vy: -5 - Math.random() * 6,
        size: 5 + Math.random() * 5,
        color: palette[Math.floor(Math.random() * palette.length)],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.2,
        life: 1,
      });
    }
    if (!confettiRunning) {
      confettiRunning = true;
      animateConfetti();
    }
  }

  function animateConfetti() {
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    confettiParticles = confettiParticles.filter((p) => p.life > 0.02);

    for (const p of confettiParticles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.15;
      p.vx *= 0.99;
      p.rot += p.vRot;
      p.life -= 0.009;

      confettiCtx.save();
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate(p.rot);
      confettiCtx.globalAlpha = Math.max(0, p.life);
      confettiCtx.fillStyle = p.color;
      confettiCtx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
      confettiCtx.restore();
    }

    if (confettiParticles.length > 0) {
      requestAnimationFrame(animateConfetti);
    } else {
      confettiRunning = false;
      confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
  }

  // =========================================================================
  // INITIALIZE
  // =========================================================================
  hydrateContent();
  renderAdorationIndex();
  renderCollage();
})();
