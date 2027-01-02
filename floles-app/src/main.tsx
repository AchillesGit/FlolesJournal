import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Utensils,
  Settings as SettingsIcon,
  Plus,
  Search,
  ArrowLeft,
  ArrowRight,
  Heart,
  PenLine,
  Trash2,
  Undo2,
  X,
  ImagePlus,
  Leaf,
  Download,
  Ellipsis,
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
  flattenIngredients,
  foodIcons,
  formatDate,
  groupIngredients,
  localToday,
  scaledAmount,
  type Entry,
  type EntryInput,
  type Recipe,
  type RecipeInput,
  type Photo,
} from "./domain";
import "./styles.css";
import { Settings } from './Settings';
import { DogIcon, type Occasion } from './dog-icon';
import { cacheOccasions, cachedOccasions } from './occasions';
import { Splash, installedApp } from './Splash';
import { IngredientEditor, type EditorGroup } from './IngredientEditor';
import { AppBar } from './AppBar';
import { loopIndex } from './swipe';
import { PhotoPager } from './PhotoPager';
import { GallerySkeleton, PageSkeleton } from './PageSkeleton';
import { installAppZoomGuard } from './zoom';
import { SectionPager } from './SectionPager';
import { PushOnboarding } from './PushOnboarding';
import { EntryThumbnail } from './EntryThumbnail';
import { createPreviewLoader, type PreviewLoader } from './thumbnails';
import { disablePush } from './push';

const demoBackend = createDemo();
const modules = [
  { path: "/journal", label: "Journal", icon: BookOpen },
  { path: "/rezepte", label: "Rezepte", icon: Utensils },
  { path: "/einstellungen", label: "Einstellungen", icon: SettingsIcon },
];
function currentRoute() {
  const hash = location.hash.slice(1);
  return hash.startsWith("/") && hash !== "/" ? hash : "/journal";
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
          <Heart size={22} /> Die Floles<span>UNSER GEMEINSAMER ORT</span>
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
            <button className="primary wide" disabled={busy} aria-busy={busy}>
              Anmelden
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
      <h1>{invited ? "Willkommen bei Die Floles" : "Ein neues Passwort"}</h1>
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
  useEffect(() => installAppZoomGuard(), []);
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
      <>
        <AppHeader />
        <main className="workspace"><PageSkeleton route={route} /></main>
      </>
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
      email={accountEmail}
      route={route}
      logout={async () => {
        if (demo) {
          setDemo(false);
          return;
        }
        await disablePush(user!);
        const { error } = await supabase!.auth.signOut({ scope: "local" });
        if (error) throw error;
        cacheOccasions([]);
        setUser(null);
      }}
    />
  );
}
function AppHeader({ children, occasions }: { children?: ReactNode; occasions?: Occasion[] }) {
  return (
    <header className="app-header">
      <a className="brand" href="#/journal" aria-label="Die Floles · Journal">
        <DogIcon size={28} occasions={occasions} />
        <span className="brand-name">Die Floles</span>
      </a>
      {children}
    </header>
  );
}

function Workspace({
  backend,
  demo,
  userId,
  email,
  route,
  logout,
}: {
  backend: Backend;
  demo: boolean;
  userId: string | null;
  email: string;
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
    [busy, setBusy] = useState(false),
    [tools, setTools] = useState(false);
  const previews = useMemo(() => createPreviewLoader(backend), [backend]);
  const [occasions, setOccasions] = useState<Occasion[]>(demo ? [] : cachedOccasions);
  const revision = useRef(0);
  const sectionScrollPositions = useRef([0, 0, 0]);
  async function refresh() {
    const rev = ++revision.current;
    previews.clear();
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
        // Only decorates the dog icon, so a failure must never block the journal.
        void supabase!.from('floles_occasions').select('kind,month,day').then(({ data }) => {
          if (!data || revision.current !== rev) return;
          setOccasions(data as Occasion[]);
          cacheOccasions(data as Occasion[]);
        });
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
  useEffect(() => setTools(false), [route]);
  useLayoutEffect(() => { window.scrollTo({ top: 0 }); }, [route]);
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
    section = parts[0] || "journal",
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
  const sectionIndex = Math.max(0, modules.findIndex(m => m.path === '/'+section));
  const atSections = !id && modules.some(m => m.path === '/'+section);
  const navigateSection = (index: number) => go(modules[index].path);
  const detailActions = {
    open: tools,
    onClose: () => setTools(false),
    onEdit: () => {
      if (entry) setEditor({ kind: "entry", item: entry });
      if (recipe) setEditor({ kind: "recipe", item: recipe });
    },
    onDelete: () => {
      if (entry) void remove("entry", entry);
      if (recipe) void remove("recipe", recipe);
    },
  };
  const journalView = (
          <>
            <h1 className="sr-only">Das Journal</h1>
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
                        <EntryCard key={e.id} entry={e} previews={previews} />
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
  );
  const recipeView = (
          <>
            <h1 className="sr-only">Lieblingsrezepte</h1>
            <label className="search recipe-search"><Search size={18} /><input
              type="search"
              aria-label="Rezepte durchsuchen"
              placeholder="Rezept, Zutat oder Tag …"
              value={search} onChange={event => setSearch(event.target.value)} /></label>
            {filteredRecipes.length ? (
              Object.entries(filteredRecipes.reduce<Record<string, Recipe[]>>((groups, recipe) => {
                const letter = Array.from(recipe.title.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleUpperCase('de'))[0] || '#';
                (groups[letter] ??= []).push(recipe);
                return groups;
              }, {})).map(([letter, items]) => (
              <section key={letter} className="month-group recipe-group">
                <h2>{letter}</h2>
                <div className="recipe-grid">
                {items.map((r) => (
                  <a
                    href={"#/rezepte/" + r.id}
                    className="recipe-card"
                    key={r.id}
                  >
                    <div className={"food-art tone-" + (r.icon % 4)}>
                      <span aria-hidden="true">{foodIcons[r.icon]}</span>
                    </div>
                    <div className="recipe-copy">
                      <h2 title={r.title}>{r.title}</h2>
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
              </section>
              ))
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
      <AppHeader occasions={occasions}>
        {!loading && allowed && (entry || recipe) && (
          <button className="icon-btn collection-tools" disabled={busy}
            aria-label={entry ? "Eintragsaktionen" : "Rezeptaktionen"}
            aria-haspopup="dialog" onClick={() => setTools(true)}>
            <Ellipsis size={23} />
          </button>
        )}
        {!id && (section === 'journal' || section === 'rezepte') && <button className="icon-btn collection-tools"
          aria-label={section === 'journal' ? 'Journalaktionen' : 'Rezeptaktionen'} aria-haspopup="dialog"
          onClick={() => setTools(true)}><Ellipsis size={23} />
          {(search || (section === 'journal' && year !== 'all')) && <span className="filter-dot" />}
        </button>}
      </AppHeader>
      <main id="content" className={"workspace"+(atSections && !loading && allowed ? " section-workspace" : "")} tabIndex={-1}>
        <div className="workspace-notices">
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
        </div>
        {loading ? (
          <PageSkeleton route={route} />
        ) : !allowed ? (
          <div className="empty">
            <Heart />
            <h1>Euer privater Bereich</h1>
            <p>Für dieses Konto fehlt die Freischaltung.</p>
          </div>
        ) : atSections ? (
          <SectionPager index={sectionIndex} onNavigate={navigateSection} scrollPositions={sectionScrollPositions.current}>
            {[journalView, recipeView, <Settings userId={userId} name={userId ? names[userId] || '' : ''}
              email={email} demo={demo} logout={logout} occasions={occasions} />]}
          </SectionPager>
        ) : entry ? (
          <>
            <article className="entry-detail">
              <Gallery
                key={entry.id}
                entry={entry}
                backend={backend}
                actions={detailActions}
                onDeleted={(note) => {
                  previews.clear();
                  setInfo(note || "");
                }}
              />
              <p className="eyebrow">{formatDate(entry.entry_date)}</p>
              <h1>{entry.title}</h1>
              <div className="story">{entry.body}</div>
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
        ) : recipe ? (
          <>
            <div className="detail-top">
              <a href="#/rezepte">
                <ArrowLeft size={17} /> Zu den Rezepten
              </a>
            </div>
            <DetailActions {...detailActions} title="Rezept" />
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
      <AppBar items={modules} index={sectionIndex} onNavigate={navigateSection} />
      {tools && !id && <Modal title={section === 'journal' ? 'Journal' : 'Rezepte'} onClose={() => setTools(false)}>
        <div className="collection-actions">
          <button className="primary" onClick={() => { setTools(false); action(section === 'journal' ? 'entry' : 'recipe'); }}>
            <Plus size={18} /> {section === 'journal' ? 'Neuer Eintrag' : 'Neues Rezept'}
          </button>
          {section === 'journal' && <label className="search"><Search size={18} /><input
            aria-label="Journal durchsuchen"
            placeholder="Eine Erinnerung finden …"
            value={search} onChange={event => setSearch(event.target.value)} /></label>}
          {section === 'journal' && <label>Jahr<select value={year} onChange={event => setYear(event.target.value)}>
            <option value="all">Alle Jahre</option>
            {[...new Set(entries.map(e => e.entry_date.slice(0,4)))].sort().reverse().map(y => <option key={y}>{y}</option>)}
          </select></label>}
          <p className="muted">{section === 'journal' ? filteredEntries.length+' Erinnerungen' : filteredRecipes.length+' Rezepte'}</p>
          <div className="form-actions">
            <button onClick={() => { setSearch(''); setYear('all'); }}>Zurücksetzen</button>
            <button onClick={() => setTools(false)}>Ergebnisse anzeigen</button>
          </div>
        </div>
      </Modal>}
      {!demo && allowed && !loading && userId && <PushOnboarding userId={userId} />}
      {editor?.kind === "entry" && (
        <EntryEditor
          item={editor.item as Entry | undefined}
          backend={backend}
          onClose={() => setEditor(null)}
          onSaved={async (e, note) => {
            setEditor(null);
            setInfo(note || "");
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
type DetailActionProps = {
  open: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

function DetailActions({
  open, onClose, onEdit, onDelete, title, children, busy = false,
}: DetailActionProps & { title: string; children?: ReactNode; busy?: boolean }) {
  if (!open) return null;
  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <fieldset className="detail-actions" disabled={busy}>
        <button onClick={() => { onClose(); onEdit(); }}>
          <PenLine size={17} /> Bearbeiten
        </button>
        {children}
        <button className="danger" onClick={() => { onClose(); onDelete(); }}>
          <Trash2 size={17} /> {title} löschen
        </button>
      </fieldset>
    </Modal>
  );
}

function EntryCard({ entry, previews }: { entry: Entry; previews: PreviewLoader }) {
  return <a className="entry-card" href={'#/journal/'+entry.id}>
    <EntryThumbnail id={entry.id} loader={previews} />
    <div className="entry-card-copy">
      <p className="eyebrow">{formatDate(entry.entry_date)}</p>
      <h3>{entry.title}</h3><p className="excerpt">{entry.body}</p>
    </div>
  </a>;
}
function RecipeDetails({ recipe: r }: { recipe: Recipe }) {
  const [portions, setPortions] = useState(r.portions);
  return (
    <article className="recipe-detail">
      <header>
        <span className="big-food" aria-hidden="true">
          {foodIcons[r.icon]}
        </span>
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
          {groupIngredients(r.ingredients).map((group, g) => (
            <Fragment key={g}>
              {group.title && <h3>{group.title}</h3>}
              <ul>
                {group.ingredients.map((i, n) => (
                  <li key={n}>
                    <b>{scaledAmount(i.amountWithUnit, r.portions, portions)}</b>
                    <span>{i.name}</span>
                  </li>
                ))}
              </ul>
            </Fragment>
          ))}
          <p className="muted">
            {Math.round(r.kcal / r.portions).toLocaleString("de-DE")} kcal pro
            Portion
            <br />
            {r.kcal.toLocaleString("de-DE")} kcal im Originalrezept (
            {r.portions} Portionen)
          </p>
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
  entry, backend, actions, onDeleted,
}: {
  entry: Entry;
  backend: Backend;
  actions: DetailActionProps;
  onDeleted: (note: string | void) => void;
}) {
  const [photos, setPhotos] = useState<Photo[]>([]),
    [loadingPhotos, setLoadingPhotos] = useState(true),
    [error, setError] = useState(""),
    [selected, setSelected] = useState(0),
    [expanded, setExpanded] = useState(false),
    [busy, setBusy] = useState(false);
  const index = loopIndex(selected, photos.length);
  const photo = photos[index];
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const ps = await backend.photos(entry.id);
        if (active) {
          setPhotos(ps.sort((a, b) => Number(!!b.is_cover) - Number(!!a.is_cover)));
          setError("");
        }
      } catch (e) {
        if (active) setError(message(e));
      } finally {
        if (active) setLoadingPhotos(false);
      }
    }
    void load();
    const timer = setInterval(() => void load(), 10 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [entry.id, entry.updated_at, backend]);
  async function removePhoto() {
    if (!confirm(`Bild ${index + 1} wirklich aus dem Eintrag löschen?`)) return;
    setBusy(true);
    try {
      const note = await backend.deletePhoto(photo);
      onDeleted(note);
      setError("");
      setPhotos((ps) => ps.filter((p) => p.id !== photo.id));
      setSelected(Math.max(0, Math.min(index, photos.length - 2)));
    } catch (e) {
      setError(message(e));
    } finally {
      actions.onClose();
      setBusy(false);
    }
  }
  const multiple = photos.length > 1;
  const position = `Bild ${index + 1} von ${photos.length}`;
  const pager = {
    photos, cursor: selected, onChange: setSelected, title: entry.title,
    onError: () => setError("Ein Bild konnte nicht geladen werden. Bitte die Seite erneut öffnen."),
  };
  return (
    <>
      <div className="detail-top">
        <a href="#/journal"><ArrowLeft size={17} /> Zum Journal</a>
        {multiple && <span className="photo-count" aria-live="polite">{position}</span>}
      </div>
      <DetailActions {...actions} title="Eintrag" busy={busy}>
        {photo && (
          <button className="danger" onClick={removePhoto}>
            <Trash2 size={17} /> Bild {index + 1} löschen
          </button>
        )}
      </DetailActions>
      {error && <Notice error>{error}</Notice>}
      {loadingPhotos && <GallerySkeleton />}
      {photo && (
        <section className="gallery" aria-label="Bilder zum Eintrag">
          <PhotoPager {...pager} onExpand={() => setExpanded(true)} />
          {expanded && (
            <Modal title={position} onClose={() => setExpanded(false)}>
              <div className="lightbox">
                <PhotoPager {...pager} />
                <div className="lightbox-controls">
                  <a href={photo.url} target="_blank" rel="noreferrer" className="button">
                    <Download size={18} /> Bild öffnen
                  </a>
                </div>
              </div>
            </Modal>
          )}
        </section>
      )}
    </>
  );
}
const fileKeys = new WeakMap<File, string>();
function fileKey(file: File) {
  if (!fileKeys.has(file)) fileKeys.set(file, crypto.randomUUID());
  return fileKeys.get(file)!;
}
/** One picture in the editor; freshly chosen files get a temporary local URL. */
function PhotoTile({ source, label, cover, removed, onToggle }: {
  source: Photo | File;
  label: string;
  cover: boolean;
  removed?: boolean;
  onToggle: () => void;
}) {
  const [localUrl, setLocalUrl] = useState<string>();
  useEffect(() => {
    if (!(source instanceof File)) return;
    const url = URL.createObjectURL(source);
    setLocalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [source]);
  const src = source instanceof File ? localUrl : source.url;
  return (
    <li className={removed ? "photo-tile is-removed" : "photo-tile"}>
      {src && <img src={src} alt={label} />}
      {cover && <span className="photo-tag">Vorschau</span>}
      {removed && <span className="photo-removed">Wird gelöscht</span>}
      <button type="button" onClick={onToggle}
        aria-label={removed ? `${label} behalten` : `${label} entfernen`}>
        <span>{removed ? <Undo2 size={17} /> : <X size={16} />}</span>
      </button>
    </li>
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
  onSaved: (e: Entry, note?: string) => Promise<void>;
}) {
  const [data, setData] = useState<EntryInput>({
      title: item?.title || "",
      entry_date: item?.entry_date || localToday(),
      body: item?.body || "",
    }),
    [files, setFiles] = useState<File[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [uploadCount, setUploadCount] = useState(0),
    [savedId, setSavedId] = useState(item?.id);
  const [position, setPosition] = useState<number | null>(null);
  const [existingPhotos, setExistingPhotos] = useState<Photo[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    if (item)
      backend
        .photos(item.id)
        .then((ps) => {
          if (active) {
            setPosition(Math.max(-1, ...ps.map((p) => p.position)) + 1);
            setExistingPhotos(ps);
          }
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
    if (busy || position === null) return;
    setError("");
    setBusy(true);
    let remaining = [...files];
    setUploadCount(files.length);
    let next = position;
    let note: string | undefined;
    try {
      const row = await backend.saveEntry(data, savedId);
      setSavedId(row.id);
      for (let n = 0; n < files.length; n++) {
        const photo = await backend.addPhoto(row.id, files[n], next++);
        setExistingPhotos(ps => [...ps, photo]);
        remaining = remaining.slice(1);
        setFiles([...remaining]);
        setPosition(next);
      }
      // Delete last, so a failed upload never costs an existing picture.
      for (const photo of existingPhotos.filter((p) => removedIds.includes(p.id))) {
        note = (await backend.deletePhoto(photo)) || note;
        setExistingPhotos(ps => ps.filter((p) => p.id !== photo.id));
      }
      // The preview is always the first picture; this clears earlier choices.
      await backend.setCoverPhoto(row.id, null);
      await onSaved(row, note);
    } catch (e) {
      setError(
        `${message(e)}${remaining.length ? " Bereits gespeicherte Inhalte bleiben erhalten. Erneut speichern lädt nur die verbleibenden Bilder hoch." : ""}`,
      );
    } finally {
      setBusy(false);
      setUploadCount(0);
    }
  }
  const firstKept = existingPhotos.find((p) => !removedIds.includes(p.id));
  const hasPhotos = existingPhotos.length > 0 || files.length > 0;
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
          <div className="photo-field" role="group" aria-labelledby="photo-field-label">
            <span id="photo-field-label">Bilder</span>
            <ul className={hasPhotos ? "photo-tiles" : "photo-tiles is-empty"}>
              {existingPhotos.map((p, index) => (
                <PhotoTile key={p.id} source={p} label={`Bild ${index + 1}`}
                  cover={p.id === firstKept?.id} removed={removedIds.includes(p.id)}
                  onToggle={() => setRemovedIds(ids => ids.includes(p.id)
                    ? ids.filter((id) => id !== p.id) : [...ids, p.id])} />
              ))}
              {files.map((file, index) => (
                <PhotoTile key={fileKey(file)} source={file}
                  label={`Bild ${existingPhotos.length + index + 1}`}
                  cover={!firstKept && index === 0}
                  onToggle={() => setFiles(fs => fs.filter((f) => f !== file))} />
              ))}
              <li>
                <label className="upload">
                  <ImagePlus size={23} />
                  <b>{hasPhotos ? "Hinzufügen" : "Bilder hinzufügen"}</b>
                  {/* Without HEIC in this list, iOS converts iPhone photos to JPEG itself. */}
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
              </li>
            </ul>
          </div>
        </fieldset>
        {error && <Notice error>{error}</Notice>}
        {uploadCount > 0 && (
          <progress aria-label="Bilder speichern" max={uploadCount} value={uploadCount - files.length} />
        )}
        <div className="form-actions">
          <button type="button" disabled={busy} onClick={onClose}>
            Schließen
          </button>
          <button className="primary" disabled={busy || position === null} aria-busy={busy}>
            Erinnerung speichern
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
    [groups, setGroups] = useState<EditorGroup[]>(() =>
      groupIngredients(r.ingredients),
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
                ingredients: flattenIngredients(groups),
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
          <IngredientEditor groups={groups} onChange={setGroups} />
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
          <button className="primary" disabled={busy} aria-busy={busy}>
            Rezept speichern
          </button>
        </div>
      </form>
    </Modal>
  );
}
createRoot(document.getElementById("root")!).render(<>
  <App />
  {installedApp() && <Splash />}
</>);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () => {
    void navigator.serviceWorker
      .register(import.meta.env.BASE_URL + "sw.js")
      .catch(() => {
        /* App remains usable without installation support. */
      });
  });
