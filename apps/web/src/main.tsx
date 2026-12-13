import { Files } from "./Files";
import { FolderOpen } from "lucide-react";
import { Planner } from "./Planner";
import { CalendarClock } from "lucide-react";
import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  LayoutDashboard,
  ArrowLeftRight,
  ChartNoAxesCombined,
  Target,
  Settings2,
  Wallet,
  Plus,
  ChevronsUp,
  CalendarDays,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  ChartPie,
  Check,
} from "lucide-react";
import { schema, type Ledger } from "../../../packages/shared/index";
import {
  api,
  fmt,
  current,
  sample,
  monthName,
  type Account,
  type Context,
} from "./utils";
import { Edit, type Kind } from "./Forms";
import { Dashboard, Plans, Settings, Analytics, Transactions } from "./Pages";
import { Flow } from "./Charts";
import "./style.css";
const client = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false, staleTime: Infinity },
  },
});
const pages = [
  ["Dashboard", LayoutDashboard],
  ["Transactions", ArrowLeftRight],
  ["Budgets", Wallet],
  ["Goals", Target],
  ["Analytics", ChartNoAxesCombined],
  ["Planner", CalendarClock],
  ["Files", FolderOpen],
  ["Settings", Settings2],
] as const;
function Logo() {
  return (
    <span className="logo">
      <span>
        <ChevronsUp />
      </span>
      FinSight
    </span>
  );
}
function Landing({
  start,
  example,
  mode,
}: {
  start: () => void;
  example: Ledger;
  mode: string;
}) {
  const preview = {
    d: example,
    m: current,
    money: fmt("INR"),
    demo: true,
    open: () => {},
    save: async () => {},
  };
  return (
    <div className="landing">
      <nav>
        <Logo />
        <div className="tools">
          <a href="#features">Features</a>
          <Link className="primary" to="/dashboard">
            {mode === "sites" ? "Open workspace" : "Sign in"}
          </Link>
        </div>
      </nav>
      <section className="hero">
        <div>
          <span className="eyebrow">
            <i /> Personal finance
          </span>
          <h1>
            Know where <br />
            your money <br />
            <em>goes.</em>
          </h1>
          <p>
            Track daily spending, set limits and see how much you can put toward
            your next goal.
          </p>
          <div className="tools">
            <Link to="/dashboard" className="primary">
              Get started
            </Link>
            <button onClick={start} className="secondary">
              Explore demo
            </button>
          </div>
          <small>
            <ShieldCheck /> Manual tracking · No bank connection required
          </small>
        </div>
        <div className="preview">
          <div className="line">
            <Logo />
            <span>Sample data</span>
          </div>
          <Flow c={preview} />
          <div className="sampleGoal">
            <Target />
            <div>
              <div className="line">
                <b>Emergency fund</b>
                <b>72.5%</b>
              </div>
              <progress max={100} value={72.5} />
            </div>
          </div>
        </div>
      </section>
      <div className="features" id="features">
        {[
          [
            Wallet,
            "One ledger",
            "Track income, expenses, refunds and reversals.",
          ],
          [
            ChartPie,
            "Clear spending limits",
            "See which categories are nearing their monthly budgets.",
          ],
          [
            Target,
            "Progress you can see",
            "Record contributions and check what’s left to save.",
          ],
        ].map(([Icon, title, copy]) => (
          <div key={String(title)}>
            <Icon />
            <h3>{String(title)}</h3>
            <p>{String(copy)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
function Login({ done }: { done: () => void }) {
  const [register, toggle] = useState(false),
    [error, show] = useState("");
  return (
    <article className="login">
      <Logo />
      <h1>{register ? "Create account" : "Welcome back"}</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api(
              "auth/" + (register ? "register" : "login"),
              Object.fromEntries(new FormData(e.currentTarget)),
            );
            done();
          } catch (e) {
            show((e as Error).message);
          }
        }}
      >
        {register && (
          <label>
            Name
            <input required name="name" />
          </label>
        )}
        <label>
          Email
          <input required type="email" name="email" />
        </label>
        <label>
          Password
          <input
            required
            type="password"
            minLength={12}
            maxLength={128}
            name="password"
          />
          <small>At least 12 characters</small>
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary">
          {register ? "Create account" : "Sign in"}
        </button>
        <button type="button" onClick={() => toggle(!register)}>
          {register ? "Already registered? Sign in" : "Create an account"}
        </button>
        <Link to="/">Back home</Link>
      </form>
    </article>
  );
}
function App() {
  const { pathname } = useLocation(),
    navigate = useNavigate();
  const [example] = useState(sample),
    [demo, setDemo] = useState<Ledger | null>(null),
    [month, setMonth] = useState(current),
    [menu, toggle] = useState(false),
    [edit, open] = useState<{ type: Kind; id?: string } | null>(null),
    [toast, info] = useState("");
  const lock = useRef(false),
    timer = useRef(0);
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => api<{ mode: string }>("health"),
  });
  const account = useQuery({
    queryKey: ["ledger"],
    queryFn: () => api<Account>("ledger"),
    enabled: pathname !== "/" && !demo && !!health.data,
  });
  const mode = health.data?.mode || "";
  if (pathname === "/")
    return (
      <Landing
        mode={mode}
        example={example}
        start={() => {
          setDemo(structuredClone(example));
          setMonth(current);
          navigate("/dashboard");
        }}
      />
    );
  const d = demo || account.data?.data;
  if (!d) {
    if (
      account.isError &&
      mode === "express" &&
      account.error.message.startsWith("Sign in")
    )
      return <Login done={() => account.refetch()} />;
    if (health.isError || account.isError)
      return (
        <article className="login">
          <h2>Workspace unavailable</h2>
          <p>{account.error?.message || "Check your connection."}</p>
          <button onClick={() => location.reload()}>Retry</button>
          <Link to="/">Home and demo</Link>
        </article>
      );
    return <div className="login">Opening your workspace…</div>;
  }
  const page =
    pages.find(([title]) => pathname === "/" + title.toLowerCase())?.[0] ||
    "Dashboard";
  async function save(next: Ledger) {
    if (lock.current) throw Error("Saving another change. Please retry.");
    const parsed = schema.safeParse(next);
    if (!parsed.success) throw Error(parsed.error.issues[0].message);
    lock.current = true;
    try {
      if (demo) setDemo(parsed.data);
      else
        client.setQueryData(
          ["ledger"],
          await api<Account>(
            "ledger",
            { data: parsed.data, version: account.data!.version },
            "PUT",
          ),
        );
      info(demo ? "Demo updated" : "Changes saved");
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => info(""), 2400);
    } finally {
      lock.current = false;
    }
  }
  const c: Context = {
    d,
    m: month,
    money: fmt(d.currency),
    demo: !!demo,
    save,
    open: (type, id) => open({ type: type as Kind, id }),
  };
  async function exit() {
    if (demo) {
      setDemo(null);
      setMonth(current);
      navigate("/");
      return;
    }
    if (mode === "sites") {
      window.location.assign("/signout-with-chatgpt");
      return;
    }
    try {
      await api("auth/logout", {});
      client.clear();
      location.assign("/");
    } catch {
      info("Sign-out failed. Try again.");
    }
  }
  return (
    <div className="app">
      {menu && (
        <button
          className="scrim"
          aria-label="Dismiss navigation"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={menu ? "visible" : ""}>
        <div className="line">
          <Logo />
          <button
            className="mobile"
            aria-label="Close navigation"
            onClick={() => toggle(false)}
          >
            <X />
          </button>
        </div>
        <span className="groupLabel">Workspace</span>
        {pages.map(([name, Icon]) => (
          <NavLink
            key={name}
            to={"/" + name.toLowerCase()}
            onClick={() => toggle(false)}
          >
            <Icon />
            {name === "Goals" ? "Savings goals" : name}
          </NavLink>
        ))}
        <div className="bottom">
          <small>
            <ShieldCheck />
            {demo ? "Sample data only" : "Private workspace"}
          </small>
          <div className="profile">
            <span>{d.name.slice(0, 1).toUpperCase()}</span>
            <div>
              <b>{d.name}</b>
              <button onClick={exit}>
                <LogOut />
                {demo ? "Exit demo" : "Sign out"}
              </button>
            </div>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="mobile"
            onClick={() => toggle(true)}
            aria-label="Open navigation"
          >
            <Menu />
          </button>
          <div>
            <small>{demo ? "Demo · Sample data" : "Personal workspace"}</small>
            <h1>{page === "Goals" ? "Savings goals" : page}</h1>
          </div>
          <div className="tools">
            {["Dashboard", "Budgets", "Analytics", "Planner"].includes(
              page,
            ) && (
              <label className="picker">
                <CalendarDays />
                {monthName(month)}
                <input
                  type="month"
                  aria-label="Select month"
                  value={month}
                  onClick={(e) => {
                    try {
                      e.currentTarget.showPicker?.();
                    } catch {
                      e.currentTarget.focus();
                    }
                  }}
                  onChange={(e) => {
                    if (e.target.value) setMonth(e.target.value);
                  }}
                />
              </label>
            )}
            <button className="primary" onClick={() => c.open("transaction")}>
              <Plus />
              Add transaction
            </button>
          </div>
        </header>
        {page === "Dashboard" ? (
          <Dashboard c={c} />
        ) : page === "Transactions" ? (
          <Transactions c={c} />
        ) : page === "Analytics" ? (
          <Analytics key={month} c={c} />
        ) : page === "Files" ? (
          <Files c={c} />
        ) : page === "Planner" ? (
          <Planner c={c} />
        ) : page === "Settings" ? (
          <Settings c={c} mode={mode} />
        ) : (
          <Plans c={c} goals={page === "Goals"} />
        )}
      </main>
      {edit && <Edit c={c} {...edit} close={() => open(null)} />}
      {toast && (
        <div role="status">
          <Check />
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </QueryClientProvider>,
);
