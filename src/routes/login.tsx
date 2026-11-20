import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, LoaderCircle, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDemo } from '@/components/awards/demo-provider';
import { Footer, Loading, Logo } from '@/components/awards/shared';
import { validEmail } from '@/lib/ballot';
export const Route = createFileRoute('/login')({
  head: () => ({ meta: [{ title: 'Welcome · Ndix-Awards' }, { name: 'description', content: 'Join the Ndix-Awards demo and vote for your Ndirande favourites.' }, { property: 'og:title', content: 'Welcome · Ndix-Awards' }, { property: 'og:description', content: 'Celebrate Ndirande. Log in and make your voice count.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: Login,
});
function Login() {
  const { state, ready, login } = useDemo();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (ready && state.email) navigate({ to: '/', replace: true }); }, [ready, state.email, navigate]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!validEmail(email)) { setError('Please enter a valid email'); return; }
    setError(''); setBusy(true);
    await new Promise(resolve => setTimeout(resolve, 600));
    login(email.trim());
    navigate({ to: '/' });
  }
  if (!ready || state.email) return <Loading/>;
  return <div className="login-page"><div className="login-top"><span>NDIRANDE'S OWN.</span><span>THE PEOPLE'S CHOICE.</span></div><main className="login-main page-enter"><Logo large/><span className="demo-chip">Demo preview</span><div className="login-intro"><p className="eyebrow">YOUR COMMUNITY. YOUR CHOICE.</p><h1>WELCOME</h1><p>Enter your email to log in.</p></div><form onSubmit={submit} noValidate className="login-form"><label htmlFor="email">Email</label><div className={`email-field ${error ? 'field-error' : ''}`}><Mail size={20}/><input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e => { setEmail(e.target.value); setError(''); }} aria-invalid={!!error} aria-describedby={error ? 'email-error' : 'email-help'} disabled={busy}/></div>{error && <p id="email-error" className="error-text" role="alert">{error}</p>}<Button type="submit" disabled={busy} className="w-full">{busy ? <><LoaderCircle className="animate-spin"/>Just a moment…</> : <>Continue<ArrowRight/></>}</Button><p id="email-help" className="login-helper">No password. This is a preview, so any email works.</p></form><div className="login-note"><span className="note-line"/><span>A little love for local talent.</span><span className="note-line"/></div></main><Footer/></div>;
}
