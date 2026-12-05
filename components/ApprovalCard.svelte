<script>
  import { createEventDispatcher, onDestroy, tick } from "svelte";

  export let variant = "questions";
  export let questions = [
    { id: "q1", prompt: "Which auth approach should we use?", options: ["Session cookies", "JWT bearer", "OAuth only"] },
    { id: "q2", prompt: "Where should secrets live?", options: [".env.local", "Vault / secrets manager", "CI only"] },
    { id: "q3", prompt: "Ship behind a feature flag?", options: ["Yes - gradual rollout", "No - full release"] },
  ];
  export let command = "pnpm db:migrate && pnpm build";
  export let cwd = "~/aicss";
  export let plan = [
    { id: "p1", title: "Add migration for sessions table", detail: "Create + apply SQL, keep rollback script" },
    { id: "p2", title: "Wire auth middleware", detail: "Protect /account and /api/checkout" },
    { id: "p3", title: "Update login flow + tests", detail: "Magic-link path and happy-path e2e" },
    { id: "p4", title: "Add account settings page", detail: "Profile, sessions, and danger zone" },
    { id: "p5", title: "Tighten CSRF + rate limits", detail: "Protect auth and checkout endpoints" },
    { id: "p6", title: "Write rollout notes", detail: "Changelog + support snippet" },
  ];
  export let planTitle = undefined;
  export let planSummary = undefined;
  export let planPreviewCount = 3;
  export let title = undefined;
  export let approveLabel = undefined;
  export let rejectLabel = undefined;
  export let className = "";

  const dispatch = createEventDispatcher();
  const AUTO_APPROVE_SECS = 30;
  const ADVANCE_MS = 320;
  const ROLL_MS = 400;
  const dashArray = "0.022 0.06133333333333333";

  let answers = {};
  let otherSelected = {};
  let customDraft = {};
  let step = 0;
  let planExpanded = false;
  let autoSecs = AUTO_APPROVE_SECS;
  let autoUI = "active";
  let qViewportH = undefined;
  let qTrackY = 0;
  let qAnimate = false;
  let questionEls = [];
  let customEls = {};
  let qMeasured = false;
  let advanceTimer;
  let autoFadeTimer;
  let autoInterval;
  let autoFired = false;

  let oldVal = "1 / 3";
  let newVal = "1 / 3";
  let rolling = false;
  let shifted = false;
  let rollDir = "up";
  let rollTimer;

  let autoOld = "30";
  let autoNew = "30";
  let autoRolling = false;
  let autoShifted = false;
  let autoDir = "down";
  let autoRollTimer;

  $: safeStep = Math.min(step, Math.max(questions.length - 1, 0));
  $: stepLabel = `${safeStep + 1} / ${questions.length}`;
  $: stepChars = rolling ? newVal : oldVal;
  $: autoChars = autoRolling ? autoNew : autoOld;
  $: allAnswered =
    questions.length > 0 &&
    questions.every((q) => Boolean(String(answers[q.id] ?? "").trim()));
  $: canContinue = variant !== "questions" || allAnswered;
  $: previewCount = Math.max(0, planPreviewCount);
  $: planPreview = plan.slice(0, previewCount);
  $: planRest = plan.slice(previewCount);
  $: hasPlanMore = planRest.length > 0;
  $: showPlanRest = planExpanded || !hasPlanMore;
  $: resolvedPlanTitle = planTitle ?? "Session auth migration";
  $: resolvedPlanSummary =
    planSummary ??
    "Ship cookie-based sessions with middleware and tests.\nIncludes a safe rollout path for production.";
  $: resolvedTitle =
    title ??
    (variant === "questions"
      ? "Questions"
      : variant === "command"
        ? "Run this command?"
        : "Plan Overview");
  $: resolvedApprove =
    approveLabel ??
    (variant === "questions" ? "Continue" : variant === "command" ? "Run" : "Approve");
  $: resolvedReject = rejectLabel ?? (variant === "plan" ? "View Plan" : "Skip");

  $: stepLabel, triggerRoll(stepLabel);
  $: autoSecs, triggerAutoRoll(String(autoSecs));
  $: variant, safeStep, questions, answers, syncSlide();
  $: variant, autoUI, setupAuto();

  function triggerRoll(label) {
    if (oldVal === label && !rolling) return;
    if (newVal === label && rolling) return;
    const from = rolling ? newVal : oldVal;
    if (from === label) return;
    const fromN = parseInt(from, 10);
    const toN = parseInt(label, 10);
    rollDir =
      Number.isFinite(fromN) && Number.isFinite(toN) && toN < fromN ? "down" : "up";
    oldVal = from;
    newVal = label;
    rolling = true;
    shifted = false;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        shifted = true;
      });
    });
    clearTimeout(rollTimer);
    rollTimer = setTimeout(() => {
      rolling = false;
      oldVal = label;
      shifted = false;
    }, ROLL_MS);
  }

  function triggerAutoRoll(label) {
    const from = autoRolling ? autoNew : autoOld;
    if (from === label) return;
    const fromN = parseInt(from, 10);
    const toN = parseInt(label, 10);
    autoDir =
      Number.isFinite(fromN) && Number.isFinite(toN) && toN < fromN ? "down" : "up";
    autoOld = from;
    autoNew = label;
    autoRolling = true;
    autoShifted = false;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        autoShifted = true;
      });
    });
    clearTimeout(autoRollTimer);
    autoRollTimer = setTimeout(() => {
      autoRolling = false;
      autoOld = label;
      autoShifted = false;
    }, ROLL_MS);
  }

  async function syncSlide() {
    if (variant !== "questions") {
      qMeasured = false;
      qViewportH = undefined;
      qTrackY = 0;
      qAnimate = false;
      return;
    }
    await tick();
    const item = questionEls[safeStep];
    if (!item) return;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animate = qMeasured;
    qMeasured = true;
    qViewportH = item.offsetHeight + 2;
    qTrackY = item.offsetTop;
    qAnimate = animate && !reduce;
  }

  function setupAuto() {
    clearInterval(autoInterval);
    autoInterval = null;
    if (variant !== "plan" || autoUI !== "active") return;
    autoInterval = setInterval(() => {
      autoSecs = Math.max(0, autoSecs - 1);
      if (autoSecs === 0 && !autoFired) {
        autoFired = true;
        dispatch("approve");
      }
    }, 1000);
  }

  onDestroy(() => {
    clearTimeout(advanceTimer);
    clearTimeout(autoFadeTimer);
    clearTimeout(rollTimer);
    clearTimeout(autoRollTimer);
    clearInterval(autoInterval);
  });

  function isOtherChoice(q) {
    if (otherSelected[q.id]) return true;
    const a = answers[q.id];
    return Boolean(a) && !q.options.includes(a);
  }

  function otherDraft(q) {
    if (customDraft[q.id] != null) return customDraft[q.id];
    if (isOtherChoice(q) && answers[q.id] && !q.options.includes(answers[q.id])) {
      return answers[q.id];
    }
    return "";
  }

  function selectOption(questionId, opt) {
    otherSelected = { ...otherSelected, [questionId]: false };
    answers = { ...answers, [questionId]: opt };
    if (safeStep < questions.length - 1) {
      clearTimeout(advanceTimer);
      advanceTimer = setTimeout(() => {
        step = Math.min(step + 1, questions.length - 1);
      }, ADVANCE_MS);
    }
  }

  function selectOther(questionId) {
    clearTimeout(advanceTimer);
    otherSelected = { ...otherSelected, [questionId]: true };
    const draft = String(customDraft[questionId] ?? "").trim();
    const next = { ...answers };
    if (draft) next[questionId] = draft;
    else delete next[questionId];
    answers = next;
    tick().then(() => customEls[questionId]?.focus());
  }

  function updateCustom(questionId, text) {
    customDraft = { ...customDraft, [questionId]: text };
    otherSelected = { ...otherSelected, [questionId]: true };
    const next = { ...answers };
    const trimmed = text.trim();
    if (trimmed) next[questionId] = trimmed;
    else delete next[questionId];
    answers = next;
  }

  function commitCustom(questionId, raw) {
    const text = String(raw ?? customDraft[questionId] ?? answers[questionId] ?? "").trim();
    if (!text) return;
    customDraft = { ...customDraft, [questionId]: raw ?? customDraft[questionId] ?? text };
    otherSelected = { ...otherSelected, [questionId]: true };
    const nextAnswers = { ...answers, [questionId]: text };
    answers = nextAnswers;
    if (safeStep < questions.length - 1) {
      clearTimeout(advanceTimer);
      step = Math.min(step + 1, questions.length - 1);
      return;
    }
    approve(nextAnswers);
  }

  function goToStep(next) {
    clearTimeout(advanceTimer);
    step = Math.min(Math.max(next, 0), questions.length - 1);
  }

  function cancelAutoApprove() {
    if (autoUI !== "active") return;
    autoFired = true;
    autoUI = "leaving";
    clearTimeout(autoFadeTimer);
    autoFadeTimer = setTimeout(() => {
      autoUI = "gone";
    }, 280);
  }

  function approve(nextAnswers) {
    if (variant === "questions") {
      const a = nextAnswers ?? answers;
      if (!questions.every((q) => Boolean(String(a[q.id] ?? "").trim()))) return;
      dispatch("approve", { answers: a });
      return;
    }
    dispatch("approve");
  }

  function onCardKeydown(e) {
    if (e.key !== "Enter") return;
    if (variant !== "questions") return;
    if (safeStep !== questions.length - 1 || !canContinue) return;
    const el = e.target;
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") return;
    if (el.closest(".btnGhost") || el.closest(".btnPrimary")) return;
    e.preventDefault();
    approve();
  }
</script>

<div
  class="card {className}"
  data-variant={variant}
  on:keydown={onCardKeydown}
>
  <div class="head">
    <span class="icon" data-variant={variant}>
      {#if variant === "questions"}
        <svg class="iconSvg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>
      {:else if variant === "command"}
        <svg class="iconSvg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/></svg>
      {:else}
        <svg class="iconSvg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/></svg>
      {/if}
    </span>
    <div class="headText">
      <div class="title">{resolvedTitle}</div>
    </div>
    {#if variant === "plan"}
      <div class="headActions">
        <button type="button" class="headAction" aria-label="Download plan" on:click|preventDefault>
          <svg class="headActionIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
        </button>
        <button type="button" class="headAction" aria-label="Expand plan" on:click|preventDefault={() => (planExpanded = true)}>
          <svg class="headActionIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="M9 21H3v-6"/><path d="m3 21 7-7"/></svg>
        </button>
      </div>
    {/if}
  </div>

  {#if variant === "questions" && questions.length}
    <div
      class="questionsViewport"
      style={qViewportH != null ? `height: ${qViewportH}px` : undefined}
      data-animate={qAnimate ? "true" : undefined}
      aria-live="polite"
    >
      <div
        class="questionsTrack"
        style={`transform: translate3d(0, ${-qTrackY}px, 0)`}
        data-animate={qAnimate ? "true" : undefined}
      >
        {#each questions as q, qi}
          <div
            bind:this={questionEls[qi]}
            class="question"
            data-active={qi === safeStep ? "true" : undefined}
            aria-hidden={qi === safeStep ? undefined : true}
          >
            <div class="qPrompt">{q.prompt}</div>
            <div class="options" role="radiogroup" aria-label={q.prompt}>
              {#each q.options as opt, oi}
                <button
                  type="button"
                  role="radio"
                  aria-checked={answers[q.id] === opt && !isOtherChoice(q)}
                  tabindex={qi === safeStep ? 0 : -1}
                  class="option"
                  data-selected={answers[q.id] === opt && !isOtherChoice(q) ? "true" : undefined}
                  on:click|preventDefault={() => qi === safeStep && selectOption(q.id, opt)}
                >
                  <span class="key" aria-hidden="true">{String.fromCharCode(65 + oi)}</span>
                  {opt}
                </button>
              {/each}
              <div
                role="radio"
                aria-checked={isOtherChoice(q)}
                tabindex={qi === safeStep ? 0 : -1}
                class="option"
                data-selected={isOtherChoice(q) ? "true" : undefined}
                data-other="true"
                on:click|preventDefault={() => qi === safeStep && selectOther(q.id)}
                on:keydown={(e) => {
                  if (qi !== safeStep) return;
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectOther(q.id);
                  }
                }}
              >
                <span class="key" aria-hidden="true">{String.fromCharCode(65 + q.options.length)}</span>
                <input
                  bind:this={customEls[q.id]}
                  class="optionInput"
                  type="text"
                  value={otherDraft(q)}
                  placeholder="Something else…"
                  tabindex={qi === safeStep && isOtherChoice(q) ? 0 : -1}
                  aria-label={`Custom answer for: ${q.prompt}`}
                  on:click|stopPropagation={() => qi === safeStep && selectOther(q.id)}
                  on:input={(e) => qi === safeStep && updateCustom(q.id, e.currentTarget.value)}
                  on:keydown|stopPropagation={(e) => {
                    if (qi !== safeStep) return;
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitCustom(q.id, e.currentTarget.value);
                    }
                  }}
                />
              </div>
            </div>
          </div>
        {/each}
      </div>
    </div>
  {:else if variant === "command"}
    <div class="cmdBlock">
      <div class="cwd">{cwd}</div>
      <pre class="cmd">{command}</pre>
    </div>
  {:else if variant === "plan"}
    <div class="planIntro">
      <div class="planHeadline">{resolvedPlanTitle}</div>
      <div class="planSummary">{resolvedPlanSummary}</div>
    </div>
    <div class="todoWell">
      <div class="todoHead">
        <span class="todoHeadIcon">
          <svg class="todoListIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/></svg>
        </span>
        <span class="todoTitle">To-dos</span>
        <span class="todoCount">{plan.length}</span>
      </div>
      <ul class="todoList">
        {#each planPreview as stepItem}
          <li class="todoItem">
            <span class="todoIconWrap">
              <svg class="todoIcon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8" pathLength="1" stroke-dasharray={dashArray} stroke-linecap="round"/></svg>
            </span>
            <span class="todoLabel">{stepItem.title}</span>
          </li>
        {/each}
      </ul>
      {#if hasPlanMore}
        <div class="todoCollapsible" class:todoCollapsed={!showPlanRest}>
          <div class="todoInner">
            <div class="todoRest">
              <ul class="todoList todoListFlush">
                {#each planRest as stepItem}
                  <li class="todoItem">
                    <span class="todoIconWrap">
                      <svg class="todoIcon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8" pathLength="1" stroke-dasharray={dashArray} stroke-linecap="round"/></svg>
                    </span>
                    <span class="todoLabel">{stepItem.title}</span>
                  </li>
                {/each}
              </ul>
            </div>
          </div>
        </div>
        <button
          type="button"
          class="todoMore"
          aria-expanded={planExpanded}
          on:click|preventDefault={() => (planExpanded = !planExpanded)}
        >
          <span class="todoMoreIcon" aria-hidden="true">
            <svg class="todoMoreGlyph" viewBox="0 0 24 24" aria-hidden="true">
              {#if planExpanded}
                <rect x="4.75" y="11.25" width="14.5" height="1.5" rx="0.75" fill="currentColor" />
              {:else}
                <circle cx="6" cy="12" r="1.25" fill="currentColor" />
                <circle cx="12" cy="12" r="1.25" fill="currentColor" />
                <circle cx="18" cy="12" r="1.25" fill="currentColor" />
              {/if}
            </svg>
          </span>
          {planExpanded ? "Show less" : `${planRest.length} more`}
        </button>
      {/if}
    </div>
  {/if}

  <div class="actions">
    {#if variant === "questions"}
      <div class="stepNav" aria-label={`Question ${safeStep + 1} of ${questions.length}`}>
        <button type="button" class="stepArrow" aria-label="Previous question" disabled={safeStep <= 0} on:click|preventDefault={() => goToStep(safeStep - 1)}>
          <svg class="stepArrowIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>
        </button>
        <span class="stepBadge" aria-live="polite">
          {#each [...stepChars] as ch, i}
            {#if !rolling || (oldVal[i] ?? "") === ch}
              <span class="digitStatic">{ch}</span>
            {:else}
              <span class="digitRoll">
                <span class="digitRollInner" data-dir={rollDir} data-shifted={shifted ? "true" : undefined}>
                  <span>{rollDir === "down" ? ch : (oldVal[i] ?? "")}</span>
                  <span>{rollDir === "down" ? (oldVal[i] ?? "") : ch}</span>
                </span>
              </span>
            {/if}
          {/each}
        </span>
        <button type="button" class="stepArrow" aria-label="Next question" disabled={safeStep >= questions.length - 1} on:click|preventDefault={() => goToStep(safeStep + 1)}>
          <svg class="stepArrowIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
      </div>
    {:else if variant === "plan" && autoUI !== "gone"}
      <div
        class="autoApprove"
        class:autoApproveOut={autoUI === "leaving"}
        aria-live="polite"
        aria-label={`Auto approve in ${autoSecs} seconds`}
      >
        <span class="autoApproveTip">
        <button type="button" class="autoApproveCancel" aria-label="Cancel auto approve" disabled={autoUI !== "active"} on:click|preventDefault={cancelAutoApprove}>
          <svg class="autoApprovePie" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <circle class="autoApprovePieTrack" cx="12" cy="12" r="9" fill="none" stroke-width="1.8" />
            <circle
              class="autoApprovePieFill"
              cx="12" cy="12" r="9" fill="none" stroke-width="1.8" stroke-linecap="round"
              pathLength="1" stroke-dasharray="1"
              style={`stroke-dashoffset: ${1 - (AUTO_APPROVE_SECS - autoSecs) / AUTO_APPROVE_SECS}`}
              transform="rotate(-90 12 12)"
            />
          </svg>
          <span class="autoApproveCancelGlyph" aria-hidden="true">
            <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </span>
        </button>
        </span>
        <span class="autoApproveLabel">
          Auto Approve in
          <span class="autoApproveSecs">
            {#each [...autoChars] as ch, i}
              {#if !autoRolling || (autoOld[i] ?? "") === ch}
                <span class="digitStatic">{ch}</span>
              {:else}
                <span class="digitRoll">
                  <span class="digitRollInner" data-dir={autoDir} data-shifted={autoShifted ? "true" : undefined}>
                    <span>{autoDir === "down" ? ch : (autoOld[i] ?? "")}</span>
                    <span>{autoDir === "down" ? (autoOld[i] ?? "") : ch}</span>
                  </span>
                </span>
              {/if}
            {/each}
          </span>s
        </span>
      </div>
    {:else}
      <span class="actionsSpacer" aria-hidden="true" />
    {/if}
    <div class="actionBtns">
      <button type="button" class="btnGhost" on:click|preventDefault={() => dispatch("reject")}>{resolvedReject}</button>
      <button type="button" class="btnPrimary" disabled={!canContinue} on:click|preventDefault={() => approve()}>
        {resolvedApprove}
        <svg class="btnSubmitIcon" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 10 4 15 9 20"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/></svg>
      </button>
    </div>
  </div>
</div>

<style>
.card {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  background: #ffffff;
  box-shadow:
    0 0 0 0.5px rgba(0, 0, 0, 0.08),
    0 1px 2px rgba(0, 0, 0, 0.05),
    0 2px 4px rgba(0, 0, 0, 0.02);
  color: #1a1a1a;
  animation: ap-card-in 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes ap-card-in {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: none; }
}
.head {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 24px;
  overflow: visible;
}
.icon {
  flex: none;
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: #f7f8fa;
  color: #1a1a1a;
}
.icon[data-variant="questions"] {
  background: color-mix(in srgb, #3b82f6 12%, #ffffff);
  color: #3b82f6;
}
.icon[data-variant="command"] {
  background: color-mix(in srgb, #d98404 14%, #ffffff);
  color: #d98404;
}
.icon[data-variant="plan"] {
  background: color-mix(in srgb, #15a06a 12%, #ffffff);
  color: #15a06a;
}
.iconSvg { width: 14px; height: 14px; }
.headText {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0;
}
.headActions {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}
.headAction {
  position: relative;
  z-index: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #a1a1a1;
  cursor: pointer;
}
.headAction:hover {
  color: #1a1a1a;
  background: color-mix(in srgb, #1a1a1a 6%, transparent);
}
.headAction:active { transform: scale(0.99); }
.headActionIcon { width: 14px; height: 14px; flex: none; }
.title {
  font-size: 13.5px;
  font-weight: 500;
  letter-spacing: -0.01em;
  line-height: 1.25;
}
.planIntro {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding-left: 2px;
}
.planHeadline {
  font-size: 15px;
  font-weight: 500;
  letter-spacing: -0.01em;
  line-height: 1.35;
  color: #1a1a1a;
}
.planSummary {
  font-size: 12.5px;
  line-height: 1.4;
  color: #a1a1a1;
  white-space: pre-line;
}
.questionsViewport {
  overflow: hidden;
  width: 100%;
  padding: 1px;
  margin: -1px;
}
.questionsViewport[data-animate="true"] {
  transition: height 360ms cubic-bezier(0.22, 1, 0.36, 1);
}
.questionsTrack {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 28px;
  will-change: transform;
}
.questionsTrack[data-animate="true"] {
  transition: transform 360ms cubic-bezier(0.22, 1, 0.36, 1);
}
.question {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: none;
  opacity: 0;
}
.question[data-active="true"] { opacity: 1; }
.questionsTrack[data-animate="true"] .question {
  transition: opacity 360ms cubic-bezier(0.22, 1, 0.36, 1);
}
.question:not([data-active="true"]) { pointer-events: none; }
.qPrompt {
  font-size: 13px;
  font-weight: 500;
  line-height: 1.35;
  padding-left: 2px;
}
.options {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.option {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 5px;
  border: 0.5px solid rgba(0, 0, 0, 0.08);
  border-radius: 7px;
  background: transparent;
  color: #1a1a1a;
  font: inherit;
  font-size: 12.5px;
  line-height: 1.3;
  text-align: left;
  cursor: pointer;
  transition: background-color 150ms cubic-bezier(0.22, 1, 0.36, 1);
}
.option:hover:not([data-selected="true"]) { background: #fafafa; }
.option[data-selected="true"] {
  border-color: transparent;
  background: #ffffff;
  box-shadow:
    0 0 0 0.5px rgba(0, 0, 0, 0.08),
    0 1px 2px rgba(0, 0, 0, 0.05),
    0 2px 4px rgba(0, 0, 0, 0.02);
}
.optionInput {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: #1a1a1a;
  font: inherit;
  font-size: inherit;
  line-height: inherit;
  outline: none;
}
.optionInput::placeholder { color: #a1a1a1; }
.option:active:not([data-other="true"]) { transform: scale(0.99); }
.option[data-other="true"],
.option[data-other="true"]:active {
  transform: none;
  cursor: text;
}
.key {
  position: relative;
  z-index: 0;
  flex: none;
  width: 18px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  border: 0;
  background: color-mix(in srgb, #1a1a1a 6%, transparent);
  color: #a1a1a1;
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0;
  font-variant-numeric: tabular-nums;
  transition: color 240ms cubic-bezier(0.22, 1, 0.36, 1);
}
.key::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: #0b0d12;
  opacity: 0;
  transition: opacity 240ms cubic-bezier(0.22, 1, 0.36, 1);
}
.option[data-selected="true"] .key {
  border: 0;
  color: #ffffff;
}
.option[data-selected="true"] .key::before { opacity: 1; }
.cmdBlock {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 12px 10px;
  border-radius: 8px;
  background: #fafafa;
}
.cwd {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: #a1a1a1;
}
.cmd {
  margin: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12.5px;
  line-height: 1.45;
  color: #1a1a1a;
  white-space: pre-wrap;
  word-break: break-word;
}
.todoWell {
  padding: 8px 12px 10px;
  border-radius: 8px;
  background: #fafafa;
}
.todoHead {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 8px;
  min-height: 22px;
  color: #1a1a1a;
  font-size: 13px;
}
.todoHeadIcon {
  position: relative;
  width: 14px;
  height: 14px;
  flex: none;
  color: #1a1a1a;
}
.todoListIcon {
  position: absolute;
  inset: 0;
  margin: auto;
  width: 14px;
  height: 14px;
}
.todoTitle { font-weight: 500; }
.todoCount {
  margin-left: auto;
  color: #a1a1a1;
  font-variant-numeric: tabular-nums;
}
.todoList {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 8px 0 0;
  font-size: 13px;
}
.todoListFlush { padding-top: 0; }
.todoItem {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  line-height: 18px;
  color: #a1a1a1;
}
.todoIconWrap {
  position: relative;
  width: 16px;
  height: 16px;
  flex: none;
  margin-top: 1px;
}
.todoIcon {
  position: absolute;
  inset: 0;
  width: 16px;
  height: 16px;
  color: #a1a1a1;
  opacity: 1;
}
.todoLabel {
  font-weight: 400;
  color: #a1a1a1;
}
.todoCollapsible {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition:
    grid-template-rows 280ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 200ms cubic-bezier(0.22, 1, 0.36, 1);
}
.todoCollapsed {
  grid-template-rows: 0fr;
  opacity: 0;
  pointer-events: none;
}
.todoInner {
  min-height: 0;
  overflow: hidden;
}
.todoRest { padding-top: 8px; }
.todoMore {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin: 8px 0 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: #a1a1a1;
  font: inherit;
  font-size: 13px;
  line-height: 18px;
  text-align: left;
  cursor: pointer;
  transition: color 150ms cubic-bezier(0.22, 1, 0.36, 1);
}
.todoMoreIcon {
  position: relative;
  width: 16px;
  height: 16px;
  flex: none;
  margin-top: 1px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.todoMoreGlyph { width: 16px; height: 16px; }
.todoMore:hover { color: #1a1a1a; }
.todoMore:active { transform: scale(0.99); }
.actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 0;
  padding-left: 2px;
}
.actionsSpacer { flex: none; width: 0; }
.actionBtns {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 6px;
  margin-left: auto;
}
.btnGhost,
.btnPrimary {
  position: relative;
  z-index: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin: 0;
  padding: 5px 11px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}
.btnSubmitIcon { width: 12px; height: 12px; flex: none; }
.btnGhost::before,
.btnPrimary::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: 999px;
  transition: background 150ms cubic-bezier(0.22, 1, 0.36, 1);
}
.btnGhost { color: #1a1a1a; }
.btnGhost::before {
  background: color-mix(in srgb, #1a1a1a 6%, transparent);
}
.btnGhost:hover::before {
  background: color-mix(in srgb, #1a1a1a 10%, transparent);
}
.btnGhost:active,
.btnPrimary:active:not(:disabled) { transform: scale(0.98); }
.btnPrimary { color: #ffffff; }
.btnPrimary::before { background: #0b0d12; }
.btnPrimary:hover:not(:disabled)::before { background: #2a2f3a; }
.btnPrimary:disabled { opacity: 0.38; cursor: default; }
.stepNav {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #a1a1a1;
}
.stepArrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  line-height: 0;
  transition: color 150ms cubic-bezier(0.22, 1, 0.36, 1);
}
.stepArrow:hover:not(:disabled) { color: #1a1a1a; }
.stepArrow:active:not(:disabled) { transform: scale(0.99); }
.stepArrow:disabled { opacity: 0.28; cursor: default; }
.stepArrowIcon { width: 14px; height: 14px; }
.stepBadge {
  flex: none;
  display: inline-flex;
  align-items: center;
  overflow: hidden;
  padding: 0;
  border: 0;
  color: #a1a1a1;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: -0.1px;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.digitStatic { display: inline; }
.digitRoll {
  display: inline-block;
  position: relative;
  overflow: hidden;
  height: 1em;
  line-height: 1em;
  vertical-align: -0.05em;
}
.digitRollInner {
  display: flex;
  flex-direction: column;
  transition: transform 350ms cubic-bezier(0.4, 0, 0.2, 1);
}
.digitRollInner[data-dir="down"] { transform: translateY(-1em); }
.digitRollInner[data-dir="up"][data-shifted="true"] { transform: translateY(-1em); }
.digitRollInner[data-dir="down"][data-shifted="true"] { transform: translateY(0); }
.digitRollInner span { height: 1em; line-height: 1em; }
.autoApprove {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  color: #a1a1a1;
  transition: opacity 280ms cubic-bezier(0.22, 1, 0.36, 1);
}
.autoApproveOut {
  opacity: 0;
  pointer-events: none;
}
.autoApproveTip {
  position: relative;
  display: inline-flex;
  flex: none;
  line-height: 0;
}
.autoApproveTip::after {
  content: "Cancel";
  position: absolute;
  left: 50%;
  bottom: calc(100% + 2px);
  transform: translateX(-50%) translateY(1px);
  padding: 4px 5px;
  border-radius: 6px;
  background: rgba(29, 29, 29, 0.6);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  color: rgba(255, 255, 255, 0.9);
  font-size: 10px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  opacity: 0;
  filter: blur(2px);
  pointer-events: none;
  transition: opacity 0.15s ease, transform 0.15s ease, filter 0.15s ease;
}
.autoApproveTip:hover::after,
.autoApproveTip:focus-within::after {
  opacity: 1;
  filter: blur(0);
  transform: translateX(-50%) translateY(0);
}
.autoApproveCancel {
  position: relative;
  flex: none;
  width: 16px;
  height: 16px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #15a06a;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.autoApproveCancel:disabled { cursor: default; }
.autoApproveLabel {
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.autoApproveSecs {
  display: inline-flex;
  align-items: center;
  overflow: hidden;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  vertical-align: baseline;
}
.autoApprovePie {
  flex: none;
  width: 16px;
  height: 16px;
  color: inherit;
  display: block;
  transition: opacity 150ms cubic-bezier(0.22, 1, 0.36, 1);
}
.autoApproveCancelGlyph {
  position: absolute;
  inset: 1px;
  border-radius: 50%;
  background: color-mix(in srgb, #15a06a 22%, transparent);
  color: #15a06a;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 150ms cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}
.autoApproveCancel:hover .autoApprovePie,
.autoApproveCancel:focus-visible .autoApprovePie { opacity: 0; }
.autoApproveCancel:hover .autoApproveCancelGlyph,
.autoApproveCancel:focus-visible .autoApproveCancelGlyph { opacity: 1; }
.autoApprovePieTrack {
  stroke: color-mix(in srgb, #15a06a 22%, transparent);
}
.autoApprovePieFill {
  stroke: currentColor;
  transition: stroke-dashoffset 1s linear;
}
@media (prefers-reduced-motion: reduce) {
  .card { animation: none; }
  .questionsViewport[data-animate="true"],
  .questionsTrack[data-animate="true"],
  .questionsTrack[data-animate="true"] .question { transition: none; }
  .digitRollInner { transition: none; }
  .autoApprovePieFill { transition: none; }
  .autoApprove,
  .autoApprovePie,
  .autoApproveCancelGlyph { transition: none; }
  .option,
  .key,
  .key::before,
  .btnGhost,
  .btnPrimary,
  .btnGhost::before,
  .btnPrimary::before,
  .stepArrow { transition: none; }
}
:global([data-theme="dark"]) .card,
:global(.dark) .card {
  background: #1a1a1a;
  box-shadow:
    0 0 0 0.5px rgba(255, 255, 255, 0.12),
    0 1px 2px rgba(0, 0, 0, 0.4),
    0 2px 4px rgba(0, 0, 0, 0.3);
  color: #f5f5f5;
}
:global([data-theme="dark"]) .icon,
:global(.dark) .icon { background: #101010; color: #f5f5f5; }
:global([data-theme="dark"]) .icon[data-variant="questions"],
:global(.dark) .icon[data-variant="questions"] {
  background: color-mix(in srgb, #3b82f6 18%, #1a1a1a);
  color: #60a5fa;
}
:global([data-theme="dark"]) .icon[data-variant="command"],
:global(.dark) .icon[data-variant="command"] {
  background: color-mix(in srgb, #f5b14c 14%, #1a1a1a);
  color: #f5b14c;
}
:global([data-theme="dark"]) .icon[data-variant="plan"],
:global(.dark) .icon[data-variant="plan"] {
  background: color-mix(in srgb, #34d399 12%, #1a1a1a);
  color: #34d399;
}
:global([data-theme="dark"]) .headAction,
:global(.dark) .headAction { color: #737373; }
:global([data-theme="dark"]) .headAction:hover,
:global(.dark) .headAction:hover {
  color: #f5f5f5;
  background: color-mix(in srgb, #f5f5f5 6%, transparent);
}
:global([data-theme="dark"]) .planHeadline,
:global(.dark) .planHeadline { color: #f5f5f5; }
:global([data-theme="dark"]) .planSummary,
:global(.dark) .planSummary { color: #a3a3a3; }
:global([data-theme="dark"]) .option:not([data-selected="true"]),
:global(.dark) .option:not([data-selected="true"]) {
  border-color: rgba(255, 255, 255, 0.12);
  color: #f5f5f5;
}
:global([data-theme="dark"]) .option:hover:not([data-selected="true"]),
:global(.dark) .option:hover:not([data-selected="true"]) { background: #101010; }
:global([data-theme="dark"]) .option[data-selected="true"],
:global(.dark) .option[data-selected="true"] {
  border-color: transparent;
  background: #1a1a1a;
  box-shadow:
    0 0 0 0.5px rgba(255, 255, 255, 0.12),
    0 1px 2px rgba(0, 0, 0, 0.16),
    0 2px 4px rgba(0, 0, 0, 0.12);
}
:global([data-theme="dark"]) .optionInput,
:global(.dark) .optionInput { color: #f5f5f5; }
:global([data-theme="dark"]) .optionInput::placeholder,
:global(.dark) .optionInput::placeholder { color: #737373; }
:global([data-theme="dark"]) .key,
:global(.dark) .key {
  background: color-mix(in srgb, #f5f5f5 6%, transparent);
  color: #737373;
}
:global([data-theme="dark"]) .key::before,
:global(.dark) .key::before { background: #f5f5f5; }
:global([data-theme="dark"]) .option[data-selected="true"] .key,
:global(.dark) .option[data-selected="true"] .key { color: #0a0a0a; }
:global([data-theme="dark"]) .cmdBlock,
:global(.dark) .cmdBlock { background: #101010; }
:global([data-theme="dark"]) .cwd,
:global(.dark) .cwd { color: #737373; }
:global([data-theme="dark"]) .cmd,
:global(.dark) .cmd { color: #f5f5f5; }
:global([data-theme="dark"]) .todoWell,
:global(.dark) .todoWell { background: #101010; }
:global([data-theme="dark"]) .todoHead,
:global(.dark) .todoHead { color: #f5f5f5; }
:global([data-theme="dark"]) .todoHeadIcon,
:global(.dark) .todoHeadIcon { color: #f5f5f5; }
:global([data-theme="dark"]) .todoCount,
:global([data-theme="dark"]) .todoItem,
:global([data-theme="dark"]) .todoIcon,
:global([data-theme="dark"]) .todoLabel,
:global([data-theme="dark"]) .todoMore,
:global(.dark) .todoCount,
:global(.dark) .todoItem,
:global(.dark) .todoIcon,
:global(.dark) .todoLabel,
:global(.dark) .todoMore { color: #737373; }
:global([data-theme="dark"]) .todoMore:hover,
:global(.dark) .todoMore:hover { color: #f5f5f5; }
:global([data-theme="dark"]) .btnGhost,
:global(.dark) .btnGhost { color: #f5f5f5; }
:global([data-theme="dark"]) .btnGhost::before,
:global(.dark) .btnGhost::before {
  background: color-mix(in srgb, #f5f5f5 6%, transparent);
}
:global([data-theme="dark"]) .btnGhost:hover::before,
:global(.dark) .btnGhost:hover::before {
  background: color-mix(in srgb, #f5f5f5 10%, transparent);
}
:global([data-theme="dark"]) .btnPrimary,
:global(.dark) .btnPrimary { color: #0a0a0a; }
:global([data-theme="dark"]) .btnPrimary::before,
:global(.dark) .btnPrimary::before { background: #f5f5f5; }
:global([data-theme="dark"]) .btnPrimary:hover:not(:disabled)::before,
:global(.dark) .btnPrimary:hover:not(:disabled)::before { background: #ffffff; }
:global([data-theme="dark"]) .stepNav,
:global([data-theme="dark"]) .stepBadge,
:global(.dark) .stepNav,
:global(.dark) .stepBadge { color: #737373; }
:global([data-theme="dark"]) .stepArrow:hover:not(:disabled),
:global(.dark) .stepArrow:hover:not(:disabled) { color: #f5f5f5; }
:global([data-theme="dark"]) .autoApprove,
:global(.dark) .autoApprove { color: #737373; }
:global([data-theme="dark"]) .autoApproveCancel,
:global(.dark) .autoApproveCancel { color: #34d399; }
:global([data-theme="dark"]) .autoApproveTip::after,
:global(.dark) .autoApproveTip::after {
  background: rgba(255, 255, 255, 0.12);
}
:global([data-theme="dark"]) .autoApproveCancelGlyph,
:global(.dark) .autoApproveCancelGlyph {
  background: color-mix(in srgb, #34d399 22%, transparent);
  color: #34d399;
}
:global([data-theme="dark"]) .autoApprovePieTrack,
:global(.dark) .autoApprovePieTrack {
  stroke: color-mix(in srgb, #34d399 22%, transparent);
}
@media (prefers-color-scheme: dark) {
  .card {
    background: #1a1a1a;
    box-shadow:
      0 0 0 0.5px rgba(255, 255, 255, 0.12),
      0 1px 2px rgba(0, 0, 0, 0.4),
      0 2px 4px rgba(0, 0, 0, 0.3);
    color: #f5f5f5;
  }
  .icon { background: #101010; color: #f5f5f5; }
  .icon[data-variant="questions"] {
    background: color-mix(in srgb, #3b82f6 18%, #1a1a1a);
    color: #60a5fa;
  }
  .icon[data-variant="command"] {
    background: color-mix(in srgb, #f5b14c 14%, #1a1a1a);
    color: #f5b14c;
  }
  .icon[data-variant="plan"] {
    background: color-mix(in srgb, #34d399 12%, #1a1a1a);
    color: #34d399;
  }
  .headAction { color: #737373; }
  .headAction:hover {
    color: #f5f5f5;
    background: color-mix(in srgb, #f5f5f5 6%, transparent);
  }
  .planHeadline { color: #f5f5f5; }
  .planSummary { color: #a3a3a3; }
  .option:not([data-selected="true"]) {
    border-color: rgba(255, 255, 255, 0.12);
    color: #f5f5f5;
  }
  .option:hover:not([data-selected="true"]) { background: #101010; }
  .option[data-selected="true"] {
    border-color: transparent;
    background: #1a1a1a;
    box-shadow:
      0 0 0 0.5px rgba(255, 255, 255, 0.12),
      0 1px 2px rgba(0, 0, 0, 0.16),
      0 2px 4px rgba(0, 0, 0, 0.12);
  }
  .optionInput { color: #f5f5f5; }
  .optionInput::placeholder { color: #737373; }
  .key {
    background: color-mix(in srgb, #f5f5f5 6%, transparent);
    color: #737373;
  }
  .key::before { background: #f5f5f5; }
  .option[data-selected="true"] .key { color: #0a0a0a; }
  .cmdBlock { background: #101010; }
  .cwd { color: #737373; }
  .cmd { color: #f5f5f5; }
  .todoWell { background: #101010; }
  .todoHead { color: #f5f5f5; }
  .todoHeadIcon { color: #f5f5f5; }
  .todoCount,
  .todoItem,
  .todoIcon,
  .todoLabel,
  .todoMore { color: #737373; }
  .todoMore:hover { color: #f5f5f5; }
  .btnGhost { color: #f5f5f5; }
  .btnGhost::before {
    background: color-mix(in srgb, #f5f5f5 6%, transparent);
  }
  .btnGhost:hover::before {
    background: color-mix(in srgb, #f5f5f5 10%, transparent);
  }
  .btnPrimary { color: #0a0a0a; }
  .btnPrimary::before { background: #f5f5f5; }
  .btnPrimary:hover:not(:disabled)::before { background: #ffffff; }
  .stepNav,
  .stepBadge { color: #737373; }
  .stepArrow:hover:not(:disabled) { color: #f5f5f5; }
  .autoApprove { color: #737373; }
  .autoApproveCancel { color: #34d399; }
  .autoApproveTip::after {
    background: rgba(255, 255, 255, 0.12);
  }
  .autoApproveCancelGlyph {
    background: color-mix(in srgb, #34d399 22%, transparent);
    color: #34d399;
  }
  .autoApprovePieTrack {
    stroke: color-mix(in srgb, #34d399 22%, transparent);
  }
}
</style>
