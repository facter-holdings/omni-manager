// 공개 전에 신청 내용을 받을 주소를 넣는다. 비어 있으면 접수되지 않고 전송 실패 문구가 나온다.
const FORM_ENDPOINT = "";
// 이번 모집 자리가 차면 true로 바꾼다. 버튼과 안내 문구가 다음 모집용으로 바뀐다.
const ROUND_FULL = false;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const form = $("#form");
const status = $("#status");
const submit = form.querySelector("button[type=submit]");
const sheet = $("#sheet");
const quick = $("#quick");

form.noValidate = true;

if (ROUND_FULL) {
  $$("[data-cta]").forEach((el) => (el.textContent = "다음 모집 신청하기"));
  $$("[data-full]").forEach((el) => (el.textContent = el.dataset.full));
  submit.textContent = "동의하고 다음 모집 신청하기";
  $("#next-req").textContent = "필수";
}

// 넓은 화면에서는 신청 구역 안의 카드로, 좁은 화면에서는 아래에서 올라오는 창으로 보여준다.
const narrow = matchMedia("(max-width: 56.24rem)");
function place() {
  if (narrow.matches) sheet.prepend(quick);
  else {
    if (sheet.open) sheet.close();
    $("#quick-slot").append(quick);
  }
}
place();
narrow.addEventListener("change", place);

$$('a[href="#apply"]').forEach((link) => link.addEventListener("click", (e) => {
  if (!narrow.matches) return;
  e.preventDefault();
  sheet.showModal();
  // 열자마자 자판이 올라와 창을 가리지 않도록 입력칸 대신 제목에 초점을 둔다.
  (form.hidden ? $("#done") : $("#quick-title")).focus();
}));
$("#close").addEventListener("click", () => sheet.close());
sheet.addEventListener("click", (e) => {
  if (e.target !== sheet) return;
  const r = sheet.getBoundingClientRect();
  const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  if (!inside) sheet.close();
});

$("#privacy-more").addEventListener("click", (e) => {
  const help = $("#privacy-help");
  help.hidden = !help.hidden;
  e.currentTarget.setAttribute("aria-expanded", String(!help.hidden));
});

function setError(input, message) {
  $(`#${input.id}-err`).textContent = message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
  return message ? input : null;
}

const checks = {
  phone: () => {
    const el = $("#phone");
    const digits = el.value.replace(/\D/g, "");
    let message = "";
    if (!digits) message = el.dataset.msg;
    else if (!/^01\d{8,9}$/.test(digits)) message = "휴대폰 번호를 다시 확인해 주세요. 예: 010-1234-5678";
    return setError(el, message);
  },
  task: () => {
    const el = $("#task");
    return setError(el, el.value ? "" : el.dataset.msg);
  },
};

// 한 번 제출한 뒤에는 고치는 즉시 오류 문구를 갱신한다.
let tried = false;
form.addEventListener("input", (e) => {
  if (tried) checks[e.target.name]?.();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (submit.disabled) return;
  tried = true;
  status.textContent = "";
  status.className = "status";

  // '동의하고 신청하기'를 누르는 것이 필수 항목에 대한 동의이다. 선택 항목은 직접 체크한 때만 동의로 본다.
  $("#privacy").checked = true;
  if (ROUND_FULL) $("#next-round").checked = true;

  const firstBad = Object.values(checks).map((check) => check()).find(Boolean);
  if (firstBad) return firstBad.focus();

  const data = new FormData(form);
  const body = {
    ...Object.fromEntries(data),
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
    $(".quick-head").hidden = true;
    sheet.setAttribute("aria-labelledby", "done-title");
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

// 구역이 화면에 들어오면 아래에서 올라오며 나타난다. 처음부터 보이는 것과 움직임 줄이기 설정에서는 그대로 둔다.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  // 숨은 요소는 200px 아래로 내려가 있으므로 그만큼 관찰 영역을 넓힌다.
  const reveal = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (!en.isIntersecting && en.boundingClientRect.top > 0) return;
      en.target.classList.remove("below");
      reveal.unobserve(en.target);
    }),
    { rootMargin: "0px 0px 80px" },
  );
  $$("[data-reveal]").forEach((el) => {
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add("below");
    reveal.observe(el);
  });
}

// 스크롤하면 머리글 아래에 선이 생긴다.
const edge = () => $("#top").classList.toggle("on", scrollY > 0);
addEventListener("scroll", edge, { passive: true });
edge();
