import {
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  Clock3,
  Heart,
  MapPin,
  Menu,
  ShieldCheck,
  Smile,
  Sparkles,
  Sun,
  X,
  type LucideProps,
} from "lucide-react";

const icons = {
  arrow: ArrowRight,
  outward: ArrowUpRight,
  calendar: CalendarDays,
  check: Check,
  down: ChevronDown,
  back: ChevronLeft,
  clock: Clock3,
  heart: Heart,
  pin: MapPin,
  menu: Menu,
  shield: ShieldCheck,
  smile: Smile,
  sparkles: Sparkles,
  sun: Sun,
  close: X,
};
export type IconName = keyof typeof icons | "tooth";

export function Icon({
  name,
  size = 20,
  ...props
}: LucideProps & { name: IconName }) {
  if (name === "tooth")
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
      >
        <path d="M12 5C8 2 3 3 4 9c.6 3 1.8 11 4 11 2 0 1-7 4-7s2 7 4 7c2.2 0 3.4-8 4-11 1-6-4-7-8-4Z" />
        <path d="M8 4c1 2 3 3 6 3" />
      </svg>
    );
  const Component = icons[name];
  return (
    <Component size={size} strokeWidth={1.7} aria-hidden="true" {...props} />
  );
}
