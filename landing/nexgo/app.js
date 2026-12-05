(() => {
  const S3_ENDPOINT = ["https:/", "s3.nexgo.id"].join("/");

  // 0A. PAGE BACKGROUND: Animated Bayer 4x4 Dithered Pixel-Dot Matrix
  const pageDitherBg = document.getElementById("pageDitherBg");
  if (pageDitherBg) {
    const ctx = pageDitherBg.getContext("2d", { alpha: true });
    if (ctx) {
      const CELL = 5;
      const DOT = 1.9;
      const FPS_INTERVAL = 1000 / 36;
      const BAYER_4X4 = [
        [0, 8, 2, 10],
        [12, 4, 14, 6],
        [3, 11, 1, 9],
        [15, 7, 13, 5],
      ];

      const hash = (x, y) => {
        const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
        return h - Math.floor(h);
      };

      const smoothNoise = (x, y) => {
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const fx = x - ix;
        const fy = y - iy;
        const ux = fx * fx * (3 - 2 * fx);
        const uy = fy * fy * (3 - 2 * fy);
        const a = hash(ix, iy);
        const b = hash(ix + 1, iy);
        const c = hash(ix, iy + 1);
        const d = hash(ix + 1, iy + 1);
        return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
      };

      const fbm = (x, y) =>
        smoothNoise(x, y) * 0.62 + smoothNoise(x * 2.15 + 11.3, y * 2.15 - 7.1) * 0.38;

      let width = 0;
      let height = 0;
      let cols = 0;
      let rows = 0;
      let lastFrame = 0;
      let pointerX = -1;
      let pointerY = -1;
      let targetPointerX = -1;
      let targetPointerY = -1;
      let pointerStrength = 0;
      let pointerActive = false;

      window.addEventListener(
        "pointermove",
        (e) => {
          targetPointerX = e.clientX;
          targetPointerY = e.clientY;
          pointerActive = true;
        },
        { passive: true },
      );
      window.addEventListener("pointerleave", () => {
        pointerActive = false;
      });

      const resizeDither = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = pageDitherBg.getBoundingClientRect();
        width = Math.max(rect.width, document.documentElement.clientWidth, window.innerWidth);
        height = Math.max(rect.height, window.innerHeight);
        pageDitherBg.width = Math.max(1, Math.floor(width * dpr));
        pageDitherBg.height = Math.max(1, Math.floor(height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cols = Math.ceil(width / CELL) + 1;
        rows = Math.ceil(height / CELL) + 1;
      };

      const renderDither = (time) => {
        ctx.clearRect(0, 0, width, height);
        const t = time * 0.00075;

        // Smooth pointer easing
        if (pointerActive) {
          if (pointerX < 0) {
            pointerX = targetPointerX;
            pointerY = targetPointerY;
          } else {
            pointerX += (targetPointerX - pointerX) * 0.14;
            pointerY += (targetPointerY - pointerY) * 0.14;
          }
          pointerStrength = Math.min(1, pointerStrength + 0.08);
        } else {
          pointerStrength = Math.max(0, pointerStrength - 0.04);
        }

        const pnx = pointerX / Math.max(1, width);
        const pny = pointerY / Math.max(1, height);

        // Moving diagonal wave crest for clear, organic motion across the dither field
        const waveShift = t * 1.45;

        for (let r = 0; r < rows; r++) {
          const ny = r / Math.max(1, rows);
          const yFade = Math.max(0, 1 - Math.pow(ny / 0.85, 1.7));
          if (yFade <= 0.01) continue;

          const bayerRow = BAYER_4X4[r & 3];
          const py = r * CELL;

          for (let c = 0; c < cols; c++) {
            const nx = c / Math.max(1, cols);

            // Layered drifting noise + travelling diagonal ripple
            const n1 = fbm(nx * 2.8 + t * 0.8, ny * 2.4 - t * 0.6);
            const n2 = smoothNoise(nx * 4.8 - t * 0.65, ny * 4.0 + t * 0.5);
            const wave = 0.5 + 0.5 * Math.sin(nx * 5.2 + ny * 3.5 - waveShift);
            const shimmer = 0.5 + 0.5 * Math.cos(nx * 8.2 - ny * 5.6 + t * 1.6);

            // Subtle interactive pointer wake
            let pointerBoost = 0;
            if (pointerStrength > 0.01) {
              const dx = (nx - pnx) * (width / Math.max(1, height));
              const dy = ny - pny;
              const distSq = dx * dx + dy * dy;
              if (distSq < 0.065) {
                pointerBoost = (1 - distSq / 0.065) * 0.24 * pointerStrength;
              }
            }

            // Narrow sparkling clusters while keeping active dots bright and crisp
            const rawField = n1 * 0.48 + n2 * 0.22 + wave * 0.22 + shimmer * 0.08;
            const field = Math.pow(rawField, 1.25) * yFade + pointerBoost;

            const threshold = (bayerRow[c & 3] + 0.5) / 16;
            const delta = field - (0.12 + threshold * 0.66);
            if (delta <= 0) continue;

            const alpha = Math.min(0.4, 0.1 + delta * 0.78);
            const size = delta > 0.22 ? DOT + 0.35 : DOT;
            ctx.fillStyle =
              delta > 0.2
                ? `rgba(190, 210, 240, ${alpha.toFixed(3)})`
                : `rgba(142, 158, 190, ${alpha.toFixed(3)})`;
            ctx.fillRect(c * CELL, py, size, size);
          }
        }
      };

      const loopDither = (now) => {
        if (!document.hidden && now - lastFrame >= FPS_INTERVAL) {
          lastFrame = now;
          renderDither(now);
        }
        requestAnimationFrame(loopDither);
      };

      resizeDither();
      requestAnimationFrame(loopDither);

      window.addEventListener("resize", resizeDither);
    }
  }

  // 0B. NAVBAR SCROLL STATE: Transparent over top dither bg, frosted glass on scroll
  const navbarEl = document.querySelector(".navbar");
  if (navbarEl) {
    const syncNavbarScroll = () => {
      navbarEl.classList.toggle("is-scrolled", window.scrollY > 12);
    };
    syncNavbarScroll();
    window.addEventListener("scroll", syncNavbarScroll, { passive: true });
  }

  // 0. MOBILE NAVBAR FULLSCREEN MENU TOGGLE
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const mobileMenuClose = document.getElementById("mobileMenuClose");
  const mobileNav = document.getElementById("mobileNav");
  if (mobileMenuBtn && mobileNav) {
    const setMobileMenu = (open) => {
      mobileMenuBtn.classList.toggle("is-open", open);
      mobileNav.classList.toggle("is-open", open);
      document.body.classList.toggle("mobile-nav-open", open);
      mobileMenuBtn.setAttribute("aria-expanded", String(open));
      mobileMenuBtn.setAttribute("aria-label", open ? "Tutup menu navigasi" : "Buka menu navigasi");
      mobileNav.setAttribute("aria-hidden", String(!open));
    };

    mobileMenuBtn.addEventListener("click", () => {
      setMobileMenu(!mobileNav.classList.contains("is-open"));
    });

    mobileMenuClose?.addEventListener("click", () => setMobileMenu(false));

    mobileNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setMobileMenu(false));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setMobileMenu(false);
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 960) setMobileMenu(false);
    });
  }

  // 1. HERO CANVAS: Distributed S3 Object Storage Grid, Storage Shards & Streaming Data Packets
  const heroCanvas = document.getElementById("heroCanvas");
  if (heroCanvas) {
    const ctx = heroCanvas.getContext("2d");
    let width = 0;
    let height = 0;
    const cellSize = 48;
    const packets = [];
    const shards = [];

    const spawnPacket = (randomStart = false) => {
      const cols = Math.max(4, Math.floor(width / cellSize));
      const rows = Math.max(4, Math.floor(height / cellSize));
      const horizontal = Math.random() > 0.42;
      const dir = Math.random() > 0.5 ? 1 : -1;
      const speed = 70 + Math.random() * 110;
      const trail = 42 + Math.random() * 68;

      if (horizontal) {
        const row = 1 + Math.floor(Math.random() * Math.max(1, rows - 1));
        const y = row * cellSize;
        const x = randomStart ? Math.random() * width : dir > 0 ? -trail : width + trail;
        return { horizontal: true, x, y, dir, speed, trail, alpha: 0.32 + Math.random() * 0.35 };
      } else {
        const col = 1 + Math.floor(Math.random() * Math.max(1, cols - 1));
        const x = col * cellSize;
        const y = randomStart ? Math.random() * height : dir > 0 ? -trail : height + trail;
        return { horizontal: false, x, y, dir, speed, trail, alpha: 0.28 + Math.random() * 0.32 };
      }
    };

    const spawnShard = (randomPhase = false) => {
      const cols = Math.max(4, Math.floor(width / cellSize));
      const rows = Math.max(4, Math.floor(height / cellSize));
      // Prefer framing the edges/bottom so center headline stays clean
      let col = Math.floor(Math.random() * cols);
      let row = Math.floor(Math.random() * rows);
      const normX = (col + 0.5) / cols;
      const normY = (row + 0.5) / rows;
      if (normX > 0.28 && normX < 0.72 && normY > 0.2 && normY < 0.72) {
        col = Math.random() > 0.5 ? Math.floor(Math.random() * 3) : cols - 1 - Math.floor(Math.random() * 3);
      }
      return {
        col: Math.max(0, Math.min(cols - 1, col)),
        row: Math.max(0, Math.min(rows - 1, row)),
        phase: randomPhase ? Math.random() * Math.PI * 2 : 0,
        speed: 0.7 + Math.random() * 0.9,
        maxAlpha: 0.08 + Math.random() * 0.1,
        hasInner: Math.random() > 0.45,
      };
    };

    const initHeroScene = () => {
      packets.length = 0;
      shards.length = 0;
      for (let i = 0; i < 18; i++) packets.push(spawnPacket(true));
      for (let i = 0; i < 16; i++) shards.push(spawnShard(true));
    };

    const resizeHero = () => {
      const rect = heroCanvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      heroCanvas.width = Math.max(1, Math.floor(width * dpr));
      heroCanvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initHeroScene();
    };

    resizeHero();
    window.addEventListener("resize", resizeHero);

    // Center quietness mask so text remains effortlessly legible
    const centerAttenuation = (x, y) => {
      const dx = (x - width * 0.5) / (width * 0.36);
      const dy = (y - height * 0.47) / (height * 0.34);
      const dist = Math.sqrt(dx * dx + dy * dy);
      return Math.min(1, Math.max(0.18, (dist - 0.35) / 0.95));
    };

    let lastHeroTs = performance.now();
    const drawHero = (now) => {
      const dt = Math.min(0.05, (now - lastHeroTs) / 1000);
      lastHeroTs = now;

      ctx.clearRect(0, 0, width, height);

      // 1. Subtle architectural storage grid + node crosshairs
      ctx.strokeStyle = "rgba(202, 240, 248, 0.065)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = cellSize; x < width; x += cellSize) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
      }
      for (let y = cellSize; y < height; y += cellSize) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(width, y + 0.5);
      }
      ctx.stroke();

      // Tiny intersection nodes
      ctx.fillStyle = "rgba(202, 240, 248, 0.14)";
      for (let x = cellSize; x < width; x += cellSize) {
        for (let y = cellSize; y < height; y += cellSize) {
          if ((x / cellSize + y / cellSize) % 2 !== 0) continue;
          ctx.fillRect(x - 1, y - 1, 2, 2);
        }
      }

      // 2. Pulsing distributed object-storage blocks (shards)
      for (let i = 0; i < shards.length; i++) {
        const s = shards[i];
        s.phase += dt * s.speed;
        if (s.phase >= Math.PI) {
          shards[i] = spawnShard(false);
          continue;
        }
        const x = s.col * cellSize;
        const y = s.row * cellSize;
        const att = centerAttenuation(x + cellSize / 2, y + cellSize / 2);
        const alpha = Math.sin(s.phase) * s.maxAlpha * att;
        if (alpha <= 0.005) continue;

        ctx.fillStyle = `rgba(144, 224, 239, ${alpha.toFixed(3)})`;
        ctx.fillRect(x + 3, y + 3, cellSize - 6, cellSize - 6);

        ctx.strokeStyle = `rgba(202, 240, 248, ${(alpha * 1.9).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 3.5, y + 3.5, cellSize - 7, cellSize - 7);

        if (s.hasInner) {
          ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 1.4).toFixed(3)})`;
          ctx.fillRect(x + 8, y + 8, cellSize - 16, 3);
          ctx.fillRect(x + 8, y + 14, (cellSize - 16) * 0.65, 2);
        }
      }

      // 3. Streaming S3 data packets traveling orthogonally along grid tracks
      for (let i = 0; i < packets.length; i++) {
        const p = packets[i];
        if (p.horizontal) {
          p.x += p.dir * p.speed * dt;
          if ((p.dir > 0 && p.x - p.trail > width) || (p.dir < 0 && p.x + p.trail < 0)) {
            packets[i] = spawnPacket(false);
            continue;
          }
          const att = centerAttenuation(p.x, p.y);
          const a = p.alpha * att;
          const tailX = p.x - p.dir * p.trail;
          const grad = ctx.createLinearGradient(tailX, p.y, p.x, p.y);
          grad.addColorStop(0, "rgba(144, 224, 239, 0)");
          grad.addColorStop(0.75, `rgba(144, 224, 239, ${(a * 0.65).toFixed(3)})`);
          grad.addColorStop(1, `rgba(255, 255, 255, ${a.toFixed(3)})`);

          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tailX, p.y + 0.5);
          ctx.lineTo(p.x, p.y + 0.5);
          ctx.stroke();

          // Packet head block
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, a * 1.35).toFixed(3)})`;
          ctx.fillRect(p.x - 2, p.y - 1.5, 4, 4);
        } else {
          p.y += p.dir * p.speed * dt;
          if ((p.dir > 0 && p.y - p.trail > height) || (p.dir < 0 && p.y + p.trail < 0)) {
            packets[i] = spawnPacket(false);
            continue;
          }
          const att = centerAttenuation(p.x, p.y);
          const a = p.alpha * att;
          const tailY = p.y - p.dir * p.trail;
          const grad = ctx.createLinearGradient(p.x, tailY, p.x, p.y);
          grad.addColorStop(0, "rgba(144, 224, 239, 0)");
          grad.addColorStop(0.75, `rgba(144, 224, 239, ${(a * 0.65).toFixed(3)})`);
          grad.addColorStop(1, `rgba(255, 255, 255, ${a.toFixed(3)})`);

          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x + 0.5, tailY);
          ctx.lineTo(p.x + 0.5, p.y);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, a * 1.35).toFixed(3)})`;
          ctx.fillRect(p.x - 1.5, p.y - 2, 4, 4);
        }
      }

      requestAnimationFrame(drawHero);
    };
    requestAnimationFrame(drawHero);
  }

  // 2. GLOBE CANVAS: High-density dotted world land map with graticule, 3D SLERP arcs & drag-to-rotate
  const globeCanvas = document.getElementById("globeCanvas");
  if (globeCanvas) {
    const ctx = globeCanvas.getContext("2d");
    const size = 720;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    globeCanvas.width = size * dpr;
    globeCanvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size / 2;
    const radius = 314;
    const DEG2RAD = Math.PI / 180;

    // Edge nodes in real degrees (focused on Nusantara & Global) with circular badge icons
    const nodes = [
      { name: "JKT", lat: -6.2088, lon: 106.8456, primary: true, icon: "storage", variant: "solid" },
      { name: "SIN", lat: 1.3521, lon: 103.8198, primary: true, icon: "edge", variant: "solid" },
      { name: "TYO", lat: 35.6895, lon: 139.6917, icon: "shield", variant: "solid" },
      { name: "SYD", lat: -33.8688, lon: 151.2093, icon: "user", variant: "outline" },
      { name: "FRA", lat: 50.1109, lon: 8.6821, icon: "storage", variant: "solid" },
      { name: "SJC", lat: 37.3382, lon: -121.8863, icon: "user", variant: "outline" },
    ].map((n) => {
      const latR = n.lat * DEG2RAD;
      const lonR = n.lon * DEG2RAD;
      return {
        ...n,
        latR,
        lonR,
        cosLat: Math.cos(latR),
        sinLat: Math.sin(latR),
        cosLon: Math.cos(lonR),
        sinLon: Math.sin(lonR),
        vx: Math.cos(latR) * Math.cos(lonR),
        vy: Math.sin(latR),
        vz: Math.cos(latR) * Math.sin(lonR),
      };
    });

    const nodeByName = Object.fromEntries(nodes.map((n) => [n.name, n]));

    // Precompute great-circle SLERP arc points for crisp 3D elevation curves
    const arcPairs = [
      ["JKT", "SIN"],
      ["SIN", "TYO"],
      ["SIN", "SYD"],
      ["SIN", "FRA"],
      ["FRA", "SJC"],
      ["TYO", "SJC"],
    ];

    const arcs = arcPairs
      .map(([fromId, toId]) => {
        const a = nodeByName[fromId];
        const b = nodeByName[toId];
        if (!a || !b) return null;
        const dot = Math.max(-1, Math.min(1, a.vx * b.vx + a.vy * b.vy + a.vz * b.vz));
        const omega = Math.acos(dot);
        const sinOmega = Math.sin(omega) || 1;
        const steps = 80;
        const pts = [];
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const kA = Math.sin((1 - t) * omega) / sinOmega;
          const kB = Math.sin(t * omega) / sinOmega;
          const vx = kA * a.vx + kB * b.vx;
          const vy = kA * a.vy + kB * b.vy;
          const vz = kA * a.vz + kB * b.vz;
          const latR = Math.asin(Math.max(-1, Math.min(1, vy)));
          const lonR = Math.atan2(vz, vx);
          pts.push({
            cosLat: Math.cos(latR),
            sinLat: Math.sin(latR),
            cosLon: Math.cos(lonR),
            sinLon: Math.sin(lonR),
            lift: 1 + Math.sin(t * Math.PI) * 0.13,
          });
        }
        return { pts };
      })
      .filter(Boolean);

    // Precompute graticule lines (latitude & longitude wireframe)
    const graticuleLines = [];
    for (let latDeg = -60; latDeg <= 60; latDeg += 30) {
      const latR = latDeg * DEG2RAD;
      const line = [];
      for (let lonDeg = -180; lonDeg <= 180; lonDeg += 4) {
        const lonR = lonDeg * DEG2RAD;
        line.push({
          cosLat: Math.cos(latR),
          sinLat: Math.sin(latR),
          cosLon: Math.cos(lonR),
          sinLon: Math.sin(lonR),
        });
      }
      graticuleLines.push(line);
    }
    for (let lonDeg = -180; lonDeg < 180; lonDeg += 30) {
      const lonR = lonDeg * DEG2RAD;
      const line = [];
      for (let latDeg = -90; latDeg <= 90; latDeg += 4) {
        const latR = latDeg * DEG2RAD;
        line.push({
          cosLat: Math.cos(latR),
          sinLat: Math.sin(latR),
          cosLon: Math.cos(lonR),
          sinLon: Math.sin(lonR),
        });
      }
      graticuleLines.push(line);
    }

    // Generate dense Fibonacci sphere dots masked strictly to real Earth land polygons
    let landDots = [];
    let landFade = 0;

    const buildLandDotsFromGeo = (landGeo, totalSamples = 24000) => {
      const maskW = 1440;
      const maskH = 720;
      const offscreen = document.createElement("canvas");
      offscreen.width = maskW;
      offscreen.height = maskH;
      const octx = offscreen.getContext("2d", { willReadFrequently: true });
      if (!octx) return [];

      octx.fillStyle = "#000";
      octx.fillRect(0, 0, maskW, maskH);
      octx.fillStyle = "#fff";

      const drawPolygon = (rings) => {
        octx.beginPath();
        for (const ring of rings) {
          for (let i = 0; i < ring.length; i++) {
            const x = ((ring[i][0] + 180) / 360) * maskW;
            const y = ((90 - ring[i][1]) / 180) * maskH;
            if (i === 0) octx.moveTo(x, y);
            else octx.lineTo(x, y);
          }
          octx.closePath();
        }
        octx.fill("evenodd");
      };

      const features =
        landGeo.type === "FeatureCollection" ? landGeo.features : [landGeo];
      for (const f of features) {
        if (!f || !f.geometry) continue;
        if (f.geometry.type === "Polygon") {
          drawPolygon(f.geometry.coordinates);
        } else if (f.geometry.type === "MultiPolygon") {
          for (const poly of f.geometry.coordinates) {
            drawPolygon(poly);
          }
        }
      }

      const pixels = octx.getImageData(0, 0, maskW, maskH).data;
      const dots = [];
      const goldenRatio = (1 + Math.sqrt(5)) / 2;

      for (let i = 0; i < totalSamples; i++) {
        const theta = (2 * Math.PI * i) / goldenRatio;
        const phi = Math.acos(1 - (2 * (i + 0.5)) / totalSamples);

        const latDeg = 90 - (phi * 180) / Math.PI;
        const lonDeg = (((theta * 180) / Math.PI) % 360) - 180;

        const px = Math.min(maskW - 1, Math.max(0, Math.floor(((lonDeg + 180) / 360) * maskW)));
        const py = Math.min(maskH - 1, Math.max(0, Math.floor(((90 - latDeg) / 180) * maskH)));
        const idx = (py * maskW + px) * 4;

        if (pixels[idx] > 128) {
          const latR = latDeg * DEG2RAD;
          const lonR = lonDeg * DEG2RAD;
          dots.push({
            cosLat: Math.cos(latR),
            sinLat: Math.sin(latR),
            cosLon: Math.cos(lonR),
            sinLon: Math.sin(lonR),
          });
        }
      }
      return dots;
    };

    const loadLandMap = async () => {
      const urls = [
        "https://cdn.jsdelivr.net/npm/world-atlas@2/land-50m.json",
        "https://unpkg.com/world-atlas@2/land-110m.json",
      ];
      for (const url of urls) {
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const world = await res.json();
          if (window.topojson && world.objects && world.objects.land) {
            const landGeo = window.topojson.feature(world, world.objects.land);
            landDots = buildLandDotsFromGeo(landGeo, 28000);
            return;
          }
        } catch {
          // Try next fallback URL
        }
      }
    };
    loadLandMap();

    // Camera state: centered on Nusantara / Indonesia on initial load
    let centerLon = 108 * DEG2RAD;
    let centerLat = -6 * DEG2RAD;
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;

    globeCanvas.addEventListener("pointerdown", (e) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      globeCanvas.setPointerCapture(e.pointerId);
    });
    globeCanvas.addEventListener("pointermove", (e) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      centerLon -= dx * 0.006;
      centerLat = Math.max(-55 * DEG2RAD, Math.min(55 * DEG2RAD, centerLat + dy * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
    });
    const endDrag = () => {
      isDragging = false;
    };
    globeCanvas.addEventListener("pointerup", endDrag);
    globeCanvas.addEventListener("pointercancel", endDrag);

    const drawGlobe = (time) => {
      if (!isDragging) {
        centerLon += 0.0018;
      }
      if (landDots.length > 0 && landFade < 1) {
        landFade = Math.min(1, landFade + 0.06);
      }

      const cosCLon = Math.cos(centerLon);
      const sinCLon = Math.sin(centerLon);
      const cosCLat = Math.cos(centerLat);
      const sinCLat = Math.sin(centerLat);

      ctx.clearRect(0, 0, size, size);

      // Pre-project all 3D arc points once so back/front passes meet seamlessly at z = 0
      const projectedArcs = arcs.map(({ pts }, aIdx) => {
        const projected = pts.map((p) => {
          const cosDLon = p.cosLon * cosCLon + p.sinLon * sinCLon;
          const z = sinCLat * p.sinLat + cosCLat * p.cosLat * cosDLon;
          const sinDLon = p.sinLon * cosCLon - p.cosLon * sinCLon;
          const rLift = radius * p.lift;
          return {
            x: cx + p.cosLat * sinDLon * rLift,
            y: cy - (cosCLat * p.sinLat - sinCLat * p.cosLat * cosDLon) * rLift,
            z,
          };
        });
        const packetIdx = Math.floor(((time * 0.00045 + aIdx * 0.27) % 1) * (projected.length - 1));
        return { projected, packet: projected[packetIdx] };
      });

      const drawArcPass = (isFront) => {
        ctx.strokeStyle = "rgba(72, 202, 228, 0.65)";
        ctx.lineWidth = 1.25;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        for (let aIdx = 0; aIdx < projectedArcs.length; aIdx++) {
          const { projected, packet } = projectedArcs[aIdx];
          ctx.beginPath();
          for (let i = 1; i < projected.length; i++) {
            const p0 = projected[i - 1];
            const p1 = projected[i];
            const in0 = isFront ? p0.z >= 0 : p0.z < 0;
            const in1 = isFront ? p1.z >= 0 : p1.z < 0;

            if (in0 && in1) {
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
            } else if (in0 !== in1) {
              const t = p0.z / (p0.z - p1.z);
              const mx = p0.x + (p1.x - p0.x) * t;
              const my = p0.y + (p1.y - p0.y) * t;
              if (in0) {
                ctx.moveTo(p0.x, p0.y);
                ctx.lineTo(mx, my);
              } else {
                ctx.moveTo(mx, my);
                ctx.lineTo(p1.x, p1.y);
              }
            }
          }
          ctx.stroke();

          if (packet && (isFront ? packet.z >= 0 : packet.z < 0)) {
            ctx.fillStyle = "#caf0f8";
            ctx.beginPath();
            ctx.arc(packet.x, packet.y, 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      };

      // 1. Back-hemisphere arc pass (drawn behind sphere so arcs curve cleanly behind the globe rim)
      drawArcPass(false);

      // 2. Solid dark sphere body (cleanly occludes back-hemisphere arcs behind the rim)
      ctx.fillStyle = "#0b0b0d";
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // 3. Subtle latitude / longitude graticule (with exact horizon crossing so lines meet the rim)
      ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
      ctx.lineWidth = 0.7;
      for (let g = 0; g < graticuleLines.length; g++) {
        const line = graticuleLines[g];
        ctx.beginPath();
        let prev = null;
        for (let i = 0; i < line.length; i++) {
          const p = line[i];
          const cosDLon = p.cosLon * cosCLon + p.sinLon * sinCLon;
          const z = sinCLat * p.sinLat + cosCLat * p.cosLat * cosDLon;
          const sinDLon = p.sinLon * cosCLon - p.cosLon * sinCLon;
          const curr = {
            x: cx + p.cosLat * sinDLon * radius,
            y: cy - (cosCLat * p.sinLat - sinCLat * p.cosLat * cosDLon) * radius,
            z,
          };
          if (prev) {
            if (prev.z >= 0 && curr.z >= 0) {
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(curr.x, curr.y);
            } else if ((prev.z >= 0) !== (curr.z >= 0)) {
              const t = prev.z / (prev.z - curr.z);
              const mx = prev.x + (curr.x - prev.x) * t;
              const my = prev.y + (curr.y - prev.y) * t;
              if (prev.z >= 0) {
                ctx.moveTo(prev.x, prev.y);
                ctx.lineTo(mx, my);
              } else {
                ctx.moveTo(mx, my);
                ctx.lineTo(curr.x, curr.y);
              }
            }
          }
          prev = curr;
        }
        ctx.stroke();
      }

      // 4. Crisp outer sphere rim
      ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // 5. Dense real-world land dots (back hemisphere faint + front hemisphere crisp with depth shading)
      for (let i = 0; i < landDots.length; i++) {
        const d = landDots[i];
        const cosDLon = d.cosLon * cosCLon + d.sinLon * sinCLon;
        const z = sinCLat * d.sinLat + cosCLat * d.cosLat * cosDLon;
        const sinDLon = d.sinLon * cosCLon - d.cosLon * sinCLon;
        const x = cx + d.cosLat * sinDLon * radius;
        const y = cy - (cosCLat * d.sinLat - sinCLat * d.cosLat * cosDLon) * radius;

        if (z <= 0.01) {
          // Very faint back-side landmass silhouette for 3D depth
          const backAlpha = (0.055 * (1 + z) * landFade).toFixed(3);
          ctx.fillStyle = `rgba(0, 150, 199, ${backAlpha})`;
          ctx.fillRect(x - 0.5, y - 0.5, 1.0, 1.0);
        } else {
          const alpha = (Math.min(1, Math.pow(z, 0.58) * 0.96) * landFade).toFixed(2);
          const dotSize = 1.2 + z * 1.05;
          ctx.fillStyle = `rgba(0, 150, 199, ${alpha})`;
          ctx.fillRect(x - dotSize / 2, y - dotSize / 2, dotSize, dotSize);
        }
      }

      // 6. Front-hemisphere 3D great-circle arcs + moving edge data packets
      drawArcPass(true);

      // 7. Edge Node Circular Icon Badges & Labels (sorted back-to-front by z)
      const drawBadgeGlyph = (icon, strokeColor) => {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.5;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        if (icon === "storage") {
          // 3-tier S3 storage cylinder
          ctx.beginPath();
          ctx.ellipse(0, -4.5, 5.5, 2.1, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-5.5, -4.5);
          ctx.lineTo(-5.5, 4.5);
          ctx.ellipse(0, 4.5, 5.5, 2.1, 0, Math.PI, 0, true);
          ctx.lineTo(5.5, -4.5);
          ctx.stroke();

          ctx.beginPath();
          ctx.ellipse(0, 0, 5.5, 2.0, 0, 0.15, Math.PI - 0.15);
          ctx.stroke();
        } else if (icon === "edge") {
          // Edge routing chevrons (< >)
          ctx.beginPath();
          ctx.moveTo(-2.5, -4.8);
          ctx.lineTo(-6.2, 0);
          ctx.lineTo(-2.5, 4.8);
          ctx.moveTo(2.5, -4.8);
          ctx.lineTo(6.2, 0);
          ctx.lineTo(2.5, 4.8);
          ctx.moveTo(0.8, -5.2);
          ctx.lineTo(-0.8, 5.2);
          ctx.stroke();
        } else if (icon === "shield") {
          // Security shield with plus
          ctx.beginPath();
          ctx.moveTo(0, -6.2);
          ctx.lineTo(5.4, -3.8);
          ctx.lineTo(5.4, 0.6);
          ctx.quadraticCurveTo(5.4, 4.6, 0, 6.6);
          ctx.quadraticCurveTo(-5.4, 4.6, -5.4, 0.6);
          ctx.lineTo(-5.4, -3.8);
          ctx.closePath();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(0, -2.2);
          ctx.lineTo(0, 2.4);
          ctx.moveTo(-2.3, 0.1);
          ctx.lineTo(2.3, 0.1);
          ctx.stroke();
        } else if (icon === "user") {
          // User silhouette
          ctx.beginPath();
          ctx.arc(0, -3.0, 2.7, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 6.2, 5.6, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
      };

      const visibleNodes = [];
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const cosDLon = n.cosLon * cosCLon + n.sinLon * sinCLon;
        const z = sinCLat * n.sinLat + cosCLat * n.cosLat * cosDLon;
        if (z <= 0.04) continue;

        const sinDLon = n.sinLon * cosCLon - n.cosLon * sinCLon;
        visibleNodes.push({
          n,
          z,
          x: cx + n.cosLat * sinDLon * radius,
          y: cy - (cosCLat * n.sinLat - sinCLat * n.cosLat * cosDLon) * radius,
        });
      }
      visibleNodes.sort((a, b) => a.z - b.z);

      const pulse = (time * 0.00055) % 1;
      for (let i = 0; i < visibleNodes.length; i++) {
        const { n, z, x, y } = visibleNodes[i];
        const edgeFade = Math.min(1, (z - 0.04) / 0.22);
        const scale = 0.82 + Math.min(1, z) * 0.2;
        const badgeR = 16;

        ctx.save();
        ctx.globalAlpha = edgeFade;
        ctx.translate(x, y);

        if (n.primary) {
          ctx.strokeStyle = `rgba(0, 180, 216, ${((1 - pulse) * 0.55).toFixed(2)})`;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(0, 0, badgeR * scale + pulse * 12, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.scale(scale, scale);

        if (n.variant === "solid") {
          ctx.fillStyle = "#0088cc";
          ctx.beginPath();
          ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "#0b0b0d";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          drawBadgeGlyph(n.icon, "#08141c");
        } else {
          ctx.fillStyle = "rgba(13, 16, 20, 0.92)";
          ctx.beginPath();
          ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "#0096c7";
          ctx.lineWidth = 1.4;
          ctx.stroke();

          drawBadgeGlyph(n.icon, "#48cae4");
        }

        ctx.restore();

        // Compact node code label below badge
        ctx.save();
        ctx.globalAlpha = edgeFade * 0.9;
        ctx.fillStyle = "rgba(244, 244, 245, 0.9)";
        ctx.font = "600 9.5px JetBrains Mono, monospace";
        ctx.textAlign = "center";
        ctx.fillText(n.name, x, y + badgeR * scale + 11);
        ctx.restore();
      }

      requestAnimationFrame(drawGlobe);
    };
    requestAnimationFrame(drawGlobe);
  }

  // 3. INTERACTIVE SDK TABS + AUTOPLAY + COPY
  const sdkData = {
    awscli: {
      filename: "terminal — aws-cli",
      title: "Backup server harian langsung dari terminal",
      desc: "Jalankan aws s3 sync atau cp lewat cron tanpa perlu memasang agen tambahan. Path-style SigV4 bekerja langsung dengan AWS CLI v2.",
      code: `# Konfigurasi profil Nexgo
aws configure --profile nexgo
aws configure set s3.addressing_style path --profile nexgo

# Upload backup database ke bucket Anda
aws s3 cp backup-prod.tar.gz s3://my-app-backups/ \\
  --endpoint-url ${S3_ENDPOINT} \\
  --profile nexgo`,
    },
    rclone: {
      filename: "rclone.conf",
      title: "Sinkronisasi arsip & NAS otomatis dengan rclone",
      desc: "Cocok untuk memindahkan folder besar dari VPS, server lokal, atau NAS ke Nexgo dengan verifikasi checksum otomatis.",
      code: `[nexgo]
type = s3
provider = Other
access_key_id = NXGO_ACCESS_KEY
secret_access_key = NXGO_SECRET_KEY
region = ap-southeast-1
endpoint = ${S3_ENDPOINT}

# Sync folder lokal ke bucket
rclone sync ./media nexgo:production-media -P`,
    },
    nodejs: {
      filename: "upload.ts — @aws-sdk/client-s3",
      title: "Integrasi instan untuk Node.js, Bun & Next.js",
      desc: "Gunakan @aws-sdk/client-s3 resmi untuk upload gambar, dokumen, hingga generate Presigned URL dengan kedaluwarsa khusus.",
      code: `import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  region: "ap-southeast-1",
  endpoint: "${S3_ENDPOINT}",
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.NEXGO_KEY!,
    secretAccessKey: process.env.NEXGO_SECRET!,
  },
});

await s3.send(new PutObjectCommand({
  Bucket: "app-media",
  Key: "videos/intro.mp4",
  Body: fileBuffer,
  ContentType: "video/mp4",
}));`,
    },
    laravel: {
      filename: "config/filesystems.php",
      title: "Offload storage Laravel tanpa ubah kode aplikasi",
      desc: "Cukup arahkan disk s3 bawaan Laravel ke endpoint Nexgo. Storage::disk('s3')->put() langsung bekerja tanpa package pihak ketiga.",
      code: `'nexgo' => [
    'driver' => 's3',
    'key' => env('NEXGO_ACCESS_KEY_ID'),
    'secret' => env('NEXGO_SECRET_ACCESS_KEY'),
    'region' => 'ap-southeast-1',
    'bucket' => env('NEXGO_BUCKET'),
    'endpoint' => '${S3_ENDPOINT}',
    'use_path_style_endpoint' => true,
],`,
    },
    python: {
      filename: "storage.py — boto3",
      title: "Pipeline data & AI dengan Python boto3",
      desc: "Simpan dataset, hasil render, atau file ekspor dari worker Python langsung ke bucket privat dengan latensi rendah.",
      code: `import boto3

s3 = boto3.client(
    "s3",
    endpoint_url="${S3_ENDPOINT}",
    region_name="ap-southeast-1",
    aws_access_key_id="NXGO_ACCESS_KEY",
    aws_secret_access_key="NXGO_SECRET_KEY",
)

s3.upload_file("report.pdf", "analytics-bucket", "2026/report.pdf")`,
    },
  };

  const sdkOrder = Object.keys(sdkData);
  const sdkTabs = document.querySelectorAll(".sdk-tab");
  const sdkFilename = document.getElementById("sdkFilename");
  const sdkCode = document.getElementById("sdkCode");
  const sdkTitle = document.getElementById("sdkTitle");
  const sdkDesc = document.getElementById("sdkDesc");
  const copyBtn = document.getElementById("copyCodeBtn");
  const toggleAutoplayBtn = document.getElementById("toggleAutoplay");

  let currentSdkIndex = 0;
  let autoplay = true;

  const renderSdk = (key) => {
    const item = sdkData[key];
    if (!item) return;
    currentSdkIndex = sdkOrder.indexOf(key);
    sdkFilename.textContent = item.filename;
    sdkCode.textContent = item.code;
    if (sdkCode.parentElement) {
      sdkCode.parentElement.scrollTop = 0;
      sdkCode.parentElement.scrollLeft = 0;
    }
    sdkTitle.textContent = item.title;
    sdkDesc.textContent = item.desc;
    sdkTabs.forEach((tab) => {
      const active = tab.dataset.sdk === key;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
  };

  sdkTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      renderSdk(tab.dataset.sdk);
    });
  });

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(sdkCode.textContent);
        copyBtn.textContent = "Tersalin ✓";
        setTimeout(() => {
          copyBtn.textContent = "Salin kode";
        }, 1600);
      } catch {
        copyBtn.textContent = "Gagal salin";
      }
    });
  }

  if (toggleAutoplayBtn) {
    toggleAutoplayBtn.addEventListener("click", () => {
      autoplay = !autoplay;
      toggleAutoplayBtn.textContent = autoplay ? "❚❚" : "▶";
    });
  }

  renderSdk("awscli");
  setInterval(() => {
    if (!autoplay) return;
    const nextKey = sdkOrder[(currentSdkIndex + 1) % sdkOrder.length];
    renderSdk(nextKey);
  }, 6000);

  // 4. WHY NEXGO ANIMATIONS: Chaotic dotted waveform + popping incident cards vs calm ticker
  const chaosWaveCanvas = document.getElementById("chaosWaveCanvas");
  if (chaosWaveCanvas) {
    const ctx = chaosWaveCanvas.getContext("2d");
    let w = 0;
    let h = 0;
    const resizeChaos = () => {
      const rect = chaosWaveCanvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      chaosWaveCanvas.width = Math.max(1, Math.floor(w * dpr));
      chaosWaveCanvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeChaos();
    window.addEventListener("resize", resizeChaos);

    const drawChaosWave = (t) => {
      ctx.clearRect(0, 0, w, h);
      const colGap = 6;
      const rowGap = 6;
      const midY = h * 0.54;
      const cols = Math.floor(w / colGap);

      for (let c = 0; c < cols; c++) {
        const x = c * colGap + 3;
        const normX = c / Math.max(1, cols);
        // Chaotic multi-frequency spike envelope
        const env =
          Math.sin(normX * Math.PI) *
          (0.35 +
            0.35 * Math.abs(Math.sin(c * 0.19 + t * 0.0022)) +
            0.3 * Math.abs(Math.cos(c * 0.43 - t * 0.0036)) +
            0.25 * Math.pow(Math.abs(Math.sin(c * 0.11 + t * 0.0014)), 4));

        const maxDots = Math.max(2, Math.floor(env * 24));
        for (let r = -maxDots; r <= maxDots; r++) {
          const y = midY + r * rowGap;
          if (y < 40 || y > h - 18) continue;
          const distRatio = Math.abs(r) / Math.max(1, maxDots);
          const alpha = (1 - distRatio * 0.78) * 0.58;
          ctx.fillStyle =
            distRatio < 0.35
              ? `rgba(0, 180, 216, ${alpha.toFixed(2)})`
              : `rgba(0, 119, 182, ${(alpha * 0.8).toFixed(2)})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }

      requestAnimationFrame(drawChaosWave);
    };
    requestAnimationFrame(drawChaosWave);
  }

  const chaosStream = document.getElementById("chaosStream");
  if (chaosStream) {
    const streamItems = [
      {
        sev: "P0",
        sevCls: "",
        time: "baru saja",
        title: "High Latency (P0)",
        desc: "Origin bucket timeout saat lonjakan trafik video 206 Range.",
        xPct: 50,
        speed: 34,
        layer: "front",
        startY: 0.72,
      },
      {
        sev: "BILLING",
        sevCls: "is-warn",
        time: "18 dtk lalu",
        title: "Tagihan egress +340%",
        desc: "Biaya bandwidth cloud melonjak gara-gara aset landing page viral.",
        xPct: 6,
        speed: 26,
        layer: "mid",
        startY: 0.22,
      },
      {
        sev: "DEVOPS",
        sevCls: "is-chat",
        time: "1 mnt lalu",
        title: "Backup dini hari gagal",
        desc: "“Disk VPS produksi 98% penuh, dump PostgreSQL berhenti di tengah.”",
        xPct: 12,
        speed: 31,
        layer: "front",
        startY: 0.52,
      },
      {
        sev: "OVERAGE",
        sevCls: "",
        time: "2 mnt lalu",
        title: "4,2 jt API Request",
        desc: "Kena biaya tambahan PUT/GET dari cron sync & generator thumbnail.",
        xPct: 46,
        speed: 22,
        layer: "back",
        startY: 0.08,
      },
      {
        sev: "ERR 500",
        sevCls: "",
        time: "3 mnt lalu",
        title: "Range 206 gagal seek",
        desc: "Player HTML5 macet karena reverse proxy tidak meneruskan header Range.",
        xPct: 8,
        speed: 24,
        layer: "back",
        startY: 0.88,
      },
      {
        sev: "SLACK",
        sevCls: "is-chat",
        time: "4 mnt lalu",
        title: "Migrasi bucket macet",
        desc: "“Kenapa URL gambar lama patah semua setelah ganti region S3?”",
        xPct: 42,
        speed: 29,
        layer: "mid",
        startY: 0.36,
      },
      {
        isCounter: true,
        xPct: 24,
        speed: 27,
        layer: "front",
        startY: 0.96,
      },
    ];

    let incidentNum = 2931;
    let counterEl = null;

    const floatNodes = streamItems.map((item) => {
      const el = document.createElement("div");
      el.className = item.isCounter ? "chaos-float-card is-counter" : "chaos-float-card";
      el.dataset.layer = item.layer;

      if (item.isCounter) {
        el.innerHTML = `
          <span class="cc-bell" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
            </svg>
          </span>
          <span class="mono"><strong class="cc-num">${incidentNum.toLocaleString("id-ID")}</strong> Insiden terbuka</span>
        `;
        counterEl = el.querySelector(".cc-num");
      } else {
        el.innerHTML = `
          <div class="cc-meta">
            <span class="cc-sev ${item.sevCls}">${item.sev}</span>
            <span class="cc-time mono">${item.time}</span>
          </div>
          <strong>${item.title}</strong>
          <p>${item.desc}</p>
        `;
      }

      chaosStream.appendChild(el);
      return {
        el,
        xPct: item.xPct,
        speed: item.speed,
        y: 0,
        initialized: false,
        startY: item.startY,
      };
    });

    setInterval(() => {
      if (!counterEl) return;
      incidentNum += Math.floor(1 + Math.random() * 5);
      counterEl.textContent = incidentNum.toLocaleString("id-ID");
    }, 1800);

    let lastTs = performance.now();
    const animateStream = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const stageW = chaosStream.clientWidth || 420;
      const stageH = chaosStream.clientHeight || 520;
      const loopHeight = stageH + 170;

      for (let i = 0; i < floatNodes.length; i++) {
        const node = floatNodes[i];
        const cardW = node.el.offsetWidth || 220;
        const cardH = node.el.offsetHeight || 90;

        if (!node.initialized) {
          node.y = node.startY * loopHeight - 40;
          node.initialized = true;
        } else {
          node.y -= node.speed * dt;
          if (node.y < -cardH - 24) {
            node.y = stageH + 24 + (i % 3) * 28;
          }
        }

        const maxLeft = Math.max(8, stageW - cardW - 10);
        const x = Math.min(maxLeft, Math.max(8, (node.xPct / 100) * stageW));
        node.el.style.transform = `translate3d(${x.toFixed(1)}px, ${node.y.toFixed(1)}px, 0)`;
      }

      requestAnimationFrame(animateStream);
    };
    requestAnimationFrame(animateStream);
  }

  const calmMessages = [
    "142 GB tersimpan · Rp0 biaya egress",
    "Bucket production-media aktif dalam 2 detik",
    "Video streaming 206 Partial Content aktif",
    "Backup pg-prod.tar.gz terverifikasi · SigV4",
  ];
  const calmText = document.getElementById("calmText");
  let calmIdx = 0;

  if (calmText) {
    setInterval(() => {
      calmText.classList.add("roll-out");
      setTimeout(() => {
        calmIdx = (calmIdx + 1) % calmMessages.length;
        calmText.textContent = calmMessages[calmIdx];
        calmText.classList.remove("roll-out");
        calmText.classList.add("roll-in");
        void calmText.offsetWidth;
        calmText.classList.remove("roll-in");
      }, 320);
    }, 3400);
  }

  // 5. PRICING MODE TOGGLE & INTERACTIVE CALCULATOR
  const modeInfo = {
    fixed: {
      title: "Kapasitas Tetap vs. Download Gratis",
      desc: "Anda hanya membayar kuota kapasitas yang dipilih. Transfer download gratis hingga 100% kapasitas paket setiap bulan, dan API request tidak ditagih.",
      paidWidth: "56%",
      paidLabel: "Kapasitas Bayar · Rp300/GB",
      freeLabel: "Egress & API · Rp0",
    },
    egress: {
      title: "Egress Gratis 1:1 dalam Batas Wajar",
      desc: "Cocok untuk media website, aset aplikasi, dan streaming video. Selama total unduhan bulanan tidak melebihi kapasitas paket, biaya egress tetap Rp0.",
      paidWidth: "44%",
      paidLabel: "Storage Tersimpan",
      freeLabel: "Download Gratis hingga 100% Kuota",
    },
    softlimit: {
      title: "Batas Lunak 110% Tanpa Ganggu Pembacaan",
      desc: "Peringatan dikirim saat pemakaian mencapai 80% dan 100%. Di atas 110%, upload baru dijeda sementara tetapi file lama tetap bisa dibaca dan dihapus.",
      paidWidth: "74%",
      paidLabel: "Zona Aktif (0–100%)",
      freeLabel: "Buffer 110%",
    },
  };

  const modePills = document.querySelectorAll(".mode-pill");
  const modeTitle = document.getElementById("modeTitle");
  const modeDesc = document.getElementById("modeDesc");
  const hatchedPaid = document.getElementById("hatchedPaid");
  const hatchedFree = document.getElementById("hatchedFree");
  const hatchedPaidLabel = hatchedPaid?.querySelector(".hatched-label");
  const hatchedFreeLabel = hatchedFree?.querySelector(".hatched-label");
  let modeSwapTimer = null;

  modePills.forEach((pill) => {
    pill.addEventListener("click", () => {
      if (pill.classList.contains("active")) return;
      const m = modeInfo[pill.dataset.mode];
      if (!m) return;

      modePills.forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      modeTitle.textContent = m.title;
      modeDesc.textContent = m.desc;

      // Mulai animasi lebar bar segera
      hatchedPaid.style.width = m.paidWidth;

      // Fade-out teks dulu agar tidak terhimpit/wrap saat bar masih bergeser
      if (modeSwapTimer) clearTimeout(modeSwapTimer);
      hatchedPaidLabel?.classList.add("is-swapping");
      hatchedFreeLabel?.classList.add("is-swapping");

      modeSwapTimer = setTimeout(() => {
        if (hatchedPaidLabel) hatchedPaidLabel.textContent = m.paidLabel;
        else hatchedPaid.textContent = m.paidLabel;

        if (hatchedFreeLabel) hatchedFreeLabel.textContent = m.freeLabel;
        else hatchedFree.textContent = m.freeLabel;

        requestAnimationFrame(() => {
          hatchedPaidLabel?.classList.remove("is-swapping");
          hatchedFreeLabel?.classList.remove("is-swapping");
        });
      }, 190);
    });
  });

  const slider = document.getElementById("capacitySlider");
  const capacityDisplay = document.getElementById("capacityDisplay");
  const priceAmount = document.getElementById("priceAmount");
  const priceNote = document.getElementById("priceNote");
  const trackMid = document.getElementById("trackMid");
  const orderBtn = document.getElementById("orderBtn");
  const periodBtns = document.querySelectorAll(".period-btn");

  const PRICE_PER_GB = 300;
  let selectedMonths = 1;

  const formatIDR = (val) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val);

  const formatCapacity = (gb) =>
    gb >= 1000 ? `${(gb / 1000).toFixed(gb % 1000 === 0 ? 0 : 1)} TB` : `${gb} GB`;

  const updateCalculator = () => {
    const gb = Number(slider.value);
    const total = gb * PRICE_PER_GB * selectedMonths;
    const capText = formatCapacity(gb);
    const periodLabel =
      selectedMonths === 1
        ? "/ bulan"
        : selectedMonths === 12
          ? "/ tahun"
          : `/ ${selectedMonths} bulan`;

    capacityDisplay.textContent = capText;
    priceAmount.textContent = `${formatIDR(total)} `;
    const span = document.createElement("span");
    span.style.fontSize = "0.95rem";
    span.style.fontWeight = "500";
    span.style.color = "var(--text-muted)";
    span.textContent = periodLabel;
    priceAmount.appendChild(span);

    priceNote.textContent = `${capText} × Rp300/GB · Egress gratis hingga ${capText}/bulan`;
    if (trackMid) trackMid.textContent = `Paket: ${capText}`;
    if (orderBtn) orderBtn.textContent = `Pesan kapasitas ${capText} →`;
  };

  if (slider) {
    slider.addEventListener("input", updateCalculator);
    periodBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        periodBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        selectedMonths = Number(btn.dataset.months);
        updateCalculator();
      });
    });
    updateCalculator();
  }

  const freeBtn = document.getElementById("freeBtn");
  if (freeBtn) {
    freeBtn.addEventListener("click", () => {
      window.location.assign("/register?plan=free");
    });
  }

  if (orderBtn && slider) {
    orderBtn.addEventListener("click", () => {
      const gb = Number(slider.value) || 100;
      const params = new URLSearchParams({
        gb: String(gb),
        months: String(selectedMonths),
      });
      window.location.assign(`/console/billing?${params.toString()}`);
    });
  }

  // 5A. SESSION-AWARE NAVBAR CTA (switches to Console if already signed in)
  fetch("/api/auth/session", { credentials: "include" })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data?.authenticated) return;
      const navLogin = document.getElementById("navLoginLink");
      const navCta = document.getElementById("navCtaBtn");
      const mobileLogin = document.getElementById("mobileLoginBtn");
      const mobileCta = document.getElementById("mobileCtaBtn");
      if (navLogin) navLogin.style.display = "none";
      if (navCta) {
        navCta.textContent = "Buka Console";
        navCta.setAttribute("href", "/console");
      }
      if (mobileLogin) mobileLogin.style.display = "none";
      if (mobileCta) {
        mobileCta.textContent = "Buka Console";
        mobileCta.setAttribute("href", "/console");
      }
    })
    .catch(() => {
      // Control Plane may not be running in standalone landing-page preview
    });

  // 5B. LIVE WORKFLOW SYNC FEED (Queued -> Uploading -> Stored with smooth top-in slide)
  const syncFeed = document.getElementById("syncFeed");
  if (syncFeed) {
    const workflowJobs = [
      { name: "backup/pg-prod-04.tar.gz", meta: "482 MB · ap-southeast-1", doneLabel: "Stored" },
      { name: "media/episode-12.mp4", meta: "206 Partial · 14ms", doneLabel: "Streaming" },
      { name: "assets/hero-banner.webp", meta: "184 KB · Edge Cache", doneLabel: "Synced" },
      { name: "archives/invoice-2026.zip", meta: "12.4 MB · Private", doneLabel: "Stored" },
      { name: "builds/web-v2.4.1.tar.gz", meta: "64 MB · SigV4", doneLabel: "Synced" },
      { name: "videos/trailer-4k.m3u8", meta: "HLS · 18ms Edge", doneLabel: "Streaming" },
      { name: "exports/users-daily.parquet", meta: "96 MB · ap-southeast-1", doneLabel: "Stored" },
    ];

    const iconSvg = `
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
        <polyline points="17 8 12 3 7 8"></polyline>
        <line x1="12" y1="3" x2="12" y2="15"></line>
      </svg>
    `;

    const setRowState = (el, state, doneLabel) => {
      const statusEl = el.querySelector(".feed-status");
      el.classList.remove("state-queued", "state-uploading", "state-done");
      el.classList.add(`state-${state}`);
      if (!statusEl) return;

      statusEl.className = `feed-status is-${state}`;
      if (state === "queued") {
        statusEl.innerHTML = `<span class="queued-dot"></span><span>Queued</span>`;
      } else if (state === "uploading") {
        statusEl.innerHTML = `<span class="spinner"></span><span>Uploading</span>`;
      } else {
        statusEl.innerHTML = `<span>✓</span><span>${doneLabel}</span>`;
      }
    };

    const createFeedRow = (job, slot, state) => {
      const el = document.createElement("div");
      el.className = "feed-item";
      el.dataset.slot = String(slot);
      el.innerHTML = `
        <span class="feed-icon" aria-hidden="true">${iconSvg}</span>
        <span class="feed-name mono">${job.name}</span>
        <span class="feed-meta mono">${job.meta}</span>
        <span class="feed-status"></span>
        <span class="feed-progress" aria-hidden="true"></span>
      `;
      setRowState(el, state, job.doneLabel);
      return el;
    };

    let activeRows = [];
    let jobCursor = 0;

    // Seed initial 4 rows
    for (let s = 0; s < 4; s++) {
      const job = workflowJobs[jobCursor % workflowJobs.length];
      jobCursor++;
      const row = createFeedRow(job, s, s === 0 ? "uploading" : "done");
      syncFeed.appendChild(row);
      activeRows.push({ el: row, job });
    }

    // Complete initial active row, then start continuous cycle
    setTimeout(() => {
      if (activeRows[0]) {
        setRowState(activeRows[0].el, "done", activeRows[0].job.doneLabel);
      }
    }, 1100);

    const pushNextJob = () => {
      const job = workflowJobs[jobCursor % workflowJobs.length];
      jobCursor++;

      // Shift existing rows down smoothly by 1 slot
      activeRows.forEach((item, idx) => {
        const nextSlot = idx + 1;
        item.el.dataset.slot = String(nextSlot);
        if (nextSlot >= 4) {
          setTimeout(() => item.el.remove(), 600);
        }
      });
      activeRows = activeRows.slice(0, 3);

      // Insert new row above slot 0 and slide into slot 0
      const newRow = createFeedRow(job, 0, "queued");
      newRow.classList.add("is-entering");
      newRow.removeAttribute("data-slot");
      syncFeed.prepend(newRow);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          newRow.classList.remove("is-entering");
          newRow.dataset.slot = "0";
        });
      });

      const entry = { el: newRow, job };
      activeRows.unshift(entry);

      // Lifecycle: Queued (0.75s) -> Uploading (1.45s) -> Done
      setTimeout(() => {
        setRowState(newRow, "uploading", job.doneLabel);
      }, 750);

      setTimeout(() => {
        setRowState(newRow, "done", job.doneLabel);
      }, 2200);
    };

    setTimeout(() => {
      pushNextJob();
      setInterval(pushNextJob, 3200);
    }, 1900);
  }

  // 6. LIVE TERMINAL TYPING DEMO
  const terminalEl = document.getElementById("liveTerminal");
  if (terminalEl) {
    const lines = [
      { prompt: "$ ", text: `aws s3 mb s3://media-prod --endpoint-url ${S3_ENDPOINT}`, cls: "" },
      { prompt: "", text: "make_bucket: media-prod  (ap-southeast-1 · 18ms)", cls: "term-ok" },
      { prompt: "$ ", text: "aws s3 cp ./episode-01.mp4 s3://media-prod/videos/ --content-type video/mp4", cls: "" },
      { prompt: "", text: "upload: ./episode-01.mp4 → s3://media-prod/videos/episode-01.mp4 [420 MiB]", cls: "term-dim" },
      { prompt: "$ ", text: `curl -I -H 'Range: bytes=0-1048575' ${S3_ENDPOINT}/media-prod/videos/episode-01.mp4`, cls: "" },
      { prompt: "", text: "HTTP/2 206 Partial Content · Accept-Ranges: bytes · Egress: Rp0", cls: "term-ok" },
    ];

    let lineIdx = 0;
    const renderTerminalStep = () => {
      if (lineIdx === 0) terminalEl.innerHTML = "";
      const current = lines[lineIdx];
      const div = document.createElement("div");
      if (current.prompt) {
        const p = document.createElement("span");
        p.className = "term-prompt";
        p.textContent = current.prompt;
        div.appendChild(p);
      }
      const txt = document.createElement("span");
      if (current.cls) txt.className = current.cls;
      txt.textContent = current.text;
      div.appendChild(txt);

      const oldCursor = terminalEl.querySelector(".cursor-blink");
      if (oldCursor) oldCursor.remove();
      const cursor = document.createElement("span");
      cursor.className = "cursor-blink";
      div.appendChild(cursor);

      terminalEl.appendChild(div);
      terminalEl.scrollTop = terminalEl.scrollHeight;
      lineIdx = (lineIdx + 1) % lines.length;
      setTimeout(renderTerminalStep, lineIdx === 0 ? 3200 : 1200);
    };
    renderTerminalStep();
  }

  // 7. SCROLL REVEAL ANIMATION
  const revealEls = document.querySelectorAll("[data-reveal]");
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("revealed");
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12 },
  );
  revealEls.forEach((el) => observer.observe(el));
})();
