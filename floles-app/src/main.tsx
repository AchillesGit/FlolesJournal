import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Utensils,
  House,
  Plus,
  Search,
  ArrowLeft,
  ArrowRight,
  Heart,
  LogOut,
  PenLine,
  Trash2,
  X,
  ImagePlus,
  Leaf,
  ChevronLeft,
  ChevronRight,
  Download,
} from "lucide-react";
import {
  configured,
  supabase,
  live,
  createDemo,
  incomingInvitation,
  type Backend,
} from "./api";
import {
  foodIcons,
  formatDate,
  localToday,
  scaledAmount,
  type Entry,
  type EntryInput,
  type Recipe,
  type RecipeInput,
  type Photo,
} from "./domain";
import "./styles.css";
import { PushSettings } from './PushSettings';
import { disablePush } from './push';

const demoBackend = createDemo();
const modules = [
  { path: "/", label: "Unser Zuhause", icon: House },
  { path: "/journal", label: "Journal", icon: BookOpen },
  { path: "/rezepte", label: "Rezepte", icon: Utensils },
];
function currentRoute() {
  const hash = location.hash.slice(1);
  return hash.startsWith("/") ? hash : "/";
}
function go(path: string) {
  location.hash = path;
  window.scrollTo({ top: 0 });
}
function message(e: unknown) {
  return e instanceof Error
    ? e.message
    : "Das hat leider nicht geklappt. Bitte erneut versuchen.";
}
function Notice({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <div
      className={`notice ${error ? "error" : ""}`}
      role={error ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
function Modal({
  title,
  children,
  onClose,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="dialog-head">
        <h2 id="dialog-title">{title}</h2>
        <button
          className="icon-btn"
          type="button"
          aria-label="Schließen"
          disabled={busy}
          onClick={onClose}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Login({ onDemo }: { onDemo: () => void }) {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [info, setInfo] = useState(""),
    [busy, setBusy] = useState(false);
  async function login(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { error } = await supabase!.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function reset() {
    setError("");
    setInfo("");
    if (!email) {
      setError("Bitte zuerst deine E-Mail-Adresse eingeben.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase!.auth.resetPasswordForEmail(email, {
        redirectTo: location.origin + location.pathname,
      });
      if (error) throw error;
      setInfo(
        "Wenn ein Konto zu dieser Adresse existiert, erhältst du eine E-Mail zum Zurücksetzen.",
      );
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login">
      <div className="login-art" aria-hidden="true">
        <div className="album">
          <Heart size={55} />
          <span>
            Die kleinen Dinge.
            <br />
            Unser großes Glück.
          </span>
          <small>GESAMMELT FÜR UNS</small>
        </div>
        <i className="petal p1" />
        <i className="petal p2" />
      </div>
      <section className="login-panel">
        <div className="brand">
          <Heart size={22} /> Floles<span>UNSER GEMEINSAMER ORT</span>
        </div>
        <p className="eyebrow">SCHÖN, DASS DU DA BIST</p>
        <h1>
          Ein Zuhause für
          <br />
          unsere Geschichten.
        </h1>
        <p>
          Erinnerungen festhalten. Lieblingsrezepte sammeln.
          <br />
          Und das Leben miteinander teilen.
        </p>
        {configured ? (
          <form onSubmit={login}>
            <label>
              E-Mail
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Passwort
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error && <Notice error>{error}</Notice>}
            {info && <Notice>{info}</Notice>}
            <button className="primary wide" disabled={busy}>
              {busy ? "Einen Moment …" : "Anmelden"}
              <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className="text-btn"
              onClick={reset}
              disabled={busy}
            >
              Passwort vergessen?
            </button>
            <small>Ein privater Ort. Zugang nur für euch beide.</small>
          </form>
        ) : (
          <div className="setup">
            <Notice>
              Die Verbindung zu eurem gemeinsamen Zuhause wird noch
              eingerichtet.
            </Notice>
            <button className="primary" onClick={onDemo}>
              Demo ansehen <ArrowRight size={18} />
            </button>
            <small>
              Nur Beispieldaten. Änderungen bleiben bis zum Neuladen erhalten.
            </small>
          </div>
        )}
      </section>
    </main>
  );
}
function PasswordRecovery({
  onDone,
  invited,
  email,
}: {
  onDone: () => void;
  invited: boolean;
  email: string;
}) {
  const [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <main className="recovery">
      <h1>{invited ? "Willkommen bei Floles" : "Ein neues Passwort"}</h1>
      <p>
        {invited
          ? "Lege dein Passwort fest, um dein Konto einzurichten."
          : "Wähle ein neues Passwort für dein Konto."}
      </p>
      <p className="muted">{email}</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            if (password !== confirmation)
              throw new Error("Die Passwörter stimmen nicht überein.");
            const { error } = await supabase!.auth.updateUser({ password });
            if (error) throw error;
            history.replaceState(null, "", location.pathname + "#/");
            onDone();
          } catch (e) {
            setError(message(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Neues Passwort
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label>
          Passwort wiederholen
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
        </label>
        {error && <Notice error>{error}</Notice>}
        <button className="primary" disabled={busy}>
          Passwort speichern
        </button>
      </form>
    </main>
  );
}
function App() {
  const [route, setRoute] = useState(currentRoute),
    [demo, setDemo] = useState(false),
    [user, setUser] = useState<string | null>(null),
    [checking, setChecking] = useState(configured),
    [recovery, setRecovery] = useState(false),
    [invited, setInvited] = useState(false),
    [accountEmail, setAccountEmail] = useState(""),
    [authError, setAuthError] = useState("");
  const invitationHandled = useRef(false);
  useEffect(() => {
    const listener = () => setRoute(currentRoute());
    addEventListener("hashchange", listener);
    return () => removeEventListener("hashchange", listener);
  }, []);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (
        event === "SIGNED_IN" &&
        session &&
        incomingInvitation &&
        !invitationHandled.current
      ) {
        invitationHandled.current = true;
        setInvited(true);
        setRecovery(true);
      }
      setAccountEmail(session?.user.email ?? "");
      setUser(session?.user.id ?? null);
    });
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (active) {
          if (error) {
            setAuthError(message(error));
            invitationHandled.current = true;
          }
          setAccountEmail(data.session?.user.email ?? "");
          setUser(data.session?.user.id ?? null);
          setChecking(false);
        }
      })
      .catch((e) => {
        if (active) {
          setAuthError(message(e));
          setChecking(false);
        }
      });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  if (checking)
    return (
      <div className="loading" role="status">
        Euer Zuhause wird geöffnet …
      </div>
    );
  if (recovery && user)
    return (
      <PasswordRecovery
        invited={invited}
        email={accountEmail}
        onDone={() => {
          setRecovery(false);
          setInvited(false);
        }}
      />
    );
  if (!user && !demo)
    return (
      <>
        {authError && <Notice error>{authError}</Notice>}
        <Login
          onDemo={() => {
            setDemo(true);
            go("/");
          }}
        />
      </>
    );
  return (
    <Workspace
      key={demo ? "demo" : user!}
      backend={demo ? demoBackend : live}
      demo={demo}
      userId={user}
      route={route}
      logout={async () => {
        if (demo) {
          setDemo(false);
          return;
        }
        await disablePush(user!);
        const { error } = await supabase!.auth.signOut({ scope: "local" });
        if (error) throw error;
        setUser(null);
      }}
    />
  );
}
function Workspace({
  backend,
  demo,
  userId,
  route,
  logout,
}: {
  backend: Backend;
  demo: boolean;
  userId: string | null;
  route: string;
  logout: () => Promise<void>;
}) {
  const [entries, setEntries] = useState<Entry[]>([]),
    [recipes, setRecipes] = useState<Recipe[]>([]),
    [names, setNames] = useState<Record<string, string>>({}),
    [allowed, setAllowed] = useState(demo),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [info, setInfo] = useState(""),
    [editor, setEditor] = useState<{
      kind: "entry" | "recipe";
      item?: Entry | Recipe;
    } | null>(null),
    [search, setSearch] = useState(""),
    [year, setYear] = useState("all"),
    [busy, setBusy] = useState(false);
  const revision = useRef(0);
  async function refresh() {
    const rev = ++revision.current;
    setError("");
    setLoading(true);
    try {
      if (!demo) {
        const { data, error } = await supabase!
          .from("floles_members")
          .select("user_id,display_name");
        if (error) throw error;
        if (!data?.some((m) => m.user_id === userId)) {
          setAllowed(false);
          throw Error(
            "Dein Konto ist für diesen gemeinsamen Bereich noch nicht freigeschaltet.",
          );
        }
        setNames(
          Object.fromEntries(data.map((m) => [m.user_id, m.display_name])),
        );
        setAllowed(true);
      }
      const [es, rs] = await Promise.all([
        backend.entries(),
        backend.recipes(),
      ]);
      if (revision.current === rev) {
        setEntries(es);
        setRecipes(rs);
      }
    } catch (e) {
      if (revision.current === rev) setError(message(e));
    } finally {
      if (revision.current === rev) setLoading(false);
    }
  }
  useEffect(() => {
    void refresh();
    return () => {
      revision.current++;
    };
  }, [backend, userId]);
  useEffect(() => {
    setSearch("");
  }, [route.split("/")[1]]);
  useEffect(() => {
    // A notification may focus an already open app whose data is stale.
    const reload = () => { if (document.visibilityState === 'visible') void refresh(); };
    const incoming = (event: MessageEvent) => {
      if (event.data?.type === 'floles-open') {
        go(event.data.route);
        void refresh();
      }
    };
    document.addEventListener('visibilitychange', reload);
    navigator.serviceWorker?.addEventListener('message', incoming);
    return () => {
      document.removeEventListener('visibilitychange', reload);
      navigator.serviceWorker?.removeEventListener('message', incoming);
    };
  }, [backend, userId]);
  const parts = route.split("/").filter(Boolean),
    section = parts[0] || "home",
    id = parts[1];
  const entry =
    section === "journal" && id ? entries.find((e) => e.id === id) : undefined;
  const recipe =
    section === "rezepte" && id ? recipes.find((r) => r.id === id) : undefined;
  async function remove(kind: "entry" | "recipe", item: Entry | Recipe) {
    if (
      !confirm(
        `„${item.title}“ wirklich löschen?${kind === "entry" ? " Alle zugehörigen Bilder werden ebenfalls entfernt." : ""}`,
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const note =
        kind === "entry"
          ? await backend.deleteEntry(item.id)
          : await backend.deleteRecipe(item.id);
      setInfo(note || "Gelöscht.");
      go(kind === "entry" ? "/journal" : "/rezepte");
      await refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  const action = (kind: "entry" | "recipe") => {
    setInfo("");
    setEditor({ kind });
  };
  const filteredEntries = entries.filter(
    (e) =>
      (year === "all" || e.entry_date.slice(0, 4) === year) &&
      (!search ||
        `${e.title} ${e.body}`
          .toLocaleLowerCase("de")
          .includes(search.toLocaleLowerCase("de"))),
  );
  const filteredRecipes = recipes.filter((r) =>
    `${r.title} ${r.ingredients.map((i) => i.name).join(" ")} ${r.tags.join(" ")}`
      .toLocaleLowerCase("de")
      .includes(search.toLocaleLowerCase("de")),
  );
  return (
    <>
      <a
        className="skip-link"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("content")?.focus();
        }}
      >
        Zum Inhalt
      </a>
      {demo && (
        <div className="demo-bar">
          DEMO · Beispieldaten · Änderungen werden beim Neuladen zurückgesetzt
        </div>
      )}
      <header className="site-header">
        <a className="brand" href="#/" aria-label="Floles Startseite">
          <Heart size={24} /> Floles<span>UNSER GEMEINSAMER ORT</span>
        </a>
        <nav aria-label="Hauptnavigation">
          {modules.map((m) => (
            <a
              key={m.path}
              href={"#" + m.path}
              className={
                (m.path === "/" ? section === "home" : route.startsWith(m.path))
                  ? "active"
                  : ""
              }
              aria-current={
                (m.path === "/" ? section === "home" : route.startsWith(m.path))
                  ? "page"
                  : undefined
              }
            >
              <m.icon size={18} />
              <span>{m.label}</span>
            </a>
          ))}
        </nav>
        <button
          className="icon-btn logout"
          title="Abmelden"
          aria-label="Abmelden"
          disabled={busy}
          onClick={() => {
            void logout().catch((e) => setError(message(e)));
          }}
        >
          <LogOut size={20} />
        </button>
      </header>
      <main id="content" className="workspace" tabIndex={-1}>
        {!demo && allowed && userId && <PushSettings userId={userId} />}
        {error && (
          <Notice error>
            {error}{" "}
            <button className="text-btn" onClick={() => void refresh()}>
              Erneut laden
            </button>
          </Notice>
        )}
        {info && (
          <Notice>
            {info}
            <button
              className="icon-btn"
              aria-label="Hinweis schließen"
              onClick={() => setInfo("")}
            >
              <X size={15} />
            </button>
          </Notice>
        )}
        {loading ? (
          <div className="loading" role="status">
            Ein kleiner Moment …
          </div>
        ) : !allowed ? (
          <div className="empty">
            <Heart />
            <h1>Euer privater Bereich</h1>
            <p>Für dieses Konto fehlt die Freischaltung.</p>
          </div>
        ) : section === "home" ? (
          <>
            <div className="home-hero">
              <div>
                <p className="eyebrow">FÜR DIE MOMENTE, DIE BLEIBEN</p>
                <h1>
                  Unser Leben.
                  <br />
                  <em>Seite für Seite.</em>
                </h1>
                <p>
                  Die großen Abenteuer und die kleinen Sonntage.
                  <br />
                  Hier sammeln wir, was uns glücklich macht.
                </p>
                <button className="primary" onClick={() => action("entry")}>
                  <Plus size={18} /> Erinnerung festhalten
                </button>
              </div>
              <div className="hero-art" aria-hidden="true">
                <div className="paper back-paper" />
                <div className="paper front-paper">
                  <Leaf size={52} strokeWidth={1} />
                  <span>
                    all die kleinen
                    <br />
                    wunderbaren Dinge
                  </span>
                  <small>DU & ICH</small>
                </div>
                <span className="hand-note">unser Lieblingsort ♡</span>
              </div>
            </div>
            <div className="section-heading">
              <div>
                <p className="eyebrow">EIN ORT FÜR UNS</p>
                <h2>Was möchten wir heute festhalten?</h2>
              </div>
            </div>
            <div className="module-grid">
              <a href="#/journal" className="module-card rose">
                <div className="module-icon">
                  <BookOpen />
                </div>
                <small>UNSERE GESCHICHTEN</small>
                <h2>Das Journal</h2>
                <p>
                  Erlebnisse, Gedanken und die Bilder dazu.
                  <br />
                  Zum Immer-wieder-Erinnern.
                </p>
                <footer>
                  <span>{entries.length} Erinnerungen</span>
                  <ArrowRight />
                </footer>
              </a>
              <a href="#/rezepte" className="module-card sage">
                <div className="module-icon">
                  <Utensils />
                </div>
                <small>AUS UNSERER KÜCHE</small>
                <h2>Lieblingsrezepte</h2>
                <p>
                  Das schmeckt nach Zuhause.
                  <br />
                  Unsere Sammlung für jeden Appetit.
                </p>
                <footer>
                  <span>{recipes.length} Rezepte</span>
                  <ArrowRight />
                </footer>
              </a>
            </div>
            <div className="section-heading">
              <h2>Zuletzt in unserem Journal</h2>
              <a href="#/journal">
                Alle Erinnerungen <ArrowRight size={16} />
              </a>
            </div>
            {entries.length ? (
              <div className="entry-grid">
                {entries.slice(0, 3).map((e) => (
                  <EntryCard key={e.id} entry={e} />
                ))}
              </div>
            ) : (
              <Empty
                text="Unsere erste Seite ist noch unbeschrieben."
                onAdd={() => action("entry")}
                label="Erste Erinnerung"
              />
            )}
          </>
        ) : section === "journal" && !id ? (
          <>
            <PageHeading
              eyebrow="UNSERE GESCHICHTEN"
              title="Das Journal"
              text="Weil aus kleinen Momenten große Erinnerungen werden."
              onAdd={() => action("entry")}
              label="Neuer Eintrag"
            />
            <div className="filters">
              <label className="search">
                <Search size={18} />
                <input
                  aria-label="Journal durchsuchen"
                  placeholder="Eine Erinnerung finden …"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <label className="year-filter">
                Jahr
                <select value={year} onChange={(e) => setYear(e.target.value)}>
                  <option value="all">Alle Jahre</option>
                  {[...new Set(entries.map((e) => e.entry_date.slice(0, 4)))]
                    .sort()
                    .reverse()
                    .map((y) => (
                      <option key={y}>{y}</option>
                    ))}
                </select>
              </label>
              <span className="muted">
                {filteredEntries.length} Erinnerungen
              </span>
            </div>
            {filteredEntries.length ? (
              Object.entries(
                filteredEntries.reduce<Record<string, Entry[]>>((groups, e) => {
                  (groups[e.entry_date.slice(0, 7)] ??= []).push(e);
                  return groups;
                }, {}),
              )
                .sort(([a], [b]) => b.localeCompare(a))
                .map(([month, items]) => (
                  <section key={month} className="month-group">
                    <h2>
                      {new Intl.DateTimeFormat("de-DE", {
                        month: "long",
                        year: "numeric",
                      }).format(new Date(month + "-01T12:00:00"))}
                    </h2>
                    <div className="entry-grid">
                      {items!.map((e) => (
                        <EntryCard key={e.id} entry={e} />
                      ))}
                    </div>
                  </section>
                ))
            ) : (
              <Empty
                text={
                  entries.length
                    ? "Keine Erinnerung passt zu deiner Suche."
                    : "Hier beginnt unsere Geschichte."
                }
                onAdd={() => action("entry")}
                label="Erinnerung festhalten"
              />
            )}
          </>
        ) : entry ? (
          <>
            <div className="detail-top">
              <a href="#/journal">
                <ArrowLeft size={17} /> Zum Journal
              </a>
              <div className="actions">
                <button
                  disabled={busy}
                  onClick={() => setEditor({ kind: "entry", item: entry })}
                >
                  <PenLine size={16} /> Bearbeiten
                </button>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => void remove("entry", entry)}
                >
                  <Trash2 size={16} /> Löschen
                </button>
              </div>
            </div>
            <article className="entry-detail">
              <p className="eyebrow">{formatDate(entry.entry_date)}</p>
              <h1>{entry.title}</h1>
              <div className="story">{entry.body}</div>
              <Gallery
                key={entry.id}
                entry={entry}
                backend={backend}
                onNotice={setInfo}
              />
              <p className="entry-meta">
                Zuletzt bearbeitet{" "}
                {new Intl.DateTimeFormat("de-DE").format(
                  new Date(entry.updated_at),
                )}
                {entry.modified_by && names[entry.modified_by]
                  ? ` von ${names[entry.modified_by]}`
                  : ""}
              </p>
            </article>
          </>
        ) : section === "rezepte" && !id ? (
          <>
            <PageHeading
              eyebrow="AUS UNSERER KÜCHE"
              title="Lieblingsrezepte"
              text="Gesammelt, gekocht und für gut befunden."
              onAdd={() => action("recipe")}
              label="Neues Rezept"
            />
            <div className="filters">
              <label className="search">
                <Search size={18} />
                <input
                  aria-label="Rezepte durchsuchen"
                  placeholder="Nach Rezept, Zutat oder Tag suchen …"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <span className="muted">{filteredRecipes.length} Rezepte</span>
            </div>
            {filteredRecipes.length ? (
              <div className="recipe-grid">
                {filteredRecipes.map((r) => (
                  <a
                    href={"#/rezepte/" + r.id}
                    className="recipe-card"
                    key={r.id}
                  >
                    <div className={"food-art tone-" + (r.icon % 4)}>
                      <span aria-hidden="true">{foodIcons[r.icon]}</span>
                    </div>
                    <div className="recipe-copy">
                      <div className="tags">
                        {r.tags.slice(0, 3).map((t, i) => (
                          <span key={i}>{t}</span>
                        ))}
                      </div>
                      <h2>{r.title}</h2>
                      <footer>
                        <span>
                          {r.portions} Portion{r.portions === 1 ? "" : "en"}
                        </span>
                        <span>
                          {Math.round(r.kcal / r.portions).toLocaleString(
                            "de-DE",
                          )}{" "}
                          kcal / Portion
                        </span>
                      </footer>
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              <Empty
                text={
                  recipes.length
                    ? "Kein Rezept passt zu deiner Suche."
                    : "Platz für unser erstes Lieblingsrezept."
                }
                onAdd={() => action("recipe")}
                label="Rezept hinzufügen"
              />
            )}
          </>
        ) : recipe ? (
          <>
            <div className="detail-top">
              <a href="#/rezepte">
                <ArrowLeft size={17} /> Zu den Rezepten
              </a>
              <div className="actions">
                <button
                  disabled={busy}
                  onClick={() => setEditor({ kind: "recipe", item: recipe })}
                >
                  <PenLine size={16} /> Bearbeiten
                </button>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => void remove("recipe", recipe)}
                >
                  <Trash2 size={16} /> Löschen
                </button>
              </div>
            </div>
            <RecipeDetails key={recipe.id} recipe={recipe} />
          </>
        ) : (
          <Empty
            text="Diese Seite ist nicht verfügbar."
            onAdd={() => go("/")}
            label="Zur Startseite"
          />
        )}
      </main>
      <footer className="site-footer">
        <Heart size={13} /> Für uns. Für später. Für immer.
      </footer>
      {editor?.kind === "entry" && (
        <EntryEditor
          item={editor.item as Entry | undefined}
          backend={backend}
          onClose={() => setEditor(null)}
          onSaved={async (e) => {
            setEditor(null);
            go("/journal/" + e.id);
            await refresh();
          }}
        />
      )}
      {editor?.kind === "recipe" && (
        <RecipeEditor
          item={editor.item as Recipe | undefined}
          backend={backend}
          onClose={() => setEditor(null)}
          onSaved={async (r) => {
            setEditor(null);
            go("/rezepte/" + r.id);
            await refresh();
          }}
        />
      )}
    </>
  );
}
function PageHeading({
  eyebrow,
  title,
  text,
  onAdd,
  label,
}: {
  eyebrow: string;
  title: string;
  text: string;
  onAdd: () => void;
  label: string;
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
      <button className="primary" onClick={onAdd}>
        <Plus size={18} />
        {label}
      </button>
    </div>
  );
}
function Empty({
  text,
  onAdd,
  label,
}: {
  text: string;
  onAdd: () => void;
  label: string;
}) {
  return (
    <div className="empty">
      <Leaf size={30} />
      <p>{text}</p>
      <button onClick={onAdd}>
        {label}
        <ArrowRight size={16} />
      </button>
    </div>
  );
}
function EntryCard({ entry }: { entry: Entry }) {
  return (
    <a className="entry-card" href={"#/journal/" + entry.id}>
      <div className="date-badge">
        <b>{entry.entry_date.slice(8)}</b>
        <span>
          {new Intl.DateTimeFormat("de-DE", { month: "short" }).format(
            new Date(entry.entry_date + "T12:00:00"),
          )}
        </span>
      </div>
      <p className="eyebrow">{entry.entry_date.slice(0, 4)} · UNSER JOURNAL</p>
      <h3>{entry.title}</h3>
      <p className="excerpt">{entry.body}</p>
      <span className="read-more">
        Erinnerung öffnen <ArrowRight size={15} />
      </span>
    </a>
  );
}
function RecipeDetails({ recipe: r }: { recipe: Recipe }) {
  const [portions, setPortions] = useState(r.portions);
  return (
    <article className="recipe-detail">
      <header>
        <span className="big-food" aria-hidden="true">
          {foodIcons[r.icon]}
        </span>
        <p className="eyebrow">UNSER LIEBLINGSREZEPT</p>
        <h1>{r.title}</h1>
        <div className="tags">
          {r.tags.map((t, i) => (
            <span key={i}>{t}</span>
          ))}
        </div>
      </header>
      <div className="recipe-layout">
        <section className="ingredients">
          <h2>Zutaten</h2>
          <div className="portion-control">
            <button
              aria-label="Weniger Portionen"
              disabled={portions <= 1}
              onClick={() => setPortions((p) => p - 1)}
            >
              −
            </button>
            <label>
              <input
                aria-label="Portionen"
                type="number"
                min="1"
                max="1000"
                value={portions}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isInteger(n) && n >= 1 && n <= 1000)
                    setPortions(n);
                }}
              />{" "}
              Portionen
            </label>
            <button
              aria-label="Mehr Portionen"
              disabled={portions >= 1000}
              onClick={() => setPortions((p) => p + 1)}
            >
              +
            </button>
          </div>
          <ul>
            {r.ingredients.map((i, n) => (
              <li key={n}>
                <b>{scaledAmount(i.amountWithUnit, r.portions, portions)}</b>
                <span>{i.name}</span>
              </li>
            ))}
          </ul>
          <p className="muted">
            {Math.round(r.kcal / r.portions).toLocaleString("de-DE")} kcal pro
            Portion
            <br />
            {r.kcal.toLocaleString("de-DE")} kcal im Originalrezept (
            {r.portions} Portionen)
          </p>
          <small>
            Freitextmengen, Brüche und Bereiche bleiben unverändert.
          </small>
        </section>
        <section className="steps">
          <h2>So wird’s gemacht</h2>
          <ol>
            {r.steps.map((s, i) => (
              <li key={i}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <p>{s}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </article>
  );
}
function Gallery({
  entry,
  backend,
  onNotice,
}: {
  entry: Entry;
  backend: Backend;
  onNotice: (s: string) => void;
}) {
  const [photos, setPhotos] = useState<Photo[]>([]),
    [error, setError] = useState(""),
    [selected, setSelected] = useState<number | null>(null),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const ps = await backend.photos(entry.id);
        if (active) {
          setPhotos(ps);
          setError("");
        }
      } catch (e) {
        if (active) setError(message(e));
      }
    }
    void load();
    const timer = setInterval(() => void load(), 10 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [entry.id, entry.updated_at, backend]);
  async function remove(p: Photo) {
    if (!confirm("Dieses Bild wirklich aus dem Eintrag löschen?")) return;
    setBusy(true);
    try {
      const note = await backend.deletePhoto(p);
      if (note) onNotice(note);
      setPhotos((ps) => ps.filter((x) => x.id !== p.id));
      setSelected(null);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="gallery" aria-label="Bilder zum Eintrag">
      {error && <Notice error>{error}</Notice>}
      {photos.length > 0 && (
        <>
          <h2>
            Unsere Bilder <small>({photos.length})</small>
          </h2>
          <div className="photo-grid">
            {photos.map((p, i) => (
              <figure key={p.id}>
                <button
                  className="photo-button"
                  onClick={() => setSelected(i)}
                  aria-label={`Bild ${i + 1} vergrößern`}
                >
                  <img
                    loading="lazy"
                    src={p.url}
                    alt={`Erinnerung „${entry.title}“, Bild ${i + 1}`}
                    onError={() =>
                      setError(
                        "Ein Bild konnte nicht geladen werden. Bitte die Seite erneut öffnen.",
                      )
                    }
                  />
                </button>
                <button
                  className="photo-delete"
                  disabled={busy}
                  aria-label={`Bild ${i + 1} löschen`}
                  onClick={() => void remove(p)}
                >
                  <Trash2 size={16} />
                </button>
              </figure>
            ))}
          </div>
        </>
      )}
      {selected !== null && photos[selected] && (
        <Modal
          title={`Bild ${selected + 1} von ${photos.length}`}
          onClose={() => setSelected(null)}
        >
          <div className="lightbox">
            <img
              src={photos[selected].url}
              alt={`Erinnerung „${entry.title}“, Bild ${selected + 1}`}
            />
            <div className="lightbox-controls">
              <button
                disabled={selected === 0}
                aria-label="Vorheriges Bild"
                onClick={() => setSelected((i) => i! - 1)}
              >
                <ChevronLeft />
              </button>
              <a
                href={photos[selected].url}
                target="_blank"
                rel="noreferrer"
                className="button"
              >
                <Download size={18} /> Bild öffnen
              </a>
              <button
                disabled={selected === photos.length - 1}
                aria-label="Nächstes Bild"
                onClick={() => setSelected((i) => i! + 1)}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
function EntryEditor({
  item,
  backend,
  onClose,
  onSaved,
}: {
  item?: Entry;
  backend: Backend;
  onClose: () => void;
  onSaved: (e: Entry) => Promise<void>;
}) {
  const [data, setData] = useState<EntryInput>({
      title: item?.title || "",
      entry_date: item?.entry_date || localToday(),
      body: item?.body || "",
    }),
    [files, setFiles] = useState<File[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(""),
    [savedId, setSavedId] = useState(item?.id);
  const [position, setPosition] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    if (item)
      backend
        .photos(item.id)
        .then((ps) => {
          if (active)
            setPosition(Math.max(-1, ...ps.map((p) => p.position)) + 1);
        })
        .catch((e) => {
          if (active) setError(message(e));
        });
    else setPosition(0);
    return () => {
      active = false;
    };
  }, [item, backend]);
  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    let remaining = [...files];
    let next = position ?? 0;
    try {
      if (files.length && position === null)
        throw Error(
          "Die vorhandenen Bilder konnten noch nicht geladen werden. Bitte den Eintrag erneut öffnen.",
        );
      const row = await backend.saveEntry(data, savedId);
      setSavedId(row.id);
      for (let n = 0; n < files.length; n++) {
        setProgress(`Bild ${n + 1} von ${files.length} wird gespeichert …`);
        await backend.addPhoto(row.id, files[n], next++);
        remaining = remaining.slice(1);
        setFiles([...remaining]);
        setPosition(next);
      }
      await onSaved(row);
    } catch (e) {
      setError(
        `${message(e)}${remaining.length ? " Bereits gespeicherte Inhalte bleiben erhalten. Erneut speichern lädt nur die verbleibenden Bilder hoch." : ""}`,
      );
    } finally {
      setBusy(false);
      setProgress("");
    }
  }
  return (
    <Modal
      title={item ? "Erinnerung bearbeiten" : "Eine neue Erinnerung"}
      onClose={onClose}
      busy={busy}
    >
      <form onSubmit={save}>
        <fieldset disabled={busy}>
          <label>
            Titel
            <input
              autoFocus
              required
              maxLength={100}
              value={data.title}
              onChange={(e) => setData({ ...data, title: e.target.value })}
              placeholder="Ein Moment, den wir behalten möchten"
            />
          </label>
          <label>
            Datum
            <input
              required
              type="date"
              value={data.entry_date}
              onChange={(e) => setData({ ...data, entry_date: e.target.value })}
            />
          </label>
          <label>
            Unsere Geschichte
            <textarea
              required
              rows={8}
              value={data.body}
              onChange={(e) => setData({ ...data, body: e.target.value })}
              placeholder="Was hat diesen Tag besonders gemacht?"
            />
          </label>
          <label className="upload">
            <ImagePlus size={23} />
            <b>Bilder hinzufügen</b>
            <span>JPEG, PNG oder WebP · bis 30 MB je Original</span>
            <input
              aria-label="Bilder hinzufügen"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => {
                const selectedFiles = Array.from(e.currentTarget.files || []);
                setFiles((prev) => [...prev, ...selectedFiles]);
                e.target.value = "";
              }}
            />
          </label>
          <small>
            Die Bilder werden vor dem Hochladen verkleinert. HEIC bitte auf dem
            iPhone zuerst als JPEG exportieren.
          </small>
          {files.length > 0 && (
            <ul className="file-list">
              {files.map((f, i) => (
                <li key={i}>
                  <span>{f.name}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`${f.name} nicht hochladen`}
                    onClick={() =>
                      setFiles((fs) => fs.filter((_, n) => n !== i))
                    }
                  >
                    <X size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </fieldset>
        {error && <Notice error>{error}</Notice>}
        {progress && <Notice>{progress}</Notice>}
        <div className="form-actions">
          <button type="button" disabled={busy} onClick={onClose}>
            Schließen
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Wird gespeichert …" : "Erinnerung speichern"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function RecipeEditor({
  item,
  backend,
  onClose,
  onSaved,
}: {
  item?: Recipe;
  backend: Backend;
  onClose: () => void;
  onSaved: (r: Recipe) => Promise<void>;
}) {
  const [r, setR] = useState<RecipeInput>(
      item
        ? {
            ...item,
            ingredients: item.ingredients.map((i) => ({ ...i })),
            steps: [...item.steps],
            tags: [...item.tags],
          }
        : {
            title: "",
            ingredients: [{ name: "", amountWithUnit: "" }],
            steps: [""],
            portions: 2,
            kcal: 0,
            icon: 0,
            tags: [],
          },
    ),
    [tags, setTags] = useState(item?.tags.join(", ") || ""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Modal
      title={item ? "Rezept bearbeiten" : "Ein neues Lieblingsrezept"}
      onClose={onClose}
      busy={busy}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            const row = await backend.saveRecipe(
              {
                ...r,
                tags: tags
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean),
              },
              item?.id,
            );
            await onSaved(row);
          } catch (e) {
            setError(message(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <label>
            Titel
            <input
              autoFocus
              required
              maxLength={150}
              value={r.title}
              onChange={(e) => setR({ ...r, title: e.target.value })}
            />
          </label>
          <div className="field-row">
            <label>
              Portionen
              <input
                required
                type="number"
                min="1"
                max="1000"
                value={r.portions}
                onChange={(e) =>
                  setR({ ...r, portions: Number(e.target.value) })
                }
              />
            </label>
            <label>
              kcal im gesamten Rezept
              <input
                required
                type="number"
                min="0"
                step="1"
                value={r.kcal}
                onChange={(e) => setR({ ...r, kcal: Number(e.target.value) })}
              />
            </label>
          </div>
          <label>
            Tags, mit Komma getrennt
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Vegetarisch, Schnell, Lieblingsessen"
            />
          </label>
          <h3>Ein Icon für unser Rezept</h3>
          <div className="icon-picker" role="group" aria-label="Food-Icon">
            {foodIcons.map((icon, n) => (
              <button
                type="button"
                key={n}
                aria-label={`Food-Icon ${n + 1}: ${icon}`}
                aria-pressed={r.icon === n}
                onClick={() => setR({ ...r, icon: n })}
              >
                {icon}
              </button>
            ))}
          </div>
          <h3>Zutaten</h3>
          {r.ingredients.map((ingredient, n) => (
            <div className="ingredient-row" key={n}>
              <input
                aria-label={`Menge Zutat ${n + 1}`}
                placeholder="z. B. 200 g"
                value={ingredient.amountWithUnit}
                onChange={(e) =>
                  setR({
                    ...r,
                    ingredients: r.ingredients.map((i, k) =>
                      k === n ? { ...i, amountWithUnit: e.target.value } : i,
                    ),
                  })
                }
              />
              <input
                aria-label={`Name Zutat ${n + 1}`}
                required
                placeholder="Zutat"
                value={ingredient.name}
                onChange={(e) =>
                  setR({
                    ...r,
                    ingredients: r.ingredients.map((i, k) =>
                      k === n ? { ...i, name: e.target.value } : i,
                    ),
                  })
                }
              />
              <button
                type="button"
                className="icon-btn"
                disabled={r.ingredients.length === 1}
                aria-label={`Zutat ${n + 1} entfernen`}
                onClick={() =>
                  setR({
                    ...r,
                    ingredients: r.ingredients.filter((_, k) => k !== n),
                  })
                }
              >
                <X size={17} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="text-btn"
            onClick={() =>
              setR({
                ...r,
                ingredients: [
                  ...r.ingredients,
                  { name: "", amountWithUnit: "" },
                ],
              })
            }
          >
            <Plus size={16} /> Zutat hinzufügen
          </button>
          <h3>Zubereitung</h3>
          {r.steps.map((step, n) => (
            <div className="step-row" key={n}>
              <b>{n + 1}.</b>
              <textarea
                required
                aria-label={`Schritt ${n + 1}`}
                rows={2}
                value={step}
                onChange={(e) =>
                  setR({
                    ...r,
                    steps: r.steps.map((s, k) =>
                      k === n ? e.target.value : s,
                    ),
                  })
                }
              />
              <button
                type="button"
                className="icon-btn"
                disabled={r.steps.length === 1}
                aria-label={`Schritt ${n + 1} entfernen`}
                onClick={() =>
                  setR({ ...r, steps: r.steps.filter((_, k) => k !== n) })
                }
              >
                <X size={17} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="text-btn"
            onClick={() => setR({ ...r, steps: [...r.steps, ""] })}
          >
            <Plus size={16} /> Schritt hinzufügen
          </button>
        </fieldset>
        {error && <Notice error>{error}</Notice>}
        <div className="form-actions">
          <button type="button" disabled={busy} onClick={onClose}>
            Abbrechen
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Wird gespeichert …" : "Rezept speichern"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () => {
    void navigator.serviceWorker
      .register(import.meta.env.BASE_URL + "sw.js")
      .catch(() => {
        /* App remains usable without installation support. */
      });
  });
