import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Facebook, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDemo } from '@/components/awards/demo-provider';
import { Footer, Loading, Logo } from '@/components/awards/shared';
export const Route = createFileRoute('/login')({
  head: () => ({ meta: [{ title: 'Welcome · Ndirande Awards' }, { name: 'description', content: 'Join the Ndirande Awards demo and vote for your Ndirande favourites.' }, { property: 'og:title', content: 'Welcome · Ndirande Awards' }, { property: 'og:description', content: 'Celebrate Ndirande. Log in and make your voice count.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: Login,
});
function Login() {
  const { state, ready, login } = useDemo();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (ready && state.email) navigate({ to: '/', replace: true }); }, [ready, state.email, navigate]);
  async function continueWithFacebook() {
    setBusy(true);
    await new Promise(resolve => setTimeout(resolve, 600));
    login('friend@facebook.demo');
    navigate({ to: '/' });
  }
  if (!ready || state.email) return <Loading/>;
  return <div className="login-page"><div className="login-top"><span>NDIRANDE'S OWN.</span><span>THE PEOPLE'S CHOICE.</span></div><main className="login-main page-enter"><Logo large/><span className="demo-chip">Demo preview</span><div className="login-intro"><p className="eyebrow">YOUR COMMUNITY. YOUR CHOICE.</p><h1>WELCOME</h1></div><div className="login-form"><Button disabled={busy} onClick={continueWithFacebook} className="w-full">{busy ? <><LoaderCircle className="animate-spin"/>Just a moment…</> : <><Facebook/>Continue with Facebook</>}</Button></div><div className="login-note"><span className="note-line"/><span>A little love for local talent.</span><span className="note-line"/></div></main><Footer/></div>;
}
