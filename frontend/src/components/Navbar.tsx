"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, LogIn, LogOut, Shield } from "lucide-react";
import { fetchMe, setToken } from "@/lib/api";
import type { UserProfile } from "@/lib/types";

export default function Navbar() {
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("dm_token") : null;
    if (!token) return;
    fetchMe()
      .then(setUser)
      .catch(() => setToken(null));
  }, []);

  function handleLogout() {
    setToken(null);
    setUser(null);
    window.location.href = "/";
  }

  return (
    <header className="sticky top-0 z-40 border-b-[3px] border-black bg-[#FFE600]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link
          href="/"
          className="flex items-center gap-2 border-2 border-black bg-white px-3 py-1.5 text-sm font-black uppercase tracking-wider text-black shadow-[3px_3px_0px_#000]"
        >
          <BookOpen className="h-4 w-4 stroke-[2.5]" />
          <span>DELIZIO.MANGA</span>
        </Link>

        <nav className="flex items-center gap-3 text-xs font-extrabold uppercase">
          {user?.role === "admin" && (
            <Link
              href="/admin"
              className="brutal-btn flex items-center gap-1.5 bg-[#B8FF00] px-3 py-2 text-black"
            >
              <Shield className="h-4 w-4 stroke-[2.5]" />
              ADMIN
            </Link>
          )}
          {user ? (
            <button
              onClick={handleLogout}
              className="brutal-btn flex items-center gap-1.5 bg-white px-3 py-2 text-black"
            >
              <LogOut className="h-4 w-4 stroke-[2.5]" />
              LOGOUT
            </button>
          ) : (
            <Link
              href="/login"
              className="brutal-btn flex items-center gap-1.5 bg-white px-3 py-2 text-black"
            >
              <LogIn className="h-4 w-4 stroke-[2.5]" />
              LOGIN
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
