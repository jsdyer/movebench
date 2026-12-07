const rows = [...document.querySelectorAll('#fees tbody tr')];
const fees = new Map(rows.map(row => {
  const {dataset} = row;
  const bill = Number(dataset.cents) / 100;
  const months = Number(dataset.months);
  return [dataset.place, {source: row.querySelector('a'), bill, months, monthly: bill / months, starting: 'starting' in dataset, note: row.querySelector('.fee-note')?.textContent}];
}));
const current = document.getElementById('fee-from');
const proposed = document.getElementById('fee-to');
for (const place of fees.keys()) {
  for (const select of [current, proposed]) select.add(new Option(place, place));
}
const params = new URLSearchParams(location.search);
current.value = fees.has(params.get('from')) ? params.get('from') : 'Ontario';
proposed.value = fees.has(params.get('to')) ? params.get('to') : 'Nova Scotia';
const money = new Intl.NumberFormat('en-CA', {style:'currency', currency:'CAD'});
function compare() {
  const difference = fees.get(proposed.value).monthly - fees.get(current.value).monthly;
  const change = difference === 0 ? 'The monthly allowance is the same.'
    : `Allow ${money.format(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'} per month in ${proposed.value}.`;
  const lines = [...new Set([current.value, proposed.value])].map(place => {
    const {bill, months, monthly, starting, note, source} = fees.get(place);
    const line = document.createElement('span');
    line.style.display = 'block';
    line.textContent = `${place} · ${starting ? 'from ' : ''}${money.format(bill)} for ${months} months (${money.format(monthly * 12)}/year, ${money.format(monthly)}/month).`;
    if (note) {
      const detail = document.createElement('small');
      detail.className = 'fee-note';
      detail.textContent = note;
      line.append(detail);
    }
    const schedule = source.cloneNode(true);
    schedule.textContent = place + ' fee schedule';
    line.append(schedule);
    return line;
  });
  const summary = document.createElement('strong');
  const usesStartingPrice = fees.get(current.value).starting || fees.get(proposed.value).starting;
  const yearly = difference ? ' That works out to ' + money.format(Math.abs(difference * 12)) +
    (difference > 0 ? ' more' : ' less') + ' per year.' : '';
  summary.textContent = (usesStartingPrice ? 'Using the starting price. ' : '') + change + yearly;
  const url = new URL(location.href);
  url.search = new URLSearchParams({from:current.value, to:proposed.value});
  url.hash = 'compare-fees';
  document.querySelector('#fee-link').href = url.href;
  for (const button of document.querySelectorAll('#fee-ranking button')) {
    button.setAttribute('aria-pressed', String(button.value === proposed.value));
  }
  document.getElementById('fee-difference').replaceChildren(summary, ...lines);
}
for (const select of [current, proposed]) select.addEventListener('change', compare);
document.querySelector('#swap-fees').onclick = () => {
  const old = current.value;
  current.value = proposed.value;
  proposed.value = old;
  compare();
};
const ordered = [...fees].sort((a,b) => a[1].monthly - b[1].monthly);
const maximum = ordered.at(-1)[1].monthly || 1;
for (const [place, fee] of ordered) {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.value = place;
  const amount = document.createElement('strong');
  amount.textContent = (fee.starting ? 'From ' : '') + money.format(fee.monthly * 12);
  const bar = document.createElement('span');
  bar.className = 'bar-track';
  const fill = document.createElement('span');
  fill.className = 'bar-fill';
  fill.style.width = 100 * fee.monthly / maximum + '%';
  bar.append(fill);
  button.append(place, bar, amount);
  button.onclick = () => {
    proposed.value = place;
    compare();
    proposed.focus();
    document.querySelector('#compare-fees').scrollIntoView();
  };
  item.append(button);
  document.querySelector('#fee-ranking').append(item);
}
document.querySelector('#annual').hidden = false;
compare();
document.getElementById('compare-fees').hidden = false;

if (location.hash === '#compare-fees') document.querySelector('#compare-fees').scrollIntoView();

// Hash links still reach the full static table when JavaScript is off.
const shortcuts = document.querySelector('.fee-shortcuts');
const answer = document.getElementById('local-answer');
function showLocal() {
  const active = [...shortcuts.children].find(a => a.hash === location.hash);
  for (const a of shortcuts.children) a.setAttribute('aria-current', String(a === active));
  answer.replaceChildren();
  if (!active) return;
  const first = document.getElementById(active.hash.slice(1));
  const name = first.dataset.place.split(' · ')[0];
  const title = document.createElement('h3');
  title.textContent = name + ' · renewal before insurance';
  answer.append(title);
  for (const [place,fee] of fees) {
    if (place.split(' · ')[0] !== name) continue;
    const line = document.createElement('p');
    const bill = document.createElement('strong');
    bill.textContent = (fee.starting ? 'From ' : '') + money.format(fee.bill);
    const variant = place.split(' · ')[1];
    if (variant) line.append(variant + ' · ');
    const use = document.createElement('button');
    use.textContent = 'Compare from ' + place;
    use.onclick = () => {
      current.value = place;
      if (proposed.value === place) proposed.value = place === 'Ontario' ? 'Nova Scotia' : 'Ontario';
      compare();
      proposed.focus({preventScroll:true});
      document.getElementById('compare-fees').scrollIntoView();
    };
    const source = fee.source.cloneNode(true);
    line.append(bill, ' for ' + fee.months + ' months · ' + money.format(fee.monthly*12) +
      ' per year · ' + money.format(fee.monthly) + ' per month. ', source);
    answer.append(line, use);
  }
  const note = document.getElementById('rule-' + active.hash.slice(5));
  if (note) {
    const detail = document.createElement('p');
    detail.textContent = note.textContent;
    answer.append(detail);
  }
}
shortcuts.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  showLocal();
});
window.addEventListener('popstate', showLocal);
showLocal();
if (shortcuts.querySelector('[aria-current=true]')) {
  // The browser may scroll to the static fee row after module execution.
  window.addEventListener('load', () => requestAnimationFrame(() => shortcuts.scrollIntoView()), {once:true});
}
