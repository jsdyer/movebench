const rows = [...document.querySelectorAll('#fees tbody tr')];
const fees = new Map(rows.map(({dataset}) => {
  const bill = Number(dataset.cents) / 100;
  const months = Number(dataset.months);
  return [dataset.place, {bill, months, monthly: bill / months}];
}));
const current = document.getElementById('fee-from');
const proposed = document.getElementById('fee-to');
for (const place of fees.keys()) {
  for (const select of [current, proposed]) select.add(new Option(place, place));
}
current.value = 'Ontario';
proposed.value = 'Nova Scotia';
const money = new Intl.NumberFormat('en-CA', {style:'currency', currency:'CAD'});
function compare() {
  const difference = fees.get(proposed.value).monthly - fees.get(current.value).monthly;
  const change = difference === 0 ? 'The monthly allowance is the same.'
    : `Allow ${money.format(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'} per month in ${proposed.value}.`;
  const lines = [...new Set([current.value, proposed.value])].map(place => {
    const {bill, months, monthly} = fees.get(place);
    const line = document.createElement('span');
    line.style.display = 'block';
    line.textContent = `${place} · ${money.format(bill)} for ${months} months (${money.format(monthly * 12)}/year, ${money.format(monthly)}/month).`;
    return line;
  });
  const summary = document.createElement('strong');
  summary.textContent = change;
  document.getElementById('fee-difference').replaceChildren(...lines, summary);
}
for (const select of [current, proposed]) select.addEventListener('change', compare);
compare();
document.getElementById('compare-fees').hidden = false;
