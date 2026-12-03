import {useEffect, useRef, useState} from 'react';

const paths = {
  logo: 'M2 19V5l10 10L22 5v14M7 19v-6m10 6v-6',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  wallet: 'M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3m0-6h-5a3 3 0 0 0 0 6h5zM16 12h.01',
  send: 'M4 20 20 4M8 4h12v12',
  receive: 'M20 4 4 20M16 20H4V8',
  swap: 'M3 7h17l-4-4m5 14H4l4 4',
  list: 'M9 6h12m-12 6h12m-12 6h12M3 6h1m-1 6h1m-1 6h1',
  card: 'M3 5h18v14H3zM3 10h18M7 15h4',
  loan: 'm3 10 9-6 9 6M4 20h16M7 11v6m5-6v6m5-6v6',
  bell: 'M18 8a6 6 0 0 0-12 0c0 8-3 8-3 10h18c0-2-3-2-3-10m-9 12a3 3 0 0 0 6 0',
  logout: 'M10 4H5v16h5m4-13 5 5-5 5m-5-5h10',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  back: 'M20 12H5m6-6-6 6 6 6',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  hide: 'm3 3 18 18M10 6a10 10 0 0 1 2 0c6.5 0 10 6 10 6a15 15 0 0 1-3 3m-3 2a11 11 0 0 1-4 1c-6.5 0-10-6-10-6a16 16 0 0 1 4-4',
  search: 'M15 15l5 5m-3-10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  check: 'm5 12 5 5L20 7',
  close: 'm6 6 12 12m0-12L6 18',
  menu: 'M4 6h16M4 12h16M4 18h16',
  down: 'M12 4v16m-6-6 6 6 6-6',
  pause: 'M9 5v14M15 5v14',
  play: 'm8 5 12 7-12 7z',
  signal: 'M5 10a4 4 0 0 1 0 4m4-7a8 8 0 0 1 0 10m4-13a12 12 0 0 1 0 16',
  layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5',
};

export function Icon({name, size = 20}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

export function Brand() {
  return <span className="brand"><span className="brand-mark"><Icon name="logo" size={21}/></span>meridian<span className="brand-dot">.</span></span>;
}

export const FX = {USD: 1, EUR: 1.08, GBP: 1.27};
const currencies = new Map();
export function money(value, currency = 'USD') {
  if (!currencies.has(currency)) currencies.set(currency, new Intl.NumberFormat('en-US', {style: 'currency', currency}));
  return currencies.get(currency).format(value);
}

export function asDate(value) {
  return new Date(value?.length === 10 ? value + 'T00:00:00' : value?.includes('T') ? value : value?.replace(' ', 'T') + 'Z');
}

export function date(value, options = {month: 'short', day: 'numeric', year: 'numeric'}) {
  const result = asDate(value);
  return Number.isNaN(result.getTime()) ? '—' : result.toLocaleDateString('en-US', options);
}

export function payment(loan) {
  const rate = loan.annual_interest_rate / 1200;
  return rate ? loan.principal_amount * rate / (1 - (1 + rate) ** -loan.term_months) : loan.principal_amount / loan.term_months;
}

export async function api(url, body) {
  const response = await fetch(url, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {cache: 'no-store'});
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'The request could not be completed. Try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export function Button({icon, variant = 'primary', children, className = '', ...props}) {
  return <button type="button" className={`button button-${variant} ${className}`} {...props}>{icon && <Icon name={icon} size={17}/>}<span>{children}</span></button>;
}

export function Status({value}) {
  const tone = ['active', 'approved', 'completed', 'paid'].includes(value) ? 'positive' : ['rejected', 'blocked', 'closed'].includes(value) ? 'negative' : 'pending';
  return <span className={`status status-${tone}`}>{value}</span>;
}

export function Empty({icon = 'list', title = 'Nothing here yet', children}) {
  return <div className="empty"><span className="empty-icon"><Icon name={icon}/></span><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}

export function Table({headers, rows, empty}) {
  if (!rows.length) return <Empty title={empty}/>;
  return <div className="table-scroll" tabIndex={0} role="region" aria-label="Scrollable data table"><table><thead><tr>{headers.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{rows.map(({key, cells}) =>
    <tr key={key}>{cells.map((cell, index) => <td key={headers[index]}>{cell}</td>)}</tr>
  )}</tbody></table></div>;
}

export function txCurrency(transaction, accounts) {
  return accounts.find(account => account.account_id === transaction.account_id)?.currency_code || 'USD';
}

export function TxList({transactions, accounts, empty = 'No transactions yet'}) {
  if (!transactions.length) return <Empty title={empty}/>;
  return <ul className="tx-list">{transactions.map(item => {
    const credit = item.direction === 'credit';
    const currency = txCurrency(item, accounts);
    return <li key={item.transaction_id}>
      <span className={`tx-icon ${credit ? 'tx-credit' : ''}`}><Icon name={item.type_name === 'Card Payment' ? 'card' : credit ? 'receive' : 'send'} size={17}/></span>
      <div className="tx-description"><strong>{item.description}</strong><small>{item.type_name} · {date(item.transaction_date, {month: 'short', day: 'numeric'})}</small></div>
      <strong className={`tx-amount ${credit ? 'credit' : ''}`}>{credit ? '+' : '−'}{money(item.amount, currency)}</strong>
    </li>;
  })}</ul>;
}

export function Field({field}) {
  const {name, label, options, type, value, optional, ...attributes} = field;
  return <label className="field"><span>{label}</span>{options ?
    <select name={name} defaultValue={value} required={!optional}>
      {options.map(option => {
        const [key, caption] = Array.isArray(option) ? option : [option, option];
        return <option key={key} value={key}>{caption}</option>;
      })}
    </select> :
    <input name={name} type={type || 'text'} defaultValue={value} required={!optional} {...attributes}/>
  }</label>;
}

export function Modal({config, close}) {
  const dialog = useRef(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const node = dialog.current;
    const opener = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await config.confirm(Object.fromEntries(new FormData(event.currentTarget)));
      close();
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
      pending.current = false;
    }
  }

  return <dialog className="dialog" ref={dialog} aria-labelledby="dialog-title" onCancel={event => {event.preventDefault(); if (!pending.current) close();}}>
    <form className="dialog-body" onSubmit={submit}>
      <div className="section-head"><h2 id="dialog-title">{config.title}</h2><button type="button" className="icon-button" aria-label="Close dialog" onClick={close} disabled={busy}><Icon name="close"/></button></div>
      {config.description && <p className="muted">{config.description}</p>}
      {config.fields?.map(field => <Field key={field.name} field={field}/>)}
      {error && <p role="alert" className="feedback error">{error}</p>}
      <div className="dialog-actions"><Button variant="secondary" onClick={close} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy} variant={config.variant}>{busy ? 'Working…' : config.label || 'Confirm'}</Button></div>
    </form>
  </dialog>;
}

export function CardFace({type = 'Debit', digits = '2084', holder = 'Meridian member', expiry, tone = 'lime', className = ''}) {
  return <span className={`card-face card-${tone} ${className}`}>
    <span className="card-contours" aria-hidden="true"/>
    <span className="card-top"><Brand/><span>{type}</span></span>
    <span className="card-middle"><span className="chip"/><Icon name="signal" size={19}/></span>
    <span className="card-digits"><span>••••</span> {digits}</span>
    <span className="card-bottom"><span>{holder}</span>{expiry && <span>{expiry}</span>}</span>
  </span>;
}
