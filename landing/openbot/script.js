document.addEventListener('DOMContentLoaded', () => {
  /* =========================================================
     1. HERO LASER BEAM + WINDOW POWER-ON SEQUENCE (60FPS CANVAS)
     ========================================================= */
  const hero = document.getElementById('hero');
  const stage = document.querySelector('.hero-beam-stage');
  const canvas = document.getElementById('hero-laser-canvas');
  const appWindow = document.getElementById('app-window');
  const navDownloadBtn = document.querySelector('.nav-actions .pill-white');

  if (hero && stage && canvas && appWindow) {
    const ctx = canvas.getContext('2d');
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let dpr = 1;
    let width = 0;
    let height = 0;
    let geom = {
      beamX: 0,
      startY: 50,
      winLeft: 0,
      winRight: 0,
      winTop: 460,
      winHeight: 500,
      winRadius: 18
    };

    function measure() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const sRect = stage.getBoundingClientRect();
      const wRect = appWindow.getBoundingClientRect();
      width = Math.max(1, sRect.width);
      height = Math.max(1, sRect.height);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const winLeft = wRect.left - sRect.left;
      const winRight = wRect.right - sRect.left;
      const winTop = wRect.top - sRect.top;
      const winWidth = wRect.width;

      let beamX = winLeft + winWidth * 0.84;
      let startY = 52;

      if (navDownloadBtn) {
        const dlRect = navDownloadBtn.getBoundingClientRect();
        if (dlRect.width > 0) {
          const dlCenter = dlRect.left + dlRect.width / 2 - sRect.left;
          beamX = Math.max(winLeft + winWidth * 0.62, Math.min(winRight - 56, dlCenter));
          // Compensate for sticky navbar so scrollY never pushes startY below the app window
          const docStageTop = sRect.top + window.scrollY;
          const naturalStartY = dlRect.top + dlRect.height * 0.55 - docStageTop;
          startY = Math.max(20, Math.min(96, naturalStartY));
        }
      }

      geom = {
        beamX,
        startY,
        winLeft,
        winRight,
        winTop,
        winHeight: wRect.height,
        winRadius: 18
      };
    }

    // Subtle floating sparks around impact & beam
    const sparks = Array.from({ length: 18 }, () => ({
      offsetX: (Math.random() - 0.35) * 220,
      offsetY: (Math.random() - 0.5) * 260,
      vx: (Math.random() - 0.3) * 10,
      vy: -6 - Math.random() * 14,
      size: 0.9 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
      life: Math.random()
    }));

    // Traveling downward plasma pulses along the beam
    const pulses = Array.from({ length: 4 }, (_, i) => ({
      pos: i * 0.25,
      speed: 0.42 + i * 0.08,
      size: 55 + i * 18
    }));

    function easeOutCubic(x) {
      return 1 - Math.pow(1 - x, 3);
    }

    function easeInOutCubic(x) {
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    function drawBeamPass(x, y0, y1, halfWidth, colorInner, colorOuter, topFlare) {
      const grad = ctx.createLinearGradient(x - halfWidth, 0, x + halfWidth, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.28, colorOuter);
      grad.addColorStop(0.5, colorInner);
      grad.addColorStop(0.72, colorOuter);
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      const flare = topFlare || 0;
      ctx.moveTo(x - halfWidth - flare, y0);
      ctx.lineTo(x + halfWidth + flare, y0);
      ctx.lineTo(x + halfWidth, y1);
      ctx.lineTo(x - halfWidth, y1);
      ctx.closePath();
      ctx.fill();
    }

    function drawWrapPath(leftStart, rightX, topY, radius, bottomEnd) {
      ctx.beginPath();
      ctx.moveTo(leftStart, topY);
      ctx.lineTo(rightX - radius, topY);
      ctx.arc(rightX - radius, topY + radius, radius, -Math.PI / 2, 0, false);
      ctx.lineTo(rightX, Math.max(topY + radius, bottomEnd));
    }

    let startTime = null;
    let lastTime = 0;
    let windowLit = false;
    let isVisible = true;
    let rafId = null;

    const PAUSE_DUR = 0.42;
    const IGNITE_DUR = 0.22;
    const SHOOT_DUR = 0.62;
    const IMPACT_TIME = PAUSE_DUR + IGNITE_DUR + SHOOT_DUR;
    const WRAP_DUR = 0.72;

    function render(now) {
      if (!isVisible) {
        rafId = null;
        return;
      }

      if (startTime === null) {
        startTime = now;
        lastTime = now;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsed = prefersReducedMotion ? IMPACT_TIME + WRAP_DUR + 1 : (now - startTime) / 1000;

      ctx.clearRect(0, 0, width, height);

      if (elapsed >= PAUSE_DUR) {
        const t = elapsed;
        const { beamX, startY, winLeft, winRight, winTop, winHeight, winRadius } = geom;

        const igniteRaw = Math.min(1, Math.max(0, (t - PAUSE_DUR) / IGNITE_DUR));
        const ignite = easeOutCubic(igniteRaw);

        const shootRaw = Math.min(1, Math.max(0, (t - PAUSE_DUR - IGNITE_DUR) / SHOOT_DUR));
        const shoot = easeInOutCubic(shootRaw);

        const impactElapsed = Math.max(0, t - IMPACT_TIME);
        const wrap = easeOutCubic(Math.min(1, impactElapsed / WRAP_DUR));

        if (!windowLit && shootRaw >= 0.94) {
          windowLit = true;
          hero.classList.add('window-lit');
        }

        const currentY = startY + (winTop - startY) * shoot;
        const breathe = 0.94 + Math.sin(t * 2.1) * 0.06;
        const shimmer = Math.sin(t * 5.2) * 0.9;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        /* 1. TOP EMITTER FLARE (behind / under Navbar Download button) */
        const topGlowR = (130 + 35 * ignite) * breathe;
        const topGrad = ctx.createRadialGradient(beamX, startY, 0, beamX, startY, topGlowR);
        topGrad.addColorStop(0, `rgba(255, 255, 255, ${0.95 * ignite})`);
        topGrad.addColorStop(0.18, `rgba(245, 208, 254, ${0.72 * ignite})`);
        topGrad.addColorStop(0.42, `rgba(192, 132, 252, ${0.38 * ignite})`);
        topGrad.addColorStop(0.75, `rgba(139, 92, 246, ${0.12 * ignite})`);
        topGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = topGrad;
        ctx.beginPath();
        ctx.arc(beamX, startY, topGlowR, 0, Math.PI * 2);
        ctx.fill();

        /* 2. VOLUMETRIC PURPLE ATMOSPHERIC FOG ALONG BEAM */
        if (shoot > 0.01) {
          const midY = (startY + currentY) * 0.52;
          const fogRx = 230 + Math.sin(t * 1.1) * 14;
          const fogRy = Math.max(120, (currentY - startY) * 0.72);
          ctx.save();
          ctx.translate(beamX + Math.sin(t * 0.8) * 6, midY);
          ctx.scale(1, fogRy / fogRx);
          const fogGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, fogRx);
          fogGrad.addColorStop(0, `rgba(168, 85, 247, ${0.26 * breathe})`);
          fogGrad.addColorStop(0.45, `rgba(126, 34, 206, ${0.13 * breathe})`);
          fogGrad.addColorStop(0.78, `rgba(88, 28, 135, ${0.05 * breathe})`);
          fogGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = fogGrad;
          ctx.beginPath();
          ctx.arc(0, 0, fogRx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          /* 3. VERTICAL PLASMA LASER BEAM (Multi-layered additive core) */
          // Wide purple aura
          drawBeamPass(
            beamX,
            startY,
            currentY,
            78 + shimmer * 3,
            `rgba(168, 85, 247, ${0.32 * breathe})`,
            `rgba(139, 92, 246, ${0.1 * breathe})`,
            28
          );
          // Vibrant violet-magenta sheath
          drawBeamPass(
            beamX,
            startY,
            currentY,
            30 + shimmer * 1.4,
            `rgba(232, 121, 249, ${0.62 * breathe})`,
            `rgba(192, 132, 252, ${0.24 * breathe})`,
            14
          );
          // Hot lavender inner sheath
          drawBeamPass(
            beamX,
            startY,
            currentY,
            13.5 + shimmer * 0.6,
            `rgba(250, 232, 255, ${0.9 * breathe})`,
            `rgba(240, 171, 252, ${0.42 * breathe})`,
            6
          );
          // Solid luminous pure-white core
          drawBeamPass(
            beamX,
            startY,
            currentY,
            7.2 + shimmer * 0.25,
            'rgba(255, 255, 255, 1)',
            'rgba(255, 255, 255, 0.78)',
            3.5
          );

          // Flowing plasma pulses traveling downward inside the beam
          for (const p of pulses) {
            p.pos = (p.pos + p.speed * dt) % 1;
            const py = startY + (currentY - startY) * p.pos;
            const pGrad = ctx.createRadialGradient(beamX, py, 0, beamX, py, p.size);
            pGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
            pGrad.addColorStop(0.35, 'rgba(240, 171, 252, 0.16)');
            pGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = pGrad;
            ctx.beginPath();
            ctx.ellipse(beamX, py, 18, p.size, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // Bright comet tip while descending
          if (shoot < 1) {
            const tipGrad = ctx.createRadialGradient(beamX, currentY, 0, beamX, currentY, 46);
            tipGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
            tipGrad.addColorStop(0.3, 'rgba(245, 208, 254, 0.85)');
            tipGrad.addColorStop(0.65, 'rgba(192, 132, 252, 0.35)');
            tipGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = tipGrad;
            ctx.beginPath();
            ctx.arc(beamX, currentY, 46, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        /* 4. IMPACT BLOOM + TOP-RIGHT CORNER & RIGHT-EDGE WRAP GLOW */
        if (wrap > 0.001) {
          // Wide atmospheric purple bloom behind top-right of app window
          const bloomX = (beamX + winRight) * 0.52;
          const bloomY = winTop + 65;
          const bloomR = 320 * (0.65 + 0.35 * wrap) * breathe;
          const bloomGrad = ctx.createRadialGradient(bloomX, bloomY, 0, bloomX, bloomY, bloomR);
          bloomGrad.addColorStop(0, `rgba(216, 180, 254, ${0.44 * wrap})`);
          bloomGrad.addColorStop(0.24, `rgba(168, 85, 247, ${0.34 * wrap})`);
          bloomGrad.addColorStop(0.55, `rgba(126, 34, 206, ${0.15 * wrap})`);
          bloomGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = bloomGrad;
          ctx.beginPath();
          ctx.arc(bloomX, bloomY, bloomR, 0, Math.PI * 2);
          ctx.fill();

          // Concentrated bright white-violet splash right at the impact point
          ctx.save();
          ctx.translate(beamX, winTop);
          ctx.scale(2.4, 0.72);
          const splashR = 72 * (0.7 + 0.3 * wrap) * breathe;
          const splashGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, splashR);
          splashGrad.addColorStop(0, `rgba(255, 255, 255, ${0.98 * wrap})`);
          splashGrad.addColorStop(0.26, `rgba(245, 208, 254, ${0.72 * wrap})`);
          splashGrad.addColorStop(0.58, `rgba(192, 132, 252, ${0.28 * wrap})`);
          splashGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = splashGrad;
          ctx.beginPath();
          ctx.arc(0, 0, splashR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Wrap-around glowing border flowing along top-right corner & down right edge
          const leftStart = Math.max(winLeft + 40, beamX - 240 * wrap);
          const rightBottom = winTop + winHeight * 0.84 * wrap;

          const wrapGrad = ctx.createLinearGradient(leftStart, winTop, winRight, rightBottom);
          wrapGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
          wrapGrad.addColorStop(0.26, `rgba(216, 180, 254, ${0.72 * wrap})`);
          wrapGrad.addColorStop(0.46, `rgba(255, 255, 255, ${0.98 * wrap})`);
          wrapGrad.addColorStop(0.68, `rgba(232, 121, 249, ${0.65 * wrap})`);
          wrapGrad.addColorStop(0.88, `rgba(147, 51, 234, ${0.26 * wrap})`);
          wrapGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');

          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          // Soft outer neon rim aura
          drawWrapPath(leftStart, winRight, winTop, winRadius, rightBottom);
          ctx.strokeStyle = wrapGrad;
          ctx.lineWidth = 34;
          ctx.globalAlpha = 0.28 * breathe;
          ctx.stroke();

          // Mid luminous violet rim
          drawWrapPath(leftStart, winRight, winTop, winRadius, rightBottom);
          ctx.lineWidth = 14;
          ctx.globalAlpha = 0.56 * breathe;
          ctx.stroke();

          // Crisp hot white-lavender core rim
          drawWrapPath(leftStart, winRight, winTop, winRadius, rightBottom);
          ctx.lineWidth = 4.5;
          ctx.globalAlpha = 0.95;
          ctx.stroke();

          ctx.globalAlpha = 1;

          /* 5. FLOATING SPARK / DUST PARTICLES */
          for (const sp of sparks) {
            sp.life += dt * 0.24;
            if (sp.life >= 1) {
              sp.life = 0;
              sp.offsetX = (Math.random() - 0.3) * 210;
              sp.offsetY = (Math.random() - 0.35) * 260;
            }
            const px = beamX + sp.offsetX + sp.vx * sp.life * 3.2;
            const py = winTop + sp.offsetY + sp.vy * sp.life * 3.2;
            const fade = Math.sin(sp.life * Math.PI) * wrap;
            const twinkle = 0.6 + 0.4 * Math.sin(t * 4 + sp.phase);
            const alpha = fade * twinkle * 0.85;

            if (alpha > 0.02) {
              const sg = ctx.createRadialGradient(px, py, 0, px, py, sp.size * 4.5);
              sg.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
              sg.addColorStop(0.4, `rgba(232, 121, 249, ${alpha * 0.55})`);
              sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
              ctx.fillStyle = sg;
              ctx.beginPath();
              ctx.arc(px, py, sp.size * 4.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        ctx.restore();
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    }

    measure();
    window.addEventListener('resize', measure, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(hero);
      ro.observe(appWindow);
    }

    const visObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible && !rafId) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(render);
        }
      },
      { threshold: 0.01 }
    );
    visObserver.observe(hero);

    rafId = requestAnimationFrame(render);
  }

  /* =========================================================
     2. INTERACTIVE DESKTOP APP SIDEBAR CHANNELS
     ========================================================= */
  const channels = {
    pulse: {
      name: 'Pulse',
      role: 'Signals',
      model: 'Claude 3.7 Sonnet',
      placeholder: 'Message Pulse',
      html: `
        <div class="chat-msg">
          <p>Mentions of multi-agent desktop workspaces jumped <strong>+42%</strong> across Hacker News and X in the past 48 hours.</p>
          <div class="file-chip"><span class="file-icon">📈</span><div><div class="file-name">weekly-signals.md</div><div class="file-size">6 KB</div></div><span class="file-actions">⬇ ↗</span></div>
        </div>
        <div class="handoff-pill"><span>Forwarded to</span><span class="mini-av av-green">A</span><strong>Atlas</strong><span class="muted">06:35 AM</span></div>
      `
    },
    forge: {
      name: 'Forge',
      role: 'Builder',
      model: 'Codex',
      placeholder: 'Message Forge',
      html: `
        <div class="chat-msg">
          <p>PR #412 is ready. The pricing page and Safari session fix both passed CI (48/48 checks green).</p>
          <div class="file-chip"><span class="file-icon">🧩</span><div><div class="file-name">pr-412-diff.patch</div><div class="file-size">12 KB</div></div><span class="file-actions">⬇ ↗</span></div>
        </div>
      `
    },
    scout: {
      name: 'Scout',
      role: 'Research',
      model: 'Gemini 3.1 Pro',
      placeholder: 'Message Scout',
      html: document.getElementById('chat-messages').innerHTML
    },
    atlas: {
      name: 'Atlas',
      role: 'Team lead',
      model: 'Claude Opus',
      placeholder: 'Message Atlas',
      html: `
        <div class="chat-msg">
          <p>Three things need you today:</p>
          <p style="margin-top:6px;">1. Approve Friday's launch copy in <strong>#launch</strong><br/>2. Review Forge's PR #412<br/>3. Confirm Q2 server capacity for Teams</p>
        </div>
      `
    },
    launch: {
      name: '# launch',
      role: 'Friday launch',
      model: 'Multi-agent',
      placeholder: 'Message #launch',
      html: `
        <div class="chat-msg">
          <p><strong>Scout:</strong> Nobody else launches on Friday — Relay and Crowdesk ship Tuesday.</p>
          <p style="margin-top:8px;"><strong>Ada:</strong> Drafted the announcement thread and changelog notes. Ready for your review.</p>
        </div>
      `
    }
  };

  document.querySelectorAll('.sidebar-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.channel;
      const data = channels[key];
      if (!data) return;
      document.querySelectorAll('.sidebar-item').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('chat-header-name').textContent = data.name;
      document.getElementById('chat-header-role').textContent = data.role;
      document.getElementById('chat-header-model').textContent = data.model;
      document.getElementById('chat-input-placeholder').textContent = data.placeholder;
      document.getElementById('chat-messages').innerHTML = data.html;
    });
  });

  /* =========================================================
     3. SCROLL-LINKED WORD-BY-WORD REVEAL + EXPANDING AGENT SWARM
     ========================================================= */
  const revealSpans = Array.from(document.querySelectorAll('#reveal-headline span'));
  function updateWordReveal() {
    const headline = document.getElementById('reveal-headline');
    if (!headline) return;
    const rect = headline.getBoundingClientRect();
    const vh = window.innerHeight;
    const progress = Math.min(1, Math.max(0, (vh * 0.85 - rect.top) / (vh * 0.42)));
    const litCount = Math.round(progress * revealSpans.length);
    revealSpans.forEach((span, idx) => {
      span.classList.toggle('lit', idx < litCount);
    });
  }
  window.addEventListener('scroll', updateWordReveal, { passive: true });
  updateWordReveal();

  const swarmSection = document.getElementById('agents-together');
  const swarmContainer = document.getElementById('agent-graph');
  const swarmCanvas = document.getElementById('agent-swarm-canvas');

  if (swarmSection && swarmContainer && swarmCanvas) {
    const sCtx = swarmCanvas.getContext('2d');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rngSeed = 42197;
    function rand() {
      rngSeed = (rngSeed * 1664525 + 1013904223) >>> 0;
      return rngSeed / 4294967296;
    }

    const shapes = ['squircle', 'circle', 'diamond', 'hexagon', 'pentagon', 'triangle', 'pill'];
    const agentColors = [
      '#6366f1', '#60a5fa', '#38bdf8', '#4ade80', '#22c55e',
      '#34d399', '#facc15', '#fb923c', '#f97316', '#f87171',
      '#ef4444', '#f472b6', '#e879f9', '#c084fc', '#2dd4bf'
    ];
    const badgeColors = ['#10b981', '#f97316', '#60a5fa', '#e4e4e7', '#c084fc', '#facc15'];
    const agentTooltips = [
      'I run on your computer, not in a cloud.',
      'I hand off tasks when another agent is a better fit.',
      'Switch my model anytime — I keep my workspace.',
      'Your files and browser sessions stay local.',
      'I can review PRs while you sleep.',
      'Zero token markup — I use your existing plan.',
      'I share briefs, tables and diffs with the team.',
      'Click me to pull me to the center.',
      'I wait for your approval before risky actions.',
      'Connected to your terminal, files and browser.',
      'I remember our conversation after a restart.',
      'Running locally with Ollama or your cloud plan.',
      'I monitor competitor changelogs every morning.',
      'I draft release notes straight from git commits.',
      'Need a backup model? I fail over automatically.',
      'Built for real teammates and AI coworkers alike.'
    ];

    const WORLD_RX = 735;
    const WORLD_RY = 256;
    const TARGET_NODES = 132;
    const MIN_DIST = 66;

    // Intro choreography timings (seconds)
    const INTRO_LINUS_T = 0.95;
    const INTRO_LINUS_BUBBLE_T = 1.38;
    const INTRO_GRACE_T = 2.35;
    const INTRO_GRACE_BUBBLE_T = 2.75;
    const INTRO_EXPAND_T = 3.95;

    let nodes = [];
    let edges = [];
    let prevSnapshot = null; // Used when fading out previous swarm after a click
    let mode = 'intro'; // 'intro' | 'wave'
    let modeStart = null;
    let clickRipples = [];

    function buildIntroSwarm() {
      rngSeed = 42197;
      const newNodes = [];
      const newEdges = [];

      // 0: Central OpenBot Hub
      newNodes.push({
        id: 0,
        x: 0,
        y: 12,
        size: 25,
        shape: 'hub',
        color: '#d8b4fe',
        label: 'OpenBot',
        tooltip: 'I run on your computer, not in a cloud.',
        gen: 0,
        appearTime: 0,
        badge: null,
        floatPhase: 0,
        floatSpeed: 1.05,
        blinkAt: 2.6,
        blinkDur: 0.14,
        hoverScale: 1
      });

      // 1: Ada (left, starts immediately with speech bubble)
      newNodes.push({
        id: 1,
        x: -186,
        y: 12,
        size: 19,
        shape: 'diamond',
        color: '#6366f1',
        label: 'Ada',
        tooltip: 'I catch regressions and hand fixes off to Linus.',
        gen: 1,
        appearTime: 0,
        badge: '#60a5fa',
        bubble: ["The sign-in test fails on", "Safari. Linus, can you take it?"],
        bubbleAt: 0.12,
        floatPhase: rand() * Math.PI * 2,
        floatSpeed: 1.25,
        blinkAt: 1.8,
        blinkDur: 0.13,
        hoverScale: 1
      });
      newEdges.push({ from: 1, to: 0, curve: -8, appearTime: 0, drawDur: 0.25, color: '#6366f1' });

      // 2: Linus (top-right, appears at 0.95s)
      newNodes.push({
        id: 2,
        x: 162,
        y: -96,
        size: 19,
        shape: 'circle',
        color: '#4ade80',
        label: 'Linus',
        tooltip: 'I run on your computer, not in a cloud.',
        gen: 1,
        appearTime: INTRO_LINUS_T,
        badge: '#f97316',
        bubble: ["Fixed in session.ts.", "Grace, can you review it?"],
        bubbleAt: INTRO_LINUS_BUBBLE_T,
        floatPhase: rand() * Math.PI * 2,
        floatSpeed: 1.35,
        blinkAt: 3.1,
        blinkDur: 0.13,
        hoverScale: 1
      });
      newEdges.push({ from: 0, to: 2, curve: -18, appearTime: INTRO_LINUS_T - 0.18, drawDur: 0.3, color: '#4ade80' });

      // 3: Grace (bottom-right, appears at 2.35s)
      newNodes.push({
        id: 3,
        x: 164,
        y: 118,
        size: 19,
        shape: 'pentagon',
        color: '#fb923c',
        label: 'Grace',
        tooltip: 'I review diffs, run checks and merge clean PRs.',
        gen: 1,
        appearTime: INTRO_GRACE_T,
        badge: '#c084fc',
        bubble: ["Looks good. I merged it."],
        bubbleAt: INTRO_GRACE_BUBBLE_T,
        floatPhase: rand() * Math.PI * 2,
        floatSpeed: 1.2,
        blinkAt: 4.2,
        blinkDur: 0.13,
        hoverScale: 1
      });
      newEdges.push({ from: 0, to: 3, curve: 16, appearTime: INTRO_GRACE_T - 0.18, drawDur: 0.3, color: '#fb923c' });

      populateOuterSwarm(newNodes, newEdges, 0, 12, INTRO_EXPAND_T, 3.1);
      nodes = newNodes;
      edges = newEdges;
    }

    function buildWaveSwarmFrom(rootNode) {
      rngSeed = (Date.now() ^ Math.round(rootNode.x * 97) ^ Math.round(rootNode.y * 131)) >>> 0;
      const newNodes = [];
      const newEdges = [];

      // Clicked agent smoothly glides from its clicked position to the center (0, 0)
      newNodes.push({
        id: 0,
        fromX: rootNode.x,
        fromY: rootNode.y,
        x: 0,
        y: 0,
        fromSize: rootNode.size,
        size: 24,
        moveDur: 0.56,
        shape: rootNode.shape,
        color: rootNode.color,
        label: null,
        tooltip: rootNode.tooltip || 'I run on your computer, not in a cloud.',
        gen: 0,
        appearTime: 0,
        badge: rootNode.badge,
        floatPhase: rootNode.floatPhase,
        floatSpeed: rootNode.floatSpeed,
        blinkAt: 2.0 + rand() * 3,
        blinkDur: 0.13,
        hoverScale: 1,
        isOrigin: true
      });

      populateOuterSwarm(newNodes, newEdges, 0, 0, 0.52, 2.75);
      nodes = newNodes;
      edges = newEdges;
    }

    function populateOuterSwarm(targetNodes, targetEdges, originX, originY, startDelay, totalSpan) {
      // Generate evenly distributed candidate points across the full world box
      let attempts = 0;
      const candidates = [];

      // Seed immediate neighbors around origin first so the first wave bursts out cleanly
      const ringDefs = [
        { count: 7, minR: 72, maxR: 135 },
        { count: 16, minR: 125, maxR: 250 },
        { count: 28, minR: 220, maxR: 420 },
        { count: TARGET_NODES, minR: 0, maxR: 1600 }
      ];

      for (const ring of ringDefs) {
        let placed = 0;
        let ringAttempts = 0;
        while (placed < ring.count && targetNodes.length + candidates.length < TARGET_NODES && ringAttempts < 1800) {
          ringAttempts++;
          attempts++;
          let x, y;
          if (ring.maxR < 1000) {
            const a = rand() * Math.PI * 2;
            const r = ring.minR + rand() * (ring.maxR - ring.minR);
            x = originX + Math.cos(a) * r;
            y = originY + Math.sin(a) * r * 0.78;
          } else {
            x = (rand() * 2 - 1) * WORLD_RX;
            y = (rand() * 2 - 1) * WORLD_RY;
          }

          if (Math.abs(x) > WORLD_RX || Math.abs(y) > WORLD_RY) continue;

          let tooClose = false;
          for (const n of targetNodes) {
            if (Math.hypot(x - n.x, y - n.y) < (n.id === 0 ? 78 : MIN_DIST)) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) continue;
          for (const c of candidates) {
            if (Math.hypot(x - c.x, y - c.y) < MIN_DIST) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) continue;

          candidates.push({
            x,
            y,
            dist: Math.hypot(x - originX, (y - originY) * 1.15)
          });
          placed++;
        }
      }

      // Sort candidates outward from origin so every node links to a closer already-placed parent
      candidates.sort((a, b) => a.dist - b.dist);
      const maxDist = Math.max(1, candidates[candidates.length - 1]?.dist || 700);

      for (const c of candidates) {
        let bestParent = targetNodes[0];
        let bestScore = Infinity;

        for (const n of targetNodes) {
          const d = Math.hypot(c.x - n.x, c.y - n.y);
          if (d < bestScore) {
            bestScore = d;
            bestParent = n;
          }
        }

        const id = targetNodes.length;
        const normDist = c.dist / maxDist;
        const appearTime = Math.max(
          bestParent.appearTime + 0.08,
          startDelay + Math.pow(normDist, 0.88) * totalSpan + (rand() - 0.5) * 0.16
        );
        const color = agentColors[Math.floor(rand() * agentColors.length)];
        const shape = shapes[Math.floor(rand() * shapes.length)];

        targetNodes.push({
          id,
          x: c.x,
          y: c.y,
          size: 14.2 + rand() * 3.8,
          shape,
          color,
          label: null,
          tooltip: agentTooltips[Math.floor(rand() * agentTooltips.length)],
          gen: bestParent.gen + 1,
          appearTime,
          badge: rand() > 0.28 ? badgeColors[Math.floor(rand() * badgeColors.length)] : null,
          floatPhase: rand() * Math.PI * 2,
          floatSpeed: 1.0 + rand() * 0.9,
          blinkAt: 1.2 + rand() * 6,
          blinkDur: 0.12 + rand() * 0.04,
          hoverScale: 1
        });

        targetEdges.push({
          from: bestParent.id,
          to: id,
          curve: (rand() - 0.5) * 26,
          appearTime: Math.max(startDelay - 0.08, appearTime - 0.16),
          drawDur: 0.24,
          color
        });
      }

      // Sparse peer cross-links
      const existingPairs = new Set(targetEdges.map((e) => `${Math.min(e.from, e.to)}-${Math.max(e.from, e.to)}`));
      for (let i = 1; i < targetNodes.length; i++) {
        if (rand() > 0.2) continue;
        let nearest = null;
        let nearestD = 122;
        for (let j = i + 1; j < targetNodes.length; j++) {
          const key = `${i}-${j}`;
          if (existingPairs.has(key)) continue;
          const d = Math.hypot(targetNodes[i].x - targetNodes[j].x, targetNodes[i].y - targetNodes[j].y);
          if (d < nearestD) {
            nearestD = d;
            nearest = j;
          }
        }
        if (nearest !== null) {
          existingPairs.add(`${i}-${nearest}`);
          targetEdges.push({
            from: i,
            to: nearest,
            curve: (rand() - 0.5) * 20,
            appearTime: Math.max(targetNodes[i].appearTime, targetNodes[nearest].appearTime) + 0.08,
            drawDur: 0.24,
            color: targetNodes[i].color
          });
        }
      }
    }

    buildIntroSwarm();

    // Traveling glowing signal packets along edges
    const packets = Array.from({ length: 48 }, () => ({
      edgeIdx: Math.floor(rand() * 4),
      progress: rand(),
      speed: 0.4 + rand() * 0.48,
      dir: rand() > 0.5 ? 1 : -1
    }));

    function easeOutBack(x) {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }

    function easeInOutCubicSwarm(x) {
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    function drawRoundedRectPath(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
    }

    function drawPolyPath(ctx, sides, radius, rotOffset) {
      const pts = [];
      for (let i = 0; i < sides; i++) {
        const a = rotOffset + (i * Math.PI * 2) / sides;
        pts.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
      }
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const p0 = pts[(i - 1 + sides) % sides];
        const p1 = pts[i];
        const p2 = pts[(i + 1) % sides];
        const corner = 0.24;
        const ax = p1.x + (p0.x - p1.x) * corner;
        const ay = p1.y + (p0.y - p1.y) * corner;
        const bx = p1.x + (p2.x - p1.x) * corner;
        const by = p1.y + (p2.y - p1.y) * corner;
        if (i === 0) ctx.moveTo(ax, ay);
        else ctx.lineTo(ax, ay);
        ctx.quadraticCurveTo(p1.x, p1.y, bx, by);
      }
      ctx.closePath();
    }

    function drawSpeechBubble(ctx, x, y, lines, alpha, scale) {
      if (alpha <= 0.01 || scale <= 0.01) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;

      ctx.font = '500 11.5px Inter, -apple-system, sans-serif';
      const lineHeight = 16;
      const padX = 14;
      const padY = 10;
      let maxW = 0;
      for (const line of lines) {
        maxW = Math.max(maxW, ctx.measureText(line).width);
      }
      const w = maxW + padX * 2;
      const h = lines.length * lineHeight + padY * 2 - 2;
      const bx = -w / 2;
      const by = -h - 10;

      // Shadow + Dark pill card
      ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#1b1b21';
      drawRoundedRectPath(ctx, bx, by, w, h, 12);
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Downward pointer tail
      ctx.beginPath();
      ctx.moveTo(-6, by + h - 0.5);
      ctx.lineTo(0, by + h + 6.5);
      ctx.lineTo(6, by + h - 0.5);
      ctx.closePath();
      ctx.fillStyle = '#1b1b21';
      ctx.fill();

      // Text
      ctx.fillStyle = '#e4e4e7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((line, idx) => {
        ctx.fillText(line, 0, by + padY + idx * lineHeight + lineHeight * 0.45);
      });

      ctx.restore();
    }

    function drawAgentNode(ctx, node, nx, ny, scale, t, eyeLookX, eyeLookY, isHovered) {
      const r = node.size * scale;
      if (r < 0.5) return;

      ctx.save();
      ctx.translate(nx, ny);

      // Interactive hover ring or origin glow
      if (isHovered || node.isOrigin) {
        const ringR = r * (isHovered ? 1.85 : 1.75);
        const g = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, ringR);
        g.addColorStop(0, isHovered ? 'rgba(255, 255, 255, 0.35)' : 'rgba(216, 180, 254, 0.28)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.fill();
      }

      if (node.shape === 'hub') {
        const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.2);
        g.addColorStop(0, 'rgba(192, 132, 252, 0.36)');
        g.addColorStop(1, 'rgba(192, 132, 252, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
        ctx.fill();

        const grad = ctx.createLinearGradient(-r, -r, r, r);
        grad.addColorStop(0, '#e9d5ff');
        grad.addColorStop(1, '#c084fc');
        ctx.fillStyle = grad;
        drawRoundedRectPath(ctx, -r, -r, r * 2, r * 2, r * 0.52);
        ctx.fill();
      } else {
        ctx.fillStyle = node.color;
        if (node.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
        } else if (node.shape === 'squircle') {
          drawRoundedRectPath(ctx, -r * 0.92, -r * 0.92, r * 1.84, r * 1.84, r * 0.52);
          ctx.fill();
        } else if (node.shape === 'pill') {
          drawRoundedRectPath(ctx, -r * 1.05, -r * 0.82, r * 2.1, r * 1.64, r * 0.82);
          ctx.fill();
        } else if (node.shape === 'diamond') {
          ctx.save();
          ctx.rotate(Math.PI / 4);
          drawRoundedRectPath(ctx, -r * 0.84, -r * 0.84, r * 1.68, r * 1.68, r * 0.38);
          ctx.fill();
          ctx.restore();
        } else if (node.shape === 'hexagon') {
          drawPolyPath(ctx, 6, r * 1.08, -Math.PI / 6);
          ctx.fill();
        } else if (node.shape === 'pentagon') {
          drawPolyPath(ctx, 5, r * 1.12, -Math.PI / 2);
          ctx.fill();
        } else if (node.shape === 'triangle') {
          drawPolyPath(ctx, 3, r * 1.24, -Math.PI / 2);
          ctx.fill();
        }
      }

      // Eyes (blinking + subtle cursor tracking)
      const isBlinking = t >= node.blinkAt && t <= node.blinkAt + node.blinkDur;
      if (t > node.blinkAt + node.blinkDur) {
        node.blinkAt = t + 2.4 + rand() * 5.2;
      }
      const eyeGap = r * 0.34;
      const eyeW = Math.max(2.2, r * 0.22);
      const eyeH = isBlinking ? Math.max(1.2, r * 0.08) : Math.max(4, r * 0.42);
      const eyeOffsetY = node.shape === 'triangle' ? r * 0.14 : 0;

      ctx.fillStyle = '#141418';
      drawRoundedRectPath(ctx, -eyeGap - eyeW / 2 + eyeLookX, eyeOffsetY - eyeH / 2 + eyeLookY, eyeW, eyeH, eyeW / 2);
      ctx.fill();
      drawRoundedRectPath(ctx, eyeGap - eyeW / 2 + eyeLookX, eyeOffsetY - eyeH / 2 + eyeLookY, eyeW, eyeH, eyeW / 2);
      ctx.fill();

      // Tiny corner provider/tool badge
      if (node.badge && scale > 0.65) {
        const bx = r * 0.78;
        const by = -r * 0.72;
        const br = Math.max(4.5, r * 0.34);
        ctx.fillStyle = '#16161a';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = node.badge;
        ctx.beginPath();
        ctx.arc(bx, by, br * 0.44, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    let sWidth = 0;
    let sHeight = 0;
    let sDpr = 1;
    let swarmLast = 0;
    let swarmActive = false;
    let swarmVisible = false;
    let swarmRaf = null;
    let currentCamScale = 1;
    let lastLivePos = [];
    let lastElapsed = 0;
    let mouseScreenX = 0;
    let mouseScreenY = 0;
    let mouseWorldX = 0;
    let mouseWorldY = 0;
    let mouseInside = false;
    let hoveredNodeIdx = -1;
    const tooltipState = {
      alpha: 0,
      text: '',
      x: 0,
      y: 0
    };

    function drawHoverTooltip(ctx, text, anchorX, anchorY, alpha) {
      if (!text || alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '500 12.5px Inter, -apple-system, BlinkMacSystemFont, sans-serif';

      const padX = 14;
      const h = 34;
      const textW = ctx.measureText(text).width;
      const w = textW + padX * 2;

      // Position to the right of the hovered agent (flip left if near right edge)
      let x = anchorX + 22;
      if (x + w > sWidth - 16) {
        x = anchorX - w - 22;
      }
      x = Math.max(16, Math.min(sWidth - w - 16, x));

      let y = anchorY - h / 2 + (1 - alpha) * 4;
      y = Math.max(16, Math.min(sHeight - h - 16, y));

      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = 'rgba(24, 24, 28, 0.94)';
      drawRoundedRectPath(ctx, x, y, w, h, 9);
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#e4e4e7';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x + padX, y + h / 2 + 0.5);
      ctx.restore();
    }

    function resizeSwarm() {
      sDpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = swarmContainer.getBoundingClientRect();
      sWidth = Math.max(1, rect.width);
      sHeight = Math.max(1, rect.height);
      swarmCanvas.width = Math.round(sWidth * sDpr);
      swarmCanvas.height = Math.round(sHeight * sDpr);
      sCtx.setTransform(sDpr, 0, 0, sDpr, 0, 0);
    }

    function updateHover(clientX, clientY) {
      const rect = swarmContainer.getBoundingClientRect();
      mouseScreenX = clientX - rect.left - sWidth / 2;
      mouseScreenY = clientY - rect.top - sHeight / 2;
      mouseWorldX = mouseScreenX / (currentCamScale || 1);
      mouseWorldY = mouseScreenY / (currentCamScale || 1);

      let found = -1;
      let bestD = Infinity;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (lastElapsed < n.appearTime) continue;
        const pos = lastLivePos[i] || n;
        const d = Math.hypot(mouseWorldX - pos.x, mouseWorldY - pos.y);
        const hitRadius = Math.max(26, n.size * 1.65);
        if (d < hitRadius && d < bestD) {
          bestD = d;
          found = i;
        }
      }
      hoveredNodeIdx = found;
      swarmCanvas.style.cursor = found !== -1 ? 'pointer' : 'default';
    }

    function triggerWaveFromNode(nodeIdx) {
      if (nodeIdx < 0 || nodeIdx >= nodes.length) return;
      const clicked = nodes[nodeIdx];
      const clickedPos = lastLivePos[nodeIdx] || clicked;

      // Save snapshot of all OTHER nodes to smoothly fade them out
      prevSnapshot = {
        nodes: nodes
          .map((n, i) => ({
            ...n,
            x: (lastLivePos[i] || n).x,
            y: (lastLivePos[i] || n).y,
            wasVisible: lastElapsed >= n.appearTime
          }))
          .filter((n, i) => i !== nodeIdx && n.wasVisible),
        camScale: currentCamScale
      };

      const seedNode = {
        ...clicked,
        x: clickedPos.x,
        y: clickedPos.y
      };

      buildWaveSwarmFrom(seedNode);
      mode = 'wave';
      modeStart = performance.now();
      hoveredNodeIdx = -1;
      clickRipples.push({
        x: 0,
        y: 0,
        color: seedNode.color,
        start: modeStart + 440
      });

      // Reset traveling packets to radiate outward from the new root
      packets.forEach((p, idx) => {
        p.edgeIdx = idx % Math.max(1, Math.min(edges.length, 6));
        p.progress = 0;
        p.dir = 1;
      });
    }

    swarmCanvas.addEventListener('mousemove', (e) => {
      mouseInside = true;
      updateHover(e.clientX, e.clientY);
    });
    swarmCanvas.addEventListener('mouseleave', () => {
      mouseInside = false;
      hoveredNodeIdx = -1;
      swarmCanvas.style.cursor = 'default';
    });
    swarmCanvas.addEventListener('click', (e) => {
      updateHover(e.clientX, e.clientY);
      if (hoveredNodeIdx !== -1) {
        triggerWaveFromNode(hoveredNodeIdx);
      } else {
        // If user clicks near an agent, snap to the nearest visible agent within 75px
        let nearest = -1;
        let bestD = 75;
        for (let i = 0; i < nodes.length; i++) {
          if (lastElapsed < nodes[i].appearTime) continue;
          const pos = lastLivePos[i] || nodes[i];
          const d = Math.hypot(mouseWorldX - pos.x, mouseWorldY - pos.y);
          if (d < bestD) {
            bestD = d;
            nearest = i;
          }
        }
        if (nearest !== -1) {
          triggerWaveFromNode(nearest);
        }
      }
    });

    function getQuadPoint(x0, y0, cx, cy, x1, y1, u) {
      const inv = 1 - u;
      return {
        x: inv * inv * x0 + 2 * inv * u * cx + u * u * x1,
        y: inv * inv * y0 + 2 * inv * u * cy + u * u * y1
      };
    }

    function renderSwarm(now) {
      if (!swarmVisible) {
        swarmRaf = null;
        return;
      }
      if (modeStart === null) {
        modeStart = now;
        swarmLast = now;
      }

      const dt = Math.min(0.05, (now - swarmLast) / 1000);
      swarmLast = now;
      const elapsed = reducedMotion ? 9.0 : (now - modeStart) / 1000;
      lastElapsed = elapsed;

      sCtx.clearRect(0, 0, sWidth, sHeight);

      const fitScale = Math.min(sWidth / 1460, sHeight / 530);
      let camScale = fitScale;
      let labelAlpha = 0;
      let bubbleGlobalFade = 1;

      if (mode === 'intro') {
        const startZoom = Math.max(fitScale * 1.56, 0.96);
        const zoomProgress = easeInOutCubicSwarm(Math.min(1, Math.max(0, (elapsed - INTRO_EXPAND_T) / 3.1)));
        camScale = startZoom + (fitScale - startZoom) * zoomProgress;
        labelAlpha = Math.max(0, Math.min(1, 1 - (elapsed - (INTRO_EXPAND_T + 0.35)) / 0.85));
        bubbleGlobalFade = Math.max(0, Math.min(1, 1 - (elapsed - (INTRO_EXPAND_T - 0.15)) / 0.45));
      } else {
        // Smoothly settle camera to fitScale if clicked mid-intro
        const startCam = prevSnapshot ? prevSnapshot.camScale : fitScale;
        const camT = easeInOutCubicSwarm(Math.min(1, elapsed / 0.7));
        camScale = startCam + (fitScale - startCam) * camT;
      }
      currentCamScale = camScale;

      // Compute current live world positions with smooth center-glide for clicked agent
      const livePos = nodes.map((n) => {
        const amp = n.id === 0 ? 1.4 : 2.4;
        let baseX = n.x;
        let baseY = n.y;
        let moveFactor = 1;

        if (n.moveDur) {
          const mt = Math.min(1, Math.max(0, elapsed / n.moveDur));
          moveFactor = easeInOutCubicSwarm(mt);
          baseX = n.fromX + (n.x - n.fromX) * moveFactor;
          baseY = n.fromY + (n.y - n.fromY) * moveFactor;
        }

        return {
          x: baseX + Math.cos(now * 0.001 * n.floatSpeed + n.floatPhase) * amp * moveFactor,
          y: baseY + Math.sin(now * 0.001 * n.floatSpeed * 0.9 + n.floatPhase) * amp * moveFactor,
          sizeMult: n.moveDur && n.fromSize ? (n.fromSize + (n.size - n.fromSize) * moveFactor) / n.size : 1
        };
      });
      lastLivePos = livePos;

      sCtx.save();
      sCtx.translate(sWidth / 2, sHeight / 2);
      sCtx.scale(camScale, camScale);

      // 0. If transitioning after a click, quickly fade out the previous swarm
      if (prevSnapshot) {
        const fade = Math.max(0, 1 - elapsed / 0.34);
        if (fade <= 0.01) {
          prevSnapshot = null;
        } else {
          sCtx.globalAlpha = fade * 0.75;
          for (const pn of prevSnapshot.nodes) {
            drawAgentNode(sCtx, pn, pn.x, pn.y, 0.85 + 0.15 * fade, now * 0.001, 0, 0, false);
          }
          sCtx.globalAlpha = 1;
        }
      }

      // Expanding click ripple rings
      clickRipples = clickRipples.filter((rp) => {
        const age = (now - rp.start) / 1000;
        if (age < 0) return true;
        if (age > 0.95) return false;
        const p = age / 0.95;
        const radius = 20 + p * 190;
        sCtx.save();
        sCtx.strokeStyle = rp.color;
        sCtx.globalAlpha = (1 - p) * 0.6;
        sCtx.lineWidth = 2.5 * (1 - p) + 0.5;
        sCtx.beginPath();
        sCtx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
        sCtx.stroke();
        sCtx.restore();
        return true;
      });

      // 1. Draw dashed curved edges (with progressive draw-in)
      sCtx.lineWidth = 1.25;
      sCtx.setLineDash([4, 5]);
      const visibleEdges = [];

      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        if (elapsed < e.appearTime) continue;
        const drawT = Math.min(1, (elapsed - e.appearTime) / (e.drawDur || 0.25));
        const p0 = livePos[e.from];
        const p1 = livePos[e.to];
        const mx = (p0.x + p1.x) / 2;
        const my = (p0.y + p1.y) / 2;
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.hypot(dx, dy) || 1;
        const cx = mx - (dy / len) * e.curve;
        const cy = my + (dx / len) * e.curve;

        sCtx.strokeStyle = `rgba(255, 255, 255, ${0.22 * drawT})`;
        sCtx.beginPath();
        sCtx.moveTo(p0.x, p0.y);
        if (drawT >= 0.99) {
          sCtx.quadraticCurveTo(cx, cy, p1.x, p1.y);
        } else {
          const endPt = getQuadPoint(p0.x, p0.y, cx, cy, p1.x, p1.y, drawT);
          const subCx = p0.x + (cx - p0.x) * drawT;
          const subCy = p0.y + (cy - p0.y) * drawT;
          sCtx.quadraticCurveTo(subCx, subCy, endPt.x, endPt.y);
        }
        sCtx.stroke();

        if (drawT > 0.85) {
          visibleEdges.push({ idx: i, p0, p1, cx, cy, color: e.color });
        }
      }
      sCtx.setLineDash([]);

      // 2. Draw traveling glowing signal packets along active edges
      if (visibleEdges.length > 0) {
        sCtx.save();
        sCtx.globalCompositeOperation = 'lighter';
        const activePacketCount = Math.min(packets.length, Math.max(4, visibleEdges.length * 2));
        for (let k = 0; k < activePacketCount; k++) {
          const p = packets[k];
          p.progress += p.speed * dt;
          if (p.progress >= 1) {
            p.progress = 0;
            p.edgeIdx = Math.floor(rand() * visibleEdges.length);
            p.dir = rand() > 0.5 ? 1 : -1;
          }
          const ve = visibleEdges[p.edgeIdx % visibleEdges.length];
          const u = p.dir === 1 ? p.progress : 1 - p.progress;
          const pt = getQuadPoint(ve.p0.x, ve.p0.y, ve.cx, ve.cy, ve.p1.x, ve.p1.y, u);

          const pg = sCtx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 8.5);
          pg.addColorStop(0, '#ffffff');
          pg.addColorStop(0.35, ve.color);
          pg.addColorStop(1, 'rgba(0,0,0,0)');
          sCtx.fillStyle = pg;
          sCtx.beginPath();
          sCtx.arc(pt.x, pt.y, 8.5, 0, Math.PI * 2);
          sCtx.fill();
        }
        sCtx.restore();
      }

      // 3. Draw agent characters with spring pop-in & hover scale
      const eyeLookX = mouseInside ? Math.max(-2.2, Math.min(2.2, mouseScreenX / 240)) : 0;
      const eyeLookY = mouseInside ? Math.max(-1.8, Math.min(1.8, mouseScreenY / 170)) : 0;
      const clockSec = now * 0.001;

      for (let i = nodes.length - 1; i >= 0; i--) {
        const n = nodes[i];
        if (elapsed < n.appearTime) continue;

        const targetHover = i === hoveredNodeIdx ? 1.2 : 1;
        n.hoverScale += (targetHover - n.hoverScale) * Math.min(1, dt * 14);

        const raw = Math.min(1, (elapsed - n.appearTime) / 0.38);
        const popScale = n.appearTime === 0 ? 1 : easeOutBack(raw);
        const pos = livePos[i];

        sCtx.globalAlpha = n.appearTime === 0 ? 1 : Math.min(1, raw * 1.7);
        drawAgentNode(
          sCtx,
          n,
          pos.x,
          pos.y,
          popScale * n.hoverScale * (pos.sizeMult || 1),
          clockSec,
          eyeLookX,
          eyeLookY,
          i === hoveredNodeIdx
        );

        if (n.label && labelAlpha > 0.01) {
          sCtx.globalAlpha = labelAlpha;
          sCtx.font = '500 12px Inter, -apple-system, sans-serif';
          sCtx.textAlign = 'center';
          sCtx.fillStyle = '#a1a1aa';
          sCtx.fillText(n.label, pos.x, pos.y + n.size + 18);
        }
      }

      // 4. Draw intro story speech bubbles (Ada -> Linus -> Grace)
      if (mode === 'intro' && bubbleGlobalFade > 0.01) {
        for (let i = 1; i <= 3; i++) {
          const n = nodes[i];
          if (!n || !n.bubble || elapsed < n.bubbleAt) continue;
          const bRaw = Math.min(1, (elapsed - n.bubbleAt) / 0.34);
          const bScale = 0.88 + 0.12 * easeOutBack(bRaw);
          const pos = livePos[i];
          drawSpeechBubble(sCtx, pos.x, pos.y - n.size - 10, n.bubble, bRaw * bubbleGlobalFade, bScale);
        }
      }

      sCtx.globalAlpha = 1;
      sCtx.restore();

      // 5. Screen-space hover tooltip when cursor is over an agent
      let showTooltip = false;
      if (hoveredNodeIdx !== -1 && nodes[hoveredNodeIdx]) {
        const hn = nodes[hoveredNodeIdx];
        const introBubbleActive = mode === 'intro' && bubbleGlobalFade > 0.25 && hn.bubble && elapsed >= hn.bubbleAt;
        if (!introBubbleActive && elapsed >= hn.appearTime) {
          const hPos = livePos[hoveredNodeIdx] || hn;
          const screenX = sWidth / 2 + hPos.x * camScale;
          const screenY = sHeight / 2 + hPos.y * camScale;
          tooltipState.text = hn.tooltip || 'I run on your computer, not in a cloud.';
          if (tooltipState.alpha < 0.05) {
            tooltipState.x = screenX;
            tooltipState.y = screenY;
          } else {
            tooltipState.x += (screenX - tooltipState.x) * Math.min(1, dt * 18);
            tooltipState.y += (screenY - tooltipState.y) * Math.min(1, dt * 18);
          }
          showTooltip = true;
        }
      }
      const targetTipAlpha = showTooltip ? 1 : 0;
      tooltipState.alpha += (targetTipAlpha - tooltipState.alpha) * Math.min(1, dt * 14);
      if (tooltipState.alpha > 0.01) {
        drawHoverTooltip(sCtx, tooltipState.text, tooltipState.x, tooltipState.y, tooltipState.alpha);
      }

      if (!reducedMotion) {
        swarmRaf = requestAnimationFrame(renderSwarm);
      }
    }

    resizeSwarm();
    window.addEventListener('resize', resizeSwarm, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(resizeSwarm).observe(swarmContainer);
    }

    const swarmObserver = new IntersectionObserver(
      (entries) => {
        const inView = entries[0]?.isIntersecting ?? false;
        swarmVisible = inView;
        if (inView) {
          if (!swarmActive) {
            swarmActive = true;
            modeStart = null;
          }
          if (!swarmRaf) {
            swarmLast = performance.now();
            swarmRaf = requestAnimationFrame(renderSwarm);
          }
        }
      },
      { threshold: 0.15 }
    );
    swarmObserver.observe(swarmSection);
  }

  /* =========================================================
     4. BENTO GRID HOVER-ACTIVATED ANIMATIONS ("What OpenBot does")
     ========================================================= */
  const bentoReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Helper: cancelable timer pool for clean hover start/stop
  function createTimerPool() {
    const ids = new Set();
    return {
      set(fn, ms) {
        const id = setTimeout(() => {
          ids.delete(id);
          fn();
        }, ms);
        ids.add(id);
        return id;
      },
      clear() {
        ids.forEach((id) => clearTimeout(id));
        ids.clear();
      }
    };
  }

  /* --- 4A. Card 1: Agents work as a team (#team-demo-feed) --- */
  const teamFeed = document.getElementById('team-demo-feed');
  const teamTyping = document.getElementById('team-typing-pill');
  const teamCard = teamFeed?.closest('.bento-card');
  const teamTimers = createTimerPool();
  let teamHovering = false;

  function setTeamIdle() {
    if (!teamFeed || !teamTyping) return;
    teamTimers.clear();
    teamFeed.classList.remove('anim-feed-resetting');
    const msgs = Array.from(teamFeed.querySelectorAll('.anim-msg'));
    msgs.forEach((m) => m.classList.add('is-visible'));
    teamTyping.classList.remove('is-visible');
  }

  function runTeamHoverLoop() {
    if (!teamFeed || !teamTyping) return;
    teamTimers.clear();
    const msgs = Array.from(teamFeed.querySelectorAll('.anim-msg'));
    if (bentoReduced) {
      setTeamIdle();
      return;
    }

    function playCycle() {
      if (!teamHovering) return;
      teamFeed.classList.remove('anim-feed-resetting');
      msgs.forEach((m) => m.classList.remove('is-visible'));
      teamTyping.classList.remove('is-visible');

      teamTimers.set(() => msgs[0]?.classList.add('is-visible'), 120);
      teamTimers.set(() => msgs[1]?.classList.add('is-visible'), 780);
      teamTimers.set(() => teamTyping.classList.add('is-visible'), 1050);

      teamTimers.set(() => {
        teamTyping.classList.remove('is-visible');
        msgs[2]?.classList.add('is-visible');
      }, 1950);

      teamTimers.set(() => teamTyping.classList.add('is-visible'), 2350);
      teamTimers.set(() => {
        teamTyping.classList.remove('is-visible');
        msgs[3]?.classList.add('is-visible');
      }, 3200);

      teamTimers.set(() => teamTyping.classList.add('is-visible'), 3650);
      teamTimers.set(() => {
        teamTyping.classList.remove('is-visible');
        msgs[4]?.classList.add('is-visible');
      }, 4550);

      teamTimers.set(() => {
        if (teamHovering) teamFeed.classList.add('anim-feed-resetting');
      }, 6700);
      teamTimers.set(() => {
        if (teamHovering) playCycle();
      }, 7150);
    }

    playCycle();
  }

  setTeamIdle();
  if (teamCard) {
    teamCard.addEventListener('mouseenter', () => {
      teamHovering = true;
      runTeamHoverLoop();
    });
    teamCard.addEventListener('mouseleave', () => {
      teamHovering = false;
      setTeamIdle();
    });
  }

  /* --- 4B. Card 4: Multiplayer mode (#mp-demo-feed) --- */
  const mpFeed = document.getElementById('mp-demo-feed');
  const mpTyping = document.getElementById('mp-typing-pill');
  const mpCard = mpFeed?.closest('.bento-card');
  const mpTimers = createTimerPool();
  let mpHovering = false;

  function setMpIdle() {
    if (!mpFeed || !mpTyping) return;
    mpTimers.clear();
    mpFeed.classList.remove('anim-feed-resetting');
    const msgs = Array.from(mpFeed.querySelectorAll('.anim-msg'));
    msgs.forEach((m) => m.classList.add('is-visible'));
    mpTyping.classList.remove('is-visible');
  }

  function runMpHoverLoop() {
    if (!mpFeed || !mpTyping) return;
    mpTimers.clear();
    const msgs = Array.from(mpFeed.querySelectorAll('.anim-msg'));
    if (bentoReduced) {
      setMpIdle();
      return;
    }

    function playMp() {
      if (!mpHovering) return;
      mpFeed.classList.remove('anim-feed-resetting');
      msgs.forEach((m) => m.classList.remove('is-visible'));
      mpTyping.classList.remove('is-visible');

      mpTimers.set(() => msgs[0]?.classList.add('is-visible'), 120);
      mpTimers.set(() => mpTyping.classList.add('is-visible'), 850);
      mpTimers.set(() => {
        mpTyping.classList.remove('is-visible');
        msgs[1]?.classList.add('is-visible');
      }, 1750);
      mpTimers.set(() => mpTyping.classList.add('is-visible'), 2250);
      mpTimers.set(() => {
        mpTyping.classList.remove('is-visible');
        msgs[2]?.classList.add('is-visible');
      }, 3150);

      mpTimers.set(() => {
        if (mpHovering) mpFeed.classList.add('anim-feed-resetting');
      }, 5400);
      mpTimers.set(() => {
        if (mpHovering) playMp();
      }, 5850);
    }

    playMp();
  }

  setMpIdle();
  if (mpCard) {
    mpCard.addEventListener('mouseenter', () => {
      mpHovering = true;
      runMpHoverLoop();
    });
    mpCard.addEventListener('mouseleave', () => {
      mpHovering = false;
      setMpIdle();
    });
  }

  /* --- 4C. Card 3: Stored on your computer highlight sweep on hover --- */
  const localList = document.getElementById('local-storage-list');
  const localCard = localList?.closest('.bento-card');
  const localItems = Array.from(document.querySelectorAll('#local-storage-list li'));
  let localInterval = null;
  let localIdx = -1;

  function stopLocalSweep() {
    clearInterval(localInterval);
    localInterval = null;
    localIdx = -1;
    localItems.forEach((li) => li.classList.remove('is-highlighted'));
  }

  function startLocalSweep() {
    if (!localItems.length || bentoReduced) return;
    stopLocalSweep();
    localIdx = 0;
    localItems[0]?.classList.add('is-highlighted');
    localInterval = setInterval(() => {
      localIdx = (localIdx + 1) % localItems.length;
      localItems.forEach((li, i) => li.classList.toggle('is-highlighted', i === localIdx));
    }, 850);
  }

  if (localCard) {
    localCard.addEventListener('mouseenter', startLocalSweep);
    localCard.addEventListener('mouseleave', stopLocalSweep);
  }

  /* --- 4D. Card 5: Change the provider, keep the agent --- */
  const provSwitchSequence = [
    {
      name: 'Claude Code',
      dot: 'prov-claude',
      time: '18:05',
      reply: 'I continue from the billing migration. Want to test?'
    },
    {
      name: 'Gemini',
      dot: 'prov-gemini',
      time: '18:06',
      reply: 'All 14 migration checks passed. Ready to ship.'
    },
    {
      name: 'Grok',
      dot: 'prov-grok',
      time: '18:07',
      reply: 'Benchmarks look solid. Schema isolation is clean.'
    }
  ];

  const provCard = document.getElementById('provider-switch-card');
  const provBtn = document.getElementById('provider-switch-btn');
  const activeProvName = document.getElementById('active-prov-name');
  const activeProvDot = document.getElementById('active-prov-dot');
  const provTrack = document.getElementById('provider-feed-track');
  const provHandoff = document.getElementById('prov-handoff-divider');
  const provNextMsg = document.getElementById('prov-next-msg');
  const replyProvDot = document.getElementById('reply-prov-dot');
  const replyProvName = document.getElementById('reply-prov-name');
  const replyProvTime = document.getElementById('reply-prov-time');
  const replyProvText = document.getElementById('reply-prov-text');
  const provTyping = document.getElementById('prov-typing-pill');
  const provTimers = createTimerPool();
  let provSeqIdx = 0;
  let provHovering = false;

  function resetProviderBase() {
    if (!provBtn || !provTrack) return;
    provBtn.classList.remove('is-switching');
    activeProvName.textContent = 'Codex';
    activeProvDot.className = 'prov-dot prov-codex';
    provTrack.classList.remove('is-scrolled');
    provHandoff.classList.remove('is-visible');
    provNextMsg.classList.remove('is-visible');
    provTyping.classList.remove('is-visible');
    replyProvText.classList.remove('is-visible');
  }

  function triggerProviderSwitch(idx, autoLoop) {
    if (!provBtn || !provTrack) return;
    provTimers.clear();
    const target = provSwitchSequence[idx % provSwitchSequence.length];

    // 1. Dropdown press highlight & provider change
    provBtn.classList.add('is-switching');
    provTimers.set(() => {
      activeProvName.textContent = target.name;
      activeProvDot.className = `prov-dot ${target.dot}`;
      provHandoff.textContent = `Ada now uses ${target.name}`;
      replyProvDot.className = `prov-dot ${target.dot}`;
      replyProvName.textContent = target.name;
      replyProvTime.textContent = target.time;
      replyProvText.textContent = target.reply;
      replyProvText.classList.remove('is-visible');
      provTyping.classList.add('is-visible');
    }, 180);

    provTimers.set(() => {
      provBtn.classList.remove('is-switching');
      provTrack.classList.add('is-scrolled');
      provHandoff.classList.add('is-visible');
    }, 340);

    // 2. Show new provider header with typing dots
    provTimers.set(() => {
      provNextMsg.classList.add('is-visible');
    }, 560);

    // 3. Replace typing dots with actual reply text
    provTimers.set(() => {
      provTyping.classList.remove('is-visible');
      replyProvText.classList.add('is-visible');
    }, 1480);

    // 4. While hovered, cycle smoothly to next provider
    if (autoLoop && !bentoReduced) {
      provTimers.set(() => {
        if (provHovering) resetProviderBase();
      }, 4200);
      provTimers.set(() => {
        if (provHovering) {
          provSeqIdx = (idx + 1) % provSwitchSequence.length;
          triggerProviderSwitch(provSeqIdx, true);
        }
      }, 5400);
    }
  }

  resetProviderBase();
  if (provCard) {
    provCard.addEventListener('mouseenter', () => {
      provHovering = true;
      if (bentoReduced) return;
      provTimers.clear();
      provTimers.set(() => {
        if (provHovering) triggerProviderSwitch(provSeqIdx, true);
      }, 280);
    });
    provCard.addEventListener('mouseleave', () => {
      provHovering = false;
      provTimers.clear();
      resetProviderBase();
    });
  }

  if (provBtn) {
    provBtn.addEventListener('click', () => {
      if (provTrack?.classList.contains('is-scrolled')) {
        provSeqIdx = (provSeqIdx + 1) % provSwitchSequence.length;
      }
      resetProviderBase();
      provTimers.set(() => triggerProviderSwitch(provSeqIdx, provHovering), 120);
    });
  }

  /* --- 4E. Card 6: Workflows sequential execution (#workflow-canvas) --- */
  const wfCanvas = document.getElementById('workflow-canvas');
  const wfCard = wfCanvas?.closest('.bento-card');
  const approveBtn = document.getElementById('approve-btn');
  const wfTimers = createTimerPool();
  let wfHovering = false;

  function getWfNode(key) {
    return wfCanvas?.querySelector(`[data-wf="${key}"]`);
  }
  function getWfConn(key) {
    return wfCanvas?.querySelector(`[data-wf-conn="${key}"]`);
  }

  function resetWorkflow() {
    if (!wfCanvas) return;
    wfCanvas.querySelectorAll('.wf-node').forEach((n) => n.classList.remove('is-active', 'is-done'));
    wfCanvas.querySelectorAll('[data-wf-conn]').forEach((c) => c.classList.remove('is-flowing', 'is-done'));
    if (approveBtn) {
      approveBtn.classList.remove('approved', 'is-pulsing');
      approveBtn.textContent = 'Approve';
    }
  }

  function pulseConnector(key) {
    const conn = getWfConn(key);
    if (!conn) return;
    conn.classList.remove('is-flowing');
    void conn.offsetWidth;
    conn.classList.add('is-flowing', 'is-done');
  }

  function runWorkflowLoop() {
    if (!wfCanvas) return;
    wfTimers.clear();
    resetWorkflow();

    if (bentoReduced) {
      ['trigger', 'ada', 'grace', 'linus', 'alan'].forEach((k) => getWfNode(k)?.classList.add('is-done'));
      return;
    }

    // Step 1: Trigger runs
    wfTimers.set(() => getWfNode('trigger')?.classList.add('is-active'), 140);
    wfTimers.set(() => {
      getWfNode('trigger')?.classList.remove('is-active');
      getWfNode('trigger')?.classList.add('is-done');
      pulseConnector('split');
    }, 950);

    // Step 2: Ada & Grace run in parallel
    wfTimers.set(() => {
      getWfNode('ada')?.classList.add('is-active');
      getWfNode('grace')?.classList.add('is-active');
    }, 1320);
    wfTimers.set(() => {
      getWfNode('ada')?.classList.remove('is-active');
      getWfNode('ada')?.classList.add('is-done');
    }, 2250);
    wfTimers.set(() => {
      getWfNode('grace')?.classList.remove('is-active');
      getWfNode('grace')?.classList.add('is-done');
      pulseConnector('parallel');
    }, 2500);

    // Step 3: Linus & Alan run in parallel
    wfTimers.set(() => {
      getWfNode('linus')?.classList.add('is-active');
      getWfNode('alan')?.classList.add('is-active');
    }, 2900);
    wfTimers.set(() => {
      getWfNode('linus')?.classList.remove('is-active');
      getWfNode('linus')?.classList.add('is-done');
    }, 3800);
    wfTimers.set(() => {
      getWfNode('alan')?.classList.remove('is-active');
      getWfNode('alan')?.classList.add('is-done');
      pulseConnector('merge');
    }, 4050);

    // Step 4: Approval awaits & pulses, then auto-approves
    wfTimers.set(() => {
      getWfNode('approval')?.classList.add('is-active');
      approveBtn?.classList.add('is-pulsing');
    }, 4450);

    wfTimers.set(() => {
      getWfNode('approval')?.classList.remove('is-active');
      getWfNode('approval')?.classList.add('is-done');
      if (approveBtn) {
        approveBtn.classList.remove('is-pulsing');
        approveBtn.classList.add('approved');
        approveBtn.textContent = 'Approved ✓';
      }
    }, 5750);

    // Hold then restart cleanly while still hovered
    wfTimers.set(() => {
      if (wfHovering) runWorkflowLoop();
    }, 7500);
  }

  resetWorkflow();
  if (wfCard) {
    wfCard.addEventListener('mouseenter', () => {
      wfHovering = true;
      runWorkflowLoop();
    });
    wfCard.addEventListener('mouseleave', () => {
      wfHovering = false;
      wfTimers.clear();
      resetWorkflow();
    });
  }

  if (approveBtn) {
    approveBtn.addEventListener('click', () => {
      wfTimers.clear();
      const isAlreadyDone = approveBtn.classList.contains('approved');
      if (isAlreadyDone) {
        if (wfHovering) runWorkflowLoop();
        else resetWorkflow();
      } else {
        ['trigger', 'ada', 'grace', 'linus', 'alan', 'approval'].forEach((k) => {
          const el = getWfNode(k);
          el?.classList.remove('is-active');
          el?.classList.add('is-done');
        });
        ['split', 'parallel', 'merge'].forEach((c) => getWfConn(c)?.classList.add('is-done'));
        approveBtn.classList.remove('is-pulsing');
        approveBtn.classList.add('approved');
        approveBtn.textContent = 'Approved ✓';
        wfTimers.set(() => {
          if (wfHovering) runWorkflowLoop();
        }, 2000);
      }
    });
  }

  /* =========================================================
     5. INTERACTIVE WEBGL LIQUID-GLASS REFRACTING LENS ("$0")
     ========================================================= */
  const pricingSection = document.getElementById('pricing');
  const lensCanvas = document.getElementById('pricing-lens-canvas');
  const pricingEyebrow = document.getElementById('pricing-eyebrow');
  const zeroTextEl = document.getElementById('zero-text');
  const pricingChecks = document.getElementById('pricing-checks');

  if (pricingSection && lensCanvas && zeroTextEl) {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gl = lensCanvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true
    });

    // Offscreen 2D canvas mirrors the exact DOM layout of #pricing for true optical refraction
    const snapCanvas = document.createElement('canvas');
    const snapCtx = snapCanvas.getContext('2d');

    let pWidth = 1;
    let pHeight = 1;
    let pDpr = 1;
    let homeX = 0;
    let homeY = 0;
    let lensRadius = 118;
    let texNeedsUpload = true;

    function rebuildSnapshot() {
      pDpr = Math.min(window.devicePixelRatio || 1, 2);
      const canvasRect = lensCanvas.getBoundingClientRect();
      pWidth = Math.max(1, canvasRect.width);
      pHeight = Math.max(1, canvasRect.height);

      lensCanvas.width = Math.round(pWidth * pDpr);
      lensCanvas.height = Math.round(pHeight * pDpr);
      snapCanvas.width = Math.round(pWidth * pDpr);
      snapCanvas.height = Math.round(pHeight * pDpr);

      lensRadius = Math.max(76, Math.min(126, pWidth * 0.105));

      snapCtx.setTransform(pDpr, 0, 0, pDpr, 0, 0);
      snapCtx.fillStyle = '#121214';
      snapCtx.fillRect(0, 0, pWidth, pHeight);

      // 1. Draw eyebrow ("Free for personal use") at exact DOM position relative to expanded canvas
      if (pricingEyebrow) {
        const er = pricingEyebrow.getBoundingClientRect();
        const ecs = getComputedStyle(pricingEyebrow);
        snapCtx.font = `${ecs.fontWeight} ${ecs.fontSize} ${ecs.fontFamily}`;
        snapCtx.fillStyle = ecs.color;
        snapCtx.textAlign = 'center';
        snapCtx.textBaseline = 'middle';
        snapCtx.fillText(
          pricingEyebrow.textContent.trim(),
          er.left - canvasRect.left + er.width / 2,
          er.top - canvasRect.top + er.height / 2
        );
      }

      // 2. Draw "$0" at exact DOM position & metrics relative to expanded canvas
      const zr = zeroTextEl.getBoundingClientRect();
      const zcs = getComputedStyle(zeroTextEl);
      homeX = zr.left - canvasRect.left + zr.width / 2;
      homeY = zr.top - canvasRect.top + zr.height / 2;

      snapCtx.save();
      snapCtx.font = `${zcs.fontWeight} ${zcs.fontSize} ${zcs.fontFamily}`;
      snapCtx.fillStyle = '#ffffff';
      snapCtx.textAlign = 'center';
      snapCtx.textBaseline = 'middle';
      if ('letterSpacing' in snapCtx) {
        snapCtx.letterSpacing = zcs.letterSpacing;
      }
      snapCtx.fillText(zeroTextEl.textContent.trim(), homeX, homeY + 2);
      snapCtx.restore();

      // 3. Draw checklist items at exact DOM positions relative to expanded canvas
      if (pricingChecks) {
        pricingChecks.querySelectorAll('li').forEach((li) => {
          const lr = li.getBoundingClientRect();
          const lcs = getComputedStyle(li);
          snapCtx.font = `${lcs.fontWeight} ${lcs.fontSize} ${lcs.fontFamily}`;
          snapCtx.fillStyle = lcs.color;
          snapCtx.textAlign = 'center';
          snapCtx.textBaseline = 'middle';
          snapCtx.fillText(
            li.textContent.trim(),
            lr.left - canvasRect.left + lr.width / 2,
            lr.top - canvasRect.top + lr.height / 2
          );
        });
      }

      texNeedsUpload = true;
    }

    if (gl) {
      const vsSource = `
        attribute vec2 a_pos;
        void main() {
          gl_Position = vec4(a_pos, 0.0, 1.0);
        }
      `;

      const fsSource = `
        precision highp float;

        uniform sampler2D u_tex;
        uniform vec2 u_res;
        uniform float u_dpr;
        uniform vec2 u_lensPos;
        uniform float u_radius;
        uniform float u_velAngle;
        uniform float u_stretch;
        uniform float u_time;

        vec3 sampleScene(vec2 px) {
          vec2 uv = clamp(px / u_res, vec2(0.001), vec2(0.999));
          return texture2D(u_tex, uv).rgb;
        }

        void main() {
          // Top-down CSS pixel coordinates matching 2D snapshot canvas
          vec2 p = vec2(gl_FragCoord.x / u_dpr, u_res.y - (gl_FragCoord.y / u_dpr));
          vec2 d = p - u_lensPos;

          // Rotate into velocity frame & apply elastic squash-and-stretch
          float c = cos(-u_velAngle);
          float s = sin(-u_velAngle);
          vec2 rot = vec2(d.x * c - d.y * s, d.x * s + d.y * c);

          float sx = 1.0 + u_stretch;
          float sy = 1.0 / (1.0 + u_stretch * 0.56);
          vec2 local = vec2(rot.x / sx, rot.y / sy);
          float r = length(local) / u_radius;

          // Soft drop shadow outside the glass droplet
          vec2 sd = (p - (u_lensPos + vec2(3.0, 14.0)));
          vec2 srot = vec2(sd.x * c - sd.y * s, sd.x * s + sd.y * c);
          float sr = length(vec2(srot.x / sx, srot.y / sy)) / u_radius;
          float shadow = (1.0 - smoothstep(0.92, 1.24, sr)) * 0.44;

          if (r >= 1.012) {
            if (shadow > 0.002) {
              gl_FragColor = vec4(0.0, 0.0, 0.0, shadow);
            } else {
              discard;
            }
            return;
          }

          float edgeAA = 1.0 - smoothstep(0.982, 1.008, r);
          float rClamped = min(r, 0.999);
          float z = sqrt(max(0.0001, 1.0 - rClamped * rClamped));
          vec3 N = normalize(vec3(local / u_radius, z * 0.88));

          // Optical spherical dome magnification + strong curved rim barrel refraction
          float magCenter = 0.22;
          float rimBend = 0.62 * pow(rClamped, 2.35);
          float totalMag = magCenter + rimBend;

          // Prismatic chromatic aberration (stronger toward curved rim & when stretching)
          float dispBoost = 1.0 + u_stretch * 0.85;
          float disp = (0.045 + 0.145 * pow(rClamped, 1.85)) * dispBoost;

          vec2 pR = u_lensPos + d * (1.0 - totalMag * (1.0 - disp));
          vec2 pG = u_lensPos + d * (1.0 - totalMag);
          vec2 pB = u_lensPos + d * (1.0 - totalMag * (1.0 + disp));

          // Multi-tap anti-aliased optical sampling
          vec2 dir = length(d) > 0.001 ? normalize(d) : vec2(1.0, 0.0);
          vec2 perp = vec2(-dir.y, dir.x);
          float blurStep = pow(rClamped, 3.0) * 1.4;

          float colR = (sampleScene(pR).r * 0.6 + sampleScene(pR + perp * blurStep).r * 0.2 + sampleScene(pR - perp * blurStep).r * 0.2);
          float colG = (sampleScene(pG).g * 0.6 + sampleScene(pG + perp * blurStep).g * 0.2 + sampleScene(pG - perp * blurStep).g * 0.2);
          float colB = (sampleScene(pB).b * 0.6 + sampleScene(pB + perp * blurStep).b * 0.2 + sampleScene(pB - perp * blurStep).b * 0.2);
          vec3 refracted = vec3(colR, colG, colB);

          // Subtle warm-amber / cool-violet prismatic caustic tint where bright edges bend
          float luma = dot(refracted, vec3(0.299, 0.587, 0.114));
          float prismMask = smoothstep(0.42, 0.96, rClamped) * smoothstep(0.12, 0.85, luma);
          vec3 warmEdge = vec3(1.0, 0.66, 0.28);
          vec3 coolEdge = vec3(0.54, 0.44, 1.0);
          float sideFactor = clamp(N.x * 0.55 - N.y * 0.45 + 0.5, 0.0, 1.0);
          vec3 prismTint = mix(warmEdge, coolEdge, sideFactor);
          refracted = mix(refracted, refracted * (0.86 + 0.34 * prismTint), prismMask * 0.48);

          // 3D glass thickness & dome shading (keeps lens clearly visible over dark bg)
          float fresnel = pow(1.0 - z, 2.8);
          vec3 L1 = normalize(vec3(-0.55, -0.68, 0.50));
          vec3 L2 = normalize(vec3(0.52, 0.62, 0.45));
          vec3 H1 = normalize(L1 + vec3(0.0, 0.0, 1.0));
          vec3 H2 = normalize(L2 + vec3(0.0, 0.0, 1.0));

          float spec1 = pow(max(dot(N, H1), 0.0), 42.0) * 0.34;
          float spec2 = pow(max(dot(N, H2), 0.0), 28.0) * 0.18;
          float topSheen = smoothstep(-0.1, 0.95, -N.y) * smoothstep(0.45, 0.96, rClamped) * 0.14;

          // Subtle curved glass body tint + dark inner edge depth
          vec3 glassBody = refracted * (0.94 + 0.10 * z);
          glassBody += vec3(0.045, 0.047, 0.058) * (0.35 + 0.65 * fresnel);

          // Crisp specular glass rim
          float rimLine = smoothstep(0.935, 0.984, rClamped) * (1.0 - smoothstep(0.984, 1.0, rClamped));
          float rimHighlight = (0.38 + 0.62 * max(0.0, dot(N.xy, normalize(vec2(-0.5, -0.7))))) * rimLine;

          vec3 finalCol = glassBody
            + vec3(0.88, 0.91, 1.0) * (fresnel * 0.18 + topSheen)
            + vec3(1.0) * (spec1 + spec2)
            + vec3(0.96, 0.96, 1.0) * (rimHighlight * 0.62);

          // Blend cleanly with outer shadow at the antialiased edge
          float outAlpha = max(edgeAA, shadow * (1.0 - edgeAA));
          vec3 premul = finalCol * edgeAA;
          gl_FragColor = vec4(premul, outAlpha);
        }
      `;

      function compileShader(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      }

      const vs = compileShader(gl.VERTEX_SHADER, vsSource);
      const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
      const prog = vs && fs ? gl.createProgram() : null;

      if (prog) {
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        gl.useProgram(prog);

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW
        );
        const aPos = gl.getAttribLocation(prog, 'a_pos');
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

        const uRes = gl.getUniformLocation(prog, 'u_res');
        const uDpr = gl.getUniformLocation(prog, 'u_dpr');
        const uLensPos = gl.getUniformLocation(prog, 'u_lensPos');
        const uRadius = gl.getUniformLocation(prog, 'u_radius');
        const uVelAngle = gl.getUniformLocation(prog, 'u_velAngle');
        const uStretch = gl.getUniformLocation(prog, 'u_stretch');
        const uTime = gl.getUniformLocation(prog, 'u_time');

        // Elastic spring-damper physics state for smooth liquid-glass motion
        let posX = 0;
        let posY = 0;
        let velX = 0;
        let velY = 0;
        let targetX = 0;
        let targetY = 0;
        let smoothStretch = 0;
        let smoothAngle = 0;
        let pointerActive = false;
        let pricingVisible = false;
        let pricingRaf = null;
        let lastTs = 0;
        let initialized = false;

        function initHome() {
          rebuildSnapshot();
          if (!initialized) {
            posX = homeX + 46;
            posY = homeY + 12;
            targetX = posX;
            targetY = posY;
            initialized = true;
          }
        }

        function updateLensTarget(clientX, clientY) {
          const cRect = lensCanvas.getBoundingClientRect();
          const padX = Math.min(lensRadius * 1.24, cRect.width * 0.45);
          const padY = Math.min(lensRadius * 1.24, cRect.height * 0.45);
          targetX = Math.max(padX, Math.min(cRect.width - padX, clientX - cRect.left));
          targetY = Math.max(padY, Math.min(cRect.height - padY, clientY - cRect.top));
        }

        pricingSection.addEventListener('pointerenter', (e) => {
          pointerActive = true;
          updateLensTarget(e.clientX, e.clientY);
        });

        pricingSection.addEventListener('pointermove', (e) => {
          pointerActive = true;
          updateLensTarget(e.clientX, e.clientY);
        });

        pricingSection.addEventListener('pointerleave', () => {
          pointerActive = false;
        });

        function renderLens(now) {
          if (!pricingVisible) {
            pricingRaf = null;
            return;
          }
          if (!lastTs) lastTs = now;
          const dt = Math.min(0.035, Math.max(0.001, (now - lastTs) / 1000));
          lastTs = now;
          const t = now * 0.001;

          if (texNeedsUpload) {
            gl.viewport(0, 0, lensCanvas.width, lensCanvas.height);
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, snapCanvas);
            texNeedsUpload = false;
          }

          // Idle gentle organic float around "$0" when cursor leaves
          if (!pointerActive) {
            targetX = homeX + Math.cos(t * 0.85) * 62 + Math.sin(t * 0.42) * 24;
            targetY = homeY + Math.sin(t * 1.05) * 22;
          }

          // Spring-damper physics (snappy follow with jelly overshoot)
          const stiffness = pointerActive ? 145 : 52;
          const damping = pointerActive ? 15.5 : 10.5;
          const ax = (targetX - posX) * stiffness - velX * damping;
          const ay = (targetY - posY) * stiffness - velY * damping;
          velX += ax * dt;
          velY += ay * dt;
          posX += velX * dt;
          posY += velY * dt;

          // Velocity-driven elastic squash & stretch
          const speed = Math.hypot(velX, velY);
          const targetStretch = prefersReduced ? 0 : Math.min(0.38, speed / 2100);
          smoothStretch += (targetStretch - smoothStretch) * Math.min(1, dt * 16);

          if (speed > 28) {
            const desiredAngle = Math.atan2(velY, velX);
            let diff = desiredAngle - smoothAngle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            smoothAngle += diff * Math.min(1, dt * 18);
          }

          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.uniform2f(uRes, pWidth, pHeight);
          gl.uniform1f(uDpr, pDpr);
          gl.uniform2f(uLensPos, posX, posY);
          gl.uniform1f(uRadius, lensRadius);
          gl.uniform1f(uVelAngle, smoothAngle);
          gl.uniform1f(uStretch, smoothStretch);
          gl.uniform1f(uTime, t);
          gl.drawArrays(gl.TRIANGLES, 0, 6);

          if (!prefersReduced) {
            pricingRaf = requestAnimationFrame(renderLens);
          }
        }

        initHome();
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(rebuildSnapshot);
        }
        window.addEventListener('resize', rebuildSnapshot, { passive: true });
        if (typeof ResizeObserver !== 'undefined') {
          new ResizeObserver(rebuildSnapshot).observe(pricingSection);
        }

        const pricingObserver = new IntersectionObserver(
          (entries) => {
            const vis = entries[0]?.isIntersecting ?? false;
            pricingVisible = vis;
            if (vis) {
              rebuildSnapshot();
              if (!pricingRaf) {
                lastTs = performance.now();
                pricingRaf = requestAnimationFrame(renderLens);
              }
            }
          },
          { threshold: 0.02 }
        );
        pricingObserver.observe(pricingSection);
      }
    }
  }

  /* =========================================================
     6. STICKY STACKING CARDS SCROLL SYNC ("OpenBot for Teams")
     ========================================================= */
  const teamCards = Array.from(document.querySelectorAll('.team-card'));
  const teamIndexItems = Array.from(document.querySelectorAll('#teams-index li'));

  function syncTeamsIndex() {
    let activeIdx = 0;
    teamCards.forEach((card, i) => {
      const rect = card.getBoundingClientRect();
      if (rect.top <= 240) activeIdx = i;
    });
    teamIndexItems.forEach((li, i) => {
      li.classList.toggle('active', i === activeIdx);
    });
  }
  window.addEventListener('scroll', syncTeamsIndex, { passive: true });
  syncTeamsIndex();

  teamIndexItems.forEach((li) => {
    li.addEventListener('click', () => {
      const idx = Number(li.dataset.card);
      if (teamCards[idx]) {
        teamCards[idx].scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  });

  /* =========================================================
     7. FAQ ACCORDION
     ========================================================= */
  document.querySelectorAll('.faq-q').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const answer = item.querySelector('.faq-a');
      const isOpen = item.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(isOpen));
      answer.style.maxHeight = isOpen ? `${answer.scrollHeight}px` : '0px';
    });
  });

  /* =========================================================
     8. STAGGERED BLUR-TO-FOCUS REVEAL ("Download OpenBot")
     ========================================================= */
  const blurCards = document.querySelectorAll('.blur-reveal');
  const blurObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const cards = Array.from(blurCards);
          const idx = cards.indexOf(entry.target);
          setTimeout(() => entry.target.classList.add('visible'), idx * 90);
          blurObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );
  blurCards.forEach((c) => blurObserver.observe(c));

  /* =========================================================
     9. TACTILE 3D HEXAGONAL BOT MOSAIC WALL (CANVAS)
     ========================================================= */
  const hexSection = document.getElementById('hex-cta');
  const hexCanvas = document.getElementById('hex-wall-canvas');

  if (hexSection && hexCanvas) {
    const hCtx = hexCanvas.getContext('2d');
    const hexReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Pre-generate subtle felt/plush grain texture tile once
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = 72;
    grainCanvas.height = 72;
    const gCtx = grainCanvas.getContext('2d');
    const gData = gCtx.createImageData(72, 72);
    for (let i = 0; i < gData.data.length; i += 4) {
      const v = Math.random() > 0.5 ? 255 : 0;
      gData.data[i] = v;
      gData.data[i + 1] = v;
      gData.data[i + 2] = v;
      gData.data[i + 3] = Math.floor(Math.random() * 24);
    }
    gCtx.putImageData(gData, 0, 0);
    const grainPattern = hCtx.createPattern(grainCanvas, 'repeat');

    const hexPalettes = [
      { hi: '#f472b6', mid: '#db2777', lo: '#831843' }, // hot magenta
      { hi: '#fb923c', mid: '#ea580c', lo: '#7c2d12' }, // vibrant orange
      { hi: '#fde047', mid: '#eab308', lo: '#854d0e' }, // golden yellow
      { hi: '#4ade80', mid: '#16a34a', lo: '#14532d' }, // emerald green
      { hi: '#34d399', mid: '#059669', lo: '#064e3b' }, // mint teal
      { hi: '#38bdf8', mid: '#0284c7', lo: '#0c4a6e' }, // sky cyan
      { hi: '#60a5fa', mid: '#2563eb', lo: '#1e3a8a' }, // electric blue
      { hi: '#a78bfa', mid: '#7c3aed', lo: '#4c1d95' }, // royal violet
      { hi: '#c084fc', mid: '#9333ea', lo: '#581c87' }, // orchid purple
      { hi: '#f87171', mid: '#dc2626', lo: '#7f1d1d' }, // crimson red
      { hi: '#e879f9', mid: '#c026d3', lo: '#701a75' }, // fuchsia
      { hi: '#2dd4bf', mid: '#0d9488', lo: '#134e4a' }, // turquoise
      { hi: '#fbbf24', mid: '#d97706', lo: '#78350f' }  // amber
    ];

    const abstractPalettes = [
      { a: '#f472b6', b: '#6366f1', c: '#1e1b4b' },
      { a: '#38bdf8', b: '#a855f7', c: '#172554' },
      { a: '#fde68a', b: '#ec4899', c: '#3b0764' },
      { a: '#6ee7b7', b: '#3b82f6', c: '#1e293b' },
      { a: '#f9a8d4', b: '#8b5cf6', c: '#27272a' }
    ];

    const eyeVariants = ['pill', 'pill', 'tall', 'sleepy', 'happy', 'tiltedL', 'tiltedR', 'wide', 'wink', 'curious'];
    const eyeTints = ['#fffbeb', '#ffffff', '#f8fafc', '#fef3c7', '#fdf2f8'];

    let hWidth = 0;
    let hHeight = 0;
    let hDpr = 1;
    let hexTiles = [];
    let hexInView = false;
    let hexStart = null;
    let hexRaf = null;
    let hexMouseX = -9999;
    let hexMouseY = -9999;
    let hexMouseIn = false;

    function seeded(n) {
      const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
      return x - Math.floor(x);
    }

    function buildHexGrid() {
      hDpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = hexSection.getBoundingClientRect();
      hWidth = Math.max(1, rect.width);
      hHeight = Math.max(1, rect.height);
      hexCanvas.width = Math.round(hWidth * hDpr);
      hexCanvas.height = Math.round(hHeight * hDpr);
      hCtx.setTransform(hDpr, 0, 0, hDpr, 0, 0);

      const radius = hWidth < 640 ? 34 : 44;
      const gap = 3.2;
      const dx = Math.sqrt(3) * radius + gap;
      const dy = 1.5 * radius + gap * 0.92;

      const cols = Math.ceil(hWidth / dx) + 3;
      const rows = Math.ceil(hHeight / dy) + 3;
      const offsetX = (hWidth - (cols - 3) * dx) / 2 - dx;
      const offsetY = (hHeight - (rows - 3) * dy) / 2 - dy;

      const list = [];
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        const rowShift = (r % 2) * (dx / 2);
        for (let c = 0; c < cols; c++) {
          idx++;
          const cx = offsetX + c * dx + rowShift;
          const cy = offsetY + r * dy;
          const s1 = seeded(idx * 3.17);
          const s2 = seeded(idx * 7.31);
          const s3 = seeded(idx * 11.43);
          const s4 = seeded(idx * 17.89);

          const isAbstract = s1 < 0.16;
          const pal = hexPalettes[Math.floor(s2 * hexPalettes.length)];
          const absPal = abstractPalettes[Math.floor(s3 * abstractPalettes.length)];
          const material = isAbstract ? 'glossy' : s4 < 0.58 ? 'plush' : s4 < 0.84 ? 'matte' : 'glossy';
          const eyeStyle = isAbstract ? 'none' : eyeVariants[Math.floor(s3 * eyeVariants.length)];
          const eyeTint = eyeTints[Math.floor(s4 * eyeTints.length)];
          const distNorm = Math.hypot((cx - hWidth / 2) / (hWidth * 0.65), (cy - hHeight / 2) / (hHeight * 0.65));

          list.push({
            cx,
            cy,
            radius,
            pal,
            absPal,
            material,
            isAbstract,
            eyeStyle,
            eyeTint,
            eyeSpread: 0.27 + (s1 - 0.5) * 0.08,
            eyeYOff: (s2 - 0.5) * radius * 0.22,
            eyeXOff: (s4 - 0.5) * radius * 0.14,
            lightAngle: -0.9 + (s3 - 0.5) * 0.8,
            appearDelay: distNorm * 0.55 + s4 * 0.28,
            blinkAt: 1.5 + s2 * 7.5,
            blinkDur: 0.13 + s3 * 0.05,
            phase: s1 * Math.PI * 2,
            hover: 0
          });
        }
      }
      hexTiles = list;
    }

    function traceRoundedHex(ctx, cx, cy, r, cornerRatio) {
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 180) * (60 * i - 90);
        pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
      }
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const p0 = pts[(i + 5) % 6];
        const p1 = pts[i];
        const p2 = pts[(i + 1) % 6];
        const ax = p1.x + (p0.x - p1.x) * cornerRatio;
        const ay = p1.y + (p0.y - p1.y) * cornerRatio;
        const bx = p1.x + (p2.x - p1.x) * cornerRatio;
        const by = p1.y + (p2.y - p1.y) * cornerRatio;
        if (i === 0) ctx.moveTo(ax, ay);
        else ctx.lineTo(ax, ay);
        ctx.quadraticCurveTo(p1.x, p1.y, bx, by);
      }
      ctx.closePath();
    }

    function drawSingleEye(ctx, x, y, w, h, rot, fill) {
      ctx.save();
      ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      // Soft dark recessed shadow under plush white eye
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2 + 1.4, w, h, Math.min(w, h) / 2);
      ctx.fill();

      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) / 2);
      ctx.fill();
      ctx.restore();
    }

    function drawHexTile(ctx, tile, scale, clockSec) {
      const r = tile.radius * scale;
      if (r < 2) return;
      const { cx, cy } = tile;

      ctx.save();
      traceRoundedHex(ctx, cx, cy, r, 0.16);
      ctx.clip();

      if (tile.isAbstract) {
        // Organic marbled/iridescent glossy tile without eyes
        const bg = ctx.createRadialGradient(
          cx - r * 0.28,
          cy - r * 0.32,
          r * 0.08,
          cx + r * 0.1,
          cy + r * 0.15,
          r * 1.15
        );
        bg.addColorStop(0, tile.absPal.a);
        bg.addColorStop(0.52, tile.absPal.b);
        bg.addColorStop(1, tile.absPal.c);
        ctx.fillStyle = bg;
        ctx.fillRect(cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4);

        // Soft organic inner blob sheen
        const blob = ctx.createRadialGradient(
          cx + Math.cos(clockSec * 0.6 + tile.phase) * r * 0.16,
          cy - r * 0.18,
          r * 0.05,
          cx,
          cy,
          r * 0.78
        );
        blob.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
        blob.addColorStop(0.42, 'rgba(255, 255, 255, 0.14)');
        blob.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = blob;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 3D pillow-shaded bot tile
        const lx = cx + Math.cos(tile.lightAngle) * r * 0.42;
        const ly = cy + Math.sin(tile.lightAngle) * r * 0.42;
        const grad = ctx.createRadialGradient(lx, ly, r * 0.06, cx, cy + r * 0.12, r * 1.16);
        grad.addColorStop(0, tile.pal.hi);
        grad.addColorStop(0.56, tile.pal.mid);
        grad.addColorStop(1, tile.pal.lo);
        ctx.fillStyle = grad;
        ctx.fillRect(cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4);

        // Tactile surface material pass
        if (tile.material === 'plush' && grainPattern) {
          ctx.save();
          ctx.globalAlpha = 0.62;
          ctx.fillStyle = grainPattern;
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
          ctx.restore();
        } else if (tile.material === 'glossy') {
          const spec = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.36, 0, cx - r * 0.25, cy - r * 0.36, r * 0.65);
          spec.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
          spec.addColorStop(0.55, 'rgba(255, 255, 255, 0.06)');
          spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = spec;
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        }
      }

      // Soft bottom-right ambient occlusion & top-left rim bevel for 3D pillow volume
      const rim = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      rim.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
      rim.addColorStop(0.35, 'rgba(255, 255, 255, 0)');
      rim.addColorStop(0.68, 'rgba(0, 0, 0, 0)');
      rim.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
      ctx.fillStyle = rim;
      ctx.fillRect(cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4);

      // Draw varied expressive eyes
      if (!tile.isAbstract && tile.eyeStyle !== 'none') {
        let lookX = 0;
        let lookY = 0;
        if (hexMouseIn) {
          const mdx = hexMouseX - cx;
          const mdy = hexMouseY - cy;
          const mdist = Math.hypot(mdx, mdy) || 1;
          const pull = Math.min(1, mdist / 260);
          lookX = (mdx / mdist) * 4.2 * pull;
          lookY = (mdy / mdist) * 3.4 * pull;
        }

        const isBlink = clockSec >= tile.blinkAt && clockSec <= tile.blinkAt + tile.blinkDur;
        if (clockSec > tile.blinkAt + tile.blinkDur) {
          tile.blinkAt = clockSec + 2.5 + Math.random() * 6.5;
        }

        const ex = cx + tile.eyeXOff + lookX;
        const ey = cy + tile.eyeYOff + lookY;
        const spread = r * tile.eyeSpread;
        const fill = tile.eyeTint;

        if (isBlink) {
          drawSingleEye(ctx, ex - spread, ey, r * 0.22, Math.max(2, r * 0.06), 0, fill);
          drawSingleEye(ctx, ex + spread, ey, r * 0.22, Math.max(2, r * 0.06), 0, fill);
        } else {
          switch (tile.eyeStyle) {
            case 'tall':
              drawSingleEye(ctx, ex - spread, ey, r * 0.14, r * 0.42, 0, fill);
              drawSingleEye(ctx, ex + spread, ey, r * 0.14, r * 0.42, 0, fill);
              break;
            case 'sleepy':
              drawSingleEye(ctx, ex - spread, ey, r * 0.26, r * 0.085, 0, fill);
              drawSingleEye(ctx, ex + spread, ey, r * 0.26, r * 0.085, 0, fill);
              break;
            case 'happy':
              drawSingleEye(ctx, ex - spread, ey, r * 0.22, r * 0.095, -0.28, fill);
              drawSingleEye(ctx, ex + spread, ey, r * 0.22, r * 0.095, 0.28, fill);
              break;
            case 'tiltedL':
              drawSingleEye(ctx, ex - spread, ey, r * 0.15, r * 0.34, -0.22, fill);
              drawSingleEye(ctx, ex + spread, ey, r * 0.15, r * 0.34, -0.22, fill);
              break;
            case 'tiltedR':
              drawSingleEye(ctx, ex - spread, ey, r * 0.15, r * 0.34, 0.22, fill);
              drawSingleEye(ctx, ex + spread, ey, r * 0.15, r * 0.34, 0.22, fill);
              break;
            case 'wide':
              drawSingleEye(ctx, ex - spread * 1.12, ey, r * 0.18, r * 0.26, 0, fill);
              drawSingleEye(ctx, ex + spread * 1.12, ey, r * 0.18, r * 0.26, 0, fill);
              break;
            case 'wink':
              drawSingleEye(ctx, ex - spread, ey, r * 0.15, r * 0.34, 0, fill);
              drawSingleEye(ctx, ex + spread, ey + r * 0.03, r * 0.24, r * 0.085, -0.1, fill);
              break;
            case 'curious':
              drawSingleEye(ctx, ex - spread, ey - r * 0.03, r * 0.17, r * 0.34, 0, fill);
              drawSingleEye(ctx, ex + spread, ey + r * 0.03, r * 0.14, r * 0.24, 0, fill);
              break;
            default:
              drawSingleEye(ctx, ex - spread, ey, r * 0.15, r * 0.34, 0, fill);
              drawSingleEye(ctx, ex + spread, ey, r * 0.15, r * 0.34, 0, fill);
              break;
          }
        }
      }

      // Subtle hover sheen
      if (tile.hover > 0.01) {
        ctx.fillStyle = `rgba(255, 255, 255, ${tile.hover * 0.16})`;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }

      ctx.restore();

      // Subtle inner rim stroke
      ctx.save();
      traceRoundedHex(ctx, cx, cy, r - 0.5, 0.16);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    function easeOutBackHex(x) {
      const c1 = 1.45;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }

    let hexLast = 0;
    function renderHexWall(now) {
      if (!hexInView) {
        hexRaf = null;
        return;
      }
      if (hexStart === null) {
        hexStart = now;
        hexLast = now;
      }
      const dt = Math.min(0.05, (now - hexLast) / 1000);
      hexLast = now;
      const elapsed = hexReduced ? 5.0 : (now - hexStart) / 1000;
      const clockSec = now * 0.001;

      hCtx.fillStyle = '#0c0c0f';
      hCtx.fillRect(0, 0, hWidth, hHeight);

      for (const tile of hexTiles) {
        if (elapsed < tile.appearDelay) continue;
        const raw = Math.min(1, (elapsed - tile.appearDelay) / 0.48);
        const baseScale = raw >= 1 ? 1 : easeOutBackHex(raw);

        const isNearMouse = hexMouseIn && Math.hypot(hexMouseX - tile.cx, hexMouseY - tile.cy) < tile.radius * 1.15;
        const targetHover = isNearMouse ? 1 : 0;
        tile.hover += (targetHover - tile.hover) * Math.min(1, dt * 12);

        const scale = baseScale * (1 + tile.hover * 0.045);
        drawHexTile(hCtx, tile, scale, clockSec);
      }

      if (!hexReduced) {
        hexRaf = requestAnimationFrame(renderHexWall);
      }
    }

    buildHexGrid();
    window.addEventListener('resize', buildHexGrid, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(buildHexGrid).observe(hexSection);
    }

    hexSection.addEventListener('mousemove', (e) => {
      const rect = hexSection.getBoundingClientRect();
      hexMouseX = e.clientX - rect.left;
      hexMouseY = e.clientY - rect.top;
      hexMouseIn = true;
    });
    hexSection.addEventListener('mouseleave', () => {
      hexMouseIn = false;
    });

    const hexObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? false;
        hexInView = visible;
        if (visible && !hexRaf) {
          hexLast = performance.now();
          hexRaf = requestAnimationFrame(renderHexWall);
        }
      },
      { threshold: 0.08 }
    );
    hexObserver.observe(hexSection);
  }

  /* =========================================================
     10. NAVBAR FLOATING PILL SCROLL STATE + DROPDOWN SUPPORT
     ========================================================= */
  const navbarEl = document.getElementById('navbar');
  if (navbarEl) {
    function syncNavbarScroll() {
      navbarEl.classList.toggle('is-scrolled', window.scrollY > 24);
    }
    window.addEventListener('scroll', syncNavbarScroll, { passive: true });
    syncNavbarScroll();
  }

  const ddTrigger = document.querySelector('.nav-dropdown-trigger');
  const ddWrap = document.querySelector('.nav-dropdown');
  if (ddTrigger && ddWrap) {
    ddTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = ddWrap.classList.toggle('open');
      ddTrigger.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', () => {
      ddWrap.classList.remove('open');
      ddTrigger.setAttribute('aria-expanded', 'false');
    });
  }
});
