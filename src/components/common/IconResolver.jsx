import {
  Activity,
  BarChart3,
  BookMarked,
  BookOpen,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  ClipboardList,
  FileCheck,
  FileCheck2,
  FilePlus,
  FileText,
  Globe,
  Handshake,
  Home,
  LayoutDashboard,
  QrCode,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  Users,
} from 'lucide-react';

const ICON_MAP = {
  'layout-dashboard': LayoutDashboard,
  users: Users,
  'book-marked': BookMarked,
  'file-check-2': FileCheck2,
  'calendar-check': CalendarCheck,
  'file-text': FileText,
  activity: Activity,
  'bar-chart-3': BarChart3,
  'clipboard-check': ClipboardCheck,
  'qr-code': QrCode,
  'clipboard-list': ClipboardList,
  'file-check': FileCheck,
  sparkles: Sparkles,
  'book-open': BookOpen,
  handshake: Handshake,
  'building-2': Building2,
  'file-plus': FilePlus,
  globe: Globe,
  home: Home,
  settings: Settings,
  'shield-check': ShieldCheck,
  user: User,
};

export default function IconResolver({ name, className = 'w-4 h-4' }) {
  const IconComponent = ICON_MAP[name] || LayoutDashboard;
  return <IconComponent className={className} />;
}
