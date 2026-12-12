import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowRight, Check, Facebook, MousePointerClick, PartyPopper, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDemo } from '@/components/awards/demo-provider';
import { BallotProgress, Footer, Header, Loading, ShareButton, Status, useRequireLogin } from '@/components/awards/shared';
export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: 'Ndirande Awards: vote for your favourites' }, { name: 'description', content: 'Celebrate Ndirande’s talent. Pick your favourites in the Ndirande Awards community ballot.' }, { property: 'og:title', content: 'Ndirande Awards: vote for your favourites' }, { property: 'og:description', content: 'Our people. Our pride. Vote for your favourite Ndirande talent.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }), component: Home,
});
function Home() {
  const allowed = useRequireLogin();
  const { state, reset, catalog: categories } = useDemo();
  if (!allowed) return <Loading/>;
  const name = state.email.split('@')[0];
  const voted = Object.keys(state.ballot).length;
  return <><Header/><main className="page-container page-enter"><section className="welcome-section"><p className="eyebrow">NDIRANDE'S TALENT. YOUR VOTE.</p><h1>WELCOME BACK,<br/><span className="welcome-name">{name}!</span></h1><Status/></section><BallotProgress/><section className="categories-section"><div className="section-heading"><h2>CATEGORIES</h2><span>{categories.length} categories · {categories.reduce((sum, c) => sum + c.nominees.length, 0)} nominees</span></div><div className="category-grid">{categories.map((category, i) => {
    const pick = category.nominees.find(n => n.id === state.ballot[category.id]);
    return <Link key={category.id} to="/vote/$categoryId" params={{ categoryId: category.id }} className={`category-tile accent-${category.accent}`}><div className="tile-top"><span className="tile-number">0{i+1}</span><span className="tile-badge">{category.nominees.length} nominees</span></div><h3>{category.title}</h3><p>{category.blurb}</p><div className="tile-bottom">{pick ? <span className="pick-chip"><Check size={14}/>{pick.name}</span> : <span>Make your pick</span>}<span className="tile-action">{pick ? 'Change' : 'Vote'}<ArrowRight size={19}/></span></div></Link>;
  })}</div></section><section className="how-section"><h2>HOW TO VOTE</h2><div className="steps"><div className="step"><span className="step-icon"><Facebook size={21}/><span>1</span></span><div><h3>Log in with Facebook</h3><p>One tap, then make your pick.</p></div></div><div className="step"><span className="step-icon"><MousePointerClick size={21}/><span>2</span></span><div><h3>Pick one per category</h3><p>Open a category and tap Vote on your favourite.</p></div></div><div className="step"><span className="step-icon"><PartyPopper size={21}/><span>3</span></span><div><h3>Confirm and you're done</h3><p>You can change your pick any time until voting closes.</p></div></div></div></section><div className="home-actions"><div><p>Good talent deserves a bigger crowd.</p><ShareButton/></div>{voted > 0 && <Button variant="ghost" onClick={reset}><RotateCcw/>Reset my ballot (demo)</Button>}</div></main><Footer/></>;
}
