import {
  DashboardIcon,
  UsersIcon,
  ModerationIcon,
  VerificationIcon,
  type Icon,
} from "@/components/icons";

export type NavItem = {
  label: string;
  href: string;
  icon: Icon;
  /** Optional badge count surfaced in the sidebar (e.g. pending items). */
  badge?: number;
};

export type NavSection = {
  title: string;
  items: NavItem[];
};

/**
 * Single source of truth for admin navigation.
 * Routes map to App Router segments under app/(dashboard).
 */
export const navSections: NavSection[] = [
  {
    title: "Overview",
    items: [{ label: "Overview", href: "/", icon: DashboardIcon }],
  },
  {
    title: "Platform",
    items: [
      { label: "Users", href: "/users", icon: UsersIcon },
      { label: "Post Moderation", href: "/moderation", icon: ModerationIcon },
      { label: "Lawyer Verification", href: "/verifications", icon: VerificationIcon },
    ],
  },
];

/** Longest-prefix match of the current route against nav items, for page titles/breadcrumbs. */
export function findActiveNavItem(pathname: string): NavItem | undefined {
  let best: NavItem | undefined;
  for (const section of navSections) {
    for (const item of section.items) {
      const matches =
        item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
      if (matches && (!best || item.href.length > best.href.length)) {
        best = item;
      }
    }
  }
  return best;
}
