"use client";

import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { LogoutIcon, MenuIcon, UserIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { logout } from "@/lib/auth";
import { findActiveNavItem } from "@/lib/nav";

export function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const router = useRouter();
  const pathname = usePathname();

  const pageTitle = findActiveNavItem(pathname)?.label ?? "";

  function onSignOut() {
    logout();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-20 flex h-(--topbar-height) shrink-0 items-center gap-3 border-b border-(--glass-border) bg-(--glass-bg) px-4 backdrop-blur-xl backdrop-saturate-150 lg:px-6">
      {/* Mobile menu toggle */}
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open navigation menu"
        className="-ml-1 flex h-9 w-9 items-center justify-center rounded-md text-(--text-secondary) transition-colors hover:bg-(--surface-2) lg:hidden"
      >
        <MenuIcon />
      </button>

      {pageTitle && (
        <h1 className="hidden truncate text-sm font-semibold text-(--text) lg:block">
          {pageTitle}
        </h1>
      )}

      <div className="relative ml-auto flex items-center gap-1">
        <ThemeToggle />
        <Link
          href="/profile"
          aria-label="Profile"
          title="Profile"
          className="flex h-9 w-9 items-center justify-center rounded-md text-(--text-secondary) transition-colors hover:bg-(--surface-2) hover:text-(--accent)"
        >
          <UserIcon width={18} height={18} />
        </Link>
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Sign out"
          title="Sign out"
          className="flex h-9 w-9 items-center justify-center rounded-md text-(--text-secondary) transition-colors hover:bg-(--surface-2) hover:text-(--danger)"
        >
          <LogoutIcon width={18} height={18} />
        </button>
      </div>
    </header>
  );
}
