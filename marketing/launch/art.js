/* "Meet HireLens": everything that is drawn. The motion is in film.js; both are
   classic scripts and share one scope. */
"use strict";
const $ = (id) => document.getElementById(id);
const icon = (n, size, color = "currentColor", sw = 2) =>
  `<svg width=${size} height=${size} viewBox="0 0 24 24" fill=none stroke="${color}" stroke-width=${sw} stroke-linecap=round stroke-linejoin=round>${ICONS[n] || ""}</svg>`;
const mark = (h, color, id = "") =>
  `<svg class=mark ${id ? `id=${id}` : ""} width=${h} height=${h} viewBox="0 0 64 64" fill="${color}">${LOGO.map((d, i) => `<path class=m${i} d="${d}"/>`).join("")}</svg>`;
const tri = (c = "#0A78FF", s = 50) =>
  `<svg width=${s} height=${s} viewBox="-25 -25 50 50"><path d="M-15 -17 L20 0 L-15 17 Z" fill="${c}" stroke="${c}" stroke-width=7 stroke-linejoin=round /></svg>`;
const cur = (s = 34) =>
  `<svg width=${s} height=${s * 1.3} viewBox="0 0 24 31"><path d="M2 1.5 L2 24 L7.6 18.8 L11.4 28 L15.3 26.4 L11.5 17.4 L19.4 17.2 Z" fill="#111" stroke="#fff" stroke-width=1.8 stroke-linejoin=round /></svg>`;
const LIGHTS = (x, y, d, gap) => ["#FF5F57", "#FEBC2E", "#28C840"].map((c, i) => `<i style="position:absolute;left:${x + i * gap}px;top:${y}px;width:${d}px;height:${d}px;border-radius:50%;background:${c}"></i>`).join("");
const ORB_BG = "radial-gradient(circle at 34% 28%,#CFE3FF 0,#7FB2FF 20%,#3B82FB 46%,#0B5CF0 74%,#0448C8 100%)";

/* ------------------------------------------------------------------ words */
const NAME = "Meet HireLens";
const TAG = "hey, job seeker! (^‿^)";
const SUB = ["your", "cv,", "read", "against", "the", "job", "you", "want"];
const NOTE = [
  "Meet HireLens. Your CV, read against",
  " the job you want, so you know",
  " what is missing.",
  "It reads the whole job, so you can check",
  " your fit, improve any line, and track",
  " every application.",
  "And it shows you exactly what to do next.",
  "But HireLens doesn't just give you a score.",
  "Give it a job, and it shows you",
  " what to change, line by line.",
  "Practise your interviews out loud,",
  " before the real one.",
  "It checks every line, ranks every fix,",
  " and gives you feedback",
  " on every answer.",
  "Your CV. Your interview. Your next step.",
  "Meet HireLens.",
];
const HL = 7; // the highlighted line
const S6 = ["Give", "it", "a", "Job"];
const S7 = "and it shows you what to change, line by line.".split(" ");
const QUESTIONS = ["does my cv fit this job?", "what should this line say?", "where are my applications?"];
const CARDS = [
  ["list-checks", "#F6F6AE", "#5B6112", "It checks every line", "See the line in your CV behind each point."],
  ["list-ordered", "#F3C4F0", "#8A2F86", "It ranks every fix", "The one worth the most comes first."],
  ["message-circle-heart", "#9CC6FF", "#0B3F9C", "It gives you feedback", "Practise out loud, with notes on every answer."],
];

/* ---------------------------------- the employers, as tiles, from the landing page */
const EMP_PX = { sm: 92, md: 106, lg: 120 };
/* centre while the shot is wide, centre in the close shot (same order as the page) */
const EMP = [
  [[190, 150], [150, 164]], [[408, 300], [424, 122]], [[150, 446], [108, 474]], [[384, 612], [412, 956]], [[194, 804], [152, 868]],
  [[1730, 140], [1774, 156]], [[1514, 292], [1226, 126]], [[1770, 434], [1808, 446]], [[1540, 602], [1508, 962]], [[1724, 792], [1792, 934]],
];
const EMP_NOTE = ["Companies people apply to with HireLens.", "They are not our customers or partners."];
const empTile = (e) => `<div style="width:${EMP_PX[e.size]}px;height:${EMP_PX[e.size]}px;border-radius:38px;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 1.5px rgba(10,20,40,.06),0 4px 8px rgba(10,30,70,.06),0 22px 44px -10px rgba(10,30,80,.28)">${e.svg}</div>`;

/* ------------------------------------------------------------ app windows */
const winFrame = (id, title, body) => `<div class=win id=${id}><div class=tb>${LIGHTS(14, 13, 12, 20)}${title}</div><div class=body>${body}</div></div>`;
const eyebrow = (n, s) => `<div style="position:absolute;left:24px;top:24px;font-size:14.5px;font-weight:620;letter-spacing:.09em;color:var(--brand);display:flex;gap:8px;align-items:center">${icon(n, 18, "#0356EB", 2.2)}${s}</div>`;
const XR = [["Professional backend engineering", "Shown", "pos"], ["Python", "Partly shown", "cau"], ["Query performance", "Missing", "neg"], ["Relational databases", "Shown", "pos"], ["AWS", "Listed, not shown", "cau"]];
const CL = { pos: ["#E7F8EC", "#16713A"], cau: ["#FFF3E0", "#8A4B00"], neg: ["#FFE9E7", "#B4281E"] };
const RING_R = 62, RING_C = 2 * Math.PI * RING_R;
/* The figures are the app's own, from the public example: 72%, 7 points, 2/3/4/4 of 13. */
const xrayBody = () => `<div class=card style="left:28px;top:26px;width:262px;height:524px">${eyebrow("scan-search", "X-RAY")}
<svg style="position:absolute;left:56px;top:74px" width=150 height=150 viewBox="-75 -75 150 150"><circle r=${RING_R} fill=none stroke="#E8EAF1" stroke-width=17 /><circle class=ring r=${RING_R} fill=none stroke="#1FA774" stroke-width=17 stroke-linecap=round transform="rotate(-90)" stroke-dasharray="0 999"/></svg>
<div class=pct style="position:absolute;left:56px;top:74px;width:150px;line-height:150px;text-align:center;font-size:40px;font-weight:680;letter-spacing:-.04em">0%</div>
<div style="position:absolute;left:26px;top:250px;font-size:23px;font-weight:620;letter-spacing:-.02em">Good match</div><div style="position:absolute;left:26px;top:284px;width:212px;font-size:16.5px;line-height:1.4;color:var(--muted)">How much of this job your CV shows. Not your chance of being hired.</div>
<div style="position:absolute;left:26px;top:396px;font-size:16px;font-weight:560">13 things asked for</div><div class=seg style="position:absolute;left:26px;top:428px;width:210px;height:13px;border-radius:7px;overflow:hidden;display:flex"><i style="flex:2;background:#2FB26B"></i><i style="flex:3;background:#F8A51B"></i><i style="flex:4;background:#EF5B50"></i><i style="flex:4;background:#AFC8EE"></i></div><div style="position:absolute;left:26px;top:454px;font-size:15px;line-height:1.5;color:var(--muted)">2 strong · 3 partial<br>4 missing · 4 nice-to-have</div></div>
<div class=card style="left:312px;top:26px;width:586px;height:524px"><div style="position:absolute;left:24px;top:24px;width:530px;font-size:29px;line-height:1.16;font-weight:660;letter-spacing:-.035em">You can gain 7 points just by rewording your CV.</div><div style="position:absolute;left:24px;top:106px;font-size:17px;color:var(--muted)">Senior Software Engineer, Payments</div>${XR.map((r, i) => `<div class="row xr" style="top:${150 + i * 72}px;height:72px;font-size:21px">${r[0]}<b style="background:${CL[r[2]][0]};color:${CL[r[2]][1]};font-size:17.5px;padding:7px 14px">${r[1]}</b></div>`).join("")}</div>`;
const CVL = [["Meridian Payments", 1], ["Senior Backend Engineer, 2022 to now", 2], ["Led the migration of the core ledger", 0], ["Responsible for the nightly batch", 3], ["reconciliation job.", 3], ["Implemented Python tooling for schema", 0], ["validation across ingestion sources.", 0]];
const CVY = [96, 130, 182, 246, 280, 344, 378];
const fixBody = () => `<div class=card style="left:28px;top:26px;width:470px;height:524px;border-radius:8px"><div style="position:absolute;left:30px;top:26px;font-size:27px;font-weight:700;letter-spacing:-.03em">Alex Morgan</div><div style="position:absolute;left:30px;top:66px;height:3px;width:60px;background:var(--brand)"></div>${CVL.map((l, i) => `<div style="position:absolute;left:30px;top:${CVY[i]}px;line-height:30px;font-size:${l[1] === 1 ? 23 : l[1] === 2 ? 19 : 21.5}px;font-weight:${[430, 640, 440, 540][l[1]]};letter-spacing:-.02em;color:${["#4b5260", "#0B0D12", "#5B6270", "#0B0D12"][l[1]]};white-space:pre">${l[0]}</div>`).join("")}${[0, 1, 2].map((i) => `<div style="position:absolute;left:30px;top:${440 + i * 24}px;width:${[380, 330, 360][i]}px;height:8px;border-radius:4px;background:#EBEEF4"></div>`).join("")}
<svg style="position:absolute;left:0;top:0" width=470 height=524 fill=none stroke="#FF5A6E" stroke-opacity=.85 stroke-width=6 stroke-linecap=round><path class=st1 d="M28 279 C120 275 250 283 372 277" pathLength=100 stroke-dasharray="0 200"/><path class=st2 d="M28 313 C90 309 150 317 214 312" pathLength=100 stroke-dasharray="0 200"/></svg></div>
<div class="card sug" style="left:520px;top:26px;width:378px;height:524px">${eyebrow("pen-line", "IMPROVE THIS LINE")}<div style="position:absolute;left:24px;top:66px;width:330px;font-size:20px;line-height:1.38;color:#8A909C;text-decoration:line-through;text-decoration-color:#FF5A6E">Responsible for the nightly batch reconciliation job.</div>
<div style="position:absolute;left:24px;top:150px;width:330px;font-size:25px;line-height:1.36;font-weight:560;letter-spacing:-.025em">Owned the nightly batch reconciliation job, which <span style="background:#E6EFFF;color:#0356EB;border-radius:6px;padding:0 5px;-webkit-box-decoration-break:clone;box-decoration-break:clone">[what changed as a result]</span>.</div><div style="position:absolute;left:24px;top:350px;width:330px;font-size:17px;line-height:1.42;color:var(--muted)">Add what changed because of this work: a number, or a problem that stopped.</div><div style="position:absolute;left:24px;bottom:26px;height:52px;border-radius:26px;background:var(--brand);color:#fff;font-size:19px;font-weight:580;line-height:52px;padding:0 30px">Accept</div><div style="position:absolute;left:150px;bottom:26px;height:52px;line-height:52px;font-size:19px;font-weight:560;color:#5b6270;padding:0 22px">Edit</div></div>`;
const BD = [["Not sent yet", "#8E94A3", ["Backend Engineer|Getting ready"]], ["Applied", "#3B82F6", ["Platform Engineer|Applied 24 days ago", "Software Engineer|Applied last month"]], ["Interview", "#FF9500", ["Senior Engineer|Thursday, 10:30", "Staff Engineer|Final interview"]], ["Offer", "#34C759", ["Backend Engineer|Offer received"]]];
const boardBody = () => `<div class=bd style="position:absolute;inset:0;transform-origin:0 0"><div style="position:absolute;left:28px;top:24px;font-size:30px;font-weight:680;letter-spacing:-.04em">My Applications</div>${BD.map((c, i) => `<div style="position:absolute;left:${26 + i * 220}px;top:84px;width:208px;height:470px;border-radius:20px;border:1.3px solid #E2E6EF;background:rgba(255,255,255,.5)"><div style="position:absolute;left:18px;top:16px;font-size:17px;font-weight:600;display:flex;gap:9px;align-items:center"><i style="width:10px;height:10px;border-radius:50%;background:${c[1]}"></i>${c[0]}</div>${c[2].map((x, j) => { const [a, b] = x.split("|"); return `<div class=card style="left:12px;top:${54 + j * 128}px;width:184px;height:116px;border-radius:16px"><div style="position:absolute;left:16px;top:16px;width:30px;height:30px;border-radius:9px;background:#E9F0FE;display:grid;place-items:center">${icon("briefcase", 17, "#0356EB", 2.2)}</div><div style="position:absolute;left:16px;top:54px;font-size:16.5px;font-weight:600;letter-spacing:-.02em;white-space:pre">${a}</div><div style="position:absolute;left:16px;top:80px;font-size:14.5px;color:${c[0] === "Offer" ? "#16713A" : "#6b7280"};white-space:pre">${b}</div></div>`; }).join("")}</div>`).join("")}<div class="lab tip" style="left:645px;top:268px;background:var(--brand);font-size:13.6px;padding:8px 12px;line-height:1.4;border-radius:8px">Interview on Thursday at 10:30.
Your questions are ready to practise.</div></div>`;

/* --------------------------------------------------- interviewers' faces */
const FC = [["#2FC08A", "#0F8F61"], ["#4F78EE", "#2346B4"], ["#A48CF5", "#7457D6"], ["#FFCB5C", "#F0A21E"], ["#FF8A78", "#E55B48"], ["#FFA6C8", "#E86FA2"], ["#7CC8FF", "#3795EA"]];
const face = (i) => {
  const [a, b] = FC[i], l = i % 2 ? 4 : -2;
  const eye = (x) => `<ellipse cx=${x} cy=72 rx=17 ry=18 fill="#fff"/><circle cx=${x + l} cy=74 r=10.5 fill="#14161C"/><circle cx=${x + l + 3.5} cy=70 r=3.6 fill="#fff"/>`;
  const hair = {
    0: `<path d="M13 62 Q6 30 34 20 Q36 6 60 10 Q78 2 92 16 Q116 22 118 60 Q104 34 84 40 Q66 28 48 40 Q28 36 13 62Z" fill="${b}"/>`,
    3: `<circle cx=22 cy=26 r=19 fill="${b}"/><circle cx=110 cy=26 r=19 fill="${b}"/>`,
    4: `<path d="M62 18 Q52 -4 74 -8 Q68 2 76 16Z" fill="${b}"/>`,
    5: `<circle cx=66 cy=8 r=18 fill="${b}"/>`,
    6: `<path d="M16 50 Q22 10 66 10 Q110 10 116 50 Q66 34 16 50Z" fill="${b}"/><path d="M66 38 Q104 38 126 52 Q98 48 66 48Z" fill="${b}"/>`,
  }[i] || "";
  const over = {
    1: `<g fill=none stroke="#0B0D12" stroke-width=5><circle cx=47 cy=72 r=22 /><circle cx=87 cy=72 r=22 /></g>`,
    2: `<path d="M13 72 Q14 14 66 14 Q118 14 119 72" fill=none stroke="#F4F6FB" stroke-width=8 stroke-linecap=round /><rect x=4 y=60 width=18 height=34 rx=9 fill="#F4F6FB"/><rect x=110 y=60 width=18 height=34 rx=9 fill="#F4F6FB"/><path d="M14 92 Q20 114 48 112" fill=none stroke="#F4F6FB" stroke-width=5 stroke-linecap=round /><circle cx=50 cy=112 r=6 fill="#F4F6FB"/>`,
  }[i] || "";
  const mouth = ["M54 102 Q66 112 78 102", "M56 105 H76", "M58 102 Q66 109 74 102", "M50 101 Q66 118 82 101", "M57 106 Q66 100 75 106", "M55 102 Q66 111 77 102", "M56 104 Q66 109 76 104"][i];
  return `<svg width=132 height=132 viewBox="0 0 132 132"><defs><radialGradient id=fg${i} cx=.36 cy=.28 r=.85><stop offset=0 stop-color="${a}"/><stop offset=1 stop-color="${b}"/></radialGradient></defs>${i === 0 || i === 6 ? "" : hair}<circle cx=66 cy=72 r=56 fill="url(#fg${i})" stroke="#07080B" stroke-width=4 />${i === 0 || i === 6 ? hair : ""}${eye(47)}${eye(87)}${over}<path d="${mouth}" fill=none stroke="#14161C" stroke-width=5 stroke-linecap=round /></svg>`;
};
const QS = { Behavioural: ["Tell me about a difficult tradeoff.", "When did you disagree with your team?", "What did you get wrong, and why?", "How do you handle a missed deadline?"], Technical: ["Walk me through your ledger migration.", "Your closest work to query tuning?", "How did you know it was working?", "What would you rebuild today?"] };
const coachBody = (cat) => `<div style="position:absolute;left:-104px;top:214px;width:196px;height:196px;border-radius:50%;background:${ORB_BG}"></div><div style="position:absolute;left:150px;top:62px;font-size:32px;font-weight:680;letter-spacing:-.04em">Interview Coach</div><div style="position:absolute;left:150px;top:112px;font-size:20px;color:var(--muted);white-space:pre">Questions for this job</div>
${["Behavioural", "Technical"].map((c, i) => `<div style="position:absolute;left:${150 + i * 356}px;top:160px;width:340px;height:112px;border-radius:20px;background:${c === cat ? "#EAF1FF" : "#fff"};box-shadow:0 0 0 ${c === cat ? "3px #0356EB" : "1.5px #E2E6EF"}"><div style="position:absolute;left:24px;top:20px">${icon(i ? "layers" : "message-square-text", 30, c === cat ? "#0356EB" : "#8A909C", 2.2)}</div><div style="position:absolute;left:24px;top:64px;font-size:23px;font-weight:610;letter-spacing:-.02em;color:${c === cat ? "#0356EB" : "#0B0D12"}">${c}</div></div>`).join("")}
${QS[cat].map((q, i) => `<div class="card qrow" style="left:150px;top:${296 + i * 92}px;width:700px;height:78px;border-radius:18px"><div style="position:absolute;left:20px;top:19px;width:40px;height:40px;border-radius:50%;background:#EAF1FF;color:#0356EB;font-size:18px;font-weight:650;text-align:center;line-height:40px">${i + 1}</div><div style="position:absolute;left:78px;top:0;line-height:78px;font-size:23px;font-weight:520;letter-spacing:-.022em;white-space:pre">${q}</div></div>`).join("")}`;

/* ------------------------------------------------ the widgets of scene 10 */
const W10 = (() => {
  const cal = `<svg width=225 height=212 viewBox="0 0 225 212"><rect width=225 height=212 rx=13 fill="#F3F4F7"/><path d="M0 13Q0 0 13 0H212Q225 0 225 13V48H0Z" fill="#7DB3FA"/><g fill="#fff"><circle cx=26 cy=24 r=6 /><circle cx=45 cy=24 r=6 /><circle cx=64 cy=24 r=6 /></g>${Array.from({ length: 18 }, (_, i) => `<rect x=${26 + (i % 5) * 39} y=${70 + Math.floor(i / 5) * 34} width=20 height=20 rx=3 fill="${i === 8 ? "#0356EB" : "#D6D9E0"}"/>`).join("")}</svg>`;
  const tool = `<div style="width:102px;height:292px;border-radius:13px;background:#C3DEFC;display:flex;flex-direction:column;align-items:center;justify-content:space-around;padding:16px 0">${icon("file-text", 48, "#0B0D12", 2)}${icon("mic", 48, "#0B0D12", 2)}${icon("list-checks", 48, "#0B0D12", 2)}</div>`;
  const seg = `<div style="width:333px;height:95px;border-radius:15px;background:#EEEFF2;box-shadow:0 3px 10px rgba(20,30,60,.08);display:flex;align-items:center;justify-content:space-around;padding:0 10px">${icon("mouse-pointer-2", 34, "#2b2f38", 2.2)}<div style="width:100px;height:72px;border-radius:12px;background:linear-gradient(#7DB6FF,#1769F5);display:grid;place-items:center">${icon("scan-search", 40, "#fff", 2.3)}</div>${icon("sliders-horizontal", 36, "#2b2f38", 2.2)}</div>`;
  const sl = `<div style="width:382px;height:58px;border-radius:12px;background:#F1F2F5;box-shadow:0 3px 10px rgba(20,30,60,.07);position:relative"><div style="position:absolute;left:28px;right:28px;top:24px;height:10px;border-radius:5px;background:#C9CDD6"></div><div style="position:absolute;left:28px;width:188px;top:24px;height:10px;border-radius:5px;background:#0356EB"></div><div style="position:absolute;left:198px;top:11px;width:36px;height:36px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(20,30,60,.3)"></div></div>`;
  const dd = `<div style="width:233px;height:129px;border-radius:8px;background:#EBECF0;position:relative"><div style="position:absolute;right:26px;top:20px">${icon("chevron-down", 32, "#2b2f38", 2.4)}</div>${[[118, 30], [70, 56], [118, 82]].map(([w, y]) => `<div style="position:absolute;left:28px;top:${y}px;width:${w}px;height:13px;border-radius:7px;background:#CDD0D8"></div>`).join("")}</div>`;
  const mini = `<div style="width:255px;height:92px;border-radius:10px;background:#F0F1F4;position:relative"><div style="position:absolute;left:12px;top:14px;width:62px;height:64px;border-radius:6px;background:linear-gradient(135deg,#C9CCD4,#E2E4EA)"></div><div style="position:absolute;left:84px;top:30px;width:146px;height:11px;border-radius:6px;background:#D0D3DB"></div><div style="position:absolute;left:84px;top:52px;width:100px;height:11px;border-radius:6px;background:#D0D3DB"></div></div>`;
  const sw = `<div style="width:218px;height:80px;border-radius:13px;background:#F0F1F4;box-shadow:0 3px 10px rgba(20,30,60,.08);display:flex;gap:14px;align-items:center;justify-content:center">${["#0356EB", "#9CC6FC", "#DADCE2"].map((c) => `<i style="width:54px;height:54px;border-radius:9px;background:${c}"></i>`).join("")}</div>`;
  const tl = `<svg width=1000 height=420 viewBox="0 0 1000 420"><rect x=1.5 y=1.5 width=997 height=417 rx=14 fill="#E9EAED" stroke="#C9CCD3" stroke-width=3 /><g stroke="#CFD2D9" stroke-width=2><path d="M20 92H1000M20 214H1000M20 336H1000"/><path stroke-dasharray="5 6" d="M160 20V400M400 20V400M640 20V400M880 20V400"/></g><g fill="#A9ADB7"><circle cx=70 cy=152 r=17 /><circle cx=70 cy=276 r=17 /></g><g fill="#7DB3FA"><rect x=160 y=113 width=530 height=76 rx=8 /><rect x=722 y=113 width=260 height=76 rx=8 /><rect x=470 y=238 width=420 height=74 rx=8 /></g></svg>`;
  return [["cal", cal, 250, 866, 225, 212], ["tool", tool, 269, 254, 102, 292], ["seg", seg, 819, 232, 333, 95], ["sl", sl, 1511, 180, 382, 58], ["dd", dd, 1618, 330, 233, 129], ["mini", mini, 632, 831, 255, 92], ["sw", sw, 983, 766, 218, 80], ["tl", tl, 1648, 955, 1000, 420]];
})();
const DOTS16 = (() => {
  const xs = [495, 585, 742, 1178, 1335, 1428], o = [];
  for (const y of [406, 674]) xs.forEach((x, i) => o.push({ x, y, k: [2, 1, 0, 0, 1, 2][i], row: 0, sx: i < 3 ? 844 : 1076 }));
  for (const y of [311, 772]) for (const x of [495, 1428]) o.push({ x, y, k: 3, row: 1, sy: y < 540 ? 406 : 674 });
  return o;
})();
const RINGC = Array.from({ length: 16 }, (_, i) => ["#34A853", "#F9B429", "#6AA8FF", "#34A853", "#E5483D", "#0356EB", "#F9B429", "#6AA8FF", "#34A853", "#E5483D", "#0356EB", "#F9B429", "#6AA8FF", "#34A853", "#E5483D", "#0356EB"][i]);
const DOCK = [["house", "#fff", "#0356EB"], ["file-text", "#FDE3CF", "#8A4B16"], ["scan-search", "#0356EB", "#fff"], ["pen-line", "#FBE0EC", "#8A2F57"], ["list-checks", "#DDF5E6", "#1C6B40"], ["network", "#E8E1FA", "#4C3A88"], ["briefcase", "#D9ECFD", "#17508A"], ["calendar", "#fff", "#FF3B30"], ["mic", "#0B5CF0", "#fff"], ["message-square-text", "#E6F6D8", "#426B1C"], ["mail", "#fff", "#0356EB"], ["settings", "#E9EBF1", "#4b5260"]];

/* ------------------------------------------------------------------- page */
const spans = (s, cls = "") => [...s].map((c) => `<span ${cls}>${c}</span>`).join("");
$("stage").innerHTML = `
<div class=sc id=s1>
 <div class=fill id=s1f><div class=fill id=s1sky style="background:url(art/sky-open.jpg) center/cover"></div></div>
 <div class=fill id=s1o1 style="background:linear-gradient(#FBC662 0,#FFDFA0 26%,#DCE9FF 60%,#F3F8FF)"></div><div class=fill id=s1o2 style="mix-blend-mode:multiply;background:radial-gradient(ellipse 75% 70% at 50% 34%,#E4EEFF 0,#F7DDEA 52%,#F4A983 100%)"></div>
 <div class=fill id=s1emp style="transform-origin:960px 540px">${EMPLOYERS.map((e, i) => `<div class=abs id=em${i}><div style="transform:translate(-50%,-50%)">${empTile(e)}</div></div>`).join("")}</div><div class=abs id=s1note style="left:0;width:1920px;top:1020px;text-align:center;font-size:27px;line-height:38px;font-weight:480;letter-spacing:-.01em;color:#0B2A5C">${EMP_NOTE.join(" ")}</div>
 <div class=fill id=s1txt style="transform-origin:0 0"><div class=abs id=s1logo>${mark(132, "#fff", "mk1")}</div><div class=title id=s1t style="font-size:122px">${spans(NAME)}</div><div class=caret id=s1c></div></div>
 <div class=fill id=s1sub>${SUB.map((w, i) => `<span class=word id=sw${i}>${w}</span>`).join("")}</div>
 <div class=tagbox id=s1tag></div><div class=tagtxt id=s1tt>${spans(TAG, 'style="display:inline-block;white-space:pre"')}</div>
 <div class=ptr id=s1p>${tri()}</div>
</div>
<div class="sc paper" id=s2></div>
<div class=sc id=s3><div class="fill paper" id=s3bg></div><div id=desk><div class=fill id=dwall style="background:url(art/wallpaper.jpg) center/cover"></div><div class=fill><div id=bar>${mark(30, "#0b1b3a")}<b style="font-weight:680;margin-left:-20px">HireLens</b><span>Dashboard</span><span>My CVs</span><span>Job Matches</span><span>Applications</span><span>Interview Coach</span><span style="margin-left:auto">Mon 23 Nov&nbsp;&nbsp;9:41</span></div>
 <div class=abs id=dL style="transform-origin:0 0">${winFrame("wL", "Improve CV", fixBody())}</div><div class=abs id=dR style="transform-origin:0 0">${winFrame("wR", "Application X-Ray", xrayBody())}</div><div class=abs id=dB style="transform-origin:0 0">${winFrame("wB", "My Applications", boardBody())}</div>
 <div id=dock><div class=in>${DOCK.map(([n, b, c]) => `<div class=app style="background:${b}">${icon(n, 38, c, 2)}</div>`).join("")}</div></div></div></div><div id=rim></div></div>
<div class="sc paper" id=s4><div class=abs id=w4a>${winFrame("wa", "Application X-Ray", xrayBody())}</div><div class=abs id=w4b>${winFrame("wb", "Improve CV", fixBody())}</div><div class=abs id=w4c>${winFrame("wc", "My Applications", boardBody())}</div>
 ${QUESTIONS.map((q, i) => `<div class="bub q" id=q${i}><svg style="position:absolute;right:-10px;bottom:-11px" width=34 height=30 viewBox="0 0 34 30"><path d="M4 8 Q18 14 32 27 Q12 28 2 18Z" fill="#8FBBFF" stroke="#5E98F5" stroke-width=1.5 /></svg><i style="position:absolute;right:1px;bottom:1px;width:40px;height:24px;border-radius:0 0 16px 0;background:#93BEFF"></i><span style="position:relative">${q}</span></div><div class="bub a" id=a${i}><svg style="position:absolute;left:0;bottom:-12px" width=32 height=28 viewBox="0 0 32 28"><path d="M28 8 Q12 12 3 25 Q22 26 30 14Z" fill="#FFB488" stroke="#EE8A4F" stroke-width=1.5 /></svg><i style="position:absolute;left:10px;bottom:1px;width:36px;height:16px;background:#FFB78D"></i><span style="position:relative">on it!</span></div>`).join("")}
 <div class=ptr id=s4r></div><div class=ptr id=s4p>${cur(30)}</div><div class=ptr id=s4b>${tri("#0A78FF", 30)}</div><div class=lab id=s4l style="left:0;top:0;background:#0356EB;font-size:21px;padding:8px 15px"></div></div>
<div class="sc paper" id=s5><div class=fill id=s5c style="transform-origin:960px 546px"><div id=note><div class=hd>${LIGHTS(24, 23, 14, 30)}<div style="position:absolute;left:0;right:0;top:0;line-height:60px;text-align:center;font-size:21px;color:#B6B08A">notes</div></div><div class=hl id=hl></div>${NOTE.map((l, i) => `<div class=ln id=n${i} style="top:${78 + i * 46}px">${l}</div>`).join("")}<div class=ln id=hlt style="top:${78 + HL * 46}px;color:#0B0D12;-webkit-text-stroke:.5px #0B0D12;overflow:hidden">${NOTE[HL]}</div></div></div></div>
<div class="sc paper" id=s6><div class=fill id=s6d style="transform-origin:960px 540px">${DOTS16.map((_, i) => `<div class=dot id=d6${i} style="width:19px;height:19px;margin:-9.5px;background:#2B7BFF"></div>`).join("")}</div><div class=abs style="top:512px">${S6.map((w, i) => `<span class=seq id=g${i} style="font-size:44px;font-weight:440;letter-spacing:-.01em;line-height:52px">${w}</span>`).join("")}</div></div>
<div class="sc paper" id=s7>${RINGC.map((c, i) => `<div class=dot id=r${i} style="width:19px;height:19px;margin:-9.5px;background:${c}"></div>`).join("")}<div class=abs style="top:516px">${S7.map((w, i) => `<span class=seq id=h${i} style="font-size:41px;font-weight:420;letter-spacing:-.012em;line-height:48px">${w}</span>`).join("")}</div></div>
<div class="sc paper" id=s8><div class=panel id=pl style="left:111px;background:url(art/sky-open.jpg) 40% 100%/1700px"><div style="position:absolute;left:0;right:0;top:0;height:40px;background:linear-gradient(#FAFAFC,#E9ECF2);z-index:2">${LIGHTS(18, 13, 14, 24)}</div><div style="position:absolute;left:-40px;top:40px;width:960px;height:690px;background:linear-gradient(160deg,#F6F8FD,#fff 50%,#EAF2FF);overflow:hidden;box-shadow:0 10px 30px rgba(10,40,110,.25)"><div class=fill id=cA>${coachBody("Behavioural")}</div><div class=fill id=cB>${coachBody("Technical")}</div></div><div class=ptr id=s8p>${cur(30)}</div></div>
 <div class=panel id=pr><div class=t id=t1>Practise</div><div class=t id=t2>your</div><div class=t id=t3>interviews</div>${FC.map((_, i) => `<div class=face id=f${i}>${face(i)}</div>`).join("")}</div></div>
<div class=sc id=s9><div class=fill id=s9sky style="background:url(art/sky-cards.jpg) center/cover;transform-origin:50% 45%"></div><div class=fill id=s9m style="transform-origin:960px 540px"><div class=abs id=vl style="left:959px;width:2px;background:linear-gradient(rgba(255,255,255,.75),rgba(255,255,255,.6))"></div><div class=abs id=vl2 style="left:959px;width:2px;background:rgba(255,255,255,.26)"></div>${CARDS.map((c, i) => `<div class=gcard id=gc${i}><div class=ic style="background:${c[1]}">${icon(c[0], 62, c[2], 2)}</div><h3>${c[3]}</h3><p>${c[4]}</p><i style="position:absolute;left:536px;top:-9px;width:19px;height:19px;border-radius:50%;background:#fff"></i></div>`).join("")}</div></div>
<div class="sc paper" id=s10><div class=fill>${[258, 818, 1837].map((x) => `<i style="position:absolute;left:${x}px;top:0;bottom:0;width:2px;background:#C7CAD3"></i>`).join("")}<i id=gv style="position:absolute;top:0;bottom:0;width:2px;background:#A9ADB8"></i>${[455, 588].map((y) => `<i style="position:absolute;top:${y}px;left:0;right:0;height:2px;background:#D3D6DE"></i>`).join("")}</div>
 ${W10.map((w) => `<div class=wg id=w_${w[0]} style="left:${w[2] - w[4] / 2}px;top:${w[3] - w[5] / 2}px;width:${w[4]}px;height:${w[5]}px">${w[1]}</div>`).join("")}
 <div class=abs id=selb style="background:#C5DDFB;top:455px;height:133px"></div>
 <div class=abs id=clipL style="left:0;top:380px;height:320px;overflow:hidden"><div class=big id=yr>your</div></div><div class=abs id=clipR style="top:380px;height:320px;overflow:hidden"><svg id=w1 style="position:absolute;left:0;top:0" width=700 height=320><text id=w1t x=0 y=208 font-family=Inter font-size=172 font-weight=430 letter-spacing=-4 fill=none stroke="#5E9DF7" stroke-width=3.2 stroke-dasharray="6 5"><tspan>C</tspan><tspan id=w1b>V</tspan></text></svg><div class=big id=w2>${spans("interview", "style=display:inline-block")}</div><div class=big id=w3>next step</div></div>
 <div class=ptr id=s10p>${tri("#0A78FF", 40)}</div></div>
<div class="sc paper" id=s11><div class=abs id=s11l>${mark(132, "#07080B", "mk11")}</div><div class=title id=s11t style="font-size:122px;color:#07080B;font-weight:520">${spans(NAME)}</div><div class=caret id=s11c style="background:#07080B"></div></div>
<div id=mascot><div id=orb><svg id=eyes style="position:absolute;left:0;top:0" width=250 height=250 viewBox="0 0 250 250"><g id=eo fill=none stroke="#fff" stroke-width=13 stroke-linecap=round stroke-linejoin=round><path d="M72 152 L93 132 L114 152"/><path d="M142 152 L163 132 L184 152"/></g><g id=ec stroke="#fff" stroke-width=13 stroke-linecap=round><path d="M74 144H112M144 144H182"/></g></svg></div><div id=pill><span>hey, which job are we going for? (^‿^)</span></div><div class=hand style="left:-112px"></div><div class=hand style="left:52px"></div></div>
<div class=ptr id=ripple></div><div class=ptr id=p2b>${tri("#0A78FF", 34)}</div><div class=ptr id=p2a>${cur(30)}</div>`;
