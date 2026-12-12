import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowRight, Check, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { categories, type Nominee } from '@/data/awards';
import { resultsFor } from '@/lib/ballot';
import { useDemo } from '@/components/awards/demo-provider';
import { BallotProgress, Footer, Header, Loading, ShareButton, Status, useRequireLogin } from '@/components/awards/shared';
export const Route = createFileRoute('/vote/$categoryId')({
  head: ({ params }) => { const category = categories.find(c => c.id === params.categoryId); const title = `${category?.title ?? 'Category not found'} · Ndirande Awards`; const description = category?.blurb ?? 'Find your favourite Ndirande talent on the Ndirande Awards ballot.'; return { meta: [{ title }, { name: 'description', content: description }, { property: 'og:title', content: title }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }; }, component: Vote,
});
function Vote() {
  const allowed = useRequireLogin();
  const { categoryId } = Route.useParams();
  const { state, vote, catalog: categories } = useDemo();
  const [pending, setPending] = useState<Nominee | null>(null);
  const [success, setSuccess] = useState<{ category: string; name: string } | null>(null);
  const category = categories.find(c => c.id === categoryId);
  if (!allowed) return <Loading/>;
  if (!category) return <><Header back/><main className="empty-page"><h1>CATEGORY NOT FOUND</h1><p>That category isn't on this year's ballot.</p><Button asChild><Link to="/">Back to Home</Link></Button></main><Footer/></>;
  const pick = category.nominees.find(n => n.id === state.ballot[category.id]);
  const other = categories.find(c => c.id !== category.id);
  const results = resultsFor(category, state.ballot);
  const complete = categories.every(c => state.ballot[c.id]);
  return <><Header back/><main className="page-container vote-page page-enter"><section className="vote-intro"><Status/><p className="eyebrow">THE PEOPLE'S CHOICE</p><h1>{category.title}</h1><p>{category.blurb}</p></section><div className={`hint-bar ${pick ? 'is-voted' : ''}`} aria-live="polite">{pick && <Check size={19}/>}<span>{success?.category === category.id ? `Vote counted for ${success.name}. Thank you!` : pick ? `You picked ${pick.name}. You can switch until voting closes.` : "Tap Vote on your favourite. You'll be asked to confirm."}</span></div><div className="nominee-list">{results.map(n => {
    const selected = n.id === pick?.id;
    return <article key={n.id} className={`nominee-card ${selected ? 'selected' : ''}`}><div className="nominee-main"><div className={`nominee-avatar accent-${n.accent}`} aria-hidden="true">{n.name.split(' ').filter(w => w !== 'The').slice(0,2).map(w => w[0]).join('')}</div><div className="nominee-text"><h2>{n.name}</h2><p>{n.tagline}</p></div><Button variant={selected ? 'outline' : 'default'} disabled={selected} onClick={() => setPending(n)} aria-label={selected ? `Your pick: ${n.name}` : `${pick ? 'Switch to' : 'Vote:'} ${n.name}`}>{selected ? <><Check/>Your pick</> : <>{pick ? 'Switch' : 'Vote'}<ArrowRight/></>}</Button></div>{pick && <div className="nominee-results"><div className="result-track"><svg width="100%" height="6" aria-hidden="true"><rect className="progress-fill" width={`${n.percentage}%`} height="6" rx="3"/></svg></div><div className="result-label"><span>{n.count} votes</span><strong>{n.percentage.toFixed(1)}%</strong></div></div>}</article>;
  })}</div>{!pick && <p className="locked-results"><Lock size={15}/>Results unlock after you vote.</p>}<BallotProgress/><div className="vote-navigation"><Button variant="outline" asChild><Link to="/">All categories</Link></Button>{other && <Button variant={pick ? 'default' : 'outline'} asChild><Link to="/vote/$categoryId" params={{ categoryId: other.id }}>Next: {other.title}<ArrowRight/></Link></Button>}</div>{complete && <div className="complete-message"><Check/><p>Your ballot is complete. Tell your friends to vote too.</p><ShareButton/></div>}</main><Footer/><AlertDialog open={!!pending} onOpenChange={open => { if (!open) setPending(null); }}><AlertDialogContent><AlertDialogHeader><div className="confirm-icon"><Check/></div><AlertDialogTitle>{pick ? 'Change your vote?' : 'Confirm your vote'}</AlertDialogTitle><AlertDialogDescription>Vote for <strong>{pending?.name}</strong> in {category.title}? You can change this until voting closes.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Not yet</AlertDialogCancel><AlertDialogAction onClick={() => { if (!pending) return; vote(category.id, pending.id); setSuccess({ category: category.id, name: pending.name }); setPending(null); }}>Yes, vote<Check/></AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></>;
}
