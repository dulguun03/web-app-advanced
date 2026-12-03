import {useState} from 'react';
import {Button, CardFace, date, Empty, Icon, money, payment, Status, Table, txCurrency} from './ui';
import {accountLabel} from './transfers';

export function accountOptions(accounts) {
  return accounts.filter(account => account.status === 'active').map(account => [account.account_id, accountLabel(account)]);
}

export function amountPrompt(account, action, act) {
  const label = action === 'deposit' ? 'Deposit' : 'Withdraw';
  return {
    title: `${label} money`, description: `${account.type_name} •• ${account.account_number.slice(-4)} · ${account.currency_code}`,
    label, fields: [{name: 'amount', label: 'Amount', type: 'number', min: '.01', step: '.01'}],
    confirm: data => act(action, {id: account.account_id, ...data}, action === 'deposit' ? 'Deposit complete' : 'Withdrawal complete'),
  };
}

export function Accounts({state, ask, act}) {
  function open() {
    ask({title: 'Open an account', label: 'Open account', fields: [
      {name: 'type', label: 'Account type', options: state.types.map(type => [type.account_type_id, type.type_name])},
      {name: 'cur', label: 'Currency', options: state.cur.map(currency => [currency.currency_code, currency.currency_name + ' (' + currency.currency_code + ')'])},
    ], confirm: data => act('open', data, 'Account opened')});
  }

  return <>
    <div className="page-tools"><span className="muted">{state.accounts.length} {state.accounts.length === 1 ? 'account' : 'accounts'}</span><Button icon="plus" onClick={open}>Open account</Button></div>
    <div className="tile-grid">{state.accounts.map((account, index) => <section className="panel account-tile" key={account.account_id}>
      <div className="section-head"><span className={`account-icon account-tone-${index % 3}`}><Icon name={account.type_name === 'Savings' ? 'layers' : 'wallet'}/></span><Status value={account.status}/></div>
      <h2>{account.type_name}</h2><p className="muted account-number">{account.account_number}</p>
      <div className="tile-amount">{money(account.balance, account.currency_code)}</div>
      {account.status === 'active' && <div className="actions">
        <Button icon="plus" onClick={() => ask(amountPrompt(account, 'deposit', act))}>Deposit</Button>
        <Button variant="secondary" onClick={() => ask(amountPrompt(account, 'withdraw', act))}>Withdraw</Button>
        <Button variant="text" onClick={() => ask({title: 'Close account', description: 'Only accounts with a zero balance can be closed.', label: 'Close account', variant: 'danger', confirm: () => act('close', {id: account.account_id}, 'Account closed')})}>Close</Button>
      </div>}
    </section>)}</div>
    {!state.accounts.length && <div className="panel"><Empty icon="wallet" title="No accounts yet">Open an account to get started.</Empty></div>}
  </>;
}

function exportTransactions(rows, accounts) {
  const escape = value => {
    const raw = String(value ?? '');
    const safe = typeof value === 'string' && /^[\s]*[=+\-@]|^[\t\r\n]/.test(raw) ? "'" + raw : raw;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const records = [['Date', 'Reference', 'Description', 'Type', 'Account', 'Currency', 'Amount', 'Balance']];
  for (const row of rows) {
    records.push([row.transaction_date, row.reference_number, row.description, row.type_name,
      accounts.find(account => account.account_id === row.account_id)?.account_number, txCurrency(row, accounts),
      row.direction === 'credit' ? row.amount : -row.amount, row.balance_after]);
  }
  const file = new Blob(['\uFEFF', records.map(row => row.map(escape).join(',')).join('\r\n')], {type: 'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'meridian-transactions.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Transactions({state}) {
  const [query, setQuery] = useState('');
  const [account, setAccount] = useState('');
  const [type, setType] = useState('');
  const search = query.trim().toLowerCase();
  const types = [...new Set(state.tx.map(item => item.type_name))].sort();
  const rows = state.tx.filter(item => (!account || String(item.account_id) === account) &&
    (!type || item.type_name === type) && (!search || [item.description, item.reference_number, item.type_name].some(part => part?.toLowerCase().includes(search))));

  return <section className="panel">
    <div className="section-head"><div><h2>Transaction history</h2><p className="muted">{rows.length} of {state.tx.length} recent transactions</p></div><Button icon="download" variant="secondary" onClick={() => exportTransactions(rows, state.accounts)} disabled={!rows.length}>Export CSV</Button></div>
    <div className="filter-row">
      <label className="search-field"><Icon name="search" size={18}/><input type="search" aria-label="Search transactions" placeholder="Search description or reference" value={query} onChange={event => setQuery(event.target.value)}/></label>
      <select aria-label="Filter by account" value={account} onChange={event => setAccount(event.target.value)}><option value="">All accounts</option>{state.accounts.map(item => <option key={item.account_id} value={item.account_id}>{item.type_name} •• {item.account_number.slice(-4)}</option>)}</select>
      <select aria-label="Filter by type" value={type} onChange={event => setType(event.target.value)}><option value="">All types</option>{types.map(item => <option key={item}>{item}</option>)}</select>
    </div>
    <Table empty={search || account || type ? 'No matching transactions' : 'No transactions yet'} headers={['Date', 'Description', 'Type', 'Amount', 'Balance']} rows={rows.map(item => {
      const currency = txCurrency(item, state.accounts);
      return {key: item.transaction_id, cells: [date(item.transaction_date),
        <div className="table-description"><strong>{item.description}</strong><small>{item.reference_number}</small></div>, item.type_name,
        <strong className={item.direction === 'credit' ? 'credit' : ''}>{item.direction === 'credit' ? '+' : '−'}{money(item.amount, currency)}</strong>,
        money(item.balance_after, currency)]};
    })}/>
  </section>;
}

function BankCard({card, holder, currency, motion}) {
  const [flipped, flip] = useState(false);
  const expiry = `${String(card.expiry_month).padStart(2, '0')}/${String(card.expiry_year).slice(-2)}`;
  function highlight(event) {
    if (!motion || event.pointerType !== 'mouse' || flipped) return;
    const {left, top, width, height} = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - left) / width;
    const y = (event.clientY - top) / height;
    const styles = event.currentTarget.style;
    styles.setProperty('--card-yaw', `${(x - .5) * 12}deg`);
    styles.setProperty('--card-pitch', `${(.5 - y) * 12}deg`);
    styles.setProperty('--glint-x', `${x * 100}%`);
    styles.setProperty('--glint-y', `${y * 100}%`);
  }
  function reset(event) {
    for (const key of ['--card-yaw', '--card-pitch', '--glint-x', '--glint-y']) event.currentTarget.style.removeProperty(key);
  }
  return <button type="button" className={`flip-card ${flipped ? 'flipped' : ''} ${card.status === 'blocked' ? 'frozen' : ''}`} onClick={() => flip(!flipped)}
    aria-label={`${card.card_type} card ending in ${card.card_last_four}, ${flipped ? 'show front' : 'show details'}`} aria-expanded={flipped} onPointerMove={highlight} onPointerLeave={reset}>
    <span className="flip-inner">
      <span className="flip-front" aria-hidden={flipped}><CardFace holder={holder} expiry={expiry} digits={card.card_last_four} type={card.card_type} tone={card.card_type === 'Debit' ? 'lime' : 'dark'}/></span>
      <span className="flip-back" aria-hidden={!flipped}><span><small>Card token</small><strong>{card.card_token}</strong></span><span><small>Daily limit</small><strong>{money(card.daily_limit, currency)}</strong></span><span className="flip-date">Issued {date(card.issued_at)}</span></span>
    </span>
  </button>;
}

export function Cards({state, act, ask, motion}) {
  const options = accountOptions(state.accounts);
  function issue() {
    ask({title: 'Issue a card', label: 'Issue card', fields: [{name: 'account', label: 'Linked account', options}, {name: 'type', label: 'Card type', options: ['Debit', 'Credit', 'Virtual']}], confirm: data => act('issueCard', data, 'Card issued')});
  }

  return <>
    <div className="page-tools"><span className="muted">Select a card to see its details.</span><Button icon="plus" disabled={!options.length} onClick={issue}>Issue card</Button></div>
    <div className="tile-grid card-grid">{state.cards.map(card => {
      const account = state.accounts.find(item => item.account_id === card.account_id);
      const currency = account?.currency_code || 'USD';
      return <section key={card.card_id} className="panel card-tile">
        <div className="section-head"><h2>{card.card_type} card</h2><Status value={card.status}/></div>
        <BankCard card={card} holder={state.me.name} currency={currency} motion={motion}/>
        <div className="actions">
          <Button variant="secondary" onClick={() => ask({title: card.status === 'active' ? 'Freeze card' : 'Unfreeze card', label: card.status === 'active' ? 'Freeze' : 'Unfreeze', confirm: () => act('freeze', {id: card.card_id}, card.status === 'active' ? 'Card frozen' : 'Card unfrozen')})}>{card.status === 'active' ? 'Freeze' : 'Unfreeze'}</Button>
          <Button disabled={card.status !== 'active' || account?.status !== 'active'} onClick={() => ask({title: 'Test purchase', label: 'Pay', fields: [
            {name: 'merchant', label: 'Merchant', value: 'Coffee Lab'}, {name: 'category', label: 'Category', options: ['Food', 'Travel', 'Shopping', 'Bills']},
            {name: 'amount', label: `Amount (${currency})`, type: 'number', min: '.01', step: '.01'},
          ], confirm: data => act('buy', {id: card.card_id, ...data}, 'Payment approved')})}>Test purchase</Button>
          <Button variant="text" onClick={() => ask({title: 'Daily limit', label: 'Save limit', fields: [{name: 'limit', label: `Daily spending limit (${currency})`, type: 'number', min: '.01', step: '.01', value: card.daily_limit}], confirm: data => act('limit', {id: card.card_id, ...data}, 'Limit updated')})}>Set limit</Button>
        </div>
      </section>;
    })}</div>
    {!state.cards.length && <div className="panel"><Empty icon="card" title="No cards yet">{options.length ? 'Issue a card from one of your active accounts.' : 'Open an account before issuing a card.'}</Empty></div>}
    <section className="panel separated"><div className="section-head"><h2>Card payments</h2></div>
      <Table headers={['Date', 'Merchant', 'Category', 'Amount']} rows={state.cardTx.map(item => {
        const card = state.cards.find(match => match.card_id === item.card_id);
        return {key: item.card_transaction_id, cells: [date(item.created_at), item.merchant_name, item.merchant_category, money(item.amount, txCurrency(card || {}, state.accounts))]};
      })}/>
    </section>
  </>;
}

export function Loans({state, act, ask}) {
  const options = accountOptions(state.accounts.filter(account => account.currency_code === 'USD'));
  function apply(type) {
    ask({title: `${type.type_name} loan application`, label: 'Submit application', fields: [
      {name: 'amount', label: `Amount (${money(type.min_amount)}–${money(type.max_amount)})`, type: 'number', min: type.min_amount, max: type.max_amount, step: '.01'},
      {name: 'term', label: `Term in months (${type.min_term_months}–${type.max_term_months})`, type: 'number', min: type.min_term_months, max: type.max_term_months, step: 1},
      {name: 'purpose', label: 'Purpose'}, {name: 'income', label: 'Annual income (USD)', type: 'number', min: 0, step: '.01', value: 48000},
      {name: 'debt', label: 'Monthly debt (USD)', type: 'number', min: 0, step: '.01', value: 0},
      {name: 'score', label: 'Credit score (300–850)', type: 'number', min: 300, max: 850, value: 700},
    ], confirm: data => act('apply', {type: type.loan_type_id, ...data}, 'Application received. Check its status below.')});
  }
  return <>
    <div className="tile-grid">{state.loanTypes.map(type => <section className="panel loan-tile" key={type.loan_type_id}>
      <div className="section-head"><h2>{type.type_name} loan</h2><span className="section-icon"><Icon name="loan"/></span></div>
      <div className="tile-amount">{type.interest_rate}% <small>annual rate</small></div>
      <p className="muted">{money(type.min_amount)}–{money(type.max_amount)}<br/>{type.min_term_months}–{type.max_term_months} months</p>
      <Button icon="arrow" onClick={() => apply(type)}>Apply</Button>
    </section>)}</div>
    <section className="panel separated"><div className="section-head"><h2>Your loans</h2></div>
      {!state.loans.length ? <Empty icon="loan" title="No loans yet"/> : <div className="tile-grid">{state.loans.map(loan => <div className="loan-summary" key={loan.loan_id}>
        <div className="section-head"><strong>Loan #{loan.loan_id}</strong><Status value={loan.status}/></div>
        <div className="tile-amount">{money(loan.outstanding_balance)}</div>
        <progress aria-label="Principal paid" value={Math.max(0, loan.principal_amount - loan.outstanding_balance)} max={loan.principal_amount}/>
        <p className="muted">{money(payment(loan))}/month · {loan.paid} paid · Ends {date(loan.end_date)}</p>
        {loan.status === 'active' && <Button disabled={!options.length} onClick={() => ask({title: 'Pay installment', description: 'The final installment may be smaller than your usual monthly payment.', label: 'Confirm payment', fields: [{name: 'account', label: 'Pay from', options}], confirm: data => act('payLoan', {id: loan.loan_id, ...data}, 'Installment paid')})}>Pay installment</Button>}
      </div>)}</div>}
    </section>
    <section className="panel separated"><div className="section-head"><h2>Applications</h2></div>
      <Table headers={['Applied', 'Requested', 'Term', 'Status', 'Note']} rows={state.apps.map(item => ({key: item.application_id, cells: [date(item.applied_at), money(item.requested_amount), `${item.term_months} mo`, <Status value={item.status}/>, item.rejection_reason || '—']}))}/>
    </section>
  </>;
}
