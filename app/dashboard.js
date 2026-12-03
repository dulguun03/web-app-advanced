import {useMemo, useState} from 'react';
import {asDate, Button, Empty, FX, Icon, money, Status, TxList, txCurrency} from './ui';
import {VaultVisual} from './vault-visual';

const ranges = {7: 1, 30: 5, 90: 15};
const dayLabel = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric'});
const shortDay = new Intl.DateTimeFormat('en-US', {weekday: 'short'});
const compactMoney = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1});

function cashFlow(transactions, accounts, days) {
  const today = new Date();
  const step = ranges[days];
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1 - days);
  const segments = Array.from({length: days / step}, (_, index) => {
    const from = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index * step);
    const until = new Date(from.getFullYear(), from.getMonth(), from.getDate() + step);
    const last = new Date(until.getFullYear(), until.getMonth(), until.getDate() - 1);
    return {from, until, label: step === 1 ? shortDay.format(from) : dayLabel.format(from), full: step === 1 ? dayLabel.format(from) : `${dayLabel.format(from)} – ${dayLabel.format(last)}`, income: 0, expense: 0};
  });
  for (const transaction of transactions) {
    const posted = asDate(transaction.transaction_date);
    const segment = segments.find(item => posted >= item.from && posted < item.until);
    if (!segment) continue;
    const amount = transaction.amount * (FX[txCurrency(transaction, accounts)] ?? 1);
    segment[transaction.direction === 'credit' ? 'income' : 'expense'] += amount;
  }
  return segments;
}

function CashFlow({transactions, accounts}) {
  const [days, setDays] = useState(30);
  const [selected, select] = useState(null);
  const segments = useMemo(() => cashFlow(transactions, accounts, days), [transactions, accounts, days]);
  const totals = segments.reduce((sum, item) => ({income: sum.income + item.income, expense: sum.expense + item.expense}), {income: 0, expense: 0});
  const peak = Math.max(...segments.flatMap(item => [item.income, item.expense]));
  const unit = 10 ** Math.floor(Math.log10(Math.max(peak, 1)));
  const max = peak ? Math.ceil(peak / unit) * unit : 100;
  const shown = segments[selected] || totals;

  return <section className="panel cash-panel" aria-labelledby="cash-title">
    <div className="section-head">
      <div><h2 id="cash-title">Cash flow</h2><p className="muted">Money in and out · USD equivalent</p></div>
      <div className="segmented" aria-label="Cash flow date range">{Object.keys(ranges).map(range => <button key={range} type="button" aria-pressed={days === Number(range)} onClick={() => {setDays(Number(range)); select(null);}}>{range}D</button>)}</div>
    </div>
    <div className="flow-summary">
      <div><small><i/>Money in</small><strong>{money(shown.income)}</strong></div>
      <div><small><i/>Money out</small><strong>{money(shown.expense)}</strong></div>
      <span className="flow-period">{segments[selected]?.full || `Last ${days} days`}</span>
    </div>
    <div className="chart">
      <div className="chart-axis" aria-hidden="true">{[max, max / 2, 0].map(tick => <span key={tick}>{compactMoney.format(tick)}</span>)}</div>
      <div className="chart-plot">
        <div className="chart-lines" aria-hidden="true"><i/><i/><i/></div>
        {segments.map((item, index) => <button key={item.full} type="button" className="chart-column" aria-pressed={selected === index} aria-label={`${item.full}: money in ${money(item.income)}, money out ${money(item.expense)}`} onClick={() => select(selected === index ? null : index)}>
          <span className="chart-bars" aria-hidden="true"><i style={{height: `${item.income / max * 100}%`}}/><i style={{height: `${item.expense / max * 100}%`}}/></span>
          <span className="chart-label" aria-hidden="true">{item.label}</span>
        </button>)}
      </div>
    </div>
    {!peak && <p className="muted chart-note">No activity during this period.</p>}
    {transactions.length === 200 && <p className="muted chart-note">Based on the 200 most recent transactions.</p>}
  </section>;
}

export default function Dashboard({state, go, deposit, motion}) {
  const [hidden, hide] = useState(false);
  const [focus, setFocus] = useState(null);
  const active = state.accounts.filter(account => account.status === 'active');
  const account = active.find(item => item.account_id === focus);
  const total = account ? account.balance : active.reduce((sum, item) => sum + item.balance * (FX[item.currency_code] ?? 1), 0);
  const card = state.cards.find(item => item.status === 'active') || state.cards[0];
  const activity = account ? state.tx.filter(item => item.account_id === account.account_id) : state.tx;
  const chapter = account ? (active.indexOf(account) % 4 + 1) * .39 : 0;

  return <div className="dashboard">
    <section className="balance-hero" aria-label="Your available balance">
      <div className="hero-content">
        <div className="balance-label">{account ? account.type_name + ' balance' : 'Total available balance'} <button type="button" className="icon-button eye-button" aria-label={hidden ? 'Show balance' : 'Hide balance'} aria-pressed={hidden} onClick={() => hide(!hidden)}><Icon name={hidden ? 'hide' : 'eye'} size={18}/></button></div>
        <strong className="hero-amount">{hidden ? '••••••' : money(total, account?.currency_code)}</strong>
        <p>{account ? `Account ending in ${account.account_number.slice(-4)} · ${account.currency_code}` : `Across ${active.length} active ${active.length === 1 ? 'account' : 'accounts'} · USD equivalent`}</p>
        <div className="hero-actions"><Button icon="send" onClick={() => go('transfer', account?.account_id)} disabled={!active.length}>Send money</Button><Button icon="plus" variant="hero" disabled={!active.length} onClick={() => deposit(account ? [account] : active)}>Add money</Button></div>
        {account && <Button className="all-balances" variant="text" icon="back" onClick={() => setFocus(null)}>All balances</Button>}
      </div>
      <div className="dashboard-vault"><VaultVisual compact motion={motion} chapter={chapter}/></div>
    </section>
    <div className="dashboard-grid">
      <CashFlow transactions={activity} accounts={state.accounts}/>
      <section className="panel accounts-preview">
        <div className="section-head"><div><h2>Your accounts</h2><p className="muted">Select an account to focus the overview.</p></div><Button icon="arrow" variant="text" aria-label="Manage all accounts" onClick={() => go('accounts')}>Manage</Button></div>
        {!active.length ? <Empty icon="wallet" title="No active accounts">Open an account to start moving money.</Empty> : <ul>
          {active.slice(0, 4).map((account, index) => <li key={account.account_id}>
            <button type="button" className="account-line" aria-pressed={focus === account.account_id} onClick={() => setFocus(focus === account.account_id ? null : account.account_id)}>
              <span className={`account-icon account-tone-${index % 3}`}><Icon name={account.type_name === 'Savings' ? 'layers' : 'wallet'} size={19}/></span>
              <span className="account-name"><strong>{account.type_name}</strong><small>•• {account.account_number.slice(-4)} · {account.currency_code}</small></span>
              <strong className="account-amount">{money(account.balance, account.currency_code)}</strong>
            </button>
          </li>)}
        </ul>}
        <div className="card-shortcut"><span className="account-icon"><Icon name="card" size={19}/></span><div><strong>{card ? `${card.card_type} card •• ${card.card_last_four}` : 'Meridian cards'}</strong><small>{card ? <Status value={card.status}/> : 'Issue your first card'}</small></div><button type="button" className="icon-button" aria-label="Manage cards" onClick={() => go('cards')}><Icon name="arrow" size={18}/></button></div>
      </section>
    </div>
    <section className="panel recent-panel">
      <div className="section-head"><div><h2>Recent activity</h2><p className="muted">Your latest transactions</p></div><Button icon="arrow" variant="text" onClick={() => go('tx')}>All activity</Button></div>
      <TxList transactions={activity.slice(0, 5)} accounts={state.accounts}/>
    </section>
  </div>;
}
