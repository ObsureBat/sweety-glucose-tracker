import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound, LoaderCircle } from "lucide-react";
import Brand from "../components/Brand";
import { api } from "../services/api";

function Field({ label, name, type = "text", icon: Icon, ...props }) {
    const [visible, setVisible] = useState(false);
    return (
        <div className="field">
            <label htmlFor={name}>{label}</label>
            <div className="input">
                <Icon size={19} aria-hidden="true" />
                <input id={name} name={name} type={visible ? "text" : type} required {...props} />
                {type === "password" && (
                    <button type="button" aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
                        onClick={() => setVisible(!visible)}>
                        {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                )}
            </div>
        </div>
    );
}

export default function AuthPage({ register = false, onLogin }) {
    const navigate = useNavigate();
    const { state } = useLocation();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        const form = new FormData(event.currentTarget);
        const email = form.get("email").trim();
        const password = form.get("password");
        if (register && password !== form.get("confirm")) {
            setError("Passwords do not match. Please try again.");
            return;
        }

        setError("");
        setBusy(true);
        try {
            if (register) {
                await api("/register", { name: form.get("name").trim(), email, password });
                navigate("/login", { replace: true, state: { registered: true, email } });
            } else {
                const result = await api("/login", { email, password });
                onLogin(result.user);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <main className="auth">
            <aside>
                <Brand />
                <div className="intro">
                    <h2>Your glucose,<br /><span>all in one place.</span></h2>
                    <p>Log daily readings, spot trends and review your monthly reports.</p>
                </div>
                <img className="scene" src="/journal.svg" alt="" />
            </aside>
            <section className="panel">
                <form onSubmit={submit}>
                    <h1>{register ? "Create your account" : "Welcome back"}</h1>
                    <p>{register ? "Start your personal glucose journal." : "Sign in to your glucose journal."}</p>
                    {!register && state?.registered && !error &&
                        <p className="success" role="status">Account created. Sign in to continue.</p>}
                    {register && <Field label="Full name" name="name" icon={UserRound}
                        placeholder="Your full name" autoComplete="name" maxLength={100} />}
                    <Field label="Email address" name="email" icon={Mail} type="email"
                        placeholder="you@example.com" defaultValue={state?.email} autoComplete="email" />
                    <Field label="Password" name="password" icon={LockKeyhole} type="password"
                        minLength={register ? 8 : undefined}
                        placeholder={register ? "At least 8 characters" : "Enter your password"}
                        autoComplete={register ? "new-password" : "current-password"} />
                    {register && <Field label="Confirm password" name="confirm" icon={LockKeyhole}
                        type="password" placeholder="Re-enter your password" autoComplete="new-password" />}
                    {error && <p role="alert">{error}</p>}
                    <button className="primary" disabled={busy}>
                        {busy ? <><LoaderCircle className="spin" size={20} />Please wait…</> :
                            <>{register ? "Create account" : "Sign in"}<ArrowRight size={19} /></>}
                    </button>
                    <p className="switch">{register ? "Already have an account? " : "New to Sweety? "}
                        <Link to={register ? "/login" : "/register"}>{register ? "Sign in" : "Create an account"}</Link>
                    </p>
                </form>
            </section>
        </main>
    );
}
