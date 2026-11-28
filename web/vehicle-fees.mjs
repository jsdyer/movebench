const rows = [...document.querySelectorAll('#fees tbody tr')];
const monthly = new Map(rows.map(({dataset}) => [dataset.place, Number(dataset.cents) / Number(dataset.months) / 100]));
const current = document.getElementById('fee-from');
const proposed = document.getElementById('fee-to');
for (const place of monthly.keys()) {
  for (const select of [current, proposed]) select.add(new Option(place, place));
}
current.value = 'Ontario';
proposed.value = 'Nova Scotia';
const money = new Intl.NumberFormat('en-CA', {style:'currency', currency:'CAD'});
function compare() {
  const before = monthly.get(current.value);
  const after = monthly.get(proposed.value);
  const difference = after - before;
  const change = difference === 0 ? 'The monthly allowance is the same.'
    : `Allow ${money.format(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'} per month in ${proposed.value}.`;
  document.getElementById('fee-difference').textContent = `${current.value}: ${money.format(before)} per month. ${proposed.value}: ${money.format(after)} per month. ${change}`;
}
for (const select of [current, proposed]) select.addEventListener('change', compare);
compare();
document.getElementById('compare-fees').hidden = false;
