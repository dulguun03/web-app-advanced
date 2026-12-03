import {useCallback, useRef, useState} from 'react';
import {api, Brand, Button, Field, Icon} from './ui';
import {VaultVisual} from './vault-visual';

const demos = [{name: 'Jane', user: 'jane', role: 'Customer'}, {name: 'Omar', user: 'omar', role: 'Customer'}, {name: 'Admin', user: 'admin', role: 'Staff'}];

function AccessForm({enter}) {
  const [mode, setMode] = useState('login');
  const [credentials, setCredentials] = useState({username: '', password: ''});
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const register = mode === 'register';

  function selectMode(next) {
    if (pending.current || mode === next) return;
    setMode(next);
    setCredentials({username: '', password: ''});
    setShowPassword(false);
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      enter(await api('/api/auth', {mode, ...fields}));
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
      pending.current = false;
    }
  }

  return <div className="auth-form">
    <div className="segmented auth-switch" aria-label="Account access">
      <button type="button" aria-pressed={!register} onClick={() => selectMode('login')}>Sign in</button>
      <button type="button" aria-pressed={register} onClick={() => selectMode('register')}>Create account</button>
    </div>
    <h2 id="access-title">{register ? 'Create your account' : 'Welcome back'}</h2>
    <p className="muted">{register ? 'Start with a Meridian checking account.' : 'Sign in to your Meridian workspace.'}</p>
    <form onSubmit={submit} key={mode}>
      {register && <div className="form-columns"><Field field={{name: 'first', label: 'First name', autoComplete: 'given-name'}}/><Field field={{name: 'last', label: 'Last name', autoComplete: 'family-name'}}/></div>}
      <label className="field"><span>Username</span><input name="username" autoComplete="username" autoCapitalize="none" value={credentials.username} onChange={event => setCredentials({...credentials, username: event.target.value})} required/></label>
      <div className="password-field"><label className="field"><span>Password</span><input name="password" type={showPassword ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} value={credentials.password} onChange={event => setCredentials({...credentials, password: event.target.value})} minLength={register ? 6 : undefined} required/></label>
        <button className="icon-button" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}><Icon name={showPassword ? 'hide' : 'eye'} size={18}/></button></div>
      {register && <p className="muted password-hint">Use at least 6 characters.</p>}
      {error && <p role="alert" className="feedback error">{error}</p>}
      <Button className="auth-submit" icon="arrow" type="submit" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</Button>
    </form>
    {!register && <div className="demo-access"><span>Try a demo account</span><div>{demos.map(item => <button type="button" key={item.user} disabled={busy} onClick={() => {
      setCredentials({username: item.user, password: item.user + '123'});
      setError('');
    }}><strong>{item.name}</strong><small>{item.role}</small></button>)}</div></div>}
  </div>;
}

export function MotionControl({motion, toggleMotion}) {
  return <button className="motion-control" type="button" onClick={toggleMotion} aria-label={motion ? 'Pause 3D motion' : 'Enable 3D motion'} title={motion ? 'Pause 3D motion' : 'Enable 3D motion'}>
    <Icon name={motion ? 'pause' : 'play'} size={14}/><span>{motion ? 'Pause motion' : 'Enable motion'}</span>
  </button>;
}

export default function Entry({enter, motion, toggleMotion}) {
  const chapterList = useRef(null);
  const readProgress = useCallback(() => {
    if (!chapterList.current) return 0;
    const {top, height} = chapterList.current.getBoundingClientRect();
    return Math.min(2, Math.max(0, -top * 2 / Math.max(1, height - window.innerHeight)));
  }, []);

  function jump(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const hash = event.currentTarget.hash;
    const section = document.getElementById(hash.slice(1));
    if (!section) return;
    event.preventDefault();
    if (location.hash !== hash) history.pushState(history.state, '', hash);
    section.scrollIntoView({behavior: motion ? 'smooth' : 'instant'});
    section.focus({preventScroll: true});
  }

  return <div className="entry-world" data-motion={motion ? 'on' : 'off'}>
    <header className="entry-top">
      <a className="entry-brand" href="#welcome" onClick={jump} aria-label="Meridian home"><Brand/></a>
      <nav aria-label="Welcome page"><a href="#welcome" onClick={jump}>Home</a><a href="#banking" onClick={jump}>Explore</a></nav>
      <div className="entry-top-actions"><MotionControl motion={motion} toggleMotion={toggleMotion}/><a className="entry-access-link" href="#meridian-access" onClick={jump}>Sign in <Icon name="send" size={14}/></a></div>
    </header>
    <div className="entry-body" ref={chapterList}>
      <div className="entry-art"><div className="entry-art-sticky"><VaultVisual motion={motion} getChapter={readProgress}/></div></div>
      <main className="entry-content">
        <section className="entry-chapter entry-intro" id="welcome" tabIndex={-1} aria-labelledby="entry-title">
          <div className="entry-copy">
            <p className="entry-label"><span/> Meridian Bank</p>
            <h1 id="entry-title">Banking in<br/><em>your orbit.</em></h1>
            <p className="entry-description">See what’s moving, send money, and manage your cards from one workspace.</p>
            <div className="entry-buttons"><a className="entry-cta" href="#meridian-access" onClick={jump}>Enter workspace <Icon name="send" size={16}/></a></div>
          </div>
          <a className="entry-scroll" href="#banking" onClick={jump}><span><Icon name="down" size={16}/></span> Scroll to explore</a>
        </section>
        <section className="entry-chapter" id="banking" tabIndex={-1} aria-labelledby="entry-banking-title">
          <div className="entry-copy entry-overview">
            <p className="entry-label"><span/> Personal banking</p>
            <h2 id="entry-banking-title">See where your <em>money goes.</em></h2>
            <ul className="entry-features">
              <li><Icon name="wallet"/><div><strong>Accounts and cash flow</strong><p>See balances and track income and spending by account.</p></div></li>
              <li><Icon name="swap"/><div><strong>Transfers with receipts</strong><p>Review the details before you send and keep a reference afterward.</p></div></li>
              <li><Icon name="card"/><div><strong>Cards you can control</strong><p>Freeze a card or change its spending limit from your workspace.</p></div></li>
            </ul>
          </div>
        </section>
        <section className="entry-chapter entry-auth" id="meridian-access" tabIndex={-1} aria-labelledby="access-title"><AccessForm enter={enter}/></section>
      </main>
    </div>
  </div>;
}
