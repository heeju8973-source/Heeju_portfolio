// HEEJU DIARY 시안: 화면 맞춤, 표지 넘김(스크롤), 글자 올라옴, 별 반짝임, 사진 팝업
(() => {
  const scene = document.getElementById("scene");
  const leaf = document.getElementById("leaf");
  const track = document.querySelector(".track");
  const hit = document.getElementById("photo-hit");
  const hint = document.getElementById("scroll-hint");
  const dialog = document.getElementById("career");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  // 1) 책이 보이는 창(SVG 좌표 x 340~1100, y 30~1000)을 화면 가운데에 비율 그대로 맞춤
  const VIEW = { x: 340, y: 30, w: 760, h: 970 };
  function fit() {
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const s = Math.min(vw / VIEW.w, vh / VIEW.h);
    scene.style.setProperty("--s", s);
    scene.style.setProperty("--tx", `${(vw - VIEW.w * s) / 2 - VIEW.x * s}px`);
    scene.style.setProperty("--ty", `${(vh - VIEW.h * s) / 2 - VIEW.y * s}px`);
  }

  // 2) 별 반짝임: 별마다 빠르기와 시작 시점을 다르게(트리 불빛처럼 제각각)
  const stars = document.querySelectorAll("#cf-gold-stars circle, #cf-gold-stars path, #cf-scorpius-stars path");
  stars.forEach((el) => {
    el.classList.add("tw");
    if (el.tagName === "path") el.classList.add("tw--big");
    el.style.setProperty("--dur", `${(1.4 + Math.random() * 2.8).toFixed(2)}s`);
    el.style.setProperty("--del", `${(-Math.random() * 4).toFixed(2)}s`);
  });

  // 3) 올라오는 글자들(위 장은 표지 뒷면 사본, 아래 장은 바탕 사본)
  const riseGroups = [
    ["name", 0.0], ["email-bar", 0.12], ["designer", 0.24], ["heeju-big", 0.34], ["date", 0.44],
  ].map(([id, delay]) => ({
    els: [document.getElementById(`ab-${id}`), document.getElementById(`ak-${id}`)].filter(Boolean),
    delay,
  }));
  riseGroups.forEach((g) => g.els.forEach((el) => el.classList.add("rise")));

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  // 스크롤 진행: 0~0.5 표지 넘김, 0.5~0.9 글자 올라옴, 나머지는 머묾
  function update() {
    const max = track.offsetHeight - window.innerHeight;
    const p = max > 0 ? clamp(window.scrollY / max) : 1;
    const flip = clamp(p / 0.5);
    if (reduce.matches) {
      leaf.style.opacity = String(1 - flip);
      scene.style.setProperty("--angle", "0deg");
    } else {
      leaf.style.opacity = "";
      scene.style.setProperty("--angle", `${(ease(flip) * 180).toFixed(2)}deg`);
    }
    // 표지가 세워질수록(90도) 어두워지고, 넘어간 뒤엔 밝아짐
    const a = ease(flip) * Math.PI;
    scene.style.setProperty("--shade", (Math.sin(a) * 0.45).toFixed(3));
    scene.style.setProperty("--shade-back", (Math.sin(a) * 0.35).toFixed(3));
    scene.style.setProperty("--under", (1 - clamp(flip * 2)).toFixed(3));
    scene.style.setProperty("--tabs", clamp((flip - 0.6) / 0.4).toFixed(3));

    const t = clamp((p - 0.5) / 0.4);
    riseGroups.forEach((g) => {
      const r = reduce.matches ? (flip >= 1 ? 1 : 0) : ease(clamp((t - g.delay) / 0.5));
      g.els.forEach((el) => el.style.setProperty("--rise", r.toFixed(3)));
    });

    const open = flip >= 1;
    hit.hidden = !open;
    hint.style.opacity = p > 0.02 ? "0" : "1";
  }

  // 4) 팝업 규칙(12/10 희주): 팝업이 떠 있는 동안 뒤 다이어리는 펼친 장 그대로 멈춤.
  //    페이지 스크롤을 잠가 장이 넘어가지 않게 하고, 닫으면 잠금을 풀어 같은 장에서 이어짐.
  //    앞으로 추가할 작업 상세 팝업도 openPopup()으로 열면 같은 규칙이 적용됨.
  const root = document.documentElement;
  function openPopup(d) {
    root.classList.add("is-popup-open");
    d.showModal();
  }
  document.querySelectorAll("dialog").forEach((d) => {
    d.addEventListener("close", () => {
      if (!document.querySelector("dialog[open]")) root.classList.remove("is-popup-open");
    });
  });

  // 사진 누르면 이력 팝업이 뿅. Esc·닫기·바깥 누르면 닫히고 초점은 사진으로 돌아감
  hit.addEventListener("click", () => openPopup(dialog));
  hit.addEventListener("pointerenter", () => scene.classList.add("is-photo-hover"));
  hit.addEventListener("pointerleave", () => scene.classList.remove("is-photo-hover"));
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => hit.focus());

  fit();
  update();
  window.addEventListener("resize", () => { fit(); update(); });
  window.addEventListener("scroll", update, { passive: true });
  reduce.addEventListener("change", update);
})();
