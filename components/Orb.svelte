<script lang="ts">
  /** The stage the geometry is tuned on; --orb-k scales it to `size`. */
  const STAGE = 28;
  const SIZE = 20;

  export type LatticeVariant = "S1" | "S2" | "S3" | "S4" | "S5";
  export type LensVariant = "B1" | "B2" | "B3" | "B4" | "B5";
  export type RingVariant = "C1" | "C2" | "C3" | "C4" | "C5";
  export type HelixVariant = "G1" | "G2" | "G3" | "G4" | "G5";
  export type MorphVariant = "M1" | "M2" | "M3" | "M4" | "M5";
  export type OrbVariant = LatticeVariant | LensVariant | RingVariant | HelixVariant | MorphVariant;

  export const LATTICE_VARIANTS: LatticeVariant[] = ["S1", "S2", "S3", "S4", "S5"];
  export const LENS_VARIANTS: LensVariant[] = ["B1", "B2", "B3", "B4", "B5"];
  export const RING_VARIANTS: RingVariant[] = ["C1", "C2", "C3", "C4", "C5"];
  export const HELIX_VARIANTS: HelixVariant[] = ["G1", "G2", "G3", "G4", "G5"];
  export const MORPH_VARIANTS: MorphVariant[] = ["M1", "M2", "M3", "M4", "M5"];

  export const ORB_TASKS: Record<OrbVariant, string> = {
    S1: "Thinking",
    S2: "Processing",
    S3: "Working",
    S4: "Searching",
    S5: "Finalizing",
    B1: "Thinking",
    B2: "Searching",
    B3: "Generating",
    B4: "Solving",
    B5: "Routing",
    C1: "Loading",
    C2: "Listening",
    C3: "Streaming",
    C4: "Analyzing",
    C5: "Compiling",
    G1: "Processing",
    G2: "Sequencing",
    G3: "Uploading",
    G4: "Syncing",
    G5: "Idling",
    M1: "Shaping",
    M2: "Expanding",
    M3: "Unfolding",
    M4: "Transforming",
    M5: "Dispersing",
  };

  export let variant: OrbVariant = "G2";
  export let size = SIZE;
  export let label: string | undefined = undefined;
  export let pill = true;

  function isLattice(v: OrbVariant): v is LatticeVariant {
    return (LATTICE_VARIANTS as OrbVariant[]).includes(v);
  }
  function isLens(v: OrbVariant): v is LensVariant {
    return (LENS_VARIANTS as OrbVariant[]).includes(v);
  }
  function isRing(v: OrbVariant): v is RingVariant {
    return (RING_VARIANTS as OrbVariant[]).includes(v);
  }
  function isHelix(v: OrbVariant): v is HelixVariant {
    return (HELIX_VARIANTS as OrbVariant[]).includes(v);
  }
  function isMorph(v: OrbVariant): v is MorphVariant {
    return (MORPH_VARIANTS as OrbVariant[]).includes(v);
  }

  // --- Lattice Geometry ---
  const N = 3;
  const PITCH = 6;
  const MID = (N - 1) / 2;
  const RING: [number, number][] = [
    [0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]
  ];
  const RING_INDEX = new Map(RING.map(([x, y], i) => [x + "," + y, i]));

  function cellDelay(v: LatticeVariant, x: number, y: number): number {
    const dx = x - MID;
    const dy = y - MID;
    switch (v) {
      case "S1": return Math.hypot(dx, dy) * 700 - (dx === 0 && dy === 0 ? 180 : 0);
      case "S2": return ((x + y) / (2 * (N - 1))) * 1500;
      case "S3": {
        const i = RING_INDEX.get(x + "," + y);
        if (i === undefined) return 0;
        return -(((RING.length - i) % RING.length) / RING.length) * 1700;
      }
      case "S4": return (x / (N - 1)) * 1100;
      case "S5": {
        const i = RING_INDEX.get(x + "," + y);
        if (i === undefined) return 0;
        const scrambled = (i * 3) % RING.length;
        return -(scrambled / RING.length) * 1700;
      }
    }
  }

  function latticeCells(v: LatticeVariant) {
    const cells = [];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        cells.push({
          key: x + "," + y,
          left: x * PITCH,
          top: y * PITCH,
          delay: cellDelay(v, x, y),
          mid: x === MID && y === MID,
        });
      }
    }
    return cells;
  }

  // --- Ring Geometry ---
  const RING_N = 8;
  const RING_R = 7;
  function ringDots(v: RingVariant) {
    const dots = [];
    const dur = 1800;
    for (let i = 0; i < RING_N; i++) {
      const angle = (i / RING_N) * Math.PI * 2 - Math.PI / 2;
      dots.push({
        key: i,
        x: Math.cos(angle) * RING_R,
        y: Math.sin(angle) * RING_R,
        delay: -(i / RING_N) * dur,
      });
    }
    return dots;
  }

  // --- Globe Geometry ---
  const GLOBE_RINGS = [
    { lat: 52, count: 6 },
    { lat: 26, count: 8 },
    { lat: 0, count: 10 },
    { lat: -26, count: 8 },
    { lat: -52, count: 6 },
  ];
  const GLOBE_R = 8.5;

  function globeDotsList(v: HelixVariant) {
    const dots = [];
    let idx = 0;
    for (let rIdx = 0; rIdx < GLOBE_RINGS.length; rIdx++) {
      const r = GLOBE_RINGS[rIdx];
      const latRad = (r.lat * Math.PI) / 180;
      const y0 = Math.sin(latRad) * GLOBE_R;
      const ringR = Math.cos(latRad) * GLOBE_R;
      for (let j = 0; j < r.count; j++) {
        const lon = (j / r.count) * Math.PI * 2;
        dots.push({
          key: idx++,
          x: Math.cos(lon) * ringR,
          y: y0,
          z: Math.sin(lon) * ringR,
          ring: rIdx,
          phase: j / r.count
        });
      }
    }
    return dots;
  }

  $: text = label ?? ORB_TASKS[variant] + "…";
</script>

<span class="root" data-pill={pill ? "" : undefined}>
  <span
    class="glyph"
    role={pill ? undefined : "img"}
    aria-label={pill ? undefined : text}
    style="width:{size}px; height:{size}px; --orb-k:{size / STAGE};"
  >
    {#if isLattice(variant)}
      <span class="lattice" data-variant={variant}>
        {#each latticeCells(variant) as c (c.key)}
          <span
            class="cell"
            style="left:{c.left}px; top:{c.top}px; animation-delay:{c.delay}ms;"
          ></span>
        {/each}
      </span>
    {:else if isHelix(variant)}
      <span class="globe" data-variant={variant}>
        {#each globeDotsList(variant) as g (g.key)}
          <span
            class="globe-dot"
            style="--gx:{g.x.toFixed(2)}px; --gy:{g.y.toFixed(2)}px; --gz:{g.z.toFixed(2)}px; --phase:{g.phase};"
          ></span>
        {/each}
      </span>
    {:else if isRing(variant)}
      <span class="ring" data-variant={variant}>
        {#each ringDots(variant) as r (r.key)}
          <span
            class="ring-dot"
            style="left:calc(14px + {r.x}px); top:calc(14px + {r.y}px); animation-delay:{r.delay}ms;"
          ></span>
        {/each}
      </span>
    {:else if isLens(variant)}
      <span class="lens" data-variant={variant}>
        <span class="lens-core"></span>
        <span class="lens-ring"></span>
      </span>
    {:else if isMorph(variant)}
      <span class="morph" data-variant={variant}>
        {#each Array(8) as _, i}
          <span class="morph-dot" style="--i:{i};"></span>
        {/each}
      </span>
    {/if}
  </span>
  {#if pill}<span class="pill-label">{text}</span>{/if}
</span>

<style>
.root {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #1a1a1a;
}

.root[data-pill] {
  height: 32px;
  padding: 0 14px 0 8px;
  border-radius: 999px;
  background: #ffffff;
  box-shadow:
    0 0 0 0.5px rgba(0, 0, 0, 0.08),
    0 1px 2px rgba(0, 0, 0, 0.05),
    0 2px 4px rgba(0, 0, 0, 0.02);
}

.pill-label {
  font-family: "Inter", system-ui, sans-serif;
  font-size: 12.5px;
  font-weight: 500;
  color: #1a1a1a;
  white-space: nowrap;
}

.glyph {
  position: relative;
  display: block;
  flex: none;
  width: 20px;
  height: 20px;
  overflow: hidden;
  contain: strict;
}

@media (prefers-color-scheme: dark) {
  .root { color: #f5f5f5; }
  .root[data-pill] {
    background: #1a1a1a;
    box-shadow:
      0 0 0 0.5px rgba(255, 255, 255, 0.12),
      0 1px 2px rgba(0, 0, 0, 0.4),
      0 2px 4px rgba(0, 0, 0, 0.3);
  }
  .pill-label { color: #f5f5f5; }
}

/* Lattice */
.lattice {
  position: absolute;
  left: 0;
  top: 0;
  width: 28px;
  height: 28px;
  transform: scale(var(--orb-k, 1)) translate(6.5px, 6.5px);
  --orb-rest: 0.2;
}

.cell {
  position: absolute;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: currentColor;
  opacity: var(--orb-rest);
  animation: orb-wave 1.6s ease-in-out infinite both;
}

@keyframes orb-wave {
  0%, 100% { opacity: 0.2; transform: scale(1); }
  35% { opacity: 1; transform: scale(1.25); }
}

/* Globe / Helix */
.globe {
  position: absolute;
  left: 0;
  top: 0;
  width: 28px;
  height: 28px;
  transform: scale(var(--orb-k, 1));
}

.globe-dot {
  position: absolute;
  left: calc(14px + var(--gx));
  top: calc(14px - var(--gy));
  width: 2.2px;
  height: 2.2px;
  border-radius: 50%;
  background: currentColor;
  animation: globe-spin 3.2s linear infinite;
  animation-delay: calc(var(--phase) * -3.2s);
}

@keyframes globe-spin {
  0% { transform: scale(1); opacity: 0.9; }
  50% { transform: scale(0.6); opacity: 0.15; }
  100% { transform: scale(1); opacity: 0.9; }
}

/* Ring */
.ring {
  position: absolute;
  left: 0;
  top: 0;
  width: 28px;
  height: 28px;
  transform: scale(var(--orb-k, 1));
}

.ring-dot {
  position: absolute;
  width: 2.5px;
  height: 2.5px;
  border-radius: 50%;
  background: currentColor;
  animation: ring-pulse 1.8s ease-in-out infinite both;
}

@keyframes ring-pulse {
  0%, 100% { opacity: 0.2; transform: scale(0.85); }
  50% { opacity: 1; transform: scale(1.3); }
}

/* Lens */
.lens {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: scale(var(--orb-k, 1));
}
.lens-core {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  animation: lens-breathe 2s ease-in-out infinite;
}
.lens-ring {
  position: absolute;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1.5px solid currentColor;
  opacity: 0.3;
  animation: lens-orbit 3s linear infinite;
}
@keyframes lens-breathe {
  0%, 100% { transform: scale(0.9); opacity: 0.7; }
  50% { transform: scale(1.2); opacity: 1; }
}
@keyframes lens-orbit {
  0% { transform: rotate(0deg) scale(0.9); }
  50% { transform: rotate(180deg) scale(1.1); }
  100% { transform: rotate(360deg) scale(0.9); }
}

/* Morph */
.morph {
  position: absolute;
  left: 0;
  top: 0;
  width: 28px;
  height: 28px;
  transform: scale(var(--orb-k, 1));
}
.morph-dot {
  position: absolute;
  left: 14px;
  top: 14px;
  width: 2.4px;
  height: 2.4px;
  border-radius: 50%;
  background: currentColor;
  animation: morph-orbit 2.8s ease-in-out infinite;
  animation-delay: calc(var(--i) * -0.35s);
}
@keyframes morph-orbit {
  0% { transform: rotate(0deg) translate(7px) rotate(0deg); }
  50% { transform: rotate(180deg) translate(3px) rotate(-180deg); }
  100% { transform: rotate(360deg) translate(7px) rotate(-360deg); }
}
</style>
