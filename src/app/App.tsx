import { useState, useMemo } from "react";
import {
  Package, ShoppingCart, LayoutDashboard, Users, FileText,
  LogOut, Bell, Search, Plus, Edit2, Trash2, X, CheckCircle,
  Truck, AlertTriangle, BarChart2, Building2, Mail, Phone,
  MapPin, Save, TrendingUp, Box, Menu, ChevronRight,
  ShoppingBag, Filter, Eye, UserCheck, UserX, ArrowRight,
  Star, Upload, Shield, Scale, Receipt, Folder, FolderPlus,
  Image as ImageIcon, DollarSign, XCircle, ClipboardList,
  Home, Layers, CreditCard, Landmark, CalendarClock,
} from "lucide-react";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "./components/ui/select";

// ─── TYPES ───────────────────────────────────────────────────────────────────

type Role = "supplier" | "contractor" | "admin";
type OrderStatus = "Pending" | "Processing" | "Shipped" | "Delivered" | "Cancelled";
type StockStatus = "In stock" | "Low" | "Out of stock";
type UserStatus = "Active" | "Suspended";
type ProjectStatus = "Active" | "On Hold" | "Completed";
type SSMStatus = "Not Submitted" | "Pending" | "Verified" | "Rejected";
type PaymentStatus = "Unpaid" | "Pending verification" | "Paid";
type PaymentMethod = "Online Banking" | "Bank Transfer" | "Credit Terms (30 days)";

interface User {
  id: string; email: string; password: string;
  name: string; company: string; role: Role; status: UserStatus;
  phone?: string; address?: string; category?: string;
  ssmStatus?: SSMStatus; ssmRegNo?: string; ssmUploadDate?: string;
}

interface Material {
  id: string; name: string; category: string; qty: number;
  unit: string; price: number; status: StockStatus; supplier: string;
  supplierId?: string;
  image?: string; district?: string; description?: string;
  grade?: string; weight?: string; minStock?: number;
}

interface OrderItem {
  name: string; qty: number; unit: string; price: number;
  materialId?: string; supplierId?: string;
}

interface Order {
  id: string; contractor: string; contractorId: string;
  items: OrderItem[]; total: number; status: OrderStatus; date: string;
  supplierId?: string; supplierName?: string; procurementId?: string;
  projectId?: string; projectName?: string;
  rated?: boolean; invoiceNo?: string; purchaseOrderNo?: string;
  paymentStatus?: PaymentStatus; paymentMethod?: PaymentMethod;
  dueDate?: string; deliveryAddress?: string;
}

interface CartItem { material: Material; qty: number; }

interface Project {
  id: string; name: string; location: string; district: string;
  status: ProjectStatus; budget: number; spent: number;
  ordersCount: number; contractorId: string;
}

// ─── SEED DATA ────────────────────────────────────────────────────────────────

const INITIAL_USERS: User[] = [
  { id: "u1", email: "supplier@supplykita.com", password: "demo123", name: "Ahmad Razali", company: "Borneo Building Supplies", role: "supplier", status: "Active", phone: "+6088-234 567", address: "Lot 12, Jalan Industri, Kota Kinabalu, Sabah", category: "General Building Materials", ssmStatus: "Verified", ssmRegNo: "198901012345" },
  { id: "u2", email: "contractor@supplykita.com", password: "demo123", name: "Lim Wei Jian", company: "Maju Bina Construction", role: "contractor", status: "Active", phone: "+6088-345 678", address: "No. 5, Jalan Tun Fuad, Kota Kinabalu, Sabah" },
  { id: "u3", email: "admin@supplykita.com", password: "demo123", name: "Nurul Huda", company: "SupplyKita Sdn Bhd", role: "admin", status: "Active", phone: "+6088-111 222" },
  { id: "u4", email: "supplier2@supplykita.com", password: "demo123", name: "Rozita Hassan", company: "Sabah Cement Trading", role: "supplier", status: "Active", phone: "+6088-456 789", address: "Jalan Tuaran, Kota Belud, Sabah", ssmStatus: "Pending", ssmRegNo: "200501234567", ssmUploadDate: "2024-01-10" },
  { id: "u5", email: "supplier3@supplykita.com", password: "demo123", name: "David Koh", company: "KK Hardware & Materials", role: "supplier", status: "Active", phone: "+6088-567 890", address: "Mile 4, Jalan Penampang, KK", ssmStatus: "Pending", ssmRegNo: "199802345678", ssmUploadDate: "2024-01-12" },
  { id: "u6", email: "supplier4@supplykita.com", password: "demo123", name: "Hamdan Yunus", company: "Sandakan Steel Sdn Bhd", role: "supplier", status: "Suspended", phone: "+6089-234 567", address: "Sandakan Industrial Estate", ssmStatus: "Rejected", ssmRegNo: "200103456789" },
  { id: "u7", email: "supplier5@supplykita.com", password: "demo123", name: "Sylvia Tan", company: "Premier Timber Supply", role: "supplier", status: "Active", phone: "+6087-334 455", address: "Labuan Industrial Park", ssmStatus: "Verified", ssmRegNo: "199704567890" },
  { id: "u8", email: "contractor2@supplykita.com", password: "demo123", name: "Jeffry Wills", company: "Sinar Jaya Builders", role: "contractor", status: "Active", phone: "+6088-678 901" },
  { id: "u9", email: "contractor3@supplykita.com", password: "demo123", name: "Azizah Malik", company: "Hill Top Renovation", role: "contractor", status: "Active", phone: "+6088-789 012" },
  { id: "u10", email: "contractor4@supplykita.com", password: "demo123", name: "Robert Chong", company: "Delta Engineering Works", role: "contractor", status: "Active", phone: "+6089-345 678" },
];

const INITIAL_MATERIALS: Material[] = [
  { id: "m1", name: "Portland Cement 50kg", category: "Cement", qty: 320, unit: "bag", price: 19.50, status: "In stock", supplier: "Borneo Building Supplies", district: "Kota Kinabalu", image: "https://images.unsplash.com/photo-1584184200374-73d7f6c6a175?w=400&h=220&fit=crop&auto=format", description: "OPC Grade 52.5N, SIRIM certified", grade: "OPC 52.5N", weight: "50kg/bag", minStock: 50 },
  { id: "m2", name: "Steel Rebar 12mm", category: "Steel", qty: 45, unit: "length", price: 28.00, status: "Low", supplier: "Sandakan Steel Sdn Bhd", district: "Sandakan", image: "https://images.unsplash.com/photo-1530863506128-dc9eb5c3e0fc?w=400&h=220&fit=crop&auto=format", description: "High-tensile deformed bar, Grade 460B, 12m length", grade: "Grade 460B", weight: "~9kg/length", minStock: 100 },
  { id: "m3", name: "Red Clay Bricks", category: "Bricks", qty: 12000, unit: "pcs", price: 0.55, status: "In stock", supplier: "Borneo Building Supplies", district: "Kota Kinabalu", image: "https://images.unsplash.com/photo-1520758594221-872948699332?w=400&h=220&fit=crop&auto=format", description: "Standard clay bricks 215x102x65mm", grade: "Class B", weight: "~2.7kg/pc", minStock: 2000 },
  { id: "m4", name: "River Sand", category: "Aggregate", qty: 0, unit: "tonne", price: 65.00, status: "Out of stock", supplier: "KK Hardware & Materials", district: "Tuaran", image: "https://images.unsplash.com/photo-1504639725590-34d0984388bd?w=400&h=220&fit=crop&auto=format", description: "Washed river sand, suitable for concrete and plastering", grade: "Zone II", weight: "~1.6 t/m3", minStock: 10 },
  { id: "m5", name: "Marine Plywood 18mm", category: "Wood", qty: 140, unit: "sheet", price: 89.00, status: "In stock", supplier: "Premier Timber Supply", district: "Labuan", image: "https://images.unsplash.com/photo-1700973408133-b45276ec8feb?w=400&h=220&fit=crop&auto=format", description: "Grade A/B marine plywood 2440x1220x18mm", grade: "BS 1088 A/B", weight: "~28kg/sheet", minStock: 30 },
  { id: "m6", name: "Weather Shield Paint 20L", category: "Paint", qty: 60, unit: "pail", price: 245.00, status: "In stock", supplier: "KK Hardware & Materials", district: "Kota Kinabalu", image: "https://images.unsplash.com/photo-1528396518501-b53b655eb9b3?w=400&h=220&fit=crop&auto=format", description: "Exterior weatherproof emulsion, 7-year durability", grade: "Premium Grade", weight: "25kg/pail", minStock: 10 },
  { id: "m7", name: "PVC Pipe 4 inch", category: "Plumbing", qty: 28, unit: "length", price: 32.50, status: "Low", supplier: "Borneo Building Supplies", district: "Kota Kinabalu", image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=220&fit=crop&auto=format", description: "uPVC pressure pipe Class D, 3m length for drainage", grade: "Class D", weight: "~3.2kg/length", minStock: 50 },
  { id: "m8", name: "Zinc Roofing Sheet", category: "Roofing", qty: 210, unit: "sheet", price: 42.00, status: "In stock", supplier: "Sabah Cement Trading", district: "Sandakan", image: "https://images.unsplash.com/photo-1602064828974-fcac67d33f4e?w=400&h=220&fit=crop&auto=format", description: "Galvanized corrugated zinc sheet 0.4mm, 6ft", grade: "0.4mm Galv.", weight: "~3.8kg/sheet", minStock: 50 },
  { id: "m9", name: "Gypsum Board 9mm", category: "Boards", qty: 95, unit: "sheet", price: 21.00, status: "In stock", supplier: "Borneo Building Supplies", district: "Kota Kinabalu", image: "https://images.unsplash.com/photo-1560780552-ba54683cb263?w=400&h=220&fit=crop&auto=format", description: "Plasterboard 9mm 2400x1200mm, fire-resistant Type F", grade: "Type F", weight: "~17kg/sheet", minStock: 20 },
  { id: "m10", name: "Binding Wire", category: "Steel", qty: 500, unit: "kg", price: 7.80, status: "In stock", supplier: "Sandakan Steel Sdn Bhd", district: "Sandakan", image: "https://images.unsplash.com/photo-1610551675799-50d4d0fe0252?w=400&h=220&fit=crop&auto=format", description: "Annealed iron binding wire 1.6mm, coil 25kg", grade: "1.6mm", weight: "25kg/coil", minStock: 100 },
];

const INITIAL_ORDERS: Order[] = [
  { id: "ORD-1042", procurementId: "PR-1042", supplierId: "u1", supplierName: "Borneo Building Supplies", contractor: "Maju Bina Construction", contractorId: "u2", items: [{ materialId: "m1", supplierId: "u1", name: "Portland Cement 50kg", qty: 100, unit: "bag", price: 19.50 }, { materialId: "m3", supplierId: "u1", name: "Red Clay Bricks", qty: 200, unit: "pcs", price: 0.55 }], total: 2060.00, status: "Pending", date: "2024-01-15", projectId: "p1", projectName: "Taman Sri Perdana Phase 2", invoiceNo: "INV-2024-1042", purchaseOrderNo: "PO-MBC-240115", paymentStatus: "Pending verification", paymentMethod: "Bank Transfer", dueDate: "2024-01-22", deliveryAddress: "Taman Sri Perdana Site Office, Jalan Tuaran, Sabah" },
  { id: "ORD-1041", procurementId: "PR-1041", supplierId: "u6", supplierName: "Sandakan Steel Sdn Bhd", contractor: "Sinar Jaya Builders", contractorId: "u8", items: [{ materialId: "m2", supplierId: "u6", name: "Steel Rebar 12mm", qty: 50, unit: "length", price: 28.00 }, { materialId: "m10", supplierId: "u6", name: "Binding Wire", qty: 10, unit: "kg", price: 7.80 }], total: 1478.00, status: "Processing", date: "2024-01-14", invoiceNo: "INV-2024-1041", purchaseOrderNo: "PO-SJB-0114", paymentStatus: "Paid", paymentMethod: "Online Banking", dueDate: "2024-01-14" },
  { id: "ORD-1039-1", procurementId: "PR-1039", supplierId: "u7", supplierName: "Premier Timber Supply", contractor: "Hill Top Renovation", contractorId: "u9", items: [{ materialId: "m5", supplierId: "u7", name: "Marine Plywood 18mm", qty: 30, unit: "sheet", price: 89.00 }], total: 2670.00, status: "Shipped", date: "2024-01-12", invoiceNo: "INV-2024-1039-1", purchaseOrderNo: "PO-HTR-1039-1", paymentStatus: "Unpaid", paymentMethod: "Credit Terms (30 days)", dueDate: "2024-02-11" },
  { id: "ORD-1039-2", procurementId: "PR-1039", supplierId: "u5", supplierName: "KK Hardware & Materials", contractor: "Hill Top Renovation", contractorId: "u9", items: [{ materialId: "m6", supplierId: "u5", name: "Weather Shield Paint 20L", qty: 5, unit: "pail", price: 245.00 }], total: 1225.00, status: "Shipped", date: "2024-01-12", invoiceNo: "INV-2024-1039-2", purchaseOrderNo: "PO-HTR-1039-2", paymentStatus: "Unpaid", paymentMethod: "Credit Terms (30 days)", dueDate: "2024-02-11" },
  { id: "ORD-1036", procurementId: "PR-1036", supplierId: "u4", supplierName: "Sabah Cement Trading", contractor: "Delta Engineering Works", contractorId: "u10", items: [{ materialId: "m8", supplierId: "u4", name: "Zinc Roofing Sheet", qty: 80, unit: "sheet", price: 42.00 }], total: 3360.00, status: "Delivered", date: "2024-01-10", rated: true, invoiceNo: "INV-2024-1036", purchaseOrderNo: "PO-DEW-1036", paymentStatus: "Paid", paymentMethod: "Online Banking", dueDate: "2024-01-10" },
  { id: "ORD-1033", procurementId: "PR-1033", supplierId: "u1", supplierName: "Borneo Building Supplies", contractor: "Maju Bina Construction", contractorId: "u2", items: [{ materialId: "m9", supplierId: "u1", name: "Gypsum Board 9mm", qty: 60, unit: "sheet", price: 21.00 }], total: 1260.00, status: "Delivered", date: "2024-01-08", projectId: "p2", projectName: "KK City Hospital Renovation", invoiceNo: "INV-2024-1033", purchaseOrderNo: "PO-MBC-240108", paymentStatus: "Paid", paymentMethod: "Online Banking", dueDate: "2024-01-08", deliveryAddress: "KK City Hospital, Jalan Damai, Kota Kinabalu" },
];

const INITIAL_PROJECTS: Project[] = [
  { id: "p1", name: "Taman Sri Perdana Housing Phase 2", location: "Jalan Tuaran, Km 16", district: "Tuaran", status: "Active", budget: 850000, spent: 312400, ordersCount: 3, contractorId: "u2" },
  { id: "p2", name: "KK City Hospital Renovation", location: "Jalan Damai, Kota Kinabalu", district: "Kota Kinabalu", status: "Active", budget: 1200000, spent: 487600, ordersCount: 5, contractorId: "u2" },
  { id: "p3", name: "Mile 8 Commercial Block", location: "Mile 8, Jalan Tuaran", district: "Kota Kinabalu", status: "On Hold", budget: 650000, spent: 89200, ordersCount: 1, contractorId: "u2" },
];

// ─── HELPERS ─────────────────────────────────────────────────────────────────

const fmt = (n: number) => "RM " + n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function getStockStatus(qty: number, minStock = 0): StockStatus {
  if (qty <= 0) return "Out of stock";
  if (qty <= minStock) return "Low";
  return "In stock";
}

function getSupplierOrderView(orders: Order[], materials: Material[], supplier: User) {
  const ownedMaterials = materials.filter(material =>
    material.supplierId === supplier.id || (!material.supplierId && material.supplier === supplier.company)
  );
  const ownedIds = new Set(ownedMaterials.map(material => material.id));
  const ownedNames = new Set(ownedMaterials.map(material => material.name));
  const ownsItem = (item: OrderItem) =>
    item.supplierId === supplier.id ||
    (!item.supplierId && ((item.materialId && ownedIds.has(item.materialId)) || ownedNames.has(item.name)));

  return orders
    .filter(order => order.supplierId === supplier.id || (!order.supplierId && order.items.some(ownsItem)))
    .map(order => {
      const items = order.supplierId === supplier.id ? order.items : order.items.filter(ownsItem);
      return { ...order, items, total: items.reduce((sum, item) => sum + item.qty * item.price, 0) };
    });
}

function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const cfg: Record<OrderStatus, string> = {
    Pending: "bg-orange-100 text-orange-700 border border-orange-200",
    Processing: "bg-blue-100 text-blue-700 border border-blue-200",
    Shipped: "bg-purple-100 text-purple-700 border border-purple-200",
    Delivered: "bg-green-100 text-green-700 border border-green-200",
    Cancelled: "bg-red-100 text-red-700 border border-red-200",
  };
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cfg[status]}`}>{status}</span>;
}

function StockBadge({ status }: { status: StockStatus }) {
  const cfg: Record<StockStatus, string> = { "In stock": "bg-green-100 text-green-700", "Low": "bg-amber-100 text-amber-700", "Out of stock": "bg-red-100 text-red-700" };
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cfg[status]}`}>{status}</span>;
}

function PaymentStatusBadge({ status = "Unpaid" }: { status?: PaymentStatus }) {
  const cfg: Record<PaymentStatus, string> = {
    Unpaid: "bg-red-100 text-red-700",
    "Pending verification": "bg-amber-100 text-amber-700",
    Paid: "bg-green-100 text-green-700",
  };
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cfg[status]}`}>{status}</span>;
}

function SSMBadge({ status }: { status?: SSMStatus }) {
  if (!status || status === "Not Submitted") return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-500">Not Submitted</span>;
  const cfg: Record<string, string> = { "Pending": "bg-amber-100 text-amber-700", "Verified": "bg-green-100 text-green-700", "Rejected": "bg-red-100 text-red-700" };
  return <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${cfg[status]}`}>{status === "Verified" && <CheckCircle size={11} />}{status === "Rejected" && <XCircle size={11} />}{status}</span>;
}

function DistrictBadge({ district }: { district: string }) {
  return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600"><MapPin size={10} />{district}</span>;
}

function KPICard({ label, value, icon, bg, sub, trend }: { label: string; value: string | number; icon: React.ReactNode; bg: string; sub?: string; trend?: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
          {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
          {trend && <p className="text-xs text-green-600 font-medium mt-1">↑ {trend}</p>}
        </div>
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${bg} flex-shrink-0`}>{icon}</div>
      </div>
    </div>
  );
}

// ─── RATING MODAL ─────────────────────────────────────────────────────────────

function RatingModal({ orderId, onClose, onSubmit }: { orderId: string; onClose: () => void; onSubmit: (rating: number, comment: string) => void }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
        <div className="p-6 text-center border-b border-gray-100">
          <div className="w-14 h-14 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <Star size={26} className="text-amber-500 fill-amber-400" />
          </div>
          <h3 className="text-lg font-bold text-gray-900">Rate Your Supplier</h3>
          <p className="text-sm text-gray-500 mt-1">Order #{orderId} has been delivered</p>
        </div>
        <div className="p-6 space-y-5">
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-3 text-center">How was the service?</p>
            <div className="flex justify-center gap-2">
              {[1,2,3,4,5].map(n => (
                <button key={n} onMouseEnter={() => setHover(n)} onMouseLeave={() => setHover(0)} onClick={() => setRating(n)}>
                  <Star size={32} className={`transition-colors ${n <= (hover || rating) ? "text-amber-400 fill-amber-400" : "text-gray-200"}`} />
                </button>
              ))}
            </div>
            <p className="text-center text-xs text-gray-400 mt-2">{["", "Poor", "Fair", "Good", "Very Good", "Excellent"][hover || rating] || "Click to rate"}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Comment (optional)</label>
            <textarea value={comment} onChange={e => setComment(e.target.value)} rows={3} placeholder="Share your experience with this supplier..."
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none resize-none" />
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} className="flex-1 py-2.5 border border-gray-200 text-gray-700 text-sm font-medium rounded-xl hover:bg-gray-50 transition-colors">Skip</button>
            <button onClick={() => { if (rating > 0) onSubmit(rating, comment); }} disabled={rating === 0}
              className="flex-1 py-2.5 bg-[#2C3E50] text-white text-sm font-semibold rounded-xl hover:bg-[#243342] transition-colors disabled:opacity-40">
              Submit Rating
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── INVOICE MODAL ───────────────────────────────────────────────────────────

function InvoiceModal({ order, supplier, onClose }: { order: Order; supplier: User; onClose: () => void }) {
  const invoiceNo = order.invoiceNo || "INV-" + order.id;
  const doNo = "DO-" + order.id;
  const today = new Date().toLocaleDateString("en-MY", { day: "2-digit", month: "long", year: "numeric" });
  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2"><Receipt size={18} className="text-[#2C3E50]" /><span className="font-bold text-gray-900">Digital Invoice &amp; Delivery Order</span></div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>
        <div className="p-6 space-y-5">
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 bg-[#2C3E50] rounded-lg flex items-center justify-center"><Box size={14} className="text-white" /></div>
                <span className="font-bold text-[#2C3E50] text-lg">SupplyKita</span>
              </div>
              <p className="text-xs text-gray-500">B2B Material Procurement Platform</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold text-gray-900">{invoiceNo}</p>
              <p className="text-xs text-gray-500">DO: {doNo}</p>
              <p className="text-xs text-gray-500">Date: {order.date || today}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-xl text-sm">
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase mb-1.5">Supplier</p>
              <p className="font-semibold text-gray-900">{supplier.company}</p>
              <p className="text-gray-500 text-xs">{supplier.phone || ""}</p>
              <p className="text-gray-500 text-xs">SSM: {supplier.ssmRegNo || ""}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase mb-1.5">Bill To</p>
              <p className="font-semibold text-gray-900">{order.contractor}</p>
              <p className="text-gray-500 text-xs">Order: #{order.id}</p>
              {order.purchaseOrderNo && <p className="text-gray-500 text-xs">PO: {order.purchaseOrderNo}</p>}
              {order.projectName && <p className="text-gray-500 text-xs">Project: {order.projectName}</p>}
            </div>
          </div>
          <table className="w-full text-sm">
            <thead><tr className="border-b-2 border-gray-200">
              <th className="text-left text-xs font-bold text-gray-500 pb-2">ITEM</th>
              <th className="text-right text-xs font-bold text-gray-500 pb-2">QTY</th>
              <th className="text-right text-xs font-bold text-gray-500 pb-2">UNIT PRICE</th>
              <th className="text-right text-xs font-bold text-gray-500 pb-2">AMOUNT</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {order.items.map((item, i) => (
                <tr key={i}>
                  <td className="py-2 text-gray-800">{item.name}</td>
                  <td className="py-2 text-right text-gray-600">{item.qty} {item.unit}</td>
                  <td className="py-2 text-right text-gray-600">{fmt(item.price)}</td>
                  <td className="py-2 text-right font-medium text-gray-900">{fmt(item.qty * item.price)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="border-t-2 border-gray-200">
              <td colSpan={3} className="pt-3 text-right font-bold text-gray-900">TOTAL</td>
              <td className="pt-3 text-right font-bold text-[#2C3E50] text-lg">{fmt(order.total)}</td>
            </tr></tfoot>
          </table>
          <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-xl text-xs">
            <div>
              <p className="font-bold text-gray-500 uppercase mb-1">Payment</p>
              <p className="font-semibold text-gray-900">{order.paymentMethod || "Bank Transfer"}</p>
              {order.dueDate && <p className="text-gray-500 mt-0.5">Due {order.dueDate}</p>}
            </div>
            <div className="text-right">
              <p className="font-bold text-gray-500 uppercase mb-1">Status</p>
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800">
            <p className="font-semibold mb-1">Delivery Order Terms</p>
            <p>Goods are to be inspected upon delivery. Any discrepancies must be reported within 24 hours. This document serves as both Invoice and Delivery Order.</p>
          </div>
          <Button onClick={() => window.print()} className="w-full py-3 h-auto rounded-xl font-bold">
            <Receipt size={16} />Print / Download Invoice &amp; DO
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── LAYOUT ──────────────────────────────────────────────────────────────────

function Sidebar({ user, page, setPage, onLogout, cartCount, compareCount, open, setOpen }: {
  user: User; page: string; setPage: (p: string) => void; onLogout: () => void;
  cartCount: number; compareCount: number; open: boolean; setOpen: (v: boolean) => void;
}) {
  const supplierNav = [
    { id: "s-dashboard", label: "Dashboard", icon: <LayoutDashboard size={16} /> },
    { id: "s-inventory", label: "Inventory", icon: <Package size={16} /> },
    { id: "s-fulfillment", label: "Fulfillment Hub", icon: <Truck size={16} /> },
    { id: "s-invoices", label: "Invoices", icon: <Receipt size={16} /> },
    { id: "s-ssm", label: "SSM Verification", icon: <Shield size={16} /> },
    { id: "s-profile", label: "Profile", icon: <Building2 size={16} /> },
  ];
  const contractorNav = [
    { id: "c-dashboard", label: "Dashboard", icon: <Home size={16} /> },
    { id: "c-catalog", label: "Browse Catalog", icon: <Package size={16} /> },
    { id: "c-compare", label: "Compare Materials", icon: <Scale size={16} />, badge: compareCount > 0 ? compareCount : null },
    { id: "c-cart", label: "Cart", icon: <ShoppingCart size={16} />, badge: cartCount > 0 ? cartCount : null },
    { id: "c-orders", label: "My Orders", icon: <ClipboardList size={16} /> },
    { id: "c-invoices", label: "Invoices & Payments", icon: <Receipt size={16} /> },
  ];
  const adminNav = [
    { id: "a-dashboard", label: "Dashboard", icon: <LayoutDashboard size={16} /> },
    { id: "a-verification", label: "Verification Queue", icon: <Shield size={16} />, badge: INITIAL_USERS.filter(u => u.ssmStatus === "Pending").length },
    { id: "a-users", label: "User Management", icon: <Users size={16} /> },
    { id: "a-reports", label: "Reports", icon: <BarChart2 size={16} /> },
  ];
  const nav = user.role === "supplier" ? supplierNav : user.role === "contractor" ? contractorNav : adminNav;
  const roleLabel = user.role === "supplier" ? "Supplier" : user.role === "contractor" ? "Contractor" : "Administrator";
  const rolePill = user.role === "supplier" ? "text-yellow-400 bg-yellow-400/15" : user.role === "contractor" ? "text-orange-400 bg-orange-400/15" : "text-purple-400 bg-purple-400/15";

  return (
    <>
      {open && <div className="fixed inset-0 bg-black/60 z-20 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed left-0 top-0 h-full w-64 bg-[#1a252f] text-white flex flex-col z-30 transition-transform duration-200 ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="flex items-center gap-3 px-5 py-5 border-b border-white/8">
          <div className="w-9 h-9 bg-[#F1C40F] rounded-xl flex items-center justify-center flex-shrink-0">
            <Box size={17} className="text-[#1a252f]" />
          </div>
          <div>
            <span className="text-[16px] font-extrabold tracking-tight">SupplyKita</span>
            <p className="text-[10px] text-white/40 leading-none mt-0.5">Industrial Supply Platform</p>
          </div>
          <button className="ml-auto lg:hidden text-white/40 hover:text-white" onClick={() => setOpen(false)}><X size={17} /></button>
        </div>
        <div className="px-4 py-4 border-b border-white/8">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#2C3E50] border border-white/15 flex items-center justify-center text-sm font-extrabold flex-shrink-0">{user.name.charAt(0)}</div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{user.name}</p>
              <p className="text-xs text-white/45 truncate">{user.company}</p>
            </div>
          </div>
          <span className={`inline-block mt-2 text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${rolePill}`}>{roleLabel}</span>
        </div>
        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
          <p className="text-[10px] text-white/30 font-bold uppercase tracking-widest px-3 py-1.5">Menu</p>
          {nav.map((item) => {
            const active = page === item.id;
            const badge = "badge" in item ? (item as any).badge : null;
            return (
              <button key={item.id} onClick={() => { setPage(item.id); setOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all group ${active ? "bg-[#F1C40F] text-[#1a252f]" : "text-white/55 hover:text-white hover:bg-white/6"}`}>
                <span className={active ? "text-[#1a252f]" : "text-white/40 group-hover:text-white"}>{item.icon}</span>
                {item.label}
                {badge ? <span className={`ml-auto text-[10px] rounded-full w-5 h-5 flex items-center justify-center font-bold ${active ? "bg-[#1a252f]/20 text-[#1a252f]" : "bg-[#F1C40F] text-[#1a252f]"}`}>{badge}</span> : null}
              </button>
            );
          })}
        </nav>
        <div className="px-3 pb-5 border-t border-white/8 pt-3">
          <button onClick={onLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-white/40 hover:text-white hover:bg-white/6 transition-all">
            <LogOut size={16} />Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}

function TopBar({ title, user, cartCount, setPage, onMenu }: { title: string; user: User; cartCount: number; setPage: (p: string) => void; onMenu: () => void }) {
  return (
    <header className="h-16 bg-white border-b border-gray-100 flex items-center px-5 gap-4 sticky top-0 z-10 shadow-sm">
      <button className="lg:hidden text-gray-500 hover:text-gray-700" onClick={onMenu}><Menu size={20} /></button>
      <h1 className="text-base font-bold text-[#2C3E50] hidden sm:block">{title}</h1>
      <div className="flex-1" />
      <div className="relative hidden md:flex items-center">
        <Search size={14} className="absolute left-3 text-gray-400" />
        <input placeholder="Search materials, orders..." className="pl-8 pr-3 py-1.5 text-sm bg-[#F4F7F6] border border-gray-200 rounded-lg w-52 focus:outline-none" />
      </div>
      <button className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg">
        <Bell size={19} />
        <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-[#E67E22] rounded-full" />
      </button>
      {user.role === "contractor" && (
        <button onClick={() => setPage("c-cart")} className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg">
          <ShoppingCart size={19} />
          {cartCount > 0 && <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#E67E22] text-white text-[10px] rounded-full flex items-center justify-center font-bold">{cartCount}</span>}
        </button>
      )}
      <div className="w-8 h-8 rounded-xl bg-[#2C3E50] flex items-center justify-center text-white text-sm font-bold">{user.name.charAt(0)}</div>
    </header>
  );
}

function Layout({ children, user, page, setPage, onLogout, cartCount, compareCount, title }: {
  children: React.ReactNode; user: User; page: string;
  setPage: (p: string) => void; onLogout: () => void;
  cartCount: number; compareCount: number; title: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-[#F4F7F6] flex">
      <Sidebar user={user} page={page} setPage={setPage} onLogout={onLogout} cartCount={cartCount} compareCount={compareCount} open={open} setOpen={setOpen} />
      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        <TopBar title={title} user={user} cartCount={cartCount} setPage={setPage} onMenu={() => setOpen(true)} />
        <main className="flex-1 p-5 lg:p-6">{children}</main>
      </div>
    </div>
  );
}

// ─── LOGIN / SIGNUP ──────────────────────────────────────────────────────────

function LoginPage({ onLogin, onSignup }: { onLogin: (e: string, p: string) => string | null; onSignup: () => void }) {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [error, setError] = useState("");
  function submit(e: React.FormEvent) { e.preventDefault(); const err = onLogin(email, pass); if (err) setError(err); }
  function quick(role: "supplier" | "contractor" | "admin") {
    const m = { supplier: "supplier@supplykita.com", contractor: "contractor@supplykita.com", admin: "admin@supplykita.com" };
    const e = m[role]; setEmail(e); setPass("demo123");
    const err = onLogin(e, "demo123"); if (err) setError(err);
  }
  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex flex-1 bg-[#1a252f] flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-5" style={{ backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 40px, rgba(255,255,255,0.5) 40px, rgba(255,255,255,0.5) 41px), repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(255,255,255,0.5) 40px, rgba(255,255,255,0.5) 41px)" }} />
        <div className="relative">
          <div className="flex items-center gap-3 mb-12">
            <div className="w-10 h-10 bg-[#F1C40F] rounded-xl flex items-center justify-center"><Box size={20} className="text-[#1a252f]" /></div>
            <span className="text-2xl font-extrabold text-white">SupplyKita</span>
          </div>
          <h2 className="text-4xl font-extrabold text-white leading-tight mb-4">The Digital Backbone of<br />East Malaysia Construction</h2>
          <p className="text-white/50 text-lg">Replace WhatsApp orders with a professional procurement pipeline. Verified suppliers, real-time tracking, digital invoicing.</p>
        </div>
        <div className="relative grid grid-cols-3 gap-4">
          {[["500+", "Verified Suppliers"], ["RM 12M+", "Transactions"], ["98%", "On-Time Delivery"]].map(([v, l]) => (
            <div key={l} className="bg-white/8 rounded-xl p-4 border border-white/10">
              <p className="text-2xl font-extrabold text-[#F1C40F]">{v}</p>
              <p className="text-xs text-white/50 mt-1">{l}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="w-full lg:w-[480px] bg-white flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-9 h-9 bg-[#F1C40F] rounded-xl flex items-center justify-center"><Box size={17} className="text-[#1a252f]" /></div>
            <span className="text-xl font-extrabold text-[#1a252f]">SupplyKita</span>
          </div>
          <h2 className="text-2xl font-extrabold text-[#1a252f] mb-1">Welcome back</h2>
          <p className="text-sm text-gray-500 mb-7">Sign in to your procurement account</p>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email address</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com"
                className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400/30 bg-[#F4F7F6]" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Password</label>
              <input type="password" value={pass} onChange={e => setPass(e.target.value)} placeholder="dotdotdotdotdotdotdotdot"
                className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400/30 bg-[#F4F7F6]" />
            </div>
            {error && <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100"><AlertTriangle size={14} />{error}</div>}
            <button type="submit" className="w-full bg-[#2C3E50] hover:bg-[#243342] text-white font-bold py-3 rounded-xl transition-colors text-sm shadow-md">Sign In</button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-4">{"Don't have an account? "}<button onClick={onSignup} className="text-[#2C3E50] font-bold hover:underline">Register now</button></p>
          <div className="mt-6 pt-6 border-t border-gray-100">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Demo Quick Login</p>
            <div className="bg-[#F4F7F6] rounded-xl p-3.5 mb-3 space-y-1.5 text-xs font-mono text-gray-500 border border-gray-100">
              <div className="flex justify-between gap-2"><span className="text-gray-400 font-sans flex-shrink-0">Supplier</span><span className="text-right">supplier@supplykita.com / demo123</span></div>
              <div className="flex justify-between gap-2"><span className="text-gray-400 font-sans flex-shrink-0">Contractor</span><span className="text-right">contractor@supplykita.com / demo123</span></div>
              <div className="flex justify-between gap-2"><span className="text-gray-400 font-sans flex-shrink-0">Admin</span><span className="text-right">admin@supplykita.com / demo123</span></div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => quick("supplier")} className="py-2 text-xs font-bold rounded-xl bg-[#2C3E50] text-white hover:bg-[#243342] transition-colors">Supplier</button>
              <button onClick={() => quick("contractor")} className="py-2 text-xs font-bold rounded-xl bg-[#E67E22] text-white hover:bg-[#ca6f1e] transition-colors">Contractor</button>
              <button onClick={() => quick("admin")} className="py-2 text-xs font-bold rounded-xl bg-[#8E44AD] text-white hover:bg-[#7d3c98] transition-colors">Admin</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SignupPage({ onBack, onRegister }: { onBack: () => void; onRegister: (u: Omit<User, "id" | "status">) => void }) {
  const [form, setForm] = useState({ name: "", company: "", email: "", password: "", role: "contractor" as Role });
  const upd = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  function submit(e: React.FormEvent) { e.preventDefault(); if (!form.name || !form.email || !form.password || !form.company) return; onRegister({ ...form }); }
  return (
    <div className="min-h-screen bg-[#1a252f] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-2 mb-6 justify-center">
          <div className="w-9 h-9 bg-[#F1C40F] rounded-xl flex items-center justify-center"><Box size={17} className="text-[#1a252f]" /></div>
          <span className="text-xl font-extrabold text-white">SupplyKita</span>
        </div>
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <button onClick={onBack} className="text-gray-400 hover:text-gray-600"><ChevronRight size={18} className="rotate-180" /></button>
            <h2 className="text-xl font-bold text-gray-900">Create Account</h2>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">I am a...</label>
              <div className="grid grid-cols-2 gap-2">
                {(["supplier", "contractor"] as const).map(r => (
                  <button key={r} type="button" onClick={() => upd("role", r)}
                    className={`py-2.5 text-sm font-bold rounded-xl border-2 transition-all capitalize ${form.role === r ? "border-[#F1C40F] bg-[#F1C40F]/10 text-[#1a252f]" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>
                    {r}
                  </button>
                ))}
              </div>
            </div>
            {[["name", "Full Name", "text"], ["company", "Company Name", "text"], ["email", "Email", "email"], ["password", "Password", "password"]].map(([k, lbl, t]) => (
              <div key={k}>
                <label className="block text-sm font-semibold text-gray-700 mb-1">{lbl}</label>
                <input type={t} value={(form as any)[k]} onChange={e => upd(k, e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none bg-[#F4F7F6]" />
              </div>
            ))}
            <button type="submit" className="w-full bg-[#2C3E50] hover:bg-[#243342] text-white font-bold py-3 rounded-xl transition-colors">Create Account</button>
          </form>
        </div>
      </div>
    </div>
  );
}

// ─── SUPPLIER: DASHBOARD ──────────────────────────────────────────────────────

function SupplierDashboard({ orders, materials, user, setPage }: { orders: Order[]; materials: Material[]; user: User; setPage: (p: string) => void }) {
  const supplierMaterials = materials.filter(material =>
    material.supplierId === user.id || (!material.supplierId && material.supplier === user.company)
  );
  const supplierOrders = getSupplierOrderView(orders, materials, user);
  const lowStock = supplierMaterials.filter(m => m.status === "Low" || m.status === "Out of stock");
  const catData = useMemo(() => {
    const map: Record<string, number> = {};
    supplierMaterials.forEach(m => { map[m.category] = (map[m.category] || 0) + m.qty; });
    return Object.entries(map).map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, 7);
  }, [supplierMaterials]);
  return (
    <div className="space-y-5">
      {lowStock.length > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-xl px-5 py-3.5 flex items-start gap-3">
          <AlertTriangle size={18} className="text-orange-500 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-bold text-orange-800">Low-Stock Alert — {lowStock.length} material{lowStock.length > 1 ? "s" : ""} need attention</p>
            <p className="text-xs text-orange-600 mt-0.5">{lowStock.map(m => m.name).join(", ")}</p>
          </div>
          <button onClick={() => setPage("s-inventory")} className="text-xs font-bold text-orange-600 hover:text-orange-800 flex-shrink-0">Manage Stock →</button>
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Total Materials" value={supplierMaterials.length} icon={<Package size={20} className="text-[#2C3E50]" />} bg="bg-slate-100" />
        <KPICard label="Low-Stock Alerts" value={lowStock.length} icon={<AlertTriangle size={20} className="text-orange-600" />} bg="bg-orange-50" sub="Requires restock" />
        <KPICard label="Pending Orders" value={supplierOrders.filter(o => o.status === "Pending").length} icon={<FileText size={20} className="text-[#E67E22]" />} bg="bg-orange-50" />
        <KPICard label="Monthly Revenue" value="RM 18,420" icon={<TrendingUp size={20} className="text-green-600" />} bg="bg-green-50" trend="12% vs last month" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 bg-white rounded-xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h3 className="font-bold text-gray-900">Recent Orders</h3>
            <button onClick={() => setPage("s-fulfillment")} className="text-xs text-[#2C3E50] font-bold hover:underline">View all →</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-gray-50/60 border-b border-gray-100">
                {["Order ID", "Contractor", "Total", "Status"].map(h => <th key={h} className="text-left text-xs text-gray-500 font-bold px-5 py-3 uppercase tracking-wide">{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {supplierOrders.slice(0, 5).map(o => (
                  <tr key={o.id} className="hover:bg-gray-50/50">
                    <td className="px-5 py-3.5 font-mono text-xs text-gray-500">#{o.id}</td>
                    <td className="px-5 py-3.5 font-medium text-gray-900">{o.contractor}</td>
                    <td className="px-5 py-3.5 font-semibold text-gray-900">{fmt(o.total)}</td>
                    <td className="px-5 py-3.5"><OrderStatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-bold text-gray-900 mb-4">Stock by Category</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={catData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#94a3b8" }} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar dataKey="qty" fill="#2C3E50" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

// ─── SUPPLIER: INVENTORY ─────────────────────────────────────────────────────

function SupplierInventory({ materials, setMaterials, user }: { materials: Material[]; setMaterials: (m: Material[]) => void; user: User }) {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Material | null>(null);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [tempPrice, setTempPrice] = useState("");
  const [form, setForm] = useState<Partial<Material>>({});
  const supplierMaterials = materials.filter(material =>
    material.supplierId === user.id || (!material.supplierId && material.supplier === user.company)
  );
  const cats = useMemo(() => ["All", ...Array.from(new Set(supplierMaterials.map(m => m.category)))], [supplierMaterials]);
  const filtered = useMemo(() => materials.filter(m => {
    if (m.supplierId !== user.id && (m.supplierId || m.supplier !== user.company)) return false;
    const ms = m.name.toLowerCase().includes(search.toLowerCase()) || m.category.toLowerCase().includes(search.toLowerCase());
    return ms && (catFilter === "All" || m.category === catFilter);
  }), [materials, search, catFilter, user.id, user.company]);
  function openAdd() { setEditing(null); setForm({ supplierId: user.id, name: "", category: "Cement", qty: 0, unit: "bag", price: 0, status: "In stock", supplier: user.company, district: "Kota Kinabalu", minStock: 50 }); setShowModal(true); }
  function openEdit(m: Material) { setEditing(m); setForm({ ...m }); setShowModal(true); }
  function save() {
    if (!form.name) return;
    const qty = Math.max(0, Number(form.qty) || 0);
    const minStock = Math.max(0, Number(form.minStock) || 0);
    const stockFields = { qty, minStock, status: getStockStatus(qty, minStock) };
    if (editing) setMaterials(materials.map(m => m.id === editing.id ? { ...m, ...form, ...stockFields } as Material : m));
    else setMaterials([...materials, { id: "m" + Date.now(), supplierId: user.id, name: form.name!, category: form.category!, unit: form.unit||"unit", price: Number(form.price)||0, supplier: user.company, district: form.district||"Kota Kinabalu", ...stockFields }]);
    setShowModal(false);
  }
  function del(id: string) { if (confirm("Delete this material?")) setMaterials(materials.filter(m => m.id !== id)); }
  function savePrice(id: string) { const p = parseFloat(tempPrice); if (!isNaN(p) && p > 0) setMaterials(materials.map(m => m.id === id ? { ...m, price: p } : m)); setEditingPriceId(null); }
  const upd = (k: string, v: string | number) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex gap-2 flex-wrap">
          <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search inventory..." className="pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none w-52" /></div>
          <select value={catFilter} onChange={e => setCatFilter(e.target.value)} className="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none">
            {cats.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
        <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2 bg-[#2C3E50] hover:bg-[#243342] text-white text-sm font-bold rounded-xl transition-colors">
          <Plus size={15} />Add Material
        </button>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="bg-gray-50 border-b border-gray-100">
              {["Photo", "Material Name", "Category", "District", "Qty", "Unit", "Price (RM)", "Min Stock", "Status", "Actions"].map(h =>
                <th key={h} className="text-left text-xs text-gray-500 font-bold px-4 py-3 uppercase tracking-wide whitespace-nowrap">{h}</th>
              )}
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(m => (
                <tr key={m.id} className={`hover:bg-gray-50/50 transition-colors ${m.status !== "In stock" ? "bg-orange-50/20" : ""}`}>
                  <td className="px-4 py-3">
                    <div className="relative w-12 h-10 rounded-lg overflow-hidden bg-gray-100 group cursor-pointer">
                      {m.image ? <img src={m.image} alt={m.name} className="w-full h-full object-cover" /> : <ImageIcon size={16} className="absolute inset-0 m-auto text-gray-300" />}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                        <Upload size={12} className="text-white" />
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-semibold text-gray-900 whitespace-nowrap">{m.name}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{m.category}</td>
                  <td className="px-4 py-3"><DistrictBadge district={m.district || "KK"} /></td>
                  <td className="px-4 py-3 font-mono font-medium text-gray-800">{m.qty.toLocaleString()}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{m.unit}</td>
                  <td className="px-4 py-3">
                    {editingPriceId === m.id ? (
                      <div className="flex items-center gap-1">
                        <input type="number" step="0.01" value={tempPrice} onChange={e => setTempPrice(e.target.value)} autoFocus
                          className="w-20 px-2 py-1 border border-yellow-400 rounded-lg text-xs focus:outline-none" />
                        <button onClick={() => savePrice(m.id)} className="text-green-600 hover:text-green-700"><CheckCircle size={14} /></button>
                        <button onClick={() => setEditingPriceId(null)} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 group">
                        <span className="font-semibold text-gray-900">{m.price.toFixed(2)}</span>
                        <button onClick={() => { setEditingPriceId(m.id); setTempPrice(String(m.price)); }} className="opacity-0 group-hover:opacity-100 p-0.5 text-gray-400 hover:text-[#2C3E50] transition-all"><DollarSign size={13} /></button>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">{m.minStock || "—"}</td>
                  <td className="px-4 py-3"><StockBadge status={m.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <button onClick={() => openEdit(m)} className="p-1.5 text-gray-400 hover:text-[#2C3E50] hover:bg-slate-100 rounded-lg transition-colors"><Edit2 size={14} /></button>
                      <button onClick={() => del(m.id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={10} className="px-5 py-12 text-center text-gray-400 text-sm">No materials found</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      {showModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">{editing ? "Edit Material" : "Add New Material"}</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div><label className="block text-sm font-semibold text-gray-700 mb-1">Material Name</label>
                <input value={form.name || ""} onChange={e => upd("name", e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-sm font-semibold text-gray-700 mb-1">Category</label>
                  <select value={form.category || ""} onChange={e => upd("category", e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none">
                    {["Cement","Steel","Bricks","Aggregate","Wood","Paint","Plumbing","Roofing","Boards"].map(c => <option key={c}>{c}</option>)}
                  </select></div>
                <div><label className="block text-sm font-semibold text-gray-700 mb-1">Status (automatic)</label>
                  <select value={getStockStatus(Number(form.qty) || 0, Number(form.minStock) || 0)} disabled className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-gray-50 text-gray-500">
                    {["In stock","Low","Out of stock"].map(s => <option key={s}>{s}</option>)}
                  </select></div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><label className="block text-sm font-semibold text-gray-700 mb-1">Qty</label>
                  <input type="number" value={form.qty ?? ""} onChange={e => upd("qty", Number(e.target.value))} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
                <div><label className="block text-sm font-semibold text-gray-700 mb-1">Unit</label>
                  <input value={form.unit || ""} onChange={e => upd("unit", e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
                <div><label className="block text-sm font-semibold text-gray-700 mb-1">Price (RM)</label>
                  <input type="number" step="0.01" value={form.price ?? ""} onChange={e => upd("price", Number(e.target.value))} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-sm font-semibold text-gray-700 mb-1">District</label>
                  <input value={form.district || ""} onChange={e => upd("district", e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
                <div><label className="block text-sm font-semibold text-gray-700 mb-1">Min Stock Alert</label>
                  <input type="number" value={form.minStock ?? ""} onChange={e => upd("minStock", Number(e.target.value))} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
              </div>
            </div>
            <div className="flex gap-3 px-6 pb-6">
              <button onClick={() => setShowModal(false)} className="flex-1 py-2.5 border border-gray-200 text-gray-700 text-sm font-semibold rounded-xl hover:bg-gray-50">Cancel</button>
              <button onClick={save} className="flex-1 py-2.5 bg-[#2C3E50] text-white text-sm font-bold rounded-xl hover:bg-[#243342]">{editing ? "Save Changes" : "Add Material"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── SUPPLIER: FULFILLMENT HUB ────────────────────────────────────────────────

function SupplierFulfillment({ orders, materials, setOrders, currentUser }: { orders: Order[]; materials: Material[]; setOrders: (o: Order[]) => void; currentUser: User }) {
  const [sel, setSel] = useState<Order | null>(null);
  const [showInvoice, setShowInvoice] = useState(false);
  const supplierOrders = getSupplierOrderView(orders, materials, currentUser);
  const STATUS: OrderStatus[] = ["Pending", "Processing", "Shipped", "Delivered"];
  function upd(id: string, status: OrderStatus) {
    setOrders(orders.map(o => o.id === id ? { ...o, status } : o));
    setSel(prev => prev?.id === id ? { ...prev, status } : prev);
  }
  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <div className="lg:col-span-3 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-bold text-gray-900">Incoming Orders ({supplierOrders.length})</h3>
          <div className="flex gap-1.5">
            {(["Pending","Processing","Shipped"] as OrderStatus[]).map(s => (
              <span key={s} className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">{s}: {supplierOrders.filter(o => o.status === s).length}</span>
            ))}
          </div>
        </div>
        <div className="divide-y divide-gray-50">
          {supplierOrders.map(o => (
            <button key={o.id} onClick={() => setSel(o)} className={`w-full text-left px-5 py-4 hover:bg-gray-50/70 transition-colors ${sel?.id === o.id ? "bg-yellow-50/60 border-l-2 border-[#F1C40F]" : ""}`}>
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-xs font-bold text-gray-500">#{o.id}</span>
                <OrderStatusBadge status={o.status} />
              </div>
              <p className="text-sm font-bold text-gray-900">{o.contractor}</p>
              <div className="flex justify-between items-center mt-1">
                <span className="text-xs text-gray-400">{o.items.length} item{o.items.length > 1 ? "s" : ""} · {o.date}</span>
                <span className="text-sm font-bold text-gray-900">{fmt(o.total)}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
      <div className="lg:col-span-2 space-y-4">
        {sel ? (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">#{sel.id}</h3>
              <button onClick={() => setSel(null)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
            </div>
            <div className="p-5 space-y-5">
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Buyer</p>
                <p className="text-sm font-bold text-gray-900">{sel.contractor}</p>
                {sel.projectName && <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1"><Folder size={11} />{sel.projectName}</p>}
              </div>
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Items</p>
                {sel.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm mb-1.5">
                    <span className="text-gray-700">{item.name} <span className="text-gray-400">x{item.qty}</span></span>
                    <span className="font-semibold">{fmt(item.qty * item.price)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold mt-2 pt-2 border-t border-gray-100 text-sm">
                  <span>Total</span><span className="text-[#2C3E50]">{fmt(sel.total)}</span>
                </div>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Update Status</p>
                <div className="grid grid-cols-2 gap-2">
                  {STATUS.map(s => (
                    <button key={s} onClick={() => upd(sel.id, s)}
                      className={`py-2 text-xs font-bold rounded-xl border-2 transition-all ${sel.status === s ? "border-[#F1C40F] bg-[#F1C40F]/15 text-[#1a252f]" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={() => setShowInvoice(true)} className="w-full py-2.5 bg-[#2C3E50] hover:bg-[#243342] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2">
                <Receipt size={15} />Generate Digital Invoice &amp; DO
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center h-64">
            <div className="text-center text-gray-400"><Eye size={28} className="mx-auto mb-2 opacity-40" /><p className="text-sm">Select an order to manage</p></div>
          </div>
        )}
      </div>
      {showInvoice && sel && <InvoiceModal order={sel} supplier={currentUser} onClose={() => setShowInvoice(false)} />}
    </div>
  );
}

// ─── SUPPLIER: SSM PORTAL ────────────────────────────────────────────────────

function SupplierSSM({ user, users, setUsers }: { user: User; users: User[]; setUsers: (u: User[]) => void }) {
  const [uploading, setUploading] = useState(false);
  const [regNo, setRegNo] = useState(user.ssmRegNo || "");
  const liveUser = users.find(u2 => u2.id === user.id) || user;
  function handleUpload() {
    if (!regNo.trim()) return;
    setUploading(true);
    setTimeout(() => {
      setUsers(users.map(u2 => u2.id === user.id ? { ...u2, ssmStatus: "Pending", ssmRegNo: regNo, ssmUploadDate: new Date().toISOString().split("T")[0] } : u2));
      setUploading(false);
    }, 1200);
  }
  const currentStatus = liveUser.ssmStatus || "Not Submitted";
  const steps = [
    { label: "Submit Documents", desc: "Upload your SSM business registration" },
    { label: "Under Review", desc: "Platform admin reviews your documents" },
    { label: "Verified Supplier", desc: "Your business is fully verified" },
  ];
  const stepIdx = currentStatus === "Verified" ? 2 : currentStatus === "Pending" ? 1 : 0;
  return (
    <div className="max-w-2xl space-y-5">
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#2C3E50]/10 flex items-center justify-center"><Shield size={22} className="text-[#2C3E50]" /></div>
          <div>
            <h2 className="font-bold text-gray-900">SSM Business Verification</h2>
            <p className="text-sm text-gray-500 mt-0.5">Verify your business to unlock full platform features</p>
          </div>
          <div className="ml-auto"><SSMBadge status={currentStatus as SSMStatus} /></div>
        </div>
        {currentStatus !== "Rejected" && (
          <div className="flex items-start mb-6">
            {steps.map((step, i) => {
              const done = i < stepIdx;
              const active = i === stepIdx;
              return (
                <div key={step.label} className="flex-1 flex flex-col items-center relative">
                  {i < steps.length - 1 && <div className={`absolute left-1/2 top-4 w-full h-0.5 ${done ? "bg-green-400" : "bg-gray-200"}`} />}
                  <div className={`relative z-10 w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold ${done ? "bg-green-500 border-green-500 text-white" : active ? "bg-[#F1C40F] border-[#F1C40F] text-[#1a252f]" : "bg-white border-gray-200 text-gray-400"}`}>
                    {done ? <CheckCircle size={14} /> : i + 1}
                  </div>
                  <p className={`text-xs font-bold mt-2 text-center ${active ? "text-[#2C3E50]" : done ? "text-green-600" : "text-gray-400"}`}>{step.label}</p>
                </div>
              );
            })}
          </div>
        )}
        {currentStatus === "Rejected" && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5 flex items-start gap-3">
            <XCircle size={18} className="text-red-500 flex-shrink-0 mt-0.5" />
            <div><p className="text-sm font-bold text-red-800">Document Rejected</p><p className="text-xs text-red-600 mt-1">Please re-upload a clear, valid copy of your SSM certificate.</p></div>
          </div>
        )}
        {currentStatus === "Verified" && (
          <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-5 flex items-start gap-3">
            <CheckCircle size={18} className="text-green-600 flex-shrink-0 mt-0.5" />
            <div><p className="text-sm font-bold text-green-800">Business Verified</p><p className="text-xs text-green-600 mt-1">A Verified badge is shown on your products to contractors.</p></div>
          </div>
        )}
        {(currentStatus === "Not Submitted" || currentStatus === "Rejected") && (
          <div className="space-y-4">
            <div><label className="block text-sm font-semibold text-gray-700 mb-1.5">SSM Registration Number</label>
              <input value={regNo} onChange={e => setRegNo(e.target.value)} placeholder="e.g. 202301012345"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none" /></div>
            <div className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center hover:border-yellow-400/60 transition-colors cursor-pointer bg-gray-50">
              <Upload size={28} className="mx-auto mb-3 text-gray-300" />
              <p className="text-sm font-semibold text-gray-600">Click to upload SSM Certificate</p>
              <p className="text-xs text-gray-400 mt-1">PDF, JPG or PNG · Max 5MB</p>
            </div>
            <button onClick={handleUpload} disabled={uploading || !regNo.trim()}
              className="w-full py-3 bg-[#2C3E50] hover:bg-[#243342] text-white font-bold rounded-xl flex items-center justify-center gap-2 disabled:opacity-50">
              {uploading ? "Uploading..." : <><Upload size={16} />Submit for Verification</>}
            </button>
          </div>
        )}
        {currentStatus === "Pending" && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <p className="text-sm font-bold text-amber-800">Under Review</p>
            <p className="text-xs text-amber-700 mt-1">Submitted {liveUser.ssmUploadDate || ""} · SSM No: {regNo}</p>
            <p className="text-xs text-amber-600 mt-1">Typically reviewed within 1-2 business days.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── SUPPLIER: PROFILE ────────────────────────────────────────────────────────

function SupplierProfile({ user, users, setUsers }: { user: User; users: User[]; setUsers: (u: User[]) => void }) {
  const [form, setForm] = useState({ name: user.name, company: user.company, email: user.email, phone: user.phone || "", address: user.address || "", category: user.category || "" });
  const [saved, setSaved] = useState(false);
  const upd = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  function save() { setUsers(users.map(u => u.id === user.id ? { ...u, ...form } : u)); setSaved(true); setTimeout(() => setSaved(false), 2000); }
  return (
    <div className="max-w-2xl space-y-5">
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-4 mb-6 pb-6 border-b border-gray-100">
          <div className="w-16 h-16 rounded-2xl bg-[#2C3E50] flex items-center justify-center text-white text-2xl font-extrabold">{user.name.charAt(0)}</div>
          <div>
            <h2 className="text-lg font-extrabold text-gray-900">{form.company}</h2>
            <p className="text-sm text-gray-500">Supplier Account</p>
            <div className="mt-1"><SSMBadge status={user.ssmStatus} /></div>
          </div>
        </div>
        <div className="space-y-4">
          {[["name","Full Name"],["company","Company Name"],["email","Email Address"],["phone","Phone Number"],["category","Business Category"]].map(([k, lbl]) => (
            <div key={k}>
              <label className="block text-sm font-semibold text-gray-700 mb-1">{lbl}</label>
              <input value={(form as any)[k]} onChange={e => upd(k, e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none bg-[#F4F7F6]" />
            </div>
          ))}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Address</label>
            <textarea value={form.address} onChange={e => upd("address", e.target.value)} rows={2}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none bg-[#F4F7F6] resize-none" />
          </div>
        </div>
        <button onClick={save} className={`mt-5 flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${saved ? "bg-green-500 text-white" : "bg-[#2C3E50] hover:bg-[#243342] text-white"}`}>
          {saved ? <><CheckCircle size={15} />Saved!</> : <><Save size={15} />Save Changes</>}
        </button>
      </div>
    </div>
  );
}

// ─── CONTRACTOR: PROJECT DASHBOARD ───────────────────────────────────────────

function ContractorDashboard({ orders, user, projects, setProjects, setPage }: { orders: Order[]; user: User; projects: Project[]; setProjects: (projects: Project[]) => void; setPage: (p: string) => void }) {
  const myOrders = orders.filter(o => o.contractorId === user.id);
  const myProjects = projects.filter(p => p.contractorId === user.id);
  const active = myOrders.filter(o => o.status !== "Delivered" && o.status !== "Cancelled").length;
  const totalSpent = myOrders.filter(o => o.status !== "Cancelled").reduce((s, o) => s + o.total, 0);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [projectForm, setProjectForm] = useState({ name: "", location: "", district: "Kota Kinabalu", budget: "" });
  const STATUS_STEPS: OrderStatus[] = ["Pending", "Processing", "Shipped", "Delivered"];
  const pStatus: Record<ProjectStatus, string> = { "Active": "bg-green-100 text-green-700", "On Hold": "bg-amber-100 text-amber-700", "Completed": "bg-gray-100 text-gray-600" };
  function createProject() {
    const budget = Number(projectForm.budget);
    if (!projectForm.name.trim() || !projectForm.location.trim() || !projectForm.district.trim() || budget <= 0) return;
    setProjects([...projects, {
      id: "p" + Date.now(), name: projectForm.name.trim(), location: projectForm.location.trim(),
      district: projectForm.district.trim(), status: "Active", budget, spent: 0,
      ordersCount: 0, contractorId: user.id,
    }]);
    setProjectForm({ name: "", location: "", district: "Kota Kinabalu", budget: "" });
    setShowProjectModal(false);
  }
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Active Orders" value={active} icon={<FileText size={20} className="text-[#2C3E50]" />} bg="bg-slate-100" />
        <KPICard label="Active Projects" value={myProjects.filter(p => p.status === "Active").length} icon={<Folder size={20} className="text-amber-600" />} bg="bg-amber-50" />
        <KPICard label="Saved Suppliers" value={5} icon={<Building2 size={20} className="text-purple-600" />} bg="bg-purple-50" />
        <KPICard label="Total Procurement" value={fmt(totalSpent)} icon={<TrendingUp size={20} className="text-green-600" />} bg="bg-green-50" sub="All time" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-gray-900">Active Projects</h3>
            <button onClick={() => setShowProjectModal(true)} className="text-xs text-[#2C3E50] font-bold hover:underline flex items-center gap-1"><FolderPlus size={13} />New Project</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {myProjects.map(p => {
              const pct = Math.round((p.spent / p.budget) * 100);
              return (
                <div key={p.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-[#2C3E50]/10 flex items-center justify-center flex-shrink-0"><Folder size={17} className="text-[#2C3E50]" /></div>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${pStatus[p.status]}`}>{p.status}</span>
                  </div>
                  <h4 className="font-bold text-gray-900 text-sm leading-snug mb-1">{p.name}</h4>
                  <div className="flex items-center gap-1 text-xs text-gray-400 mb-3"><MapPin size={11} />{p.location}</div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs"><span className="text-gray-500">Budget utilised</span><span className="font-bold text-gray-700">{pct}%</span></div>
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${pct > 80 ? "bg-red-500" : pct > 60 ? "bg-amber-500" : "bg-green-500"}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-gray-400"><span>{fmt(p.spent)} spent</span><span>{fmt(p.budget)} budget</span></div>
                  </div>
                  <p className="text-xs text-gray-400 mt-3">{p.ordersCount} orders placed</p>
                </div>
              );
            })}
          </div>
        </div>
        <div className="space-y-4">
          <h3 className="font-bold text-gray-900">Live Order Tracking</h3>
          {myOrders.filter(o => o.status !== "Delivered" && o.status !== "Cancelled").length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center text-gray-400 border border-gray-100 shadow-sm">
              <Truck size={28} className="mx-auto mb-2 opacity-40" /><p className="text-sm">No active shipments</p>
            </div>
          ) : (
            <div className="space-y-3">
              {myOrders.filter(o => o.status !== "Delivered" && o.status !== "Cancelled").map(o => {
                const step = STATUS_STEPS.indexOf(o.status);
                return (
                  <div key={o.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-mono font-bold text-gray-500">#{o.id}</span>
                      <OrderStatusBadge status={o.status} />
                    </div>
                    <p className="text-xs text-gray-700 font-medium mb-3 truncate">{o.items[0]?.name}{o.items.length > 1 ? ` +${o.items.length - 1} more` : ""}</p>
                    <div className="flex items-center gap-0">
                      {STATUS_STEPS.map((s, i) => (
                        <div key={s} className="flex items-center flex-1">
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${i <= step ? "bg-[#2C3E50] border-[#2C3E50]" : "bg-white border-gray-200"}`}>
                            {i <= step && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                          {i < STATUS_STEPS.length - 1 && <div className={`flex-1 h-0.5 ${i < step ? "bg-[#2C3E50]" : "bg-gray-200"}`} />}
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between mt-1.5">
                      {STATUS_STEPS.map((s, i) => <span key={s} className={`text-[9px] font-medium ${i === step ? "text-[#2C3E50]" : "text-gray-300"}`}>{s}</span>)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <button onClick={() => setPage("c-catalog")} className="w-full py-3 bg-[#F1C40F] hover:bg-[#d4ab0d] text-[#1a252f] font-bold rounded-xl flex items-center justify-center gap-2 text-sm shadow-sm">
            <Package size={16} />Browse Material Catalog
          </button>
        </div>
      </div>
      {showProjectModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
              <div><h3 className="font-bold text-gray-900">Create Project Folder</h3><p className="text-xs text-gray-500 mt-0.5">Track procurement spend for a construction site.</p></div>
              <button onClick={() => setShowProjectModal(false)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div><label className="block text-sm font-semibold text-gray-700 mb-1">Project name</label>
                <Input value={projectForm.name} onChange={e => setProjectForm(form => ({ ...form, name: e.target.value }))} placeholder="e.g. Likas Commercial Centre" /></div>
              <div><label className="block text-sm font-semibold text-gray-700 mb-1">Site location</label>
                <Input value={projectForm.location} onChange={e => setProjectForm(form => ({ ...form, location: e.target.value }))} placeholder="Full project site address" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-sm font-semibold text-gray-700 mb-1">District</label>
                  <Input value={projectForm.district} onChange={e => setProjectForm(form => ({ ...form, district: e.target.value }))} /></div>
                <div><label className="block text-sm font-semibold text-gray-700 mb-1">Budget (RM)</label>
                  <Input type="number" min="1" value={projectForm.budget} onChange={e => setProjectForm(form => ({ ...form, budget: e.target.value }))} placeholder="500000" /></div>
              </div>
            </div>
            <div className="flex gap-3 px-6 pb-6">
              <Button variant="outline" className="flex-1" onClick={() => setShowProjectModal(false)}>Cancel</Button>
              <Button className="flex-1" onClick={createProject} disabled={!projectForm.name.trim() || !projectForm.location.trim() || Number(projectForm.budget) <= 0}>Create Project</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── CONTRACTOR: CATALOG ──────────────────────────────────────────────────────

function ContractorCatalog({ materials, cart, setCart, compareList, setCompareList, setPage }: {
  materials: Material[]; cart: CartItem[]; setCart: (c: CartItem[]) => void;
  compareList: string[]; setCompareList: (l: string[]) => void; setPage: (p: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [supFilter, setSupFilter] = useState("All");
  const [distFilter, setDistFilter] = useState("All");
  const [availOnly, setAvailOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState(300);
  const cats = useMemo(() => ["All", ...Array.from(new Set(materials.map(m => m.category)))], [materials]);
  const sups = useMemo(() => ["All", ...Array.from(new Set(materials.map(m => m.supplier)))], [materials]);
  const dists = useMemo(() => ["All", ...Array.from(new Set(materials.filter(m => m.district).map(m => m.district!)))], [materials]);
  const filtered = useMemo(() => materials.filter(m => {
    if (search && !m.name.toLowerCase().includes(search.toLowerCase()) && !m.category.toLowerCase().includes(search.toLowerCase())) return false;
    if (catFilter !== "All" && m.category !== catFilter) return false;
    if (supFilter !== "All" && m.supplier !== supFilter) return false;
    if (distFilter !== "All" && m.district !== distFilter) return false;
    if (availOnly && m.status === "Out of stock") return false;
    if (m.price > maxPrice) return false;
    return true;
  }), [materials, search, catFilter, supFilter, distFilter, availOnly, maxPrice]);
  function addToCart(m: Material) {
    const ex = cart.find(c => c.material.id === m.id);
    if (m.qty <= 0 || (ex && ex.qty >= m.qty)) return;
    if (ex) setCart(cart.map(c => c.material.id === m.id ? { ...c, material: m, qty: c.qty + 1 } : c));
    else setCart([...cart, { material: m, qty: 1 }]);
  }
  function toggleCompare(id: string) {
    if (compareList.includes(id)) setCompareList(compareList.filter(i => i !== id));
    else if (compareList.length < 3) setCompareList([...compareList, id]);
  }
  const cartIds = new Set(cart.map(c => c.material.id));
  return (
    <div className="flex gap-5">
      <aside className="hidden lg:block w-56 flex-shrink-0">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sticky top-20">
          <h3 className="text-xs font-extrabold text-gray-700 uppercase tracking-widest mb-4 flex items-center gap-1.5"><Filter size={13} />Filters</h3>
          <div className="space-y-5">
            <div>
              <p className="text-xs font-bold text-gray-500 mb-2">Category</p>
              <div className="space-y-0.5">{cats.map(c => <button key={c} onClick={() => setCatFilter(c)} className={`w-full text-left text-xs px-2 py-1.5 rounded-lg transition-colors ${catFilter === c ? "bg-[#2C3E50] text-white font-bold" : "text-gray-600 hover:bg-gray-50"}`}>{c}</button>)}</div>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-500 mb-2">District</p>
              <select value={distFilter} onChange={e => setDistFilter(e.target.value)} className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none">
                {dists.map(d => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-500 mb-2">Max Price: RM {maxPrice}</p>
              <input type="range" min={1} max={300} value={maxPrice} onChange={e => setMaxPrice(Number(e.target.value))} className="w-full accent-[#F1C40F]" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-500 mb-2">Supplier</p>
              <select value={supFilter} onChange={e => setSupFilter(e.target.value)} className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none">
                {sups.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
              <input type="checkbox" checked={availOnly} onChange={e => setAvailOnly(e.target.checked)} className="accent-[#F1C40F]" />
              In stock only
            </label>
          </div>
        </div>
      </aside>
      <div className="flex-1 space-y-4">
        <div className="flex gap-2 items-center">
          <div className="relative flex-1"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search materials..."
              className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none" /></div>
          {compareList.length > 0 && (
            <button onClick={() => setPage("c-compare")} className="flex items-center gap-2 px-4 py-2 bg-[#F1C40F] hover:bg-[#d4ab0d] text-[#1a252f] text-sm font-bold rounded-xl flex-shrink-0">
              <Scale size={14} />Compare ({compareList.length}/3)
            </button>
          )}
        </div>
        <p className="text-xs text-gray-500 font-medium">{filtered.length} materials found</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(m => {
            const inCompare = compareList.includes(m.id);
            const cartItem = cart.find(c => c.material.id === m.id);
            const atStockLimit = !!cartItem && cartItem.qty >= m.qty;
            return (
              <div key={m.id} className={`bg-white rounded-xl border shadow-sm hover:shadow-md transition-all overflow-hidden ${inCompare ? "border-[#F1C40F] ring-2 ring-[#F1C40F]/30" : "border-gray-100"}`}>
                <div className="relative h-[160px] bg-gray-100 overflow-hidden">
                  {m.image && <img src={m.image} alt={m.name} className="w-full h-full object-cover" />}
                  <div className="absolute top-2 left-2"><StockBadge status={m.status} /></div>
                  <div className="absolute top-2 right-2"><DistrictBadge district={m.district || "KK"} /></div>
                  <label className="absolute bottom-2 right-2 flex items-center gap-1.5 bg-white/90 px-2 py-1 rounded-lg cursor-pointer shadow-sm border border-gray-200">
                    <input type="checkbox" checked={inCompare} onChange={() => toggleCompare(m.id)} className="accent-[#2C3E50] w-3 h-3" />
                    <span className="text-[10px] font-bold text-gray-600">Compare</span>
                  </label>
                </div>
                <div className="p-4">
                  <h4 className="font-bold text-gray-900 text-sm leading-snug mb-0.5">{m.name}</h4>
                  <p className="text-xs text-gray-400 mb-1 flex items-center gap-1"><Building2 size={10} />{m.supplier}</p>
                  <p className="text-xs text-gray-400 mb-2">{m.category} · per {m.unit}</p>
                  {m.grade && <span className="text-xs text-[#2C3E50] font-semibold bg-slate-50 px-2 py-0.5 rounded-lg">{m.grade}</span>}
                  <div className="flex items-center justify-between mt-3">
                    <span className="text-xl font-extrabold text-gray-900">{fmt(m.price)}</span>
                    <button onClick={() => addToCart(m)} disabled={m.qty <= 0 || atStockLimit}
                      className={`flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${m.qty <= 0 || atStockLimit ? "bg-gray-100 text-gray-400 cursor-not-allowed" : cartIds.has(m.id) ? "bg-green-50 text-green-700 border-2 border-green-200" : "bg-[#2C3E50] hover:bg-[#243342] text-white"}`}>
                      {atStockLimit ? "Stock limit reached" : cartIds.has(m.id) ? <><CheckCircle size={12} />Add another</> : <><Plus size={12} />Add to Cart</>}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-3 text-center py-16 text-gray-400">
              <Package size={40} className="mx-auto mb-3 opacity-40" /><p className="text-sm">No materials match your filters</p>
              <button onClick={() => { setSearch(""); setCatFilter("All"); setDistFilter("All"); setSupFilter("All"); setAvailOnly(false); setMaxPrice(300); }} className="mt-3 text-xs text-[#2C3E50] font-bold hover:underline">Clear all filters</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── CONTRACTOR: COMPARE ─────────────────────────────────────────────────────

function ContractorCompare({ materials, compareList, setCompareList, cart, setCart, setPage }: {
  materials: Material[]; compareList: string[]; setCompareList: (l: string[]) => void;
  cart: CartItem[]; setCart: (c: CartItem[]) => void; setPage: (p: string) => void;
}) {
  const items = materials.filter(m => compareList.includes(m.id));
  function addToCart(m: Material) {
    const ex = cart.find(c => c.material.id === m.id);
    if (m.qty <= 0 || (ex && ex.qty >= m.qty)) return;
    if (ex) setCart(cart.map(c => c.material.id === m.id ? { ...c, material: m, qty: c.qty + 1 } : c));
    else setCart([...cart, { material: m, qty: 1 }]);
  }
  if (items.length < 2) {
    return (
      <div className="text-center py-20 text-gray-400">
        <Scale size={48} className="mx-auto mb-4 opacity-30" />
        <h3 className="text-lg font-bold text-gray-700 mb-2">No items selected for comparison</h3>
        <p className="text-sm mb-5">Select 2 to 3 materials from the catalog to compare side by side.</p>
        <button onClick={() => setPage("c-catalog")} className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2C3E50] text-white font-bold rounded-xl text-sm"><Package size={15} />Go to Catalog</button>
      </div>
    );
  }
  const rows: { label: string; key: string }[] = [
    { label: "Photo", key: "image" }, { label: "Product Name", key: "name" }, { label: "Category", key: "category" },
    { label: "Supplier", key: "supplier" }, { label: "District", key: "district" }, { label: "Grade / Spec", key: "grade" },
    { label: "Weight / Vol", key: "weight" }, { label: "Price per Unit", key: "price" }, { label: "Unit", key: "unit" },
    { label: "Availability", key: "status" }, { label: "Stock Qty", key: "qty" }, { label: "Order", key: "actions" },
  ];
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Comparing {items.length} materials</p>
        <button onClick={() => { setCompareList([]); setPage("c-catalog"); }} className="text-xs text-[#2C3E50] font-bold hover:underline flex items-center gap-1"><X size={12} />Clear comparison</button>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <colgroup><col className="w-36" />{items.map(m => <col key={m.id} />)}</colgroup>
            <tbody>
              {rows.map(({ label, key }) => (
                <tr key={label} className="border-b border-gray-50 last:border-0">
                  <td className="px-5 py-3.5 bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wide whitespace-nowrap">{label}</td>
                  {items.map(m => (
                    <td key={m.id} className="px-5 py-3.5 border-l border-gray-50">
                      {key === "image" && <div className="w-full h-28 bg-gray-100 rounded-xl overflow-hidden">{m.image && <img src={m.image} alt={m.name} className="w-full h-full object-cover" />}</div>}
                      {key === "name" && <span className="font-bold text-gray-900">{m.name}</span>}
                      {key === "price" && <span className="text-xl font-extrabold text-[#2C3E50]">{fmt(m.price)}</span>}
                      {key === "status" && <StockBadge status={m.status} />}
                      {key === "district" && m.district && <DistrictBadge district={m.district} />}
                      {key === "actions" && <button onClick={() => addToCart(m)} disabled={m.qty <= 0 || (cart.find(c => c.material.id === m.id)?.qty || 0) >= m.qty}
                        className={`flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl ${m.qty <= 0 || (cart.find(c => c.material.id === m.id)?.qty || 0) >= m.qty ? "bg-gray-100 text-gray-400 cursor-not-allowed" : cart.some(c => c.material.id === m.id) ? "bg-green-50 text-green-700 border border-green-200" : "bg-[#2C3E50] text-white hover:bg-[#243342]"}`}>
                        {(cart.find(c => c.material.id === m.id)?.qty || 0) >= m.qty ? "Stock limit reached" : cart.some(c => c.material.id === m.id) ? <><CheckCircle size={12} />Add another</> : <><Plus size={12} />Add to Cart</>}
                      </button>}
                      {!["image","name","price","status","district","actions"].includes(key) && <span className="text-gray-700">{(m as any)[key] ?? "—"}</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── CONTRACTOR: CART ─────────────────────────────────────────────────────────

function ContractorCart({ cart, setCart, user, users, materials, setMaterials, orders, setOrders, projects, setProjects, setPage }: {
  cart: CartItem[]; setCart: (c: CartItem[]) => void; user: User;
  materials: Material[]; setMaterials: (materials: Material[]) => void;
  users: User[];
  orders: Order[]; setOrders: (o: Order[]) => void; projects: Project[]; setProjects: (projects: Project[]) => void; setPage: (p: string) => void;
}) {
  const [selProject, setSelProject] = useState("");
  const [newProject, setNewProject] = useState({ name: "", location: "", district: "Kota Kinabalu", budget: "" });
  const [showNew, setShowNew] = useState(false);
  const [purchaseOrderNo, setPurchaseOrderNo] = useState("PO-MBC-" + new Date().getFullYear());
  const [deliveryAddress, setDeliveryAddress] = useState(user.address || "");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Online Banking");
  const [stockError, setStockError] = useState("");
  const myProjects = projects.filter(p => p.contractorId === user.id && p.status !== "Completed");
  function updateQty(id: string, qty: number) {
    const material = materials.find(item => item.id === id);
    if (qty <= 0) setCart(cart.filter(c => c.material.id !== id));
    else if (material && qty <= material.qty) {
      setCart(cart.map(c => c.material.id === id ? { ...c, material, qty } : c));
      setStockError("");
    }
  }
  const total = cart.reduce((s, c) => s + (materials.find(m => m.id === c.material.id)?.price ?? c.material.price) * c.qty, 0);
  const supplierBreakdown = Array.from(cart.reduce((groups, item) => {
    const material = materials.find(candidate => candidate.id === item.material.id) || item.material;
    const current = groups.get(material.supplier) || 0;
    groups.set(material.supplier, current + material.price * item.qty);
    return groups;
  }, new Map<string, number>()).entries());
  function placeOrder() {
    if (cart.length === 0) return;
    if (!selProject && !showNew) { alert("Please select or create a project folder."); return; }
    if (showNew && (!newProject.name.trim() || !newProject.location.trim() || Number(newProject.budget) <= 0)) {
      alert("Please complete the new project name, location, and budget.");
      return;
    }
    if (!purchaseOrderNo.trim() || !deliveryAddress.trim()) { alert("Please complete the purchase order and delivery details."); return; }
    const currentCart = cart.map(item => ({
      ...item,
      material: materials.find(material => material.id === item.material.id) || item.material,
    }));
    const unavailable = currentCart.filter(item => {
      const current = materials.find(material => material.id === item.material.id);
      return !current || current.qty < item.qty;
    });
    if (unavailable.length > 0) {
      setStockError(unavailable.map(item => {
        const available = materials.find(material => material.id === item.material.id)?.qty || 0;
        return `${item.material.name}: ${available} ${item.material.unit} available`;
      }).join(" · "));
      return;
    }
    const existingProject = myProjects.find(p => p.id === selProject);
    const projectId = showNew ? "p" + Date.now() : existingProject!.id;
    const projectName = showNew ? newProject.name.trim() : existingProject!.name;
    const procurementNumber = 1060 + orders.length;
    const procurementId = "PR-" + procurementNumber;
    const date = new Date();
    const dueDate = new Date(date);
    dueDate.setDate(date.getDate() + (paymentMethod === "Credit Terms (30 days)" ? 30 : 0));
    const groups = new Map<string, CartItem[]>();
    currentCart.forEach(item => {
      const supplierId = item.material.supplierId || users.find(candidate =>
        candidate.role === "supplier" && candidate.company === item.material.supplier
      )?.id || "unknown";
      groups.set(supplierId, [...(groups.get(supplierId) || []), item]);
    });
    const newOrders = Array.from(groups.entries()).map(([supplierId, items], index): Order => {
      const supplierName = items[0].material.supplier;
      const suffix = groups.size > 1 ? `-${index + 1}` : "";
      const orderId = `ORD-${procurementNumber}${suffix}`;
      const supplierTotal = items.reduce((sum, item) => sum + item.material.price * item.qty, 0);
      return {
        id: orderId, procurementId, supplierId, supplierName,
        contractor: user.company, contractorId: user.id,
        items: items.map(item => ({
          materialId: item.material.id, supplierId, name: item.material.name,
          qty: item.qty, unit: item.material.unit, price: item.material.price,
        })),
        total: supplierTotal, status: "Pending", date: date.toISOString().split("T")[0],
        projectId, projectName,
        invoiceNo: `INV-${date.getFullYear()}-${procurementNumber}${suffix}`,
        purchaseOrderNo: `${purchaseOrderNo}${suffix}`, deliveryAddress, paymentMethod,
        paymentStatus: paymentMethod === "Online Banking" ? "Paid" : paymentMethod === "Bank Transfer" ? "Pending verification" : "Unpaid",
        dueDate: dueDate.toISOString().split("T")[0],
      };
    });
    const orderedQuantities = new Map(currentCart.map(item => [item.material.id, item.qty]));
    setMaterials(materials.map(material => {
      const orderedQty = orderedQuantities.get(material.id);
      if (!orderedQty) return material;
      const qty = material.qty - orderedQty;
      return { ...material, qty, status: getStockStatus(qty, material.minStock) };
    }));
    if (showNew) {
      setProjects([...projects, {
        id: projectId, name: projectName, location: newProject.location.trim(),
        district: newProject.district.trim() || "Kota Kinabalu", status: "Active",
        budget: Number(newProject.budget), spent: total, ordersCount: newOrders.length,
        contractorId: user.id,
      }]);
    } else {
      setProjects(projects.map(project => project.id === projectId ? {
        ...project, spent: project.spent + total, ordersCount: project.ordersCount + newOrders.length,
      } : project));
    }
    setOrders([...newOrders, ...orders]);
    setCart([]);
    setPage("c-orders");
  }
  if (cart.length === 0) {
    return (
      <div className="max-w-lg mx-auto mt-16 text-center">
        <div className="w-20 h-20 rounded-2xl bg-gray-100 flex items-center justify-center mx-auto mb-4"><ShoppingCart size={36} className="text-gray-300" /></div>
        <h3 className="text-lg font-bold text-gray-900 mb-2">Your cart is empty</h3>
        <p className="text-gray-500 text-sm mb-5">Add materials from the catalog to get started.</p>
        <button onClick={() => setPage("c-catalog")} className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2C3E50] text-white text-sm font-bold rounded-xl">Browse Catalog <ArrowRight size={15} /></button>
      </div>
    );
  }
  return (
    <div className="max-w-2xl space-y-4">
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100"><h3 className="font-bold text-gray-900">Cart ({cart.length} items)</h3></div>
        <div className="divide-y divide-gray-50">
          {cart.map(c => (
            <div key={c.material.id} className="flex items-center gap-4 px-5 py-4">
              {(() => {
                const material = materials.find(item => item.id === c.material.id) || c.material;
                const exceedsStock = c.qty > material.qty;
                return <>
              <div className="w-12 h-10 rounded-xl bg-gray-100 overflow-hidden flex-shrink-0">
                {material.image && <img src={material.image} alt={material.name} className="w-full h-full object-cover" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-gray-900 truncate">{material.name}</p>
                <p className="text-xs text-gray-400">{fmt(material.price)} / {material.unit} · {material.qty.toLocaleString()} available</p>
                {exceedsStock && <p className="text-xs text-red-600 font-semibold mt-1">Reduce quantity to available stock</p>}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => updateQty(material.id, c.qty - 1)} className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 font-bold">-</button>
                <span className="w-8 text-center text-sm font-bold">{c.qty}</span>
                <button onClick={() => updateQty(material.id, c.qty + 1)} disabled={c.qty >= material.qty} className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 font-bold disabled:opacity-40 disabled:cursor-not-allowed">+</button>
              </div>
              <span className="w-24 text-right text-sm font-bold text-gray-900">{fmt(material.price * c.qty)}</span>
              <button onClick={() => setCart(cart.filter(ci => ci.material.id !== material.id))} className="text-gray-300 hover:text-red-500 transition-colors"><X size={15} /></button>
                </>;
              })()}
            </div>
          ))}
        </div>
      </div>
      {stockError && (
        <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
          <div><p className="font-bold">Stock changed before confirmation</p><p className="text-xs mt-1">{stockError}</p></div>
        </div>
      )}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-3"><Folder size={16} className="text-amber-600" /><h4 className="font-bold text-amber-900 text-sm">Link to Project Folder</h4><span className="text-xs text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full font-semibold">Required</span></div>
        <p className="text-xs text-amber-700 mb-3">Assign this order to a project for cost accounting purposes.</p>
        {!showNew && (
          <select value={selProject} onChange={e => setSelProject(e.target.value)} className="w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white mb-2">
            <option value="">Select a project...</option>
            {myProjects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
        {showNew && (
          <div className="grid grid-cols-2 gap-2 mb-2">
            <input value={newProject.name} onChange={e => setNewProject(project => ({ ...project, name: e.target.value }))} placeholder="Project name"
              className="col-span-2 w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white" />
            <input value={newProject.location} onChange={e => setNewProject(project => ({ ...project, location: e.target.value }))} placeholder="Site location"
              className="col-span-2 w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white" />
            <input value={newProject.district} onChange={e => setNewProject(project => ({ ...project, district: e.target.value }))} placeholder="District"
              className="w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white" />
            <input type="number" min="1" value={newProject.budget} onChange={e => setNewProject(project => ({ ...project, budget: e.target.value }))} placeholder="Budget (RM)"
              className="w-full px-3 py-2 border border-amber-200 rounded-xl text-sm focus:outline-none bg-white" />
          </div>
        )}
        <button onClick={() => { setShowNew(v => !v); setSelProject(""); }} className="flex items-center gap-1.5 text-xs text-amber-700 font-bold hover:text-amber-900">
          <FolderPlus size={13} />{showNew ? "Use existing project" : "Create new project folder"}
        </button>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center gap-2 mb-1">
          <CreditCard size={16} className="text-primary" />
          <h4 className="font-bold text-gray-900 text-sm">Purchase &amp; Payment</h4>
        </div>
        <p className="text-xs text-gray-500 mb-4">Complete the procurement details used on your purchase order and invoice.</p>
        <div className="space-y-3">
          <div className="rounded-xl border border-gray-100 divide-y divide-gray-100">
            <div className="flex items-center justify-between px-3 py-2.5 bg-gray-50 rounded-t-xl">
              <span className="text-xs font-bold text-gray-600">Supplier payment split</span>
              <span className="text-xs text-gray-500">{supplierBreakdown.length} supplier{supplierBreakdown.length > 1 ? "s" : ""}</span>
            </div>
            {supplierBreakdown.map(([supplierName, supplierTotal]) => (
              <div key={supplierName} className="flex items-center justify-between px-3 py-2.5 text-xs">
                <span className="font-semibold text-gray-700">{supplierName}</span>
                <span className="font-bold text-gray-900">{fmt(supplierTotal)}</span>
              </div>
            ))}
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Purchase order reference</label>
            <Input value={purchaseOrderNo} onChange={e => setPurchaseOrderNo(e.target.value)} placeholder="e.g. PO-MBC-2025-001" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Delivery address</label>
            <Input value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} placeholder="Project site delivery address" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Payment method</label>
            <Select value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as PaymentMethod)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Online Banking">Online Banking (demo instant payment)</SelectItem>
                <SelectItem value="Bank Transfer">Bank Transfer (verification required)</SelectItem>
                <SelectItem value="Credit Terms (30 days)">Credit Terms (30 days)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-start gap-2 bg-slate-50 rounded-xl p-3 text-xs text-slate-600">
            <Landmark size={14} className="mt-0.5 flex-shrink-0" />
            <span>{paymentMethod === "Online Banking" ? "This demo payment will be marked paid immediately." : paymentMethod === "Bank Transfer" ? "The supplier will verify the demo bank transfer." : "An invoice will be issued with a 30-day payment due date."}</span>
          </div>
        </div>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <div className="flex justify-between text-sm mb-2"><span className="text-gray-500">Subtotal</span><span className="font-semibold">{fmt(total)}</span></div>
        <div className="flex justify-between text-sm mb-4"><span className="text-gray-500">Delivery</span><span className="text-green-600 font-semibold">To be confirmed</span></div>
        <div className="flex justify-between font-extrabold text-lg border-t border-gray-100 pt-4"><span>Total</span><span className="text-[#2C3E50]">{fmt(total)}</span></div>
        <button onClick={placeOrder} className="w-full mt-4 py-3 bg-[#2C3E50] hover:bg-[#243342] text-white font-extrabold rounded-xl flex items-center justify-center gap-2 text-sm shadow-md">
          <CheckCircle size={17} />Confirm Purchase &amp; Create Invoice
        </button>
      </div>
    </div>
  );
}

// ─── SHARED: INVOICES & PAYMENTS ────────────────────────────────────────────

function InvoicesPage({ orders, materials, users, user, setOrders }: {
  orders: Order[]; materials: Material[]; users: User[]; user: User; setOrders: (orders: Order[]) => void;
}) {
  const invoices = user.role === "contractor"
    ? orders.filter(order => order.contractorId === user.id)
    : getSupplierOrderView(orders, materials, user);
  const [selected, setSelected] = useState<Order | null>(null);
  const paidTotal = invoices.filter(order => order.paymentStatus === "Paid").reduce((sum, order) => sum + order.total, 0);
  const outstandingTotal = invoices.filter(order => order.paymentStatus !== "Paid").reduce((sum, order) => sum + order.total, 0);

  function markPaid(order: Order) {
    setOrders(orders.map(item => item.id === order.id ? { ...item, paymentStatus: "Paid" } : item));
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KPICard label="Total Invoices" value={invoices.length} icon={<Receipt size={20} className="text-primary" />} bg="bg-slate-100" />
        <KPICard label="Paid Value" value={fmt(paidTotal)} icon={<CheckCircle size={20} className="text-green-600" />} bg="bg-green-50" />
        <KPICard label="Outstanding" value={fmt(outstandingTotal)} icon={<CalendarClock size={20} className="text-amber-600" />} bg="bg-amber-50" />
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-gray-900">{user.role === "supplier" ? "Sales Invoices" : "Purchase Invoices"}</h3>
            <p className="text-xs text-gray-500 mt-0.5">Demo records generated from the procurement workflow</p>
          </div>
          <span className="text-xs font-semibold text-gray-500">{invoices.length} documents</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100 text-xs text-gray-500">
                <th className="text-left px-5 py-3 font-bold">INVOICE</th>
                <th className="text-left px-5 py-3 font-bold">{user.role === "supplier" ? "CONTRACTOR" : "PROJECT / PO"}</th>
                <th className="text-left px-5 py-3 font-bold">PAYMENT</th>
                <th className="text-right px-5 py-3 font-bold">AMOUNT</th>
                <th className="text-right px-5 py-3 font-bold">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {invoices.map(order => (
                <tr key={order.id} className="hover:bg-gray-50/70">
                  <td className="px-5 py-4">
                    <p className="font-mono text-xs font-bold text-gray-900">{order.invoiceNo || `INV-${order.id}`}</p>
                    <p className="text-xs text-gray-400 mt-1">{order.date} · #{order.id}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-semibold text-gray-800">{user.role === "supplier" ? order.contractor : order.supplierName || "Supplier order"}</p>
                    {user.role === "contractor" && <p className="text-xs text-gray-500 mt-1">{order.projectName || "General procurement"}</p>}
                    <p className="text-xs text-gray-400 mt-1">{order.purchaseOrderNo || "No PO reference"}</p>
                  </td>
                  <td className="px-5 py-4">
                    <PaymentStatusBadge status={order.paymentStatus} />
                    <p className="text-xs text-gray-400 mt-1">{order.paymentMethod || "Bank Transfer"}</p>
                  </td>
                  <td className="px-5 py-4 text-right font-bold text-gray-900">{fmt(order.total)}</td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      {user.role === "supplier" && order.paymentStatus !== "Paid" && (
                        <Button variant="outline" size="sm" onClick={() => markPaid(order)}>Mark paid</Button>
                      )}
                      <Button size="sm" onClick={() => setSelected(order)}><Eye size={14} />View</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {selected && (
        <InvoiceModal
          order={orders.find(order => order.id === selected.id) || selected}
          supplier={users.find(candidate => candidate.id === selected.supplierId) || user}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

// ─── CONTRACTOR: MY ORDERS ────────────────────────────────────────────────────

function ContractorOrders({ orders, user, materials, setMaterials, projects, setProjects, setOrders, onRate }: { orders: Order[]; user: User; materials: Material[]; setMaterials: (materials: Material[]) => void; projects: Project[]; setProjects: (projects: Project[]) => void; setOrders: (o: Order[]) => void; onRate: (id: string) => void }) {
  const myOrders = orders.filter(o => o.contractorId === user.id);
  const [sel, setSel] = useState<Order | null>(null);
  const STEPS: OrderStatus[] = ["Pending", "Processing", "Shipped", "Delivered"];
  const STEP_ICONS = [FileText, CheckCircle, Truck, Star];
  function cancelOrder(order: Order) {
    if (order.status !== "Pending" || !confirm(`Cancel order #${order.id}? Reserved stock will be returned to the supplier.`)) return;
    const restored = new Map<string, number>();
    order.items.forEach(item => {
      if (item.materialId) restored.set(item.materialId, (restored.get(item.materialId) || 0) + item.qty);
    });
    setMaterials(materials.map(material => {
      const restoredQty = restored.get(material.id);
      if (!restoredQty) return material;
      const qty = material.qty + restoredQty;
      return { ...material, qty, status: getStockStatus(qty, material.minStock) };
    }));
    if (order.projectId) {
      setProjects(projects.map(project => project.id === order.projectId ? {
        ...project,
        spent: Math.max(0, project.spent - order.total),
        ordersCount: Math.max(0, project.ordersCount - 1),
      } : project));
    }
    setOrders(orders.map(item => item.id === order.id ? { ...item, status: "Cancelled" } : item));
    setSel({ ...order, status: "Cancelled" });
  }
  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <div className="lg:col-span-3 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100"><h3 className="font-bold text-gray-900">My Orders ({myOrders.length})</h3></div>
        {myOrders.length === 0 ? (
          <div className="p-12 text-center text-gray-400"><ShoppingBag size={36} className="mx-auto mb-3 opacity-40" /><p className="text-sm">No orders yet</p></div>
        ) : (
          <div className="divide-y divide-gray-50">
            {myOrders.map(o => (
              <button key={o.id} onClick={() => setSel(o)} className={`w-full text-left px-5 py-4 hover:bg-gray-50/70 transition-colors ${sel?.id === o.id ? "bg-yellow-50/60 border-l-2 border-[#F1C40F]" : ""}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-xs font-bold text-gray-500">#{o.id}</span>
                  <OrderStatusBadge status={o.status} />
                </div>
                <p className="text-sm font-bold text-gray-900">{o.items[0]?.name}{o.items.length > 1 ? ` +${o.items.length - 1} more` : ""}</p>
                {o.supplierName && <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1"><Building2 size={10} />{o.supplierName}</p>}
                {o.projectName && <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1"><Folder size={10} />{o.projectName}</p>}
                <div className="flex justify-between mt-1"><span className="text-xs text-gray-400">{o.date}</span><span className="text-sm font-bold text-gray-900">{fmt(o.total)}</span></div>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="lg:col-span-2">
        {sel ? (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">#{sel.id}</h3>
              <button onClick={() => setSel(null)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
            </div>
            <div className="p-5 space-y-5">
              <div className="flex items-center justify-between bg-gray-50 rounded-xl p-3">
                <div>
                  <p className="text-xs font-bold text-gray-800">{sel.supplierName || "Supplier order"}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">Procurement {sel.procurementId || sel.id}</p>
                </div>
                <PaymentStatusBadge status={sel.paymentStatus} />
              </div>
              {sel.status === "Cancelled" ? (
                <div className="flex items-start gap-2 bg-red-50 border border-red-100 rounded-xl p-3 text-sm text-red-700">
                  <XCircle size={16} className="mt-0.5 flex-shrink-0" />
                  <div><p className="font-bold">Order cancelled</p><p className="text-xs mt-0.5">Reserved inventory has been returned to the supplier.</p></div>
                </div>
              ) : <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">Delivery Tracking</p>
                <div className="relative">
                  <div className="absolute top-4 left-4 right-4 h-0.5 bg-gray-200 z-0" />
                  <div className="relative flex justify-between z-10">
                    {STEPS.map((s, i) => {
                      const Icon = STEP_ICONS[i];
                      const active = STEPS.indexOf(sel.status) >= i;
                      return (
                        <div key={s} className="flex flex-col items-center gap-1.5">
                          <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all ${active ? "bg-[#2C3E50] border-[#2C3E50] text-white" : "bg-white border-gray-200 text-gray-400"}`}><Icon size={14} /></div>
                          <span className={`text-[10px] font-bold ${active ? "text-[#2C3E50]" : "text-gray-300"}`}>{s}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>}
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Items</p>
                {sel.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm mb-1.5">
                    <span className="text-gray-700">{item.name} <span className="text-gray-400">x{item.qty}</span></span>
                    <span className="font-semibold">{fmt(item.qty * item.price)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold mt-2 pt-2 border-t border-gray-100 text-sm">
                  <span>Total</span><span className="text-[#2C3E50]">{fmt(sel.total)}</span>
                </div>
              </div>
              {sel.status === "Delivered" && !sel.rated && (
                <button onClick={() => onRate(sel.id)} className="w-full py-2.5 bg-amber-400 hover:bg-amber-500 text-[#1a252f] font-bold rounded-xl text-sm flex items-center justify-center gap-2 transition-colors">
                  <Star size={15} />Rate This Supplier
                </button>
              )}
              {sel.status === "Pending" && (
                <button onClick={() => cancelOrder(sel)} className="w-full py-2.5 border-2 border-red-100 text-red-600 hover:bg-red-50 font-bold rounded-xl text-sm flex items-center justify-center gap-2 transition-colors">
                  <XCircle size={15} />Cancel Order
                </button>
              )}
              {sel.rated && (
                <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-50 rounded-xl p-3">
                  <Star size={15} className="text-amber-400 fill-amber-400" /><span>You have rated this order. Thank you!</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center h-64">
            <div className="text-center text-gray-400"><Eye size={28} className="mx-auto mb-2 opacity-40" /><p className="text-sm">Select an order to track</p></div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── ADMIN: DASHBOARD ────────────────────────────────────────────────────────

const ORDER_TREND = [
  { month: "Aug", orders: 18 }, { month: "Sep", orders: 24 }, { month: "Oct", orders: 21 },
  { month: "Nov", orders: 29 }, { month: "Dec", orders: 35 }, { month: "Jan", orders: 27 },
];
const DEMAND_DATA = [
  { name: "Cement", orders: 42 }, { name: "Steel", orders: 38 }, { name: "Bricks", orders: 31 },
  { name: "Wood", orders: 28 }, { name: "Roofing", orders: 24 }, { name: "Paint", orders: 19 },
];
const REGIONAL_DATA = [
  { district: "KK", demand: 85, supply: 72 }, { district: "Sandakan", demand: 64, supply: 58 },
  { district: "Tawau", demand: 48, supply: 31 }, { district: "Lahad Datu", demand: 35, supply: 19 },
  { district: "Tuaran", demand: 29, supply: 24 }, { district: "Labuan", demand: 22, supply: 18 },
];

function AdminDashboard({ users, orders }: { users: User[]; orders: Order[] }) {
  const pending = users.filter(u => u.ssmStatus === "Pending").length;
  return (
    <div className="space-y-6">
      {pending > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex items-center gap-3">
          <Shield size={18} className="text-amber-500" />
          <p className="text-sm font-bold text-amber-800">{pending} supplier{pending > 1 ? "s" : ""} pending SSM verification</p>
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Total Users" value={users.length} icon={<Users size={20} className="text-[#2C3E50]" />} bg="bg-slate-100" />
        <KPICard label="Suppliers" value={users.filter(u => u.role === "supplier").length} icon={<Building2 size={20} className="text-orange-600" />} bg="bg-orange-50" />
        <KPICard label="Contractors" value={users.filter(u => u.role === "contractor").length} icon={<UserCheck size={20} className="text-purple-600" />} bg="bg-purple-50" />
        <KPICard label="Total Orders" value={142} icon={<FileText size={20} className="text-green-600" />} bg="bg-green-50" sub="All time" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-bold text-gray-900 mb-1">Most Demanded Materials</h3>
          <p className="text-xs text-gray-400 mb-4">By order frequency, last 6 months</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={DEMAND_DATA} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar dataKey="orders" fill="#F1C40F" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-bold text-gray-900 mb-1">Regional Supply Gaps</h3>
          <p className="text-xs text-gray-400 mb-4">Demand vs available supply by district</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={REGIONAL_DATA} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="district" tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Bar dataKey="demand" name="Demand" fill="#E67E22" radius={[4, 4, 0, 0]} />
              <Bar dataKey="supply" name="Supply" fill="#2C3E50" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex gap-4 mt-2">
            <div className="flex items-center gap-1.5 text-xs text-gray-500"><span className="w-3 h-3 rounded-sm bg-[#E67E22] inline-block" />Demand</div>
            <div className="flex items-center gap-1.5 text-xs text-gray-500"><span className="w-3 h-3 rounded-sm bg-[#2C3E50] inline-block" />Supply</div>
          </div>
        </div>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-bold text-gray-900 mb-4">Order Volume Trend</h3>
        <ResponsiveContainer width="100%" height={160}>
          <LineChart data={ORDER_TREND} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} />
            <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Line type="monotone" dataKey="orders" stroke="#2C3E50" strokeWidth={2.5} dot={{ fill: "#2C3E50", r: 4 }} activeDot={{ r: 6 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ─── ADMIN: VERIFICATION QUEUE ────────────────────────────────────────────────

function AdminVerification({ users, setUsers }: { users: User[]; setUsers: (u: User[]) => void }) {
  const [reviewUser, setReviewUser] = useState<User | null>(null);
  const allSuppliers = users.filter(u => u.role === "supplier");
  function approve(id: string) { setUsers(users.map(u => u.id === id ? { ...u, ssmStatus: "Verified" } : u)); setReviewUser(null); }
  function reject(id: string) { setUsers(users.map(u => u.id === id ? { ...u, ssmStatus: "Rejected" } : u)); setReviewUser(null); }
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-4">
        <KPICard label="Pending Review" value={users.filter(u => u.ssmStatus === "Pending").length} icon={<Shield size={20} className="text-amber-600" />} bg="bg-amber-50" />
        <KPICard label="Verified" value={users.filter(u => u.ssmStatus === "Verified").length} icon={<CheckCircle size={20} className="text-green-600" />} bg="bg-green-50" />
        <KPICard label="Rejected" value={users.filter(u => u.ssmStatus === "Rejected").length} icon={<XCircle size={20} className="text-red-600" />} bg="bg-red-50" />
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100"><h3 className="font-bold text-gray-900">Supplier Verification Queue</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="bg-gray-50 border-b border-gray-100">
              {["Supplier", "Company", "SSM Reg No.", "Submitted", "Status", "Actions"].map(h =>
                <th key={h} className="text-left text-xs text-gray-500 font-bold px-5 py-3 uppercase tracking-wide">{h}</th>
              )}
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {allSuppliers.map(u => (
                <tr key={u.id} className="hover:bg-gray-50/50">
                  <td className="px-5 py-3.5 font-semibold text-gray-900">{u.name}</td>
                  <td className="px-5 py-3.5 text-gray-600 text-xs">{u.company}</td>
                  <td className="px-5 py-3.5 font-mono text-xs text-gray-600">{u.ssmRegNo || "—"}</td>
                  <td className="px-5 py-3.5 text-xs text-gray-400">{u.ssmUploadDate || "—"}</td>
                  <td className="px-5 py-3.5"><SSMBadge status={u.ssmStatus} /></td>
                  <td className="px-5 py-3.5">
                    {u.ssmStatus === "Pending" && (
                      <button onClick={() => setReviewUser(u)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#2C3E50] text-white rounded-xl hover:bg-[#243342] transition-colors">
                        <Eye size={13} />Review Document
                      </button>
                    )}
                    {u.ssmStatus === "Not Submitted" && <span className="text-xs text-gray-400">Awaiting upload</span>}
                    {(u.ssmStatus === "Verified" || u.ssmStatus === "Rejected") && <span className="text-xs text-gray-400 italic">Processed</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {reviewUser && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
              <div className="flex items-center gap-2"><Shield size={18} className="text-[#2C3E50]" /><h3 className="font-bold text-gray-900">Review SSM Document</h3></div>
              <button onClick={() => setReviewUser(null)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><p className="text-xs font-bold text-gray-400 uppercase mb-1">Company</p><p className="font-semibold text-gray-900">{reviewUser.company}</p></div>
                <div><p className="text-xs font-bold text-gray-400 uppercase mb-1">Contact Person</p><p className="font-semibold text-gray-900">{reviewUser.name}</p></div>
                <div><p className="text-xs font-bold text-gray-400 uppercase mb-1">SSM Reg No.</p><p className="font-mono font-semibold text-gray-900">{reviewUser.ssmRegNo}</p></div>
                <div><p className="text-xs font-bold text-gray-400 uppercase mb-1">Submitted</p><p className="font-semibold text-gray-900">{reviewUser.ssmUploadDate}</p></div>
              </div>
              <div className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center bg-gray-50">
                <FileText size={36} className="mx-auto mb-3 text-gray-300" />
                <p className="text-sm font-bold text-gray-600">SSM_Certificate_{reviewUser.ssmRegNo}.pdf</p>
                <p className="text-xs text-gray-400 mt-1">Uploaded · 2.4 MB</p>
                <div className="mt-4 bg-white border border-gray-200 rounded-xl p-4 text-left space-y-1.5 text-xs text-gray-600">
                  <p><span className="font-bold">Business Name:</span> {reviewUser.company}</p>
                  <p><span className="font-bold">Reg Number:</span> {reviewUser.ssmRegNo}</p>
                  <p><span className="font-bold">Type:</span> Sdn Bhd / Enterprise</p>
                  <p><span className="font-bold">Status:</span> <span className="text-green-600 font-bold">Active</span></p>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => reject(reviewUser.id)} className="flex-1 py-2.5 border-2 border-red-200 text-red-600 font-bold rounded-xl hover:bg-red-50 text-sm flex items-center justify-center gap-2">
                  <XCircle size={16} />Reject
                </button>
                <button onClick={() => approve(reviewUser.id)} className="flex-1 py-2.5 bg-green-500 hover:bg-green-600 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2">
                  <CheckCircle size={16} />Approve and Verify
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ADMIN: USER MANAGEMENT ───────────────────────────────────────────────────

function AdminUsers({ users, setUsers }: { users: User[]; setUsers: (u: User[]) => void }) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | Role>("all");
  const filtered = useMemo(() => users.filter(u => {
    const ms = u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()) || u.company.toLowerCase().includes(search.toLowerCase());
    return ms && (roleFilter === "all" || u.role === roleFilter);
  }), [users, search, roleFilter]);
  function toggle(id: string) { setUsers(users.map(u => u.id === id ? { ...u, status: u.status === "Active" ? "Suspended" : "Active" } : u)); }
  const rolePill = (r: Role) => ({ supplier: "bg-blue-100 text-blue-700", contractor: "bg-orange-100 text-orange-700", admin: "bg-purple-100 text-purple-700" }[r]);
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex gap-2">
          <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search users..." className="pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none w-52" /></div>
          <select value={roleFilter} onChange={e => setRoleFilter(e.target.value as any)} className="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none capitalize">
            <option value="all">All Roles</option>
            <option value="supplier">Supplier</option>
            <option value="contractor">Contractor</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div className="flex items-center gap-3 text-xs text-gray-500">
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-400 inline-block" />{users.filter(u => u.status === "Active").length} Active</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" />{users.filter(u => u.status === "Suspended").length} Suspended</span>
        </div>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="bg-gray-50 border-b border-gray-100">
              {["User", "Company", "Role", "SSM Status", "Email", "Account", "Actions"].map(h =>
                <th key={h} className="text-left text-xs text-gray-500 font-bold px-5 py-3 uppercase tracking-wide">{h}</th>
              )}
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(u => (
                <tr key={u.id} className="hover:bg-gray-50/50">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-[#2C3E50] flex items-center justify-center text-white text-xs font-extrabold flex-shrink-0">{u.name.charAt(0)}</div>
                      <span className="font-semibold text-gray-900">{u.name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-gray-600 text-xs">{u.company}</td>
                  <td className="px-5 py-3.5"><span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold capitalize ${rolePill(u.role)}`}>{u.role}</span></td>
                  <td className="px-5 py-3.5">{u.role === "supplier" ? <SSMBadge status={u.ssmStatus} /> : <span className="text-xs text-gray-300">N/A</span>}</td>
                  <td className="px-5 py-3.5 text-gray-500 text-xs">{u.email}</td>
                  <td className="px-5 py-3.5"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${u.status === "Active" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>{u.status}</span></td>
                  <td className="px-5 py-3.5">
                    {u.role !== "admin" && (
                      <button onClick={() => toggle(u.id)} className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-colors ${u.status === "Active" ? "bg-red-50 text-red-600 hover:bg-red-100" : "bg-green-50 text-green-600 hover:bg-green-100"}`}>
                        {u.status === "Active" ? <><UserX size={12} />Suspend</> : <><UserCheck size={12} />Activate</>}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN: REPORTS ───────────────────────────────────────────────────────────

function AdminReports({ orders }: { orders: Order[] }) {
  const topMaterials = [
    { name: "Portland Cement 50kg", orders: 42, revenue: 81900 },
    { name: "Zinc Roofing Sheet", orders: 28, revenue: 117600 },
    { name: "Marine Plywood 18mm", orders: 21, revenue: 187740 },
    { name: "Steel Rebar 12mm", orders: 19, revenue: 53200 },
    { name: "Gypsum Board 9mm", orders: 15, revenue: 31500 },
  ];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {(["Pending","Processing","Shipped","Delivered"] as OrderStatus[]).map(s => {
          const count = orders.filter(o => o.status === s).length;
          const colors: Record<OrderStatus, string> = { Pending: "text-orange-600 bg-orange-50", Processing: "text-blue-600 bg-blue-50", Shipped: "text-purple-600 bg-purple-50", Delivered: "text-green-600 bg-green-50", Cancelled: "text-red-600 bg-red-50" };
          return (
            <div key={s} className={`rounded-xl p-4 ${colors[s].split(" ")[1]} border border-gray-100`}>
              <p className={`text-2xl font-extrabold ${colors[s].split(" ")[0]}`}>{count}</p>
              <p className="text-sm text-gray-700 mt-1 font-semibold">{s}</p>
              <p className="text-xs text-gray-400 mt-0.5">{Math.round((count / orders.length) * 100)}% of total</p>
            </div>
          );
        })}
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-bold text-gray-900 mb-4">Top Materials by Revenue</h3>
        <div className="space-y-3.5">
          {topMaterials.map((m, i) => (
            <div key={m.name} className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-[#2C3E50] text-white text-xs font-extrabold flex items-center justify-center flex-shrink-0">{i + 1}</span>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between mb-1"><span className="text-sm font-semibold text-gray-800 truncate">{m.name}</span><span className="text-xs text-gray-400 ml-2 flex-shrink-0">{m.orders} orders</span></div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-[#F1C40F] rounded-full" style={{ width: `${(m.orders / 42) * 100}%` }} /></div>
              </div>
              <span className="text-sm font-bold text-gray-900 flex-shrink-0">{fmt(m.revenue)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── PAGE TITLES ──────────────────────────────────────────────────────────────

const PAGE_TITLES: Record<string, string> = {
  "s-dashboard": "Dashboard", "s-inventory": "Inventory Command Center",
  "s-fulfillment": "Fulfillment Hub", "s-invoices": "Invoices & Payments", "s-ssm": "SSM Verification", "s-profile": "Business Profile",
  "c-dashboard": "Dashboard", "c-catalog": "Material Catalog",
  "c-compare": "Compare Materials", "c-cart": "Procurement Checkout", "c-orders": "My Orders", "c-invoices": "Invoices & Payments",
  "a-dashboard": "Platform Dashboard", "a-verification": "Verification Queue",
  "a-users": "User Management", "a-reports": "Reports",
};

// ─── MAIN APP ─────────────────────────────────────────────────────────────────

export default function App() {
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [materials, setMaterials] = useState<Material[]>(INITIAL_MATERIALS);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [compareList, setCompareList] = useState<string[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [page, setPage] = useState("login");
  const [ratingOrderId, setRatingOrderId] = useState<string | null>(null);

  function handleLogin(email: string, pass: string): string | null {
    const u = users.find(u => u.email === email && u.password === pass);
    if (!u) return "Invalid email or password.";
    if (u.status === "Suspended") return "This account has been suspended. Contact support.";
    setCurrentUser(u);
    setPage(u.role === "supplier" ? "s-dashboard" : u.role === "contractor" ? "c-dashboard" : "a-dashboard");
    return null;
  }

  function handleLogout() { setCurrentUser(null); setCart([]); setCompareList([]); setPage("login"); }

  function handleRegister(data: Omit<User, "id" | "status">) {
    const newUser: User = { ...data, id: "u" + Date.now(), status: "Active" };
    setUsers(prev => [...prev, newUser]);
    setCurrentUser(newUser);
    setPage(data.role === "supplier" ? "s-dashboard" : "c-dashboard");
  }

  function handleRate(orderId: string, _rating: number, _comment: string) {
    setOrders(orders.map(o => o.id === orderId ? { ...o, rated: true } : o));
    setRatingOrderId(null);
  }

  if (!currentUser || page === "login") return <LoginPage onLogin={handleLogin} onSignup={() => setPage("signup")} />;
  if (page === "signup") return <SignupPage onBack={() => setPage("login")} onRegister={handleRegister} />;

  const liveUser = users.find(u => u.id === currentUser.id) || currentUser;

  function renderPage() {
    switch (page) {
      case "s-dashboard": return <SupplierDashboard orders={orders} materials={materials} user={liveUser} setPage={setPage} />;
      case "s-inventory": return <SupplierInventory materials={materials} setMaterials={setMaterials} user={liveUser} />;
      case "s-fulfillment": return <SupplierFulfillment orders={orders} materials={materials} setOrders={setOrders} currentUser={liveUser} />;
      case "s-invoices": return <InvoicesPage orders={orders} materials={materials} users={users} user={liveUser} setOrders={setOrders} />;
      case "s-ssm": return <SupplierSSM user={liveUser} users={users} setUsers={setUsers} />;
      case "s-profile": return <SupplierProfile user={liveUser} users={users} setUsers={setUsers} />;
      case "c-dashboard": return <ContractorDashboard orders={orders} user={liveUser} projects={projects} setProjects={setProjects} setPage={setPage} />;
      case "c-catalog": return <ContractorCatalog materials={materials} cart={cart} setCart={setCart} compareList={compareList} setCompareList={setCompareList} setPage={setPage} />;
      case "c-compare": return <ContractorCompare materials={materials} compareList={compareList} setCompareList={setCompareList} cart={cart} setCart={setCart} setPage={setPage} />;
      case "c-cart": return <ContractorCart cart={cart} setCart={setCart} user={liveUser} users={users} materials={materials} setMaterials={setMaterials} orders={orders} setOrders={setOrders} projects={projects} setProjects={setProjects} setPage={setPage} />;
      case "c-orders": return <ContractorOrders orders={orders} user={liveUser} materials={materials} setMaterials={setMaterials} projects={projects} setProjects={setProjects} setOrders={setOrders} onRate={(id) => setRatingOrderId(id)} />;
      case "c-invoices": return <InvoicesPage orders={orders} materials={materials} users={users} user={liveUser} setOrders={setOrders} />;
      case "a-dashboard": return <AdminDashboard users={users} orders={orders} />;
      case "a-verification": return <AdminVerification users={users} setUsers={setUsers} />;
      case "a-users": return <AdminUsers users={users} setUsers={setUsers} />;
      case "a-reports": return <AdminReports orders={orders} />;
      default: return null;
    }
  }

  return (
    <>
      <Layout user={liveUser} page={page} setPage={setPage} onLogout={handleLogout} cartCount={cart.length} compareCount={compareList.length} title={PAGE_TITLES[page] || "SupplyKita"}>
        {renderPage()}
      </Layout>
      {ratingOrderId && (
        <RatingModal orderId={ratingOrderId} onClose={() => setRatingOrderId(null)} onSubmit={(r, c) => handleRate(ratingOrderId, r, c)} />
      )}
    </>
  );
}
