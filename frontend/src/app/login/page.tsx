"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Navbar from "@/components/Navbar";
import { login, register, setToken } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res =
        mode === "login"
          ? await login(email, password)
          : await register(email, password);
      setToken(res.token);
      router.push(res.user.role === "admin" ? "/admin" : "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Navbar />
      <main className="mx-auto flex max-w-md flex-col px-4 py-14">
        <div className="brutal-card p-6">
          <span className="inline-block border-2 border-black bg-[#FFE600] px-2 py-0.5 font-mono text-[11px] font-black uppercase">
            AUTH // READER &amp; ADMIN
          </span>
          <h1 className="mt-2 text-2xl font-black uppercase">
            {mode === "login" ? "Sign In" : "Create Account"}
          </h1>
          <p className="mt-1 font-mono text-xs text-black/75">
            Auto-save reading progress or manage the catalog as an admin.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block font-mono text-xs font-black uppercase">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border-2 border-black bg-[#FAF7F0] px-3 py-2 font-mono text-sm font-bold focus:bg-[#FFE600] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-xs font-black uppercase">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border-2 border-black bg-[#FAF7F0] px-3 py-2 font-mono text-sm font-bold focus:bg-[#FFE600] focus:outline-none"
              />
            </div>

            {error && (
              <p className="border-2 border-black bg-[#FF3B30] px-3 py-2 font-mono text-xs font-bold text-white">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="brutal-btn w-full bg-[#B8FF00] py-2.5 text-sm font-black uppercase text-black disabled:opacity-50"
            >
              {loading ? "PROCESSING..." : mode === "login" ? "SIGN IN" : "REGISTER"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => setMode(mode === "login" ? "register" : "login")}
            className="mt-4 w-full text-center font-mono text-xs font-bold uppercase underline"
          >
            {mode === "login" ? "Don't have an account? Register" : "Already have an account? Sign In"}
          </button>
        </div>
      </main>
    </>
  );
}
