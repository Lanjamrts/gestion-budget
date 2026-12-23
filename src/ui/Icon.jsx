/** Single consistent icon set (lucide, stroke 1.5). No emoji icons anywhere. */
import {
  ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, ShoppingBasket,
  BriefcaseBusiness, Calculator, CarFront, Check, ChevronDown, ChevronLeft,
  ChevronRight, Circle, CirclePlus, Copy, CreditCard, Download, Ellipsis,
  FileDown, FileUp, Filter, Gift, Gamepad2, GraduationCap, HeartPulse,
  House, Info, Keyboard, Languages, Laptop, LayoutDashboard, Menu, Minus, Monitor,
  Moon, Package, Pencil, Plus, ReceiptText, Repeat2, RotateCcw, Search,
  Settings2, ShoppingBag, Sparkles, Sun, Target, Trash2, TrendingUp, TriangleAlert,
  Upload, Wallet, X,
} from "lucide-react"

export const ICONS = {
  arrowDown: ArrowDownRight, arrowLeft: ArrowLeft, arrowRight: ArrowRight,
  arrowUp: ArrowUpRight, bag: ShoppingBag, basket: ShoppingBasket, briefcase: BriefcaseBusiness,
  calculator: Calculator, calendar: CalendarDays, car: CarFront, check: Check, chevronDown: ChevronDown,
  chevronLeft: ChevronLeft, chevronRight: ChevronRight, circle: Circle,
  circlePlus: CirclePlus, "circle-plus": CirclePlus, copy: Copy, creditCard: CreditCard,
  download: Download, dots: Ellipsis, fileDown: FileDown, fileUp: FileUp, filter: Filter,
  gift: Gift, gamepad: Gamepad2, graduation: GraduationCap, heart: HeartPulse, home: House,
  info: Info, keyboard: Keyboard, languages: Languages, laptop: Laptop, dashboard: LayoutDashboard,
  menu: Menu, minus: Minus, monitor: Monitor, moon: Moon, package: Package, pencil: Pencil,
  plus: Plus, receipt: ReceiptText, repeat: Repeat2, restore: RotateCcw, search: Search,
  settings: Settings2, sparkles: Sparkles, sun: Sun, target: Target, trash: Trash2,
  trending: TrendingUp, triangleAlert: TriangleAlert, upload: Upload, wallet: Wallet, x: X,
}

export const ICON_NAMES = Object.keys(ICONS)

/**
 * @param {{name: string, size?: number, className?: string}} props
 */
export function Icon({ name, size = 18, className }) {
  const normalized = typeof name === "string" ? name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()) : ""
  const Component = ICONS[name] || ICONS[normalized] || ICONS.circle
  return <Component size={size} strokeWidth={1.5} className={className} aria-hidden="true" />
}

export default Icon
