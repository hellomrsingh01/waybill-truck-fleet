"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import {
  DndContext, DragOverlay, PointerSensor, KeyboardSensor,
  closestCenter, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragOverEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  SortableContext, arrayMove, useSortable,
  sortableKeyboardCoordinates, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  LayoutDashboard, Route, Truck, Users, Building2, Receipt, Fuel,
  FileText, ShieldCheck, Scale, ScrollText, Wrench, Store, Gavel,
  FolderOpen, BarChart3, Settings2, FileSignature, TrendingUp, Briefcase,
  ClipboardList, FileInput, Coins, BookOpen, BookText, Landmark, Warehouse, Package, Wallet, CalendarDays,
  Sparkles, ChevronDown, Star, RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
  PINNED, resolveNav, toLayout,
  type NavItem, type ResolvedNav, type NavGroupKey,
} from "@/lib/nav";
import { saveNavLayout, resetNavLayout } from "@/lib/nav-actions";

/* An icon is a function, and a function cannot cross from a Server Component
   into a Client one. The catalogue carries a name; the mapping lives here. */
const ICONS: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  dashboard: LayoutDashboard, sparkles: Sparkles, route: Route, truck: Truck,
  users: Users, building: Building2, receipt: Receipt, fuel: Fuel, file: FileText,
  shield: ShieldCheck, scale: Scale, scroll: ScrollText, wrench: Wrench,
  store: Store, gavel: Gavel, folder: FolderOpen, briefcase: Briefcase, chart: BarChart3,
  settings: Settings2, signature: FileSignature, trending: TrendingUp,
  clipboard: ClipboardList, fileinput: FileInput, coins: Coins, book: BookOpen,
  booktext: BookText, landmark: Landmark, warehouse: Warehouse, package: Package,
  wallet: Wallet, calendar: CalendarDays,
};

type Ctx = {
  counts: Record<string, number>;
  pathname: string;
  favourites: Set<string>;
  toggleFavourite: (href: string) => void;
};
const NavCtx = React.createContext<Ctx | null>(null);
const useNav = () => React.useContext(NavCtx)!;

const isActive = (href: string, pathname: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

/* -------------------------------------------------------------------------- */

export function Nav({
  counts,
  saved,
  allowedHrefs = null,
}: {
  counts: Record<string, number>;
  /** This person's stored layout, read on the server so the sidebar arrives
   *  already in their order rather than rearranging itself after paint. */
  saved: unknown;
  /** When set, only these catalogue hrefs are shown. `null` is the full menu. */
  allowedHrefs?: string[] | null;
}) {
  const pathname = usePathname();
  const allowed = React.useMemo(
    () => (allowedHrefs ? new Set(allowedHrefs) : null),
    [allowedHrefs],
  );
  const [nav, setNav] = React.useState<ResolvedNav>(() => resolveNav(saved, allowed));
  const [dragging, setDragging] = React.useState<NavItem | null>(null);

  const favourites = React.useMemo(
    () => new Set(nav.favourites.map((i) => i.href)),
    [nav.favourites],
  );

  /* Saves are debounced: dragging an item across four groups is one intent,
     not four writes. */
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const persist = React.useCallback((next: ResolvedNav) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void saveNavLayout(toLayout(next));
    }, 600);
  }, []);

  React.useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const apply = React.useCallback(
    (next: ResolvedNav) => {
      setNav(next);
      persist(next);
    },
    [persist],
  );

  function toggleFavourite(href: string) {
    const has = nav.favourites.some((i) => i.href === href);
    const item = [...nav.groups.flatMap((g) => g.items), ...nav.favourites]
      .find((i) => i.href === href);
    if (!item) return;
    apply({
      ...nav,
      favourites: has
        ? nav.favourites.filter((i) => i.href !== href)
        : [...nav.favourites, item],
    });
  }

  function toggleGroup(key: NavGroupKey) {
    apply({
      ...nav,
      groups: nav.groups.map((g) => (g.key === key ? { ...g, open: !g.open } : g)),
    });
  }

  /* A pointer has to travel 6px before a drag starts, so a plain click still
     navigates. Without this the sidebar would stop working as a sidebar. */
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  /** Which list an id belongs to: a group key, "favourites", or null. */
  function containerOf(id: string): string | null {
    if (id.startsWith("group:")) return "groups";
    if (nav.favourites.some((i) => i.href === id)) return "favourites";
    const g = nav.groups.find((x) => x.items.some((i) => i.href === id));
    return g ? g.key : null;
  }

  /** The group a dropped-on id belongs to: a heading, a list, or a row. */
  function groupOwning(id: string): string | null {
    if (id.startsWith("group:")) return id.slice(6);
    if (id.startsWith("list:")) {
      const key = id.slice(5);
      return key === "favourites" ? null : key;
    }
    const c = containerOf(id);
    return c === "favourites" || c === "groups" ? null : c;
  }

  function onDragStart(e: DragStartEvent) {
    const id = String(e.active.id);
    if (id.startsWith("group:")) return;
    const item = [...nav.groups.flatMap((g) => g.items), ...nav.favourites]
      .find((i) => i.href === id);
    setDragging(item ?? null);
  }

  /** Cross-group moves happen while hovering, not on drop, so the list the
   *  item is heading for opens up under the cursor. */
  function onDragOver(e: DragOverEvent) {
    const { active, over } = e;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId.startsWith("group:")) return;

    const from = containerOf(activeId);
    const to = overId.startsWith("list:")
      ? overId.slice(5)
      : containerOf(overId);
    if (!from || !to || from === to || from === "groups" || to === "groups") return;

    const item = [...nav.groups.flatMap((g) => g.items), ...nav.favourites]
      .find((i) => i.href === activeId);
    if (!item) return;

    const remove = <T extends { items: NavItem[] }>(list: T): T => ({
      ...list,
      items: list.items.filter((i) => i.href !== activeId),
    });

    let favourites = nav.favourites.filter((i) => i.href !== activeId);
    let groups = nav.groups.map((g) => (g.key === from ? remove(g) : g));

    if (to === "favourites") {
      favourites = [...favourites, item];
    } else {
      groups = groups.map((g) =>
        g.key === to ? { ...g, items: [...g.items, item] } : g,
      );
    }
    setNav({ favourites, groups });
  }

  function onDragEnd(e: DragEndEvent) {
    setDragging(null);
    const { active, over } = e;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    // Reordering the headings themselves. Collision detection hands back the
    // nearest droppable, which for a tall group is almost always one of its
    // rows rather than its heading — so resolve whatever was hit back to the
    // group that owns it.
    if (activeId.startsWith("group:")) {
      const target = groupOwning(overId);
      if (!target) return;
      const from = nav.groups.findIndex((g) => `group:${g.key}` === activeId);
      const to = nav.groups.findIndex((g) => g.key === target);
      if (from < 0 || to < 0 || from === to) return;
      apply({ ...nav, groups: arrayMove(nav.groups, from, to) });
      return;
    }

    const container = containerOf(activeId);
    if (!container || container === "groups") return;

    if (container === "favourites") {
      const from = nav.favourites.findIndex((i) => i.href === activeId);
      const to = nav.favourites.findIndex((i) => i.href === overId);
      apply({
        ...nav,
        favourites: to < 0 ? nav.favourites : arrayMove(nav.favourites, from, to),
      });
      return;
    }

    const group = nav.groups.find((g) => g.key === container)!;
    const from = group.items.findIndex((i) => i.href === activeId);
    const to = group.items.findIndex((i) => i.href === overId);
    apply({
      ...nav,
      groups: nav.groups.map((g) =>
        g.key === container
          ? { ...g, items: to < 0 ? g.items : arrayMove(g.items, from, to) }
          : g,
      ),
    });
  }

  async function reset() {
    await resetNavLayout();
    setNav(resolveNav(null, allowed));
  }

  const ctx: Ctx = { counts, pathname, favourites, toggleFavourite };

  return (
    <NavCtx.Provider value={ctx}>
      <nav className="flex flex-col gap-3 px-3 py-4 font-nav" aria-label="Sections">
        {/* Always here, always first, never dragged. */}
        <ul className="flex flex-col gap-0.5">
          {PINNED.filter((item) => !allowed || allowed.has(item.href)).map((item) => (
            <li key={item.href}>
              <Row item={item} />
            </li>
          ))}
        </ul>

        <DndContext
          /* dnd-kit numbers its accessibility ids from a module counter, which
             the server and the client disagree about — the sidebar hydrated
             with a mismatched aria-describedby on every row. A fixed id opts
             out of the counter entirely; the hidden description element it
             points at uses the same value. */
          id="waybill-nav"
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis]}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
          onDragCancel={() => setDragging(null)}
        >
          <Favourites items={nav.favourites} />

          <SortableContext
            items={nav.groups.map((g) => `group:${g.key}`)}
            strategy={verticalListSortingStrategy}
          >
            <div className="flex flex-col gap-1">
              {nav.groups.map((g) => (
                <Group key={g.key} group={g} onToggle={() => toggleGroup(g.key)} />
              ))}
            </div>
          </SortableContext>

          <DragOverlay dropAnimation={null}>
            {dragging ? <RowGhost item={dragging} /> : null}
          </DragOverlay>
        </DndContext>

        <button
          onClick={reset}
          className="mx-1 mt-1 flex items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[0.74rem] text-nav-muted transition-colors hover:bg-nav-hover hover:text-nav-text"
        >
          <RotateCcw className="size-3" />
          Reset menu to default
        </button>
      </nav>
    </NavCtx.Provider>
  );
}

/* ------------------------------- favourites ------------------------------- */

function Favourites({ items }: { items: NavItem[] }) {
  const { setNodeRef, isOver } = useDroppableList("favourites");

  return (
    <div>
      <p className="flex items-center gap-1.5 px-2 pb-2 pt-1 text-[0.7rem] font-semibold uppercase tracking-[0.13em] text-nav-heading">
        <Star className="size-3" />
        Favourites
      </p>
      <SortableContext
        items={items.map((i) => i.href)}
        strategy={verticalListSortingStrategy}
      >
        <ul
          ref={setNodeRef}
          className={cn(
            "flex min-h-9 flex-col gap-0.5 rounded-md transition-colors",
            isOver && "bg-brand-500/15",
          )}
        >
          {items.length ? (
            items.map((item) => (
              <li key={item.href}>
                <SortableRow item={item} />
              </li>
            ))
          ) : (
            <li className="px-3 py-1.5 text-[0.74rem] leading-snug text-nav-muted">
              Star a page, or drag one here, to keep it at the top.
            </li>
          )}
        </ul>
      </SortableContext>
    </div>
  );
}

/* --------------------------------- groups --------------------------------- */

function Group({
  group,
  onToggle,
}: {
  group: ResolvedNav["groups"][number];
  onToggle: () => void;
}) {
  const {
    setNodeRef, attributes, listeners, transform, transition, isDragging,
  } = useSortable({ id: `group:${group.key}` });
  const { setNodeRef: setListRef, isOver } = useDroppableList(group.key);

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
      }}
      className={cn("rounded-md", isDragging && "z-10 opacity-90")}
    >
      {/* No separate grip: the 6px activation threshold already tells a click
          from a drag, so the heading is both the collapse toggle and the
          handle — which is also what keeps a long heading on one line. */}
      <div className="group/head">
        <button
          onClick={onToggle}
          aria-expanded={group.open}
          {...attributes}
          {...listeners}
          className="flex w-full touch-none items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:text-nav-text active:cursor-grabbing"
        >
          <span className="text-[0.7rem] font-semibold uppercase tracking-[0.13em] text-nav-heading">
            {group.label}
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-nav-muted transition-transform",
              !group.open && "-rotate-90",
            )}
          />
        </button>
      </div>

      <SortableContext
        items={group.items.map((i) => i.href)}
        strategy={verticalListSortingStrategy}
      >
        <ul
          ref={setListRef}
          className={cn(
            "flex flex-col gap-0.5 rounded-md transition-colors",
            group.open ? "mb-1" : "hidden",
            isOver && "bg-brand-500/15",
            !group.items.length && "min-h-8",
          )}
        >
          {group.items.map((item) => (
            <li key={item.href}>
              <SortableRow item={item} />
            </li>
          ))}
        </ul>
      </SortableContext>
    </div>
  );
}

/** A list that accepts a drop even when it is empty, which a SortableContext
 *  with no items cannot do on its own. */
function useDroppableList(key: string) {
  return useDroppable({ id: `list:${key}` });
}

/* ---------------------------------- row ----------------------------------- */

/** The draggable variant. Split out because `useSortable` must not be called
 *  for the pinned rows — they sit outside the DndContext entirely, and a DnD
 *  hook with no provider above it is a bug waiting for a version bump. */
function SortableRow({ item }: { item: NavItem }) {
  const {
    setNodeRef, attributes, listeners, transform, transition, isDragging,
  } = useSortable({ id: item.href });

  return (
    <RowShell
      item={item}
      nodeRef={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      dragging={isDragging}
      handle={{ ...attributes, ...listeners }}
    />
  );
}

function Row({ item }: { item: NavItem }) {
  return <RowShell item={item} />;
}

/** The overlay that follows the cursor. Deliberately not a link and not
 *  animated — it is a picture of the row being carried. */
function RowGhost({ item }: { item: NavItem }) {
  const { counts, pathname } = useNav();
  return (
    <div
      className={cn(
        rowClass(item, isActive(item.href, pathname)),
        "w-52 bg-nav-active shadow-xl",
      )}
    >
      <RowContent item={item} active={false} count={counts[item.href]} />
    </div>
  );
}

function rowClass(item: NavItem, active: boolean) {
  return cn(
    "group relative flex items-center gap-3 rounded-lg py-2 pl-3 text-[0.9rem] font-medium transition-colors",
    item.pinned ? "pr-3" : "pr-9",
    active ? "text-white" : "text-nav-text hover:bg-nav-hover hover:text-white",
  );
}

function RowContent({
  item,
  active,
  count,
}: {
  item: NavItem;
  active: boolean;
  count?: number;
}) {
  const Icon = ICONS[item.icon] ?? LayoutDashboard;
  return (
    <>
      {active ? (
        <motion.span
          layoutId="nav-active"
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className="absolute inset-0 rounded-lg bg-nav-active"
        />
      ) : null}
      <Icon
        className={cn(
          "relative size-[1.15rem] shrink-0 transition-colors",
          active ? "text-white" : "text-nav-icon group-hover:text-nav-text",
        )}
        strokeWidth={1.9}
      />
      <span className="relative flex-1 truncate">{item.label}</span>
      {count ? (
        <span
          className={cn(
            "relative rounded-full px-1.5 py-px text-[0.68rem] font-semibold tnum",
            active ? "bg-white/20 text-white" : "bg-crit-500/20 text-crit-300",
          )}
        >
          {count}
        </span>
      ) : null}
    </>
  );
}

function RowShell({
  item,
  nodeRef,
  style,
  dragging,
  handle,
}: {
  item: NavItem;
  nodeRef?: (node: HTMLElement | null) => void;
  style?: React.CSSProperties;
  dragging?: boolean;
  handle?: Record<string, unknown>;
}) {
  const { counts, pathname, favourites, toggleFavourite } = useNav();
  const active = isActive(item.href, pathname);
  const starred = favourites.has(item.href);

  return (
    <div
      ref={nodeRef}
      style={style}
      className={cn("relative", dragging && "opacity-40")}
    >
      <Link
        href={item.href}
        className={cn(rowClass(item, active), handle && "touch-none")}
        {...handle}
      >
        <RowContent item={item} active={active} count={counts[item.href]} />
      </Link>

      {/* Outside the link on purpose: a star inside an anchor would navigate. */}
      {!item.pinned ? (
        <button
          onClick={() => toggleFavourite(item.href)}
          aria-pressed={starred}
          aria-label={starred ? `Unstar ${item.label}` : `Star ${item.label}`}
          className={cn(
            "absolute right-1.5 top-1/2 z-10 grid size-6 -translate-y-1/2 place-items-center rounded transition-opacity",
            starred
              ? "text-brand-300 opacity-100 hover:text-brand-200"
              : "text-nav-muted opacity-0 hover:text-nav-text focus-visible:opacity-100 group-hover:opacity-100",
          )}
        >
          <Star className={cn("size-3.5", starred && "fill-current")} />
        </button>
      ) : null}
    </div>
  );
}
