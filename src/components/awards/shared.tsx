import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, ArrowUpRight, Check, LogOut, Settings2, Share2, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { votingStatus } from '@/data/awards';
import { useDemo } from './demo-provider';
export function Logo({ large = false }: { large?: boolean }) {
  return <Link to="/" aria-label="Ndirande Awards home" className={`brand ${large ? 'brand-large' : ''}`}><span className="brand-symbol"><Trophy strokeWidth={1.7}/></span><span className="brand-wordmark">Ndirande<span>Awards</span></span></Link>;
}
export function Header({ back = false }: { back?: boolean }) {
  const { logout } = useDemo();
  const navigate = useNavigate();
  return <header className="site-header"><div className="header-inner"><Logo/><div className="flex gap-2"><Button variant="ghost" asChild><Link to="/admin"><Settings2/>Admin</Link></Button><Button variant="outline" onClick={() => { logout(); navigate({ to: '/login' }); }}><LogOut/>Logout</Button></div></div>{back && <div className="back-row"><Link to="/" className="back-link"><ArrowLeft size={17}/> Back to categories</Link></div>}</header>;
}
export function Status() { return <div className="status"><span className="status-dot"/>{votingStatus}</div>; }
export function ShareButton() {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = new URL('/', window.location.origin).href;
    try { if (navigator.share) { await navigator.share({ title: 'Ndirande Awards', text: 'Celebrate Ndirande. Vote for your favourites.', url }); } else { await navigator.clipboard.writeText(url); setCopied(true); } } catch (error) { if (error instanceof Error && error.name !== 'AbortError') { setCopied(false); } }
  }
  return <Button variant="outline" onClick={share}><Share2/>{copied ? 'Link copied' : 'Share'}<span className="sr-only" aria-live="polite">{copied ? 'Link copied' : ''}</span></Button>;
}
export function BallotProgress() {
  const { state, catalog: categories } = useDemo();
  const count = categories.filter(c => state.ballot[c.id]).length;
  return <section className="ballot-panel" aria-label="Your ballot"><div className="ballot-top"><div className="ballot-label"><span className="small-icon"><Check size={18}/></span><h2>Your ballot</h2></div><span className="ballot-count"><strong>{count}</strong> of {categories.length} voted</span></div><div className="progress-track" role="progressbar" aria-label="Ballot progress" aria-valuemin={0} aria-valuemax={categories.length} aria-valuenow={count}><svg className="progress-svg" width="100%" height="8" aria-hidden="true"><rect className="progress-fill" width={`${categories.length ? count / categories.length * 100 : 0}%`} height="8" rx="4"/></svg></div><div className="ballot-bottom">{categories.length > 0 && count === categories.length ? <><span><Check size={15}/> Ballot complete. Thank you for voting!</span><ShareButton/></> : <><p>{count === 0 ? 'Your voice matters. Make it count.' : 'Keep going. Your community is counting on you.'}</p><span>{categories.length-count} to go <ArrowUpRight size={15}/></span></>}</div></section>;
}
export function Footer() { return <footer className="site-footer"><span>NDIRANDE. OUR PEOPLE. OUR PRIDE.</span><span>Ndirande Awards <span className="footer-dot">·</span> Demo preview</span></footer>; }
export function useRequireLogin() {
  const { state, ready } = useDemo();
  const navigate = useNavigate();
  useEffect(() => { if (ready && !state.email) navigate({ to: '/login', replace: true }); }, [ready, state.email, navigate]);
  return ready && !!state.email;
}
export function Loading() { return <div className="loading-screen"><Trophy className="animate-pulse"/><span>Ndirande Awards</span></div>; }
