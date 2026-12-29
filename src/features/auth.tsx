import { useState } from "react";
import { ArrowRight, Eye, EyeOff, GraduationCap, ShieldCheck, Sparkles } from "lucide-react";
import { useNavigate, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/features/workspace";
import { api, isMockMode } from "@/services/api";
export function LoginView() {
  const { act, busy } = useWorkspace();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  return (
    <div className="login-page">
      <div className="login-story">
        <div className="login-brand">
          EDMO <span>360</span>
        </div>
        <span className="login-tag">
          <Sparkles size={16} /> Thoughtful strategy. Meaningful impact.
        </span>
        <h1>
          Your next great
          <br />
          campaign starts here.
        </h1>
        <p>
          Bring your university’s story to life. Plan, create, and launch campaigns that connect
          with tomorrow’s students.
        </p>
        <div className="login-process">
          <span>
            01 <strong>Plan with purpose</strong>
          </span>
          <span>
            02 <strong>Create with confidence</strong>
          </span>
          <span>
            03 <strong>Launch together</strong>
          </span>
        </div>
        <small>Built for teams that move education forward.</small>
      </div>
      <div className="login-form-wrap">
        <div className="login-form">
          <div className="institution-icon">
            <GraduationCap size={26} />
          </div>
          <h2>Welcome back</h2>
          <p>Sign in to your Connected University workspace.</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const u = await act(() => api.login(email, password), "Welcome to EDMO 360.");
              if (u) void navigate({ to: u.role === "MARKETING" ? "/" : "/access-denied" });
            }}
          >
            <label htmlFor="email">Email address</label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
            />
            <label htmlFor="password">Password</label>
            <div className="password-field">
              <Input
                id="password"
                type={show ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
              <button
                type="button"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <Button className="login-submit" disabled={busy} type="submit">
              {busy ? "Signing in…" : "Sign in to workspace"}
              <ArrowRight size={16} />
            </Button>
          </form>
          <div className="demo-accounts">
            <span>EXPLORE WITH A DEMO ACCOUNT</span>
            <Button
              variant="outline"
              onClick={() => {
                setEmail("marketing@example.edu");
                setPassword("MarketingDemo123!");
              }}
            >
              Marketing team <ArrowRight size={15} />
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setEmail("admissions@example.edu");
                setPassword("AdmissionsDemo123!");
              }}
            >
              Admissions advisor <ArrowRight size={15} />
            </Button>
            <small>
              {isMockMode
                ? "Isolated demo mode. All university data is fictional."
                : "Demo accounts must also be configured in your FastAPI backend."}
            </small>
          </div>
          <p className="text-link">
            <Link to="/create-workspace">New to EDMO 360? Create a workspace.</Link>
          </p>
          <p className="login-security">
            <ShieldCheck size={14} />
            Secure, role-based workspace access
          </p>
        </div>
      </div>
    </div>
  );
}
export function RegisterView() {
  const { act, busy } = useWorkspace();
  const navigate = useNavigate();
  const [institution, setInstitution] = useState("");
  const [workspace, setWorkspace] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [show, setShow] = useState(false);
  const strong =
    password.length >= 10 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password);
  const matching = password.length > 0 && password === confirmPassword;
  return (
    <div className="login-page">
      <div className="login-story">
        <div className="login-brand">
          EDMO <span>360</span>
        </div>
        <span className="login-tag">
          <Sparkles size={16} /> Thoughtful strategy. Meaningful impact.
        </span>
        <h1>
          Create your
          <br />
          campaign workspace.
        </h1>
        <p>
          Start with a fictional institution, invite a clear process, and turn event ideas into
          approved campaigns.
        </p>
      </div>
      <div className="login-form-wrap">
        <div className="login-form register-form">
          <div className="institution-icon">
            <GraduationCap size={26} />
          </div>
          <h2>Create workspace</h2>
          <p>Set up a new isolated institution workspace.</p>
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (!strong) return;
              if (!matching) return;
              const user = await act(
                () =>
                  api.register({
                    institution_name: institution,
                    workspace_name: workspace,
                    full_name: fullName,
                    email,
                    password,
                    confirm_password: confirmPassword,
                  }),
                "Workspace created. Welcome to EDMO 360.",
              );
              if (user) await navigate({ to: "/welcome" });
            }}
          >
            <label htmlFor="institution">Institution name</label>
            <Input
              id="institution"
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="Example University"
            />
            <label htmlFor="workspace">Workspace name</label>
            <Input
              id="workspace"
              required
              value={workspace}
              onChange={(e) => setWorkspace(e.target.value)}
              placeholder="Admissions Marketing"
            />
            <label htmlFor="full-name">Full name</label>
            <Input
              id="full-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Morgan"
            />
            <label htmlFor="register-email">Work email</label>
            <Input
              id="register-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.edu"
            />
            <label htmlFor="register-password">Password</label>
            <div className="password-field">
              <Input
                id="register-password"
                type={show ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
              />
              <button
                type="button"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <small className={strong ? "check-pass" : "muted"}>
              10+ characters, uppercase, lowercase and number
            </small>
            <label htmlFor="confirm-password">Confirm password</label>
            <Input
              id="confirm-password"
              type={show ? "text" : "password"}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat your password"
            />
            {confirmPassword && (
              <small className={matching ? "check-pass" : "field-error"}>
                {matching ? "Passwords match" : "Passwords do not match"}
              </small>
            )}
            <Button className="login-submit" disabled={busy || !strong || !matching} type="submit">
              {busy ? "Creating workspace…" : "Create workspace"}
              <ArrowRight size={16} />
            </Button>
          </form>
          <p className="text-link">
            <Link to="/login">Already have an account? Sign in.</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function AccessDeniedView() {
  const { user, act, busy } = useWorkspace();
  return (
    <div className="access-denied">
      <div className="empty-icon">
        <ShieldCheck size={34} />
      </div>
      <span className="eyebrow">ROLE-RESTRICTED WORKSPACE</span>
      <h1>Marketing access required</h1>
      <p>
        Campaign planning is available to the Marketing team. Your Admissions advisor account
        doesn’t have access to this workspace.
      </p>
      <div className="denied-user">
        Signed in as <strong>{user?.email ?? "Admissions advisor"}</strong>
      </div>
      <Button disabled={busy} onClick={() => void act(() => api.logout(), "You have signed out.")}>
        Sign out and use another account
      </Button>
      <Link to="/login" className="text-link">
        Return to sign in
      </Link>
      <small>Permissions are enforced by the backend when connected.</small>
    </div>
  );
}
