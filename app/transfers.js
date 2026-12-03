import {useEffect, useRef, useState} from 'react';
import {Button, date, Empty, Icon, money, TxList} from './ui';

export function accountLabel(account) {
  return `${account.type_name} •• ${account.account_number.slice(-4)} · ${money(account.balance, account.currency_code)}`;
}

const blank = {to: '', amount: '', desc: ''};

export default function Transfers({state, act, go, initialFrom}) {
  const active = state.accounts.filter(account => account.status === 'active');
  const [draft, setDraft] = useState(() => ({...blank, from: String(active.find(account => account.account_id === initialFrom)?.account_id || active[0]?.account_id || '')}));
  const [step, setStep] = useState('details');
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const heading = useRef(null);
  const previousStep = useRef(step);
  const source = active.find(account => String(account.account_id) === draft.from);
  const currency = source?.currency_code || 'USD';
  const recipients = [
    ...active.filter(account => account !== source).map(account => ({...account, first_name: `Your ${account.type_name.toLowerCase()} account`})),
    ...state.others,
  ].filter(account => account.currency_code === currency);

  useEffect(() => {
    if (previousStep.current !== step) heading.current?.focus();
    previousStep.current = step;
  }, [step]);

  function update(event) {
    const {name, value} = event.target;
    setDraft(previous => ({...previous, [name]: value}));
    setError('');
  }

  function review(event) {
    event.preventDefault();
    const amount = Number(draft.amount);
    const to = draft.to.trim().toUpperCase();
    if (!source) return setError('Choose an active account.');
    if (!to) return setError('Enter a recipient account number.');
    if (to === source.account_number) return setError('Choose a different recipient account.');
    if (!Number.isFinite(amount) || amount < .01) return setError('Enter an amount of at least 0.01.');
    if (amount > source.balance) return setError(`Insufficient funds. ${money(source.balance, currency)} is available.`);
    setDraft({...draft, to, desc: draft.desc.trim()});
    setStep('review');
  }

  async function send() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await act('transfer', draft);
      setReceipt(result.receipt);
      setStep('receipt');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }

  const recipient = recipients.find(account => account.account_number === draft.to);
  const receiptRows = receipt && [['Reference', receipt.reference], ['To', receipt.to], ['Date', date(receipt.date)]];

  return <div className="split-grid">
    <section className="panel transfer-panel">
      {!active.length ? <><Empty icon="send" title="Open an account to send money"/><Button onClick={() => go('accounts')}>Go to accounts</Button></> : <>
        <div className="section-head"><div><h2 ref={heading} tabIndex={-1}>{step === 'details' ? 'Send money' : step === 'review' ? 'Review transfer' : 'Transfer complete'}</h2><p className="muted">{step === 'details' ? 'Send between accounts using the same currency.' : step === 'review' ? 'Check the recipient and amount before you confirm.' : 'Your balances and activity are up to date.'}</p></div>
          <span className="section-icon"><Icon name={step === 'receipt' ? 'check' : 'send'}/></span>
        </div>
        {step !== 'receipt' && <ol className="steps" aria-label="Transfer progress"><li aria-current={step === 'details' ? 'step' : undefined}><span>1</span> Details</li><li aria-current={step === 'review' ? 'step' : undefined}><span>2</span> Review</li></ol>}
        {step === 'details' && <form onSubmit={review}>
          <label className="field"><span>From account</span><select name="from" value={draft.from} onChange={update}>{active.map(account => <option key={account.account_id} value={account.account_id}>{accountLabel(account)}</option>)}</select></label>
          <label className="field"><span>Recipient account number</span><input name="to" value={draft.to} onChange={update} list="recipients" autoComplete="off" placeholder="MB…" maxLength={40} required/></label>
          <datalist id="recipients">{recipients.map(account => <option key={account.account_number} value={account.account_number}>{account.first_name}</option>)}</datalist>
          {recipients.length > 0 && <div className="recipient-picker" aria-label="Suggested recipients">{recipients.slice(0, 4).map(account => <button key={account.account_number} type="button" aria-pressed={draft.to === account.account_number} onClick={() => {setDraft({...draft, to: account.account_number}); setError('');}}>{account.first_name} <small>•• {account.account_number.slice(-4)}</small></button>)}</div>}
          <label className="field"><span>Amount ({currency})</span><input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" value={draft.amount} onChange={update} required/></label>
          <label className="field"><span>Note <small>optional</small></span><input name="desc" value={draft.desc} onChange={update} maxLength={140} placeholder="What is it for?"/></label>
          {error && <p role="alert" className="feedback error">{error}</p>}
          <Button icon="arrow" type="submit">Review transfer</Button>
        </form>}
        {step === 'review' && <>
          <div className="review-amount"><small>You send</small><strong>{money(draft.amount, currency)}</strong></div>
          <dl className="details-list">
            <div><dt>From</dt><dd>{source?.type_name} •• {source?.account_number.slice(-4)}</dd></div>
            <div><dt>To</dt><dd>{recipient?.first_name && <>{recipient.first_name}<br/></>}{draft.to}</dd></div>
            {draft.desc && <div><dt>Note</dt><dd>{draft.desc}</dd></div>}
          </dl>
          {error && <p role="alert" className="feedback error">{error}</p>}
          <div className="actions"><Button variant="secondary" icon="back" disabled={busy} onClick={() => {setStep('details'); setError('');}}>Edit details</Button><Button icon="check" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Confirm and send'}</Button></div>
        </>}
        {step === 'receipt' && <>
          {receipt && <><div className="review-amount"><small>Amount sent</small><strong>{money(receipt.amount, receipt.currency)}</strong></div>
            <dl className="details-list">{receiptRows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></>}
          <div className="actions"><Button variant="secondary" onClick={() => {setDraft({...blank, from: draft.from}); setError(''); setReceipt(null); setStep('details');}}>Send another</Button><Button onClick={() => go('tx')}>View transactions</Button></div>
        </>}
      </>}
    </section>
    <section className="panel"><div className="section-head"><div><h2>Recent transfers</h2><p className="muted">Incoming and outgoing</p></div></div>
      <TxList transactions={state.tx.filter(transaction => transaction.type_name === 'Transfer').slice(0, 8)} accounts={state.accounts} empty="No transfers yet"/>
    </section>
  </div>;
}
