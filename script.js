// 0 = 첫 화면, 1~4 = Ⅰ~Ⅳ
(() => {
const MAX = 4;
let step = 0;
const prev = document.getElementById('prev');
const next = document.getElementById('next');

function go(n) {
  step = Math.max(0, Math.min(MAX, n));
  document.body.dataset.step = step;
  prev.disabled = step === 0;
  next.disabled = step === MAX;
}

prev.addEventListener('click', () => go(step - 1));
next.addEventListener('click', () => go(step + 1));
go(0);
})();
