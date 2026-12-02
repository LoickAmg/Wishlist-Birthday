import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Cross,
  ExternalLink,
  Gallery,
  Gears,
  Heart,
  Link,
  List,
  Lock,
  Logout,
  Pen,
  Phone,
  PiggyBank,
  Plus,
  Search,
  Sparkles,
  Trash,
  User,
} from "@getpapillon/papicons";

/*
 * Icônes : Papicons (MIT, https://github.com/PapillonApp/Papicons).
 * Absentes de Papicons et dessinées dans le même style (24×24, formes pleines arrondies, currentColor) :
 * cadeau, copier, envoyer (upload).
 */

function Gift({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8.2 2.5c1.5 0 2.8 1 3.8 2.6 1-1.6 2.3-2.6 3.8-2.6 1.6 0 2.7 1.1 2.7 2.6 0 .7-.2 1.3-.6 1.9H20a2 2 0 0 1 2 2v1.5a1.5 1.5 0 0 1-1.5 1.5H13V7h-2v5H3.5A1.5 1.5 0 0 1 2 10.5V9a2 2 0 0 1 2-2h2.1c-.4-.6-.6-1.2-.6-1.9 0-1.5 1.1-2.6 2.7-2.6Zm0 2c-.4 0-.7.3-.7.6 0 1 1.2 1.7 3 1.9-.6-1.6-1.4-2.5-2.3-2.5Zm7.6 0c-.9 0-1.7.9-2.3 2.5 1.8-.2 3-.9 3-1.9 0-.3-.3-.6-.7-.6ZM3.5 13.5H11v8H6a2.5 2.5 0 0 1-2.5-2.5v-5.5Zm9.5 0h7.5V19a2.5 2.5 0 0 1-2.5 2.5h-5v-8Z" />
    </svg>
  );
}

function Copy({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M10 7h8.5A2.5 2.5 0 0 1 21 9.5v10a2.5 2.5 0 0 1-2.5 2.5H10a2.5 2.5 0 0 1-2.5-2.5v-10A2.5 2.5 0 0 1 10 7Z" />
      <path d="M5.5 2H14a2.5 2.5 0 0 1 2.4 1.8c.1.3-.1.7-.5.7H10A4.5 4.5 0 0 0 5.5 9v8.4c0 .4-.4.6-.7.5A2.5 2.5 0 0 1 3 15.5v-11A2.5 2.5 0 0 1 5.5 2Z" opacity=".55" />
    </svg>
  );
}

function Upload({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.5c.4 0 .8.2 1.1.4l4.6 4.5a1.4 1.4 0 0 1-2 2l-2.2-2.2v7.3a1.5 1.5 0 0 1-3 0V7.2L8.3 9.4a1.4 1.4 0 0 1-2-2l4.6-4.5c.3-.2.7-.4 1.1-.4Z" />
      <path d="M3.5 14a1.5 1.5 0 0 1 1.5 1.5V18c0 .6.4 1 1 1h12c.6 0 1-.4 1-1v-2.5a1.5 1.5 0 0 1 3 0V18a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4v-2.5A1.5 1.5 0 0 1 3.5 14Z" />
    </svg>
  );
}

const PAPICONS = {
  "arrow-right": ArrowRight,
  check: Check,
  "chevron-down": ChevronDown,
  "chevron-up": ChevronUp,
  clock: Clock,
  close: Cross,
  external: ExternalLink,
  image: Gallery,
  settings: Gears,
  heart: Heart,
  link: Link,
  list: List,
  lock: Lock,
  logout: Logout,
  edit: Pen,
  phone: Phone,
  money: PiggyBank,
  plus: Plus,
  search: Search,
  sparkles: Sparkles,
  trash: Trash,
  user: User,
} as const;

const CUSTOM = { gift: Gift, copy: Copy, upload: Upload } as const;

export type IconName = keyof typeof PAPICONS | keyof typeof CUSTOM;

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  const Custom = CUSTOM[name as keyof typeof CUSTOM];
  const Pap = PAPICONS[name as keyof typeof PAPICONS];
  return (
    <span className={`inline-flex shrink-0 ${className ?? ""}`} aria-hidden="true">
      {Custom ? <Custom size={size} /> : <Pap size={size} color="currentColor" />}
    </span>
  );
}
