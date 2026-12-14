// Heeju Portfolio v1.1: 화면 맞춤, 표지·장 넘김(스크롤), 글자 올라옴, 별 반짝임, 인덱스 탭 이동, 사진·작업 팝업
// 12/11: PC·태블릿·모바일 공통 인터랙션만(누르기·스크롤·키보드). 호버 동작은 뺌.
(() => {
  const scene = document.getElementById("scene");
  const leaf = document.getElementById("leaf");
  const track = document.querySelector(".track");
  const hit = document.getElementById("photo-hit");
  const hint = document.getElementById("scroll-hint");
  const dialog = document.getElementById("career");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const leaves = [document.getElementById("leaf-1"), document.getElementById("leaf-2")];
  const rings = document.getElementById("rings");

  // 0) 12/11 작업 장 준비
  //    S02 아래 면을 장 1 앞면에 옮겨 그리기 위해 S02 그림을 복사(id 앞머리 ab- → p1-).
  //    복사본에서 가죽 표지·인덱스 탭·링은 지움(책 몸통과 탭은 바탕 층, 링은 모든 장 위에 따로 둠).
  const baseSvg = document.querySelector(".layer--base svg");
  const copy = baseSvg.cloneNode(true);
  copy.querySelectorAll("*").forEach((el) => {
    for (const a of Array.from(el.attributes)) {
      if (a.name === "id") el.id = a.value.replace(/^ab-/, "p1-");
      else if (a.value.includes("#ab-")) el.setAttribute(a.name, a.value.split("#ab-").join("#p1-"));
    }
  });
  ["p1-background", "p1-cover", "p1-index-tabs-back", "p1-index-tabs-front", "p1-page-rings"].forEach((id) => {
    const el = copy.querySelector(`#${id}`);
    if (el) el.remove();
  });
  document.getElementById("s02-bottom").appendChild(copy);
  rings.appendChild(baseSvg.querySelector("#ab-page-rings").cloneNode(true));

  // 0-1) 휘는 장(희주 12/11 "진짜 책처럼"): 넘기는 동안만 장을 띠 9개로 나눠 띠마다 조금씩 다르게 기울임.
  //      띠마다 앞면·뒷면 사본을 넣고(누를 수 없음, 화면 읽기에서 뺌), 평소엔 원래 평평한 장을 보여 줌.
  const N = 9, H = 540, BH = H / N;
  function cleanClone(el) {
    const c = el.cloneNode(true);
    c.removeAttribute("id");
    c.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
    c.style.transform = "none";
    return c;
  }
  function buildCurl(leafEl) {
    const front = leafEl.querySelector(".page-face--front");
    const back = leafEl.querySelector(".page-face--back");
    const curl = document.createElement("div");
    curl.className = "curl";
    curl.setAttribute("aria-hidden", "true");
    curl.inert = true;
    const bands = [];
    let parent = curl;
    for (let k = 0; k < N; k++) {
      const band = document.createElement("div");
      band.className = "cband";
      const sides = [["front", front, -k * BH], ["back", back, -(H - (k + 1) * BH)]].map(([kind, face, top]) => {
        const side = document.createElement("div");
        side.className = `cband__side cband__side--${kind}`;
        const content = document.createElement("div");
        content.className = "cband__content";
        content.style.top = `${top}px`;
        content.appendChild(cleanClone(face));
        side.appendChild(content);
        band.appendChild(side);
        return side;
      });
      parent.appendChild(band);
      bands.push({ band, sides });
      parent = band;
    }
    leafEl.appendChild(curl);
    // 넘기는 장 아래에 생기는 그림자
    const shadow = document.createElement("div");
    shadow.className = "flip-shadow";
    leafEl.parentNode.insertBefore(shadow, leafEl);
    return { bands, shadow };
  }
  const curls = leaves.map(buildCurl);

  // 띠별 각도: 제본 쪽이 먼저 일어나고 아래 끝은 늦게 따라와 둥근 곡선이 됨. 처음엔 한쪽 모서리가 살짝 앞섬
  function setCurl(c, deg) {
    const r = Math.sin((deg * Math.PI) / 180);
    const lift = 1 - deg / 180;
    const angleAt = (t) => deg - 48 * r * Math.pow(t, 1.6);       // t: 제본(0) → 아래 끝(1)
    const shadeAt = (a) => 0.22 * Math.abs(Math.sin((a * Math.PI) / 180));
    let prev = 0;
    c.bands.forEach(({ band, sides }, k) => {
      const abs = angleAt(k / (N - 1));
      const twist = k === 0 ? 0 : 0.6 * r * lift;      // 띠마다 조금씩 비틀어 모서리가 먼저 들린 모양
      band.style.transform = `rotateX(${(abs - prev).toFixed(2)}deg) rotateZ(${twist.toFixed(2)}deg)`;
      prev = abs;
      const sa = shadeAt(abs), sb = shadeAt(angleAt(Math.min(1, (k + 1) / (N - 1))));
      const paperH = Math.max(0, Math.min(BH + 4, 460 - k * BH));   // 탭 자리(460 아래)에는 그늘 없음, 겹친 4px까지
      const [front, back] = sides;
      front.style.setProperty("--sa", sa.toFixed(3));
      front.style.setProperty("--sb", sb.toFixed(3));
      front.style.setProperty("--shade-h", `${paperH}px`);
      // 뒷면은 조금 더 어둡게(희주 6)
      back.style.setProperty("--sa2", (sa * 0.5 + 0.05).toFixed(3));
      back.style.setProperty("--sb2", (sb * 0.5 + 0.05).toFixed(3));
      back.style.setProperty("--shade-h", `${paperH}px`);
    });
  }
  baseSvg.querySelector("#ab-page-rings").setAttribute("visibility", "hidden");

  // 1) 책을 화면에 비율 그대로 맞춤(SVG 좌표 y 30~1000). 책 위 여백(y 30~86)에 직무 한 줄(REQ-01-05)
  //    가로는 책(x 384~1056)만 넣어, 폭이 좁은 화면에서 좌우 바탕을 줄이고 책을 더 크게(REQ-06-06). 탭은 아래로 튀어나옴
  const VIEW = { x: 376, y: 30, w: 724, h: 1000 };  // 책(x 384~1056) + 종이 밖으로 나온 인덱스 끝(~1100, 희주 12/14 납작한 인덱스)
  const below = document.getElementById("below");
  const job = document.getElementById("job-line");
  function fit() {
    const vw = document.querySelector(".stage").clientWidth;   // 스크롤바 자리를 뺀 실제 무대 폭
    const vh = window.innerHeight;
    const s = Math.min(vw / VIEW.w, vh / VIEW.h);
    // 높이에 맞춰질 땐 책(가운데 x 720)을 화면 가운데에, 탭이 화면 밖으로 나가지 않게
    let tx = vw / 2 - 720 * s;
    tx = Math.min(tx, vw - (VIEW.x + VIEW.w) * s);
    tx = Math.max(tx, -VIEW.x * s);
    const ty = (vh - VIEW.h * s) / 2 - VIEW.y * s;
    scene.style.setProperty("--s", s);
    scene.style.setProperty("--tx", `${tx}px`);
    scene.style.setProperty("--ty", `${ty}px`);
    job.style.setProperty("--job-top", `${ty + 58 * s}px`);
    // 팝업 크기를 책 크기에 맞춤(책보다 조금 작게)
    document.documentElement.style.setProperty("--book-w", `${672 * s}px`);
    document.documentElement.style.setProperty("--book-h", `${900 * s}px`);
    below.style.setProperty("--below-top", `${ty + 1030 * s + 8}px`);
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
    els: ["ab", "ak", "p1"].map((k) => document.getElementById(`${k}-${id}`)).filter(Boolean),
    delay,
  }));
  riseGroups.forEach((g) => g.els.forEach((el) => el.classList.add("rise")));

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  // 스크롤 진행(전체 0~1): 표지 넘김 → 글자 올라옴 → S02 머묾 → 장 1 넘김(S03) → 머묾 → 장 2 넘김(S04) → 머묾
  const SEG = { cover: [0, 0.16], rise: [0.16, 0.28], leaf1: [0.38, 0.54], leaf2: [0.68, 0.84] };
  const seg = (p, [a, b]) => clamp((p - a) / (b - a));
  const spreads = {
    s02: { els: [hit] },
    s03: { els: [document.getElementById("s03-top"), document.getElementById("s03-bottom")] },
    s04: { els: [document.getElementById("s04-top"), document.getElementById("s04-bottom")] },
  };
  let current = null;
  // 인덱스(장 오른쪽 옆면): 어느 장에 붙어 있는지(leaf 번호, null = 넘기지 않는 마지막 장)와 장 위 끝에서의 자리
  const NAV = [["s02", 0, 40], ["s03", 1, 128], ["s04", null, 216]].map(([go, leaf, t]) => ({
    btn: document.querySelector(`.tabnav__btn[data-go="${go}"]`), leaf, t,
  }));

  function update() {
    const max = track.offsetHeight - window.innerHeight;
    const p = max > 0 ? clamp(window.scrollY / max) : 1;
    const flip = seg(p, SEG.cover);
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
    scene.style.setProperty("--pages", flip > 0 ? "1" : "0");
    scene.classList.toggle("is-open", flip >= 0.5);   // 탭: 덮이면 번호만, 펼치면 글자
    coverHit.hidden = flip > 0;   // 표지가 넘어가기 시작하면 누르는 자리 없앰
    const shown = clamp((flip - 0.6) / 0.4);
    job.style.setProperty("--below", shown.toFixed(3));
    // 휴대폰 소개 문장은 자기소개 장(S02)에서만: 다음 장으로 넘어가기 시작하면 사라짐
    below.style.setProperty("--below", (shown * (1 - clamp(seg(p, SEG.leaf1) * 3))).toFixed(3));
    // 표지가 반을 넘기 전에는 표지(앞)가 위, 넘긴 뒤에는 넘어간 장들이 그 위에 쌓임
    leaf.style.zIndex = flip < 0.5 ? "50" : "10";
    scene.style.setProperty("--rings-top", flip < 0.5 ? "512px" : "0px");

    const t = seg(p, SEG.rise);
    riseGroups.forEach((g) => {
      const r = reduce.matches ? (flip >= 1 ? 1 : 0) : ease(clamp((t - g.delay) / 0.5));
      g.els.forEach((el) => el.style.setProperty("--rise", r.toFixed(3)));
    });

    // 장 넘김: 아래쪽에 있을 땐 먼저 넘길 장이 위, 위로 넘어가면 나중에 넘긴 장이 위
    const f = [seg(p, SEG.leaf1), seg(p, SEG.leaf2)];
    let flipped = 0;
    const state = [];
    leaves.forEach((el, i) => {
      const deg = reduce.matches ? (f[i] >= 0.5 ? 180 : 0) : ease(f[i]) * 180;
      const curling = !reduce.matches && f[i] > 0 && f[i] < 1;
      state[i] = { deg, curling };
      el.classList.toggle("is-curling", curling);
      if (curling) {
        el.style.setProperty("--angle", "0deg");
        setCurl(curls[i], deg);
      } else {
        el.style.setProperty("--angle", `${deg.toFixed(2)}deg`);
      }
      el.style.setProperty("--shade", "0");
      // 아래쪽에 있을 땐 먼저 넘길 장이 위(38, 36), 위로 넘어가면 나중에 넘긴 장이 위(11, 12)
      const z = deg < 90 ? 40 - 2 * (i + 1) : 10 + (i + 1);
      el.style.zIndex = String(z);
      const sh = curls[i].shadow;
      sh.style.zIndex = String(39 - 2 * (i + 1));
      const r = Math.sin((deg * Math.PI) / 180);
      sh.style.setProperty("--fs-a", (deg < 90 ? 0.32 * r : 0.18 * r).toFixed(3));
      sh.style.setProperty("--fs-len", `${(40 + 320 * r).toFixed(0)}px`);
      if (deg >= 90) flipped++;
    });
    // 종이 단면 두께: 아래쪽 = 아직 안 넘긴 장 + 마지막 장, 위쪽 = 넘긴 장
    scene.style.setProperty("--lower-n", String(leaves.length - flipped + 1));
    scene.style.setProperty("--upper-n", String(flipped));

    // 인덱스 누르는 자리: 그 인덱스가 붙은 장이 넘어갔으면 위 장 쪽(거꾸로 붙은 자리), 아니면 아래 장 쪽.
    // 장이 휘며 넘어가는 동안엔 잠깐 숨김
    NAV.forEach(({ btn, leaf: li, t }) => {
      const st = li === null ? { deg: 0, curling: false } : state[li];
      btn.hidden = st.curling;
      const y = st.deg >= 90 ? 512 - (t + 36) : 512 + t;   // 인덱스 높이 36px(희주 12/14)
      btn.style.setProperty("--y", `${y - 26}px`);         // 누르는 자리 88px을 인덱스 가운데에
    });

    // 지금 펼쳐져 멈춘 장만 누를 수 있음(넘기는 중엔 없음)
    let now = null;
    if (flip >= 1 && f[0] === 0) now = "s02";
    else if (f[0] >= 1 && f[1] === 0) now = "s03";
    else if (f[1] >= 1) now = "s04";
    if (now !== current) {
      Object.entries(spreads).forEach(([key, sp]) => {
        sp.els.forEach((el) => {
          if (el === hit) el.hidden = key !== now;
          else el.inert = key !== now;
          // 장이 펼쳐질 때 한 번만 반응(OPEN 스티커가 톡)
          el.classList.toggle("is-arrived", key === now);
        });
      });
      current = now;
      NAV.forEach(({ btn }) => {
        if (btn.dataset.go === now) btn.setAttribute("aria-current", "page");
        else btn.removeAttribute("aria-current");
      });
    }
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

  // 누르면(클릭·탭·Enter) 팝업이 뿅. Esc·닫기·바깥 누르면 닫히고 초점은 누른 자리로 돌아감
  let opener = null;
  function openFrom(btn, d) {
    opener = btn;
    openPopup(d);
  }
  hit.addEventListener("click", () => openFrom(hit, dialog));
  document.querySelectorAll("[data-open]").forEach((btn) => {
    btn.addEventListener("click", () => openFrom(btn, document.getElementById(btn.dataset.open)));
  });
  document.querySelectorAll("dialog").forEach((d) => {
    d.querySelector("[data-close]").addEventListener("click", () => d.close());
    // 바깥을 눌러도 닫지 않음: 닫기 버튼과 Esc로만 닫힘(REQ-06-10)
    d.addEventListener("close", () => { if (opener) opener.focus(); });
  });

  // 인덱스 탭 누르면 그 작업 장으로(REQ-02-01). 기본 스크롤로 이동하므로 키보드 스크롤 키와도 같은 길
  // 표지 누르면 S02까지 넘어감(글자 올라옴까지 끝난 자리)
  const coverHit = document.getElementById("cover-hit");
  coverHit.addEventListener("click", () => {
    const max = track.offsetHeight - window.innerHeight;
    window.scrollTo({ top: max * ((SEG.rise[1] + SEG.leaf1[0]) / 2), behavior: reduce.matches ? "auto" : "smooth" });
  });
  const STOP = { s02: (SEG.rise[1] + SEG.leaf1[0]) / 2, s03: (SEG.leaf1[1] + SEG.leaf2[0]) / 2, s04: (SEG.leaf2[1] + 1) / 2 };
  document.querySelectorAll("[data-go]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const max = track.offsetHeight - window.innerHeight;
      window.scrollTo({ top: max * STOP[btn.dataset.go], behavior: reduce.matches ? "auto" : "smooth" });
    });
  });

  fit();
  update();
  window.addEventListener("resize", () => { fit(); update(); });
  window.addEventListener("scroll", update, { passive: true });
  reduce.addEventListener("change", update);
})();
