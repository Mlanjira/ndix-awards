import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarClock,
  Check,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
  Users,
  X,
} from "lucide-react";

import {
  AccessDenied,
  Footer,
  GuardScreen,
  LoadError,
  Loading,
  Logo,
  Status,
} from "@/components/awards/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  adminDeleteCategory,
  adminDeleteNominee,
  adminLoadStarterAwards,
  adminSaveCategory,
  adminSaveNominee,
  adminSetVoting,
  type AdminResult,
} from "@/lib/admin.functions";
import {
  ACCENTS,
  initials,
  LIMITS,
  type Accent,
  type Category,
  type Nominee,
  type VotingSettings,
} from "@/lib/awards";
import { resultsFor } from "@/lib/ballot";
import { getJwt } from "@/lib/jwt";
import { isAdmin } from "@/lib/roles";
import { useAccountGuard } from "@/lib/use-account-guard";
import { useAdminSummary, useRefreshAwards } from "@/lib/use-awards";
import { votingStatus } from "@/lib/voting";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Awards administration · Ndirande Awards" },
      { name: "description", content: "Manage Ndirande Awards categories, nominees and results." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Awards administration · Ndirande Awards" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Admin,
});

type View = "overview" | "categories" | "nominees" | "results";
type Editor =
  | { kind: "category"; item?: Category }
  | { kind: "nominee"; categoryId: string; item?: Nominee }
  | { kind: "voting" };
type Deletion =
  { kind: "category"; item: Category } | { kind: "nominee"; item: Nominee; categoryId: string };

const views = [
  { id: "overview", title: "Overview", icon: Settings2 },
  { id: "categories", title: "Categories", icon: FolderOpen },
  { id: "nominees", title: "Nominees", icon: Users },
  { id: "results", title: "Results", icon: BarChart3 },
] as const;

const GENERIC_ERROR = "Something went wrong. Check your connection and try again.";

function Admin() {
  const guard = useAccountGuard();
  const allowed = guard.status === "ready" && isAdmin(guard.user);
  const summary = useAdminSummary(allowed);
  const refresh = useRefreshAwards();
  const [view, setView] = useState<View>("overview");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deletion, setDeletion] = useState<Deletion | null>(null);
  const [notice, setNotice] = useState("");

  if (guard.status !== "ready") return <GuardScreen guard={guard} />;
  if (!isAdmin(guard.user)) return <AccessDenied onRecheck={guard.retry} />;
  if (summary.isError) return <LoadError retry={() => void summary.refetch()} />;
  if (!summary.data) return <Loading />;

  const { catalog, counts, totalVotes } = summary.data;
  const { categories, voting } = catalog;
  const nominees = categories.flatMap((category) =>
    category.nominees.map((nominee) => ({ category, nominee })),
  );
  const query = search.trim().toLowerCase();
  const filteredCategories = categories.filter((c) =>
    `${c.title} ${c.blurb}`.toLowerCase().includes(query),
  );
  const filteredNominees = nominees.filter(
    ({ category, nominee }) =>
      (filter === "all" || category.id === filter) &&
      `${nominee.name} ${nominee.tagline} ${category.title}`.toLowerCase().includes(query),
  );
  const addNominee = (categoryId?: string) => {
    const id = categoryId ?? categories[0]?.id;
    if (id) setEditor({ kind: "nominee", categoryId: id });
  };

  /** Runs one admin action. Expected problems come back as a message, never a crash. */
  async function run(
    action: (jwt: string) => Promise<AdminResult>,
    success: string,
  ): Promise<AdminResult> {
    try {
      const result = await action(await getJwt());
      if (result.ok) {
        refresh();
        setNotice(success);
      }
      return result;
    } catch (err) {
      console.error(err);
      return { ok: false, message: GENERIC_ERROR };
    }
  }

  async function deleteItem() {
    if (!deletion) return;
    const target = deletion;
    setDeletion(null);
    const result = await run(
      (jwt) =>
        target.kind === "category"
          ? adminDeleteCategory({ data: { jwt, id: target.item.id } })
          : adminDeleteNominee({ data: { jwt, id: target.item.id } }),
      `${target.kind === "category" ? "Category" : "Nominee"} deleted.`,
    );
    if (!result.ok) setNotice(result.message);
  }

  async function loadStarter() {
    const result = await run(
      (jwt) => adminLoadStarterAwards({ data: { jwt } }),
      "Starter awards loaded.",
    );
    if (!result.ok) setNotice(result.message);
  }

  return (
    <>
      <header className="admin-header">
        <Logo />
        <div className="admin-header-actions">
          <span className="admin-user">{guard.user.name || guard.user.email}</span>
          <Button asChild variant="outline">
            <Link to="/">
              <ArrowLeft />
              Voting site
            </Link>
          </Button>
        </div>
      </header>
      <div className="admin-shell">
        <nav className="admin-nav" aria-label="Awards administration">
          {views.map(({ id, title, icon: Icon }) => (
            <Button
              key={id}
              variant={view === id ? "default" : "ghost"}
              onClick={() => {
                setView(id);
                setSearch("");
                setFilter("all");
              }}
              aria-current={view === id ? "page" : undefined}
            >
              <Icon />
              {title}
            </Button>
          ))}
        </nav>
        <main className="admin-main page-enter">
          <div className="admin-title">
            <div>
              <p className="eyebrow">NDIRANDE AWARDS / ADMINISTRATION</p>
              <h1>{views.find((v) => v.id === view)?.title}</h1>
            </div>
            <Status voting={voting} />
          </div>
          <div aria-live="polite" className="admin-notice">
            {notice && (
              <>
                <Check size={17} />
                {notice}
              </>
            )}
          </div>
          {view === "overview" ? (
            <>
              <section className="admin-stats" aria-label="Awards summary">
                <div>
                  <FolderOpen />
                  <strong>{categories.length}</strong>
                  <span>Categories</span>
                </div>
                <div>
                  <Users />
                  <strong>{nominees.length}</strong>
                  <span>Nominees</span>
                </div>
                <div>
                  <BarChart3 />
                  <strong>{totalVotes.toLocaleString()}</strong>
                  <span>Votes</span>
                </div>
              </section>
              <section className="admin-section">
                <div className="admin-section-heading">
                  <h2>VOTING WINDOW</h2>
                  <Button variant="outline" onClick={() => setEditor({ kind: "voting" })}>
                    <CalendarClock />
                    Edit
                  </Button>
                </div>
                <p className="admin-voting-note">
                  {votingStatus(voting)}.{" "}
                  {voting.endsAt
                    ? `Closes ${new Date(voting.endsAt).toLocaleString()}.`
                    : "No closing date is set."}
                </p>
              </section>
              <section className="admin-section">
                <div className="admin-section-heading">
                  <h2>THE AWARDS LINEUP</h2>
                  <Button onClick={() => setEditor({ kind: "category" })}>
                    <Plus />
                    Add category
                  </Button>
                </div>
                <div className="admin-category-grid">
                  {categories.map((c, i) => (
                    <article className={`admin-category accent-${c.accent}`} key={c.id}>
                      <span className="eyebrow">CATEGORY {String(i + 1).padStart(2, "0")}</span>
                      <h3>{c.title}</h3>
                      <p>{c.blurb}</p>
                      <div className="admin-category-bottom">
                        <span>{c.nominees.length} nominees</span>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setView("nominees");
                            setFilter(c.id);
                            setSearch("");
                          }}
                        >
                          Manage
                          <ArrowRight />
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
                {categories.length === 0 && (
                  <Empty
                    title="No categories yet"
                    action={
                      <div className="flex flex-wrap justify-center gap-2">
                        <Button onClick={() => setEditor({ kind: "category" })}>
                          <Plus />
                          Add category
                        </Button>
                        <Button variant="outline" onClick={() => void loadStarter()}>
                          Load the starter awards
                        </Button>
                      </div>
                    }
                  />
                )}
              </section>
              <section className="admin-section">
                <div className="admin-section-heading">
                  <h2>NOMINEES</h2>
                  <Button
                    variant="outline"
                    disabled={!categories.length}
                    onClick={() => addNominee()}
                  >
                    <Plus />
                    Add nominee
                  </Button>
                </div>
                <NomineeRows
                  rows={nominees.slice(0, 5)}
                  edit={(c, n) => setEditor({ kind: "nominee", categoryId: c.id, item: n })}
                  remove={(c, n) => setDeletion({ kind: "nominee", categoryId: c.id, item: n })}
                />
                {nominees.length > 5 && (
                  <Button className="mt-4" variant="ghost" onClick={() => setView("nominees")}>
                    All {nominees.length} nominees
                    <ArrowRight />
                  </Button>
                )}
              </section>
            </>
          ) : (
            <>
              <div className="admin-toolbar">
                <div className="admin-search">
                  <Search size={18} />
                  <Input
                    aria-label={`Search ${view}`}
                    placeholder={`Search ${view}…`}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Clear search"
                      onClick={() => setSearch("")}
                    >
                      <X />
                    </Button>
                  )}
                </div>
                {view === "nominees" && (
                  <select
                    className="admin-select"
                    aria-label="Filter by category"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="all">All categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                )}
                {view !== "results" && (
                  <Button
                    disabled={view === "nominees" && !categories.length}
                    onClick={() =>
                      view === "categories" ? setEditor({ kind: "category" }) : addNominee()
                    }
                  >
                    <Plus />
                    Add {view === "categories" ? "category" : "nominee"}
                  </Button>
                )}
              </div>
              {view === "categories" && (
                <section className="admin-table" aria-label="Categories">
                  <div className="admin-table-heading">
                    <span>CATEGORY</span>
                    <span>NOMINEES / ACTIONS</span>
                  </div>
                  {filteredCategories.map((c) => (
                    <article className="admin-category-row" key={c.id}>
                      <div>
                        <h3>{c.title}</h3>
                        <p>{c.blurb}</p>
                      </div>
                      <div className="admin-row-actions">
                        <span>{c.nominees.length}</span>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Edit ${c.title}`}
                          title="Edit category"
                          onClick={() => setEditor({ kind: "category", item: c })}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Delete ${c.title}`}
                          title="Delete category"
                          onClick={() => setDeletion({ kind: "category", item: c })}
                        >
                          <Trash2 />
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setView("nominees");
                            setFilter(c.id);
                            setSearch("");
                          }}
                        >
                          Nominees
                          <ArrowRight />
                        </Button>
                      </div>
                    </article>
                  ))}
                  {!filteredCategories.length && (
                    <Empty title={query ? "No matching categories" : "No categories yet"} />
                  )}
                </section>
              )}
              {view === "nominees" && (
                <>
                  <NomineeRows
                    rows={filteredNominees}
                    edit={(c, n) => setEditor({ kind: "nominee", categoryId: c.id, item: n })}
                    remove={(c, n) => setDeletion({ kind: "nominee", categoryId: c.id, item: n })}
                  />
                  {!filteredNominees.length && (
                    <Empty
                      title={query || filter !== "all" ? "No matching nominees" : "No nominees yet"}
                    />
                  )}
                </>
              )}
              {view === "results" && (
                <section className="admin-results">
                  {filteredCategories.map((c) => {
                    const rows = resultsFor(c, counts).sort((a, b) => b.count - a.count);
                    return (
                      <div className="admin-result-section" key={c.id}>
                        <div className="admin-section-heading">
                          <h2>{c.title}</h2>
                          <span>{rows.reduce((sum, n) => sum + n.count, 0)} votes</span>
                        </div>
                        {rows.map((n, i) => (
                          <div className="admin-result-row" key={n.id}>
                            <span className="admin-rank">{i + 1}</span>
                            <div>
                              <strong>{n.name}</strong>
                              <div className="result-track">
                                <svg width="100%" height="6" aria-hidden="true">
                                  <rect
                                    className="progress-fill"
                                    width={`${n.percentage}%`}
                                    height="6"
                                    rx="3"
                                  />
                                </svg>
                              </div>
                            </div>
                            <span>
                              {n.count}
                              <small>{n.percentage.toFixed(1)}%</small>
                            </span>
                          </div>
                        ))}
                        {!c.nominees.length && (
                          <p className="text-muted-foreground">No nominees in this category.</p>
                        )}
                      </div>
                    );
                  })}
                  {!filteredCategories.length && <Empty title="No results to display" />}
                </section>
              )}
            </>
          )}
        </main>
      </div>
      <Footer />
      <Dialog
        open={editor !== null}
        onOpenChange={(open) => {
          if (!open) setEditor(null);
        }}
      >
        <DialogContent className="admin-editor">
          <DialogHeader>
            <DialogTitle>
              {editor?.kind === "voting"
                ? "Voting window"
                : `${editor?.item ? "Edit" : "Add"} ${editor?.kind === "category" ? "category" : "nominee"}`}
            </DialogTitle>
            <DialogDescription>
              {editor?.kind === "voting"
                ? "Choose when voting closes, or close it right now."
                : editor?.kind === "category"
                  ? "Category details for the awards ballot."
                  : "Nominee details and category placement."}
            </DialogDescription>
          </DialogHeader>
          {editor?.kind === "voting" && (
            <VotingForm
              voting={voting}
              cancel={() => setEditor(null)}
              save={async (next) => {
                const result = await run(
                  (jwt) => adminSetVoting({ data: { jwt, ...next } }),
                  "Voting window updated.",
                );
                if (result.ok) setEditor(null);
                return result;
              }}
            />
          )}
          {(editor?.kind === "category" || editor?.kind === "nominee") && (
            <EditorForm
              key={`${editor.kind}-${editor.item?.id ?? "new"}`}
              editor={editor}
              categories={categories}
              cancel={() => setEditor(null)}
              save={async (input) => {
                const result = await run(
                  (jwt) =>
                    input.kind === "category"
                      ? adminSaveCategory({ data: { jwt, ...input.values } })
                      : adminSaveNominee({ data: { jwt, ...input.values } }),
                  `${input.kind === "category" ? "Category" : "Nominee"} ${editor.item ? "updated" : "added"}.`,
                );
                if (result.ok) setEditor(null);
                return result;
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={deletion !== null}
        onOpenChange={(open) => {
          if (!open) setDeletion(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete{" "}
              {deletion?.item &&
                ("title" in deletion.item ? deletion.item.title : deletion.item.name)}
              ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deletion?.kind === "category"
                ? `This removes the category, its ${deletion.item.nominees.length} nominees and every vote cast in it.`
                : "This removes the nominee and every vote cast for them."}{" "}
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void deleteItem()}>
              Delete
              <Trash2 />
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Empty({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="admin-empty">
      <FolderOpen />
      <h3>{title}</h3>
      {action}
    </div>
  );
}

function NomineeRows({
  rows,
  edit,
  remove,
}: {
  rows: { category: Category; nominee: Nominee }[];
  edit: (c: Category, n: Nominee) => void;
  remove: (c: Category, n: Nominee) => void;
}) {
  return (
    <section className="admin-table" aria-label="Nominees">
      <div className="admin-table-heading">
        <span>NOMINEE / CATEGORY</span>
        <span>ACTIONS</span>
      </div>
      {rows.map(({ category, nominee }) => (
        <article className="admin-nominee-row" key={`${category.id}-${nominee.id}`}>
          <div className={`admin-avatar accent-${nominee.accent}`}>{initials(nominee.name)}</div>
          <div className="admin-person">
            <h3>{nominee.name}</h3>
            <p>{category.title}</p>
            <span>{nominee.tagline}</span>
          </div>
          <div className="admin-row-actions">
            <Button
              size="icon"
              variant="ghost"
              title="Edit nominee"
              aria-label={`Edit ${nominee.name}`}
              onClick={() => edit(category, nominee)}
            >
              <Pencil />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              title="Delete nominee"
              aria-label={`Delete ${nominee.name}`}
              onClick={() => remove(category, nominee)}
            >
              <Trash2 />
            </Button>
          </div>
        </article>
      ))}
    </section>
  );
}

type SaveInput =
  | {
      kind: "category";
      values: { id?: string; title: string; blurb: string; accent: Accent };
    }
  | {
      kind: "nominee";
      values: {
        id?: string;
        categoryId: string;
        name: string;
        tagline: string;
        accent: Accent;
      };
    };

function EditorForm({
  editor,
  categories,
  save,
  cancel,
}: {
  editor: Extract<Editor, { kind: "category" | "nominee" }>;
  categories: Category[];
  save: (input: SaveInput) => Promise<AdminResult>;
  cancel: () => void;
}) {
  const [name, setName] = useState(
    editor.item ? ("title" in editor.item ? editor.item.title : editor.item.name) : "",
  );
  const [description, setDescription] = useState(
    editor.item ? ("blurb" in editor.item ? editor.item.blurb : editor.item.tagline) : "",
  );
  const [accent, setAccent] = useState<Accent>(editor.item?.accent ?? "coral");
  const [categoryId, setCategoryId] = useState(editor.kind === "nominee" ? editor.categoryId : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const id = editor.item?.id;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Please enter a name.");
      return;
    }
    setBusy(true);
    const result = await save(
      editor.kind === "category"
        ? {
            kind: "category",
            values: { ...(id ? { id } : {}), title: name, blurb: description, accent },
          }
        : {
            kind: "nominee",
            values: { ...(id ? { id } : {}), categoryId, name, tagline: description, accent },
          },
    );
    setBusy(false);
    if (!result.ok) setError(result.message);
  }

  return (
    <form className="admin-form" onSubmit={(e) => void submit(e)}>
      <div>
        <Label htmlFor="award-name">
          {editor.kind === "category" ? "Category name" : "Nominee name"}
        </Label>
        <Input
          id="award-name"
          autoFocus
          maxLength={editor.kind === "category" ? LIMITS.title : LIMITS.name}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
          required
        />
      </div>
      {editor.kind === "nominee" && (
        <div>
          <Label htmlFor="award-category">Category</Label>
          <select
            className="admin-select"
            id="award-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <Label htmlFor="award-description">
          {editor.kind === "category" ? "Description" : "Tagline"}
        </Label>
        <Textarea
          id="award-description"
          maxLength={editor.kind === "category" ? LIMITS.blurb : LIMITS.tagline}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <fieldset>
        <legend>Accent colour</legend>
        <div className="admin-swatches">
          {ACCENTS.map((a) => (
            <Button
              type="button"
              key={a}
              variant="outline"
              size="icon"
              title={a}
              aria-label={a}
              aria-pressed={accent === a}
              className={`accent-${a}`}
              onClick={() => setAccent(a)}
            >
              {accent === a && <Check />}
            </Button>
          ))}
        </div>
      </fieldset>
      {error && (
        <p className="text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="admin-form-actions">
        <Button type="button" variant="outline" onClick={cancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          <Check />
          Save {editor.kind}
        </Button>
      </div>
    </form>
  );
}

/** ISO date-time -> the "YYYY-MM-DDTHH:mm" text a datetime-local box wants (local time). */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function VotingForm({
  voting,
  save,
  cancel,
}: {
  voting: VotingSettings;
  save: (next: { open: boolean; endsAt: string | null }) => Promise<AdminResult>;
  cancel: () => void;
}) {
  const [open, setOpen] = useState(voting.open);
  const [endsAt, setEndsAt] = useState(toLocalInput(voting.endsAt));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const date = endsAt ? new Date(endsAt) : null;
    if (date && Number.isNaN(date.getTime())) {
      setError("That closing date doesn't look right.");
      return;
    }
    setBusy(true);
    const result = await save({ open, endsAt: date ? date.toISOString() : null });
    setBusy(false);
    if (!result.ok) setError(result.message);
  }

  return (
    <form className="admin-form" onSubmit={(e) => void submit(e)}>
      <div>
        <Label htmlFor="voting-open">Voting is</Label>
        <select
          className="admin-select"
          id="voting-open"
          value={open ? "open" : "closed"}
          onChange={(e) => setOpen(e.target.value === "open")}
        >
          <option value="open">Open</option>
          <option value="closed">Closed (no one can vote)</option>
        </select>
      </div>
      <div>
        <Label htmlFor="voting-ends">Closes on (your local time)</Label>
        <Input
          id="voting-ends"
          type="datetime-local"
          value={endsAt}
          onChange={(e) => {
            setEndsAt(e.target.value);
            setError("");
          }}
        />
        {endsAt && (
          <Button type="button" variant="ghost" className="mt-2" onClick={() => setEndsAt("")}>
            No closing date
          </Button>
        )}
      </div>
      {error && (
        <p className="text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="admin-form-actions">
        <Button type="button" variant="outline" onClick={cancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          <Check />
          Save
        </Button>
      </div>
    </form>
  );
}
