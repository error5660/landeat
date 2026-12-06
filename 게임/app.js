(() => {
// 앱 설치 + 전체화면
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(console.error);

const standalone = matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches || navigator.standalone;
const canFull = !!document.documentElement.requestFullscreen;
const touch = matchMedia("(pointer: coarse)").matches;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
let installEvent = null;
const bar = document.getElementById("tools"), fullBtn = bar.querySelector("#full"), installBtn = bar.querySelector("#install"), hint = bar.querySelector("#hint");

function goFull() {
  if (!canFull || document.fullscreenElement) return;
  document.documentElement.requestFullscreen({ navigationUI: "hide" })
    .then(() => screen.orientation?.lock?.("landscape").catch(() => {})).catch(() => {});
}
const sync = () => { fullBtn.textContent = document.fullscreenElement ? "전체화면 해제" : "전체화면"; };
document.addEventListener("fullscreenchange", sync);
fullBtn.onclick = () => document.fullscreenElement ? document.exitFullscreen() : goFull();
// 휴대폰은 첫 터치에서 자동으로 전체화면 (브라우저 규칙상 터치가 있어야 가능)
if (touch && !standalone) document.addEventListener("click", goFull, { once: true });

addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvent = e; installBtn.hidden = false; });
addEventListener("appinstalled", () => { installBtn.hidden = true; });
installBtn.onclick = async () => {
  if (installEvent) { installEvent.prompt(); await installEvent.userChoice; installEvent = null; installBtn.hidden = true; }
  else hint.hidden = !hint.hidden;
};
// 아이폰은 설치 버튼이 없고 전체화면 기능도 없음 → 홈 화면에 추가 안내
if (standalone) bar.hidden = true;
else {
  fullBtn.hidden = !canFull;
  if (ios) { installBtn.hidden = false; hint.textContent = "공유 버튼 → '홈 화면에 추가'를 누르면 앱처럼 전체화면으로 열려요"; }
}
sync();
})();
