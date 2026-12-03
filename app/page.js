'use client';

import {useEffect, useRef, useState} from 'react';
import {Accounts, accountOptions, Cards, Loans, Transactions} from './customer';
import Dashboard from './dashboard';
import Entry, {MotionControl} from './entry';
import Transfers from './transfers';
import {api, asDate, Brand, Button, Empty, Icon, Modal, money, Status, Table, date} from './ui';
import {useVaultMotion} from './vault-visual';

const sections = {
  dash: ['Overview', 'grid', 'Here’s what’s happening with your money today.'],
  accounts: ['Accounts', 'wallet', 'Manage your balances and move money in or out.'],
  transfer: ['Transfers', 'send', 'Send money and track recent transfers.'],
  tx: ['Transactions', 'list', 'Search, filter and download your recent activity.'],
  cards: ['Cards', 'card', 'Manage your cards, spending limits and payments.'],
  loans: ['Loans', 'loan', 'Apply for a loan, check its status or make a payment.'],
  notif: ['Notifications', 'bell', 'Updates on your accounts and activity.'],
  review: ['Loan review', 'loan', 'Review customer applications and eligibility.'],
  audit: ['Audit log', 'list', 'Recent actions across the banking workspace.'],
};

const navigation = {
  customer: ['dash', 'accounts', 'transfer', 'tx', 'cards', 'loans', 'notif'],
  admin: ['review', 'audit', 'notif'],
};

function Notifications({notes, act}) {
  const unread = notes.filter(item => !item.is_read).length;
  return <section className="panel">
    <div className="section-head"><div><h2>Inbox</h2><p className="muted">{unread} unread</p></div><Button icon="check" variant="secondary" disabled={!unread} onClick={() => act('readAll', {}, 'Notifications marked as read').catch(() => {})}>Mark all read</Button></div>
    {!notes.length ? <Empty icon="bell" title="You’re all caught up"/> : <ul className="notification-list">{notes.map(item => <li key={item.notification_id}>
      <span className="tx-icon"><Icon name={item.notification_type === 'transfer' ? 'swap' : 'bell'} size={17}/></span>
      <div><strong>{item.title} {!item.is_read && <span className="unread-dot" aria-label="Unread"/>}</strong><p>{item.message}</p></div><small>{date(item.created_at)}</small>
    </li>)}</ul>}
  </section>;
}

function Review({state, ask, act}) {
  const [filter, setFilter] = useState('all');
  const pending = state.review.filter(item => item.status === 'pending').length;
  const rows = state.review.filter(item => filter === 'all' || filter === item.status);
  return <section className="panel">
    <div className="section-head"><div><h2>Applications</h2><p className="muted">{pending} awaiting review · {state.review.length} total</p></div>
      <select className="compact-select" aria-label="Application status" value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="all">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
      </select>
    </div>
    <Table empty="No applications in this view" headers={['Customer', 'Request', 'Eligibility', 'Status', 'Actions']} rows={rows.map(item => ({
      key: item.application_id,
      cells: [
        <div className="table-description"><strong>{item.customer}</strong><small>#{item.application_id} · {date(item.applied_at)}</small></div>,
        <div className="table-description"><strong>{money(item.requested_amount)}</strong><small>{item.type_name} · {item.term_months} mo</small></div>,
        <div className="table-description"><strong>Score {item.credit_score}</strong><small>Up to {money(item.max_loan_amount)}</small></div>,
        <Status value={item.status}/>,
        item.status === 'pending' ? <div className="actions review-actions">
          <Button onClick={() => ask({title: 'Approve application', description: `${money(item.requested_amount)} will be disbursed to ${item.customer}’s USD account.`, label: 'Approve and disburse', confirm: () => act('approve', {id: item.application_id}, 'Loan approved and disbursed')})}>Approve</Button>
          <Button variant="secondary" onClick={() => ask({title: 'Reject application', label: 'Reject application', variant: 'danger', fields: [{name: 'reason', label: 'Reason'}], confirm: data => act('reject', {id: item.application_id, ...data}, 'Application rejected')})}>Reject</Button>
        </div> : item.rejection_reason || '—',
      ],
    }))}/>
  </section>;
}

function Audit({state}) {
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const matches = state.audit.filter(item => `${item.username || 'system'} ${item.action} ${item.entity_name} ${item.entity_id}`.toLowerCase().includes(search));
  return <section className="panel">
    <div className="section-head"><div><h2>Activity log</h2><p className="muted">{matches.length} of {state.audit.length} recent entries</p></div></div>
    <div className="filter-row"><label className="search-field"><Icon name="search" size={18}/><input type="search" aria-label="Search audit log" placeholder="Search user, action or entity" value={query} onChange={event => setQuery(event.target.value)}/></label></div>
    <Table empty="No matching audit entries" headers={['When', 'User', 'Action', 'Entity']} rows={matches.map(item => ({key: item.audit_id, cells: [
      asDate(item.created_at).toLocaleString(), item.username || 'system', item.action.replaceAll('_', ' '), `${item.entity_name} #${item.entity_id}`,
    ]}))}/>
  </section>;
}

export default function Page() {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [view, setView] = useState('dash');
  const [transferAccount, setTransferAccount] = useState(null);
  const [dialog, ask] = useState(null);
  const [toast, setToast] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [motion, toggleMotion] = useVaultMotion();
  const timer = useRef(null);
  const title = useRef(null);
  const focusHeading = useRef(false);

  function notify(message, error = false) {
    clearTimeout(timer.current);
    setToast({message, error});
    timer.current = setTimeout(() => setToast(null), 4300);
  }

  function enter(data) {
    if (['#welcome', '#banking', '#meridian-access'].includes(location.hash)) {
      history.replaceState(history.state, '', location.pathname + location.search);
    }
    setState(data);
    setView(data.me.role === 'admin' ? 'review' : 'dash');
    focusHeading.current = true;
  }

  async function load() {
    setLoading(true);
    setLoadError('');
    try {
      enter(await api('/api/state'));
    } catch (failure) {
      if (failure.status !== 401) setLoadError(failure.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {load(); return () => clearTimeout(timer.current);}, []);
  useEffect(() => {
    if (!focusHeading.current) return;
    title.current?.focus();
    window.scrollTo(0, 0);
    focusHeading.current = false;
  }, [view, state?.me.username]);

  async function act(action, args, message) {
    try {
      const result = await api('/api/act', {action, args});
      setState(result);
      if (message) notify(message);
      return result;
    } catch (failure) {
      if (failure.status === 401) {
        setState(null);
        ask(null);
      }
      notify(failure.message, true);
      throw failure;
    }
  }

  function go(next, from = null) {
    setMenuOpen(false);
    if (next !== view) {
      setTransferAccount(from);
      focusHeading.current = true;
      setView(next);
    }
  }

  function deposit(accounts) {
    ask({title: 'Add money', label: 'Deposit', fields: [
      {name: 'id', label: 'Account', options: accountOptions(accounts)}, {name: 'amount', label: 'Amount in account currency', type: 'number', min: '.01', step: '.01'},
    ], confirm: data => act('deposit', data, 'Deposit complete')});
  }

  async function signOut() {
    try {
      await api('/api/auth', {mode: 'logout'});
      setState(null);
      setToast(null);
      ask(null);
      setMenuOpen(false);
      window.scrollTo({top: 0, behavior: 'instant'});
    } catch (failure) {
      notify(failure.message, true);
    }
  }

  const notice = toast && <div className={`toast ${toast.error ? 'toast-error' : ''}`} role={toast.error ? 'alert' : 'status'}><Icon name={toast.error ? 'close' : 'check'} size={18}/>{toast.message}<button type="button" aria-label="Dismiss message" onClick={() => setToast(null)}><Icon name="close" size={16}/></button></div>;
  if (loading || loadError) return <main className="loading"><Brand/>{loading ? <p role="status">Opening your workspace…</p> : <><p role="alert">{loadError}</p><Button onClick={load}>Try again</Button></>}</main>;
  if (!state) return <><Entry enter={enter} motion={motion} toggleMotion={toggleMotion}/>{notice}</>;

  const admin = state.me.role === 'admin';
  const unread = state.notes.filter(item => !item.is_read).length;
  const [heading, , subtitle] = sections[view];
  const View = {dash: Dashboard, accounts: Accounts, transfer: Transfers, tx: Transactions, cards: Cards, loans: Loans, review: Review, audit: Audit}[view];
  const today = new Intl.DateTimeFormat('en-US', {weekday: 'short', month: 'long', day: 'numeric'}).format(new Date());

  return <>
    <div className="shell" data-motion={motion ? 'on' : 'off'}>
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-head"><button className="brand-link" type="button" onClick={() => go(admin ? 'review' : 'dash')} aria-label="Meridian home"><Brand/></button>
          <button className="icon-button mobile-menu" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? 'close' : 'menu'}/></button></div>
        <div className="sidebar-content" id="main-navigation">
          <span className="sidebar-label">{admin ? 'Administration' : 'Banking'}</span>
          <nav aria-label="Main navigation">{navigation[state.me.role].map(key => <button key={key} type="button" aria-current={key === view ? 'page' : undefined} onClick={() => go(key)}><Icon name={sections[key][1]} size={19}/><span>{sections[key][0]}</span>{key === 'notif' && unread > 0 && <small>{unread}</small>}</button>)}</nav>
          <div className="sidebar-bottom"><span className="avatar">{state.me.name.slice(0, 1).toUpperCase()}</span><div><strong>{state.me.name}</strong><small>{admin ? 'Administrator' : 'Personal account'}</small></div><button type="button" className="icon-button" aria-label="Sign out" title="Sign out" onClick={signOut}><Icon name="logout" size={19}/></button></div>
        </div>
      </aside>
      <main className="workspace">
        <header className="workspace-header"><span className="breadcrumb">{admin ? 'Administration' : 'Personal banking'}<i/> <strong>{heading}</strong></span><div className="header-tools"><span>{today}</span>{['dash', 'cards'].includes(view) && <MotionControl motion={motion} toggleMotion={toggleMotion}/>}
          <button type="button" className="icon-button notification-button" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} onClick={() => go('notif')}><Icon name="bell" size={20}/>{unread > 0 && <i/>}</button>
        </div></header>
        <div className="content">
          <header className="page-title"><h1 ref={title} tabIndex={-1}>{view === 'dash' ? `Welcome back, ${state.me.name}` : heading}</h1><p>{subtitle}</p></header>
          <div className="view" key={view}>{view === 'notif' ? <Notifications notes={state.notes} act={act}/> : <View state={state} go={go} act={act} ask={ask} deposit={deposit} motion={motion} initialFrom={transferAccount}/>}</div>
        </div>
      </main>
    </div>
    {dialog && <Modal config={dialog} close={() => ask(null)}/>}
    {notice}
  </>;
}
