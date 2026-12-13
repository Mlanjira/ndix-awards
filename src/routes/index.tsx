import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, Facebook, MousePointerClick, PartyPopper } from "lucide-react";

import {
  BallotProgress,
  Footer,
  GuardScreen,
  Header,
  LoadError,
  Loading,
  ShareButton,
  Status,
} from "@/components/awards/shared";
import { firstName } from "@/lib/awards";
import { sanitizeBallot } from "@/lib/ballot";
import { useAccountGuard } from "@/lib/use-account-guard";
import { useBallot, useCatalog } from "@/lib/use-awards";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ndirande Awards: vote for your favourites" },
      {
        name: "description",
        content:
          "Celebrate Ndirande’s talent. Pick your favourites in the Ndirande Awards community ballot.",
      },
      { property: "og:title", content: "Ndirande Awards: vote for your favourites" },
      {
        property: "og:description",
        content: "Our people. Our pride. Vote for your favourite Ndirande talent.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const guard = useAccountGuard();
  const ready = guard.status === "ready";
  const catalog = useCatalog(ready);
  const ballot = useBallot(ready);

  if (guard.status !== "ready") return <GuardScreen guard={guard} />;
  if (catalog.isError || ballot.isError) {
    return (
      <LoadError
        retry={() => {
          void catalog.refetch();
          void ballot.refetch();
        }}
      />
    );
  }
  if (!catalog.data || !ballot.data) return <Loading />;

  const { categories, voting } = catalog.data;
  const picks = sanitizeBallot(ballot.data, categories);
  const nomineeCount = categories.reduce((sum, c) => sum + c.nominees.length, 0);

  return (
    <>
      <Header />
      <main className="page-container page-enter">
        <section className="welcome-section">
          <p className="eyebrow">NDIRANDE'S TALENT. YOUR VOTE.</p>
          <h1>
            WELCOME BACK,
            <br />
            <span className="welcome-name">{firstName(guard.user.name)}!</span>
          </h1>
          <Status voting={voting} />
        </section>
        <BallotProgress ballot={picks} categories={categories} />
        <section className="categories-section">
          <div className="section-heading">
            <h2>CATEGORIES</h2>
            <span>
              {categories.length} categories · {nomineeCount} nominees
            </span>
          </div>
          {categories.length === 0 && (
            <p className="text-muted-foreground">
              The ballot is still being put together. Check back soon.
            </p>
          )}
          <div className="category-grid">
            {categories.map((category, i) => {
              const pick = category.nominees.find((n) => n.id === picks[category.id]);
              return (
                <Link
                  key={category.id}
                  to="/vote/$categoryId"
                  params={{ categoryId: category.id }}
                  className={`category-tile accent-${category.accent}`}
                >
                  <div className="tile-top">
                    <span className="tile-number">0{i + 1}</span>
                    <span className="tile-badge">{category.nominees.length} nominees</span>
                  </div>
                  <h3>{category.title}</h3>
                  <p>{category.blurb}</p>
                  <div className="tile-bottom">
                    {pick ? (
                      <span className="pick-chip">
                        <Check size={14} />
                        {pick.name}
                      </span>
                    ) : (
                      <span>Make your pick</span>
                    )}
                    <span className="tile-action">
                      {pick ? "Change" : "Vote"}
                      <ArrowRight size={19} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
        <section className="how-section">
          <h2>HOW TO VOTE</h2>
          <div className="steps">
            <div className="step">
              <span className="step-icon">
                <Facebook size={21} />
                <span>1</span>
              </span>
              <div>
                <h3>Log in with Facebook</h3>
                <p>One tap, then make your pick.</p>
              </div>
            </div>
            <div className="step">
              <span className="step-icon">
                <MousePointerClick size={21} />
                <span>2</span>
              </span>
              <div>
                <h3>Pick one per category</h3>
                <p>Open a category and tap Vote on your favourite.</p>
              </div>
            </div>
            <div className="step">
              <span className="step-icon">
                <PartyPopper size={21} />
                <span>3</span>
              </span>
              <div>
                <h3>Confirm and you're done</h3>
                <p>You can change your pick any time until voting closes.</p>
              </div>
            </div>
          </div>
        </section>
        <div className="home-actions">
          <div>
            <p>Good talent deserves a bigger crowd.</p>
            <ShareButton />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
