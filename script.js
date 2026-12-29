// 공개 전에 신청 내용을 받을 주소를 넣는다. 비어 있으면 접수되지 않고 전송 실패 문구가 나온다.
const FORM_ENDPOINT = "";
// 이번 모집 자리가 차면 true로 바꾼다. 버튼과 안내 문구가 다음 모집용으로 바뀐다.
const ROUND_FULL = false;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const form = $("#form");
const status = $("#status");
const submit = form.querySelector("button[type=submit]");
const nextRound = $("#next-round");
const otherBox = $("#apps-other");

form.noValidate = true;

if (ROUND_FULL) {
  $$("[data-cta]").forEach((el) => (el.textContent = "다음 모집 신청하기"));
  $$("[data-full]").forEach((el) => (el.textContent = el.dataset.full));
  $("#next-req").textContent = "필수";
  nextRound.required = true;
}

function syncOther() {
  $("#other-wrap").hidden = !otherBox.checked;
  $("#other").disabled = !otherBox.checked;
  $("#other").required = otherBox.checked;
}
syncOther();

function setError(input, errId, message) {
  $(errId).textContent = message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
  return message ? input : null;
}

const checks = {
  name: () => text("#name"),
  phone: () => {
    const el = $("#phone");
    const digits = el.value.replace(/\D/g, "");
    let message = "";
    if (!digits) message = el.dataset.msg;
    else if (!/^01\d{8,9}$/.test(digits)) message = "휴대폰 번호를 다시 확인해 주세요. 예: 010-1234-5678";
    return setError(el, "#phone-err", message);
  },
  store: () => text("#store"),
  apps: () => {
    const boxes = $$("input[name=apps]");
    const ok = boxes.some((b) => b.checked);
    $("#apps-err").textContent = ok ? "" : "사용 중인 배달앱을 골라주세요.";
    return ok ? null : boxes[0];
  },
  apps_other: () => (otherBox.checked ? text("#other") : setError($("#other"), "#other-err", "")),
  task: () => text("#task"),
  source: () => {
    const radios = $$("input[name=source]");
    const ok = radios.some((r) => r.checked);
    $("#source-err").textContent = ok ? "" : "알게 된 경로를 골라주세요.";
    return ok ? null : radios[0];
  },
  privacy: () => box("#privacy", "#privacy-err"),
  next_round: () => box("#next-round", "#next-err"),
};
function text(id) {
  const el = $(id);
  return setError(el, `${id}-err`, el.value.trim() ? "" : el.dataset.msg);
}
function box(id, errId) {
  const el = $(id);
  return setError(el, errId, el.required && !el.checked ? el.dataset.msg : "");
}

// 한 번 제출한 뒤에는 고치는 즉시 오류 문구를 갱신한다.
let tried = false;
form.addEventListener("input", (e) => {
  if (e.target === otherBox) {
    syncOther();
    checks.apps_other();
  }
  if (tried) checks[e.target.name]?.();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (submit.disabled) return;
  tried = true;
  status.textContent = "";
  status.className = "status";

  const firstBad = Object.values(checks).map((check) => check()).find(Boolean);
  if (firstBad) return firstBad.focus();

  const data = new FormData(form);
  const body = {
    ...Object.fromEntries(data),
    apps: data.getAll("apps").join(", "),
    next_round: data.has("next_round") ? "동의" : "동의 안 함",
    round: ROUND_FULL ? "다음 모집" : "이번 모집",
  };

  submit.disabled = true;
  status.textContent = "신청 내용을 보내고 있습니다.";
  try {
    if (!FORM_ENDPOINT) throw new Error("FORM_ENDPOINT가 비어 있습니다.");
    const res = await fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`접수 서버 응답 ${res.status}`);
    form.hidden = true;
    if (ROUND_FULL) $("#done p").textContent = "다음 모집 때 남겨주신 번호로 문자를 보내드리겠습니다.";
    $("#done").hidden = false;
    $("#done").focus();
  } catch (err) {
    console.error(err);
    status.classList.add("bad");
    status.textContent = "신청 내용을 보내지 못했습니다. 적으신 내용은 그대로 있으니 잠시 후 다시 눌러주세요.";
  } finally {
    submit.disabled = false;
  }
});

// 첫 화면 문구와 신청폼이 보이지 않을 때만 아래 신청 막대를 보여준다.
const seen = new Set();
const watch = new IntersectionObserver((entries) => {
  entries.forEach((en) => seen[en.isIntersecting ? "add" : "delete"](en.target));
  $("#dock").classList.toggle("on", seen.size === 0);
});
[$(".hero-copy"), $("#apply")].forEach((el) => watch.observe(el));
