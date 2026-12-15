import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  GithubAuthProvider, GoogleAuthProvider, createUserWithEmailAndPassword,
  onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword,
  signInWithPopup, signOut
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { auth } from './firebase';
import { Bot, Github, LockKeyhole, Mail, Sparkles } from 'lucide-react';

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<'login'|'signup'|'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => onAuthStateChanged(auth, current => {
    setUser(current);
    setChecking(false);
  }), []);

  function friendlyError(value: unknown) {
    const code = (value as {code?: string})?.code || '';
    const messages: Record<string,string> = {
      'auth/invalid-email':'Enter a valid email address.',
      'auth/user-not-found':'No account was found for this email.',
      'auth/wrong-password':'The password is incorrect.',
      'auth/invalid-credential':'Email or password is incorrect.',
      'auth/email-already-in-use':'An account already exists for this email. Try signing in.',
      'auth/weak-password':'Use a password with at least 6 characters.',
      'auth/popup-closed-by-user':'The sign-in window was closed before finishing.',
      'auth/account-exists-with-different-credential':'This email already uses another sign-in method.',
      'auth/unauthorized-domain':'This domain is not authorized in Firebase Authentication settings.',
      'auth/operation-not-allowed':'Enable this sign-in provider in the Firebase console.',
      'auth/network-request-failed':'Network error. Check your connection and try again.'
    };
    return messages[code] || (value instanceof Error ? value.message : 'Authentication failed. Please try again.');
  }

  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError(''); setMessage('');
    try { await action(); }
    catch (e) { setError(friendlyError(e)); }
    finally { setBusy(false); }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) { setError('Enter your email address.'); return; }
    if (mode !== 'reset' && !password) { setError('Enter your password.'); return; }
    await run(async () => {
      if (mode === 'signup') await createUserWithEmailAndPassword(auth, email.trim(), password);
      else if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setMessage('Password reset email sent. Check your inbox and spam folder.');
      } else await signInWithEmailAndPassword(auth, email.trim(), password);
    });
  }

  async function providerLogin(provider: GoogleAuthProvider | GithubAuthProvider) {
    await run(() => signInWithPopup(auth, provider));
  }

  if (checking) return <div className="authLoading"><div className="authSpinner"/>Checking your sign-in…</div>;
  if (user) return <>{children}</>;

  return <main className="authPage">
    <section className="authCard">
      <div className="authBrand"><span><Sparkles size={21}/></span><div><b>Sandeep App Builder</b><small>Build apps with AI</small></div></div>
      <div className="authIntro"><div className="authBot"><Bot size={22}/></div><h1>{mode==='signup'?'Create your account':mode==='reset'?'Reset your password':'Welcome back'}</h1><p>{mode==='signup'?'Create an account to save and build your projects.':mode==='reset'?'We’ll email you a secure password reset link.':'Sign in to continue to your app workspace.'}</p></div>
      {mode!=='reset' && <div className="authProviders">
        <button type="button" disabled={busy} onClick={()=>providerLogin(new GoogleAuthProvider())}><span className="googleMark">G</span> Continue with Google</button>
        <button type="button" disabled={busy} onClick={()=>providerLogin(new GithubAuthProvider())}><Github size={17}/> Continue with GitHub</button>
      </div>}
      {mode!=='reset' && <div className="authDivider"><span>or continue with email</span></div>}
      <form className="authForm" onSubmit={submit}>
        <label>Email address<div className="authInput"><Mail size={16}/><input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required/></div></label>
        {mode!=='reset' && <label>Password<div className="authInput"><LockKeyhole size={16}/><input type="password" autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters" minLength={6} required/></div></label>}
        <button className="authSubmit" type="submit" disabled={busy}>{busy?'Please wait…':mode==='signup'?'Create account':mode==='reset'?'Send reset link':'Sign in with email'}</button>
      </form>
      {error&&<p className="authError" role="alert">{error}</p>}
      {message&&<p className="authSuccess" role="status">{message}</p>}
      {mode==='login'&&<button className="authTextButton forgotButton" onClick={()=>{setMode('reset');setError('');setMessage('');}}>Forgot password?</button>}
      <div className="authBottom">{mode==='signup'?'Already have an account?':'New to Sandeep App Builder?'} <button onClick={()=>{setMode(mode==='signup'?'login':'signup');setError('');setMessage('');}}>{mode==='signup'?'Sign in':'Create account'}</button></div>
      {mode==='reset'&&<button className="authTextButton backLogin" onClick={()=>{setMode('login');setError('');setMessage('');}}>Back to sign in</button>}
      <p className="authLegal">By continuing, you agree to use Sandeep App Builder responsibly.</p>
    </section>
    <button className="authSignOutHint" onClick={()=>void signOut(auth)}> </button>
  </main>;
}
