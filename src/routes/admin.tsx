import { createFileRoute, Link } from '@tanstack/react-router';
import { useState, type ReactNode, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, BarChart3, Check, FolderOpen, Pencil, Plus, Search, Settings2, Trash2, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { useDemo } from '@/components/awards/demo-provider';
import { Logo, Loading, Status, Footer } from '@/components/awards/shared';
import { accents, moveNominee, removeCategory } from '@/lib/award-catalog';
import { resultsFor } from '@/lib/ballot';
import type { Accent, Category, Nominee } from '@/data/awards';

export const Route = createFileRoute('/admin')({
  head: () => ({ meta: [
    { title: 'Awards administration · Ndirande Awards' },
    { name: 'description', content: 'Manage Ndirande Awards categories, nominees and nomination results.' },
    { property: 'og:title', content: 'Awards administration · Ndirande Awards' },
    { property: 'og:description', content: 'The Ndirande Awards awards management panel.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: Admin,
});
type View = 'overview' | 'categories' | 'nominees' | 'results';
type Editor = { kind: 'category'; item?: Category } | { kind: 'nominee'; categoryId: string; item?: Nominee };
type Deletion = { kind: 'category'; item: Category } | { kind: 'nominee'; item: Nominee; categoryId: string };
const views = [{ id: 'overview', title: 'Overview', icon: Settings2 }, { id: 'categories', title: 'Categories', icon: FolderOpen }, { id: 'nominees', title: 'Nominees', icon: Users }, { id: 'results', title: 'Results', icon: BarChart3 }] as const;
function Admin() {
  const { catalog, updateCatalog, ready, state } = useDemo();
  const [view, setView] = useState<View>('overview');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deletion, setDeletion] = useState<Deletion | null>(null);
  const [notice, setNotice] = useState('');
  if (!ready) return <Loading/>;
  const nominees = catalog.flatMap(category => category.nominees.map(nominee => ({ category, nominee })));
  const query = search.trim().toLowerCase();
  const filteredCategories = catalog.filter(c => `${c.title} ${c.blurb}`.toLowerCase().includes(query));
  const filteredNominees = nominees.filter(({ category, nominee }) => (filter === 'all' || category.id === filter) && `${nominee.name} ${nominee.tagline} ${category.title}`.toLowerCase().includes(query));
  const totalVotes = catalog.reduce((sum, c) => sum + resultsFor(c, state.ballot).reduce((v, n) => v + n.count, 0), 0);
  const addNominee = (categoryId?: string) => { const id = categoryId ?? catalog[0]?.id; if (id) setEditor({ kind: 'nominee', categoryId: id }); };
  function deleteItem() {
    if (!deletion) return;
    updateCatalog(deletion.kind === 'category' ? removeCategory(catalog, deletion.item.id) : catalog.map(c => c.id === deletion.categoryId ? { ...c, nominees: c.nominees.filter(n => n.id !== deletion.item.id) } : c));
    setNotice(`${deletion.kind === 'category' ? 'Category' : 'Nominee'} deleted.`); setDeletion(null);
  }
  return <><header className="admin-header"><Logo/><div className="admin-header-actions"><span className="admin-demo">Demo administration</span><Button asChild variant="outline"><Link to="/"><ArrowLeft/>Voting site</Link></Button></div></header>
    <div className="admin-shell"><nav className="admin-nav" aria-label="Awards administration">{views.map(({ id, title, icon: Icon }) => <Button key={id} variant={view === id ? 'default' : 'ghost'} onClick={() => { setView(id); setSearch(''); setFilter('all'); }} aria-current={view === id ? 'page' : undefined}><Icon/>{title}</Button>)}</nav>
    <main className="admin-main page-enter"><div className="admin-title"><div><p className="eyebrow">NDIRANDE AWARDS / ADMINISTRATION</p><h1>{views.find(v => v.id === view)?.title}</h1></div><Status/></div>
    <p className="admin-disclaimer">Demo only · Changes are saved in this browser. No restricted admin access.</p>
    <div aria-live="polite" className="admin-notice">{notice && <><Check size={17}/>{notice}</>}</div>
    {view === 'overview' ? <><section className="admin-stats" aria-label="Awards summary"><div><FolderOpen/><strong>{catalog.length}</strong><span>Categories</span></div><div><Users/><strong>{nominees.length}</strong><span>Nominees</span></div><div><BarChart3/><strong>{totalVotes.toLocaleString()}</strong><span>Demo votes</span></div></section>
      <section className="admin-section"><div className="admin-section-heading"><h2>THE AWARDS LINEUP</h2><Button onClick={() => setEditor({ kind: 'category' })}><Plus/>Add category</Button></div><div className="admin-category-grid">{catalog.map((c, i) => <article className={`admin-category accent-${c.accent}`} key={c.id}><span className="eyebrow">CATEGORY {String(i + 1).padStart(2, '0')}</span><h3>{c.title}</h3><p>{c.blurb}</p><div className="admin-category-bottom"><span>{c.nominees.length} nominees</span><Button variant="outline" onClick={() => { setView('nominees'); setFilter(c.id); setSearch(''); }}>Manage<ArrowRight/></Button></div></article>)}</div>{catalog.length === 0 && <Empty title="No categories yet" action={<Button onClick={() => setEditor({ kind: 'category' })}><Plus/>Add category</Button>}/>}</section>
      <section className="admin-section"><div className="admin-section-heading"><h2>NOMINEES</h2><Button variant="outline" disabled={!catalog.length} onClick={() => addNominee()}><Plus/>Add nominee</Button></div><NomineeRows rows={nominees.slice(0, 5)} edit={(c, n) => setEditor({ kind: 'nominee', categoryId: c.id, item: n })} remove={(c, n) => setDeletion({ kind: 'nominee', categoryId: c.id, item: n })}/>{nominees.length > 5 && <Button className="mt-4" variant="ghost" onClick={() => setView('nominees')}>All {nominees.length} nominees<ArrowRight/></Button>}</section></>
    : <><div className="admin-toolbar"><div className="admin-search"><Search size={18}/><Input aria-label={`Search ${view}`} placeholder={`Search ${view}…`} value={search} onChange={e => setSearch(e.target.value)}/>{search && <Button variant="ghost" size="icon" aria-label="Clear search" onClick={() => setSearch('')}><X/></Button>}</div>{view === 'nominees' && <select className="admin-select" aria-label="Filter by category" value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All categories</option>{catalog.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>}{view !== 'results' && <Button disabled={view === 'nominees' && !catalog.length} onClick={() => view === 'categories' ? setEditor({ kind: 'category' }) : addNominee()}><Plus/>Add {view === 'categories' ? 'category' : 'nominee'}</Button>}</div>
      {view === 'categories' && <section className="admin-table" aria-label="Categories"><div className="admin-table-heading"><span>CATEGORY</span><span>NOMINEES / ACTIONS</span></div>{filteredCategories.map(c => <article className="admin-category-row" key={c.id}><div><h3>{c.title}</h3><p>{c.blurb}</p></div><div className="admin-row-actions"><span>{c.nominees.length}</span><Button size="icon" variant="ghost" aria-label={`Edit ${c.title}`} title="Edit category" onClick={() => setEditor({ kind: 'category', item: c })}><Pencil/></Button><Button size="icon" variant="ghost" aria-label={`Delete ${c.title}`} title="Delete category" onClick={() => setDeletion({ kind: 'category', item: c })}><Trash2/></Button><Button variant="outline" onClick={() => { setView('nominees'); setFilter(c.id); setSearch(''); }}>Nominees<ArrowRight/></Button></div></article>)}{!filteredCategories.length && <Empty title={query ? 'No matching categories' : 'No categories yet'}/>}</section>}
      {view === 'nominees' && <><NomineeRows rows={filteredNominees} edit={(c, n) => setEditor({ kind: 'nominee', categoryId: c.id, item: n })} remove={(c, n) => setDeletion({ kind: 'nominee', categoryId: c.id, item: n })}/>{!filteredNominees.length && <Empty title={query || filter !== 'all' ? 'No matching nominees' : 'No nominees yet'}/>}</>}
      {view === 'results' && <section className="admin-results">{filteredCategories.map(c => <div className="admin-result-section" key={c.id}><div className="admin-section-heading"><h2>{c.title}</h2><span>{resultsFor(c, state.ballot).reduce((sum, n) => sum + n.count, 0)} demo votes</span></div>{resultsFor(c, state.ballot).sort((a, b) => b.count - a.count).map((n, i) => <div className="admin-result-row" key={n.id}><span className="admin-rank">{i + 1}</span><div><strong>{n.name}</strong><div className="result-track"><svg width="100%" height="6" aria-hidden="true"><rect className="progress-fill" width={`${n.percentage}%`} height="6" rx="3"/></svg></div></div><span>{n.count}<small>{n.percentage.toFixed(1)}%</small></span></div>)}{!c.nominees.length && <p className="text-muted-foreground">No nominees in this category.</p>}</div>)}{!filteredCategories.length && <Empty title="No results to display"/>}</section>}
    </>}
    </main></div><Footer/>
    <Dialog open={editor !== null} onOpenChange={open => { if (!open) setEditor(null); }}><DialogContent className="admin-editor"><DialogHeader><DialogTitle>{editor?.item ? 'Edit' : 'Add'} {editor?.kind === 'category' ? 'category' : 'nominee'}</DialogTitle><DialogDescription>{editor?.kind === 'category' ? 'Category details for the awards ballot.' : 'Nominee details and category placement.'}</DialogDescription></DialogHeader>{editor && <EditorForm key={`${editor.kind}-${editor.item?.id ?? 'new'}`} editor={editor} catalog={catalog} cancel={() => setEditor(null)} save={next => { updateCatalog(next); setNotice(`${editor.kind === 'category' ? 'Category' : 'Nominee'} ${editor.item ? 'updated' : 'added'}.`); setEditor(null); }}/>}</DialogContent></Dialog>
    <AlertDialog open={deletion !== null} onOpenChange={open => { if (!open) setDeletion(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete {deletion?.item && ('title' in deletion.item ? deletion.item.title : deletion.item.name)}?</AlertDialogTitle><AlertDialogDescription>{deletion?.kind === 'category' ? `This removes the category and all ${deletion.item.nominees.length} nominees under it from the demo ballot.` : 'This removes the nominee and any demo ballot selection for them.'} This cannot be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={deleteItem}>Delete<Trash2/></AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}
function Empty({ title, action }: { title: string; action?: ReactNode }) { return <div className="admin-empty"><FolderOpen/><h3>{title}</h3>{action}</div>; }
function NomineeRows({ rows, edit, remove }: { rows: { category: Category; nominee: Nominee }[]; edit: (c: Category, n: Nominee) => void; remove: (c: Category, n: Nominee) => void }) {
  return <section className="admin-table" aria-label="Nominees"><div className="admin-table-heading"><span>NOMINEE / CATEGORY</span><span>ACTIONS</span></div>{rows.map(({ category, nominee }) => <article className="admin-nominee-row" key={`${category.id}-${nominee.id}`}><div className={`admin-avatar accent-${nominee.accent}`}>{nominee.name.split(' ').slice(0, 2).map(w => w[0]).join('')}</div><div className="admin-person"><h3>{nominee.name}</h3><p>{category.title}</p><span>{nominee.tagline}</span></div><div className="admin-row-actions"><Button size="icon" variant="ghost" title="Edit nominee" aria-label={`Edit ${nominee.name}`} onClick={() => edit(category, nominee)}><Pencil/></Button><Button size="icon" variant="ghost" title="Delete nominee" aria-label={`Delete ${nominee.name}`} onClick={() => remove(category, nominee)}><Trash2/></Button></div></article>)}</section>;
}
function EditorForm({ editor, catalog, save, cancel }: { editor: Editor; catalog: Category[]; save: (catalog: Category[]) => void; cancel: () => void }) {
  const [name, setName] = useState(editor.item ? ('title' in editor.item ? editor.item.title : editor.item.name) : '');
  const [description, setDescription] = useState(editor.item ? ('blurb' in editor.item ? editor.item.blurb : editor.item.tagline) : '');
  const [accent, setAccent] = useState<Accent>(editor.item?.accent ?? 'coral');
  const [categoryId, setCategoryId] = useState(editor.kind === 'nominee' ? editor.categoryId : '');
  const [error, setError] = useState('');
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) { setError('Please enter a name.'); return; }
    const normalized = name.trim().toLowerCase();
    const duplicate = editor.kind === 'category' ? catalog.some(c => c.id !== editor.item?.id && c.title.toLowerCase() === normalized) : catalog.find(c => c.id === categoryId)?.nominees.some(n => n.id !== editor.item?.id && n.name.toLowerCase() === normalized);
    if (duplicate) { setError('This name is already in that list.'); return; }
    const id = editor.item?.id ?? crypto.randomUUID();
    if (editor.kind === 'category') {
      const item: Category = { id, title: name.trim(), blurb: description.trim(), accent, nominees: editor.item?.nominees ?? [] };
      save(editor.item ? catalog.map(c => c.id === id ? item : c) : [...catalog, item]);
    } else {
      if (!catalog.some(c => c.id === categoryId)) { setError('Choose an existing category.'); return; }
      const item: Nominee = { id, name: name.trim(), tagline: description.trim(), accent, votes: editor.item?.votes ?? 0 };
      save(moveNominee(catalog, editor.categoryId, categoryId, item));
    }
  }
  return <form className="admin-form" onSubmit={submit}><div><Label htmlFor="award-name">{editor.kind === 'category' ? 'Category name' : 'Nominee name'}</Label><Input id="award-name" autoFocus maxLength={100} value={name} onChange={e => { setName(e.target.value); setError(''); }} required/></div>{editor.kind === 'nominee' && <div><Label htmlFor="award-category">Category</Label><select className="admin-select" id="award-category" value={categoryId} onChange={e => setCategoryId(e.target.value)}>{catalog.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>}<div><Label htmlFor="award-description">{editor.kind === 'category' ? 'Description' : 'Tagline'}</Label><Textarea id="award-description" maxLength={300} value={description} onChange={e => setDescription(e.target.value)}/></div><fieldset><legend>Accent colour</legend><div className="admin-swatches">{accents.map(a => <Button type="button" key={a} variant="outline" size="icon" title={a} aria-label={a} aria-pressed={accent === a} className={`accent-${a}`} onClick={() => setAccent(a)}>{accent === a && <Check/>}</Button>)}</div></fieldset>{error && <p className="text-destructive" role="alert">{error}</p>}<div className="admin-form-actions"><Button type="button" variant="outline" onClick={cancel}>Cancel</Button><Button type="submit"><Check/>Save {editor.kind}</Button></div></form>;
}
