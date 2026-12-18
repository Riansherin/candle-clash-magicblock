import { ROUND_TICKS, START_BALANCE, START_PRICE, newRound, settle, grade } from "./logic.mjs";
import { probeEndpoints, simulatedRandomnessWord, SESSION_STEPS } from "./magicblock.mjs";

const $ = (id) => document.getElementById(id);
let balance = START_BALANCE, roundNo = 0, streak = 0, best = null;
let leverage = 1, current = null, tickIdx = 0, timer = null, position = null;

$("steps").innerHTML = SESSION_STEPS.map(s =>
  `<li><b>${s.label}</b><br>${s.layer}<span class="tag">${s.live ? "live" : "simulated"}</span></li>`).join("");

probeEndpoints().then(r => {
  for (const [k, dot, slot] of [["base","dotBase","slotBase"],["er","dotEr","slotEr"]]) {
    $(dot).className = "dot " + (r[k].ok ? "ok" : "bad");
    $(slot).textContent = r[k].ok ? "slot " + r[k].slot.toLocaleString() : "unreachable";
  }
}).catch(() => {});

$("stake").oninput = e => $("stakeVal").textContent = e.target.value;
$("lev").onclick = e => {
  if (e.target.tagName !== "BUTTON") return;
  leverage = +e.target.dataset.v;
  [...$("lev").children].forEach(b => b.classList.toggle("on", b === e.target));
};

function draw(path, upto) {
  const c = $("chart"), x = c.getContext("2d");
  x.clearRect(0, 0, c.width, c.height);
  const pts = path.slice(0, upto + 1);
  const min = Math.min(...path) * 0.999, max = Math.max(...path) * 1.001;
  x.strokeStyle = "#26304f";
  for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(0, c.height*i/5); x.lineTo(c.width, c.height*i/5); x.stroke(); }
  const px = i => i / ROUND_TICKS * (c.width - 16) + 8;
  const py = p => c.height - (p - min) / (max - min) * (c.height - 20) - 10;
  x.lineWidth = 3;
  x.strokeStyle = pts[pts.length-1] >= pts[0] ? "#2ee6a8" : "#ff5c7a";
  x.beginPath();
  pts.forEach((p, i) => i ? x.lineTo(px(i), py(p)) : x.moveTo(px(i), py(p)));
  x.stroke();
  const last = pts[pts.length-1];
  x.fillStyle = "#ffd166"; x.beginPath(); x.arc(px(pts.length-1), py(last), 6, 0, 7); x.fill();
}

function renderStats() {
  $("bal").textContent = balance.toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2});
  $("round").textContent = roundNo;
  $("streak").textContent = streak;
  $("best").textContent = best === null ? "—" : (best >= 0 ? "+" : "") + best.toFixed(2);
  $("rank").textContent = roundNo ? grade((balance/START_BALANCE - 1) * 100) : "Unranked";
}

function log(msg) {
  const d = document.createElement("div"); d.textContent = msg;
  $("log").prepend(d);
}

$("btnNew").onclick = () => {
  if (timer) return;
  const { word, source } = simulatedRandomnessWord();
  $("vrfSrc").textContent = source === "local-simulation" ? "local simulation" : source;
  current = newRound(word);
  roundNo++; tickIdx = 0; position = null;
  $("event").textContent = "📰 " + current.event.label + " — call the next 60 seconds.";
  $("result").textContent = "";
  $("price").textContent = START_PRICE.toFixed(2);
  $("chg").textContent = "0.00%"; $("chg").className = "chg";
  $("btnLong").disabled = $("btnShort").disabled = false;
  $("btnNew").disabled = true; $("btnCash").disabled = true;
  draw(current.path, 0); renderStats();
  log(`Round ${roundNo}: ${current.event.label}`);
};

function enter(direction) {
  if (!current || position) return;
  const stake = Math.min(+$("stake").value, balance);
  position = { direction, stake, leverage, entry: current.path[tickIdx] };
  $("btnLong").disabled = $("btnShort").disabled = true;
  $("btnCash").disabled = false;
  log(`${direction > 0 ? "LONG" : "SHORT"} ${stake} @ ${position.entry.toFixed(2)} (${leverage}x)`);
  timer = setInterval(step, 2000);
}
$("btnLong").onclick = () => enter(1);
$("btnShort").onclick = () => enter(-1);
$("btnCash").onclick = () => finish(current.path[tickIdx], "cashed out");

function step() {
  tickIdx++;
  const p = current.path[tickIdx];
  $("price").textContent = p.toFixed(2);
  const chg = (p / START_PRICE - 1) * 100;
  $("chg").textContent = (chg >= 0 ? "+" : "") + chg.toFixed(2) + "%";
  $("chg").className = "chg " + (chg >= 0 ? "up" : "dn");
  draw(current.path, tickIdx);
  if (tickIdx >= ROUND_TICKS) finish(p, "round close");
}

function finish(exitPrice, how) {
  clearInterval(timer); timer = null;
  const r = settle(balance, position.entry, exitPrice, position.direction, position.stake, position.leverage);
  balance = r.balance;
  streak = r.pnl > 0 ? streak + 1 : 0;
  best = best === null ? r.pnl : Math.max(best, r.pnl);
  $("result").innerHTML = `${r.pnl >= 0 ? "✅" : "❌"} ${how}: PnL <span class="${r.pnl>=0?"up":"dn"}">${r.pnl>=0?"+":""}${r.pnl.toFixed(2)} USDC</span> (index ${r.movePct>=0?"+":""}${r.movePct.toFixed(2)}%)`;
  log(`Settled ${how} @ ${exitPrice.toFixed(2)} → PnL ${r.pnl.toFixed(2)}, balance ${balance.toFixed(2)}`);
  $("btnCash").disabled = true; $("btnNew").disabled = balance <= 0;
  if (balance <= 0) $("result").textContent = "💀 Rekt. Balance empty — refresh to restart with paper funds.";
  position = null; renderStats();
}

renderStats();
draw([START_PRICE], 0);
