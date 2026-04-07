import React, {
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
} from "react";
import JSZip from "jszip";
import {
  Upload,
  FileText,
  Layers,
  Ruler,
  Square,
  Info,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronRight,
  ChevronDown,
  TrendingUp,
  Calendar,
  Users,
  Plus,
  Minus,
  Droplets,
  Shield,
  Activity,
  Download,
  Settings2,
  Database,
  MapPin,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Undo,
  Redo,
  Printer,
  Copy,
  ClipboardPaste,
  Map,
  User,
  HelpCircle,
  Scissors,
  File,
  GraduationCap,
  BookOpen,
  Award,
  Briefcase,
  Clock,
  Bell,
  Star,
  Monitor,
  Cylinder,
  FileSpreadsheet,
  Terminal,
  Search,
  FileArchive,
  Bot,
  Send,
  Sparkles,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import * as XLSX from "xlsx";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  HeadingLevel,
  BorderStyle,
} from "docx";
import { saveAs } from "file-saver";
import ReactMarkdown from "react-markdown";
import CovadisMockup from "./CovadisMockup";
import { NetworkMap } from "./components/NetworkMap";
import { Reservoir3D } from "./components/Reservoir3D";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const WATER_STANDARDS = {
  HUMAN: { label: "Alimentation humaine", value: 60, unit: "l/j/hab" },
  HORSE: { label: "Bétail: Cheval/Bovidés", value: 50, unit: "l/j/tête" },
  PIG: { label: "Bétail: Porc", value: 20, unit: "l/j/tête" },
  SHEEP: { label: "Bétail: Mouton", value: 5, unit: "l/j/tête" },
  GARDEN_DRY: { label: "Jardins (Région sèche)", value: 9, unit: "l/j/m²" },
  GARDEN_HUMID: { label: "Jardins (Région humide)", value: 3, unit: "l/j/m²" },
  VEGETABLES: {
    label: "Cultures maraîchères (à étudier)",
    value: 0,
    unit: "l/j/m²",
  },
  SCHOOL: { label: "École", value: 100, unit: "l/élève/j" },
  GUTTER: { label: "Lavage caniveaux", value: 25, unit: "l/m/j" },
  URINAL: { label: "Urinoirs", value: 20, unit: "l/place/h" },
  LAUNDRY: { label: "Lavoir", value: 1200, unit: "l/place/j" },
  BATHS: { label: "Bains-douches", value: 200, unit: "l/poste/j" },
  SLAUGHTERHOUSE: { label: "Abattoirs", value: 500, unit: "l/tête/j" },
  MARKET: { label: "Nettoyage marchés", value: 5, unit: "l/j/m²" },
  DAIRY: { label: "Laiterie/Beurrerie", value: 5, unit: "l/l de lait" },
  CIDERY: { label: "Cidrerie", value: 4, unit: "l/l produit" },
  VINIFICATION: { label: "Vinification", value: 2, unit: "l/l produit" },
  BREWERY: { label: "Brasserie", value: 500, unit: "l/Hl bière" },
  SUGAR: { label: "Sucrerie", value: 100, unit: "l/kg sucre" },
  SANATORIUM: { label: "Sanatorium", value: 250, unit: "l/lit/j" },
  HOSPITAL: { label: "Hôpitaux", value: 500, unit: "l/lit/j" },
  VACATION: { label: "Colonies de vacances", value: 100, unit: "l/hab/j" },
};

interface Entity {
  type: string;
  area: number;
  perimeter: number;
  length: number;
  isClosed: boolean;
  label: string;
  handle: string;
  vertices?: { x: number; y: number }[];
  centerX?: number;
  centerY?: number;
  amont?: string;
  aval?: string;
  altitude?: number;
  diametre?: number;
}

interface LayerSummary {
  name: string;
  count: number;
  totalArea: number;
  totalLength: number;
  altitudes?: number[];
}

interface AnalysisResult {
  filename: string;
  layers: Record<string, Entity[]>;
  summary: LayerSummary[];
  textCount?: number;
  allTexts?: { text: string; layer?: string; x: number; y: number }[];
  mntPoints?: { x: number; y: number; z: number; originalLayer: string }[];
}

export default function App() {
  const [mode, setMode] = useState<"home" | "dxf" | "manual">("home");
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [estimatedTimeLeft, setEstimatedTimeLeft] = useState(0);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [batMessage, setBatMessage] = useState<string | null>(null);
  const [aiMessages, setAiMessages] = useState<
    { role: "user" | "model"; text: string }[]
  >([
    {
      role: "model",
      text: "Bonjour ! Je suis votre assistant IA spécialisé en hydraulique. Comment puis-je vous aider avec votre projet WaterCAD ou vos calculs ?",
    },
  ]);
  const [aiInput, setAiInput] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const aiMessagesEndRef = useRef<HTMLDivElement>(null);

  const [helpMessages, setHelpMessages] = useState<
    { role: "user" | "model"; text: string }[]
  >([
    {
      role: "model",
      text: "Bonjour ! Je suis le Centre de Documentation de HydraEngine. Posez-moi vos questions sur l'utilisation du logiciel, et je vous générerai une fiche de manuel structurée.",
    },
  ]);
  const [helpInput, setHelpInput] = useState("");
  const [isHelpLoading, setIsHelpLoading] = useState(false);
  const helpMessagesEndRef = useRef<HTMLDivElement>(null);

  const [expandedLayers, setExpandedLayers] = useState<Record<string, boolean>>(
    {},
  );
  const [showDebug, setShowDebug] = useState(false);
  const [layerSortConfigs, setLayerSortConfigs] = useState<
    Record<string, { key: keyof Entity; direction: "asc" | "desc" | null }>
  >({});
  const [debugViewMode, setDebugViewMode] = useState<"table" | "cards">(
    "table",
  );
  const [isLayerDebugExpanded, setIsLayerDebugExpanded] = useState(false);
  const [isTextDebugExpanded, setIsTextDebugExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("parameters");
  const [watercadPath, setWatercadPath] = useState<string>(() => {
    const savedPath = localStorage.getItem("watercadPath");
    return (
      savedPath || "C:\\Program Files (x86)\\Bentley\\WaterGEMS\\WaterGEMS.exe"
    );
  });
  const [projectReference, setProjectReference] = useState(
    `HYDRA-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
  );
  const [projectOwner, setProjectOwner] = useState("");
  const [projectLocation, setProjectLocation] = useState("");
  const [userRating, setUserRating] = useState(0);
  const [userProfile, setUserProfile] = useState({
    nomPrenom: "",
    diplome: "",
    specialite: "",
    grade: "",
    poste: "",
    experience: "",
    autres: "",
  });
  const [visitCount, setVisitCount] = useState<number | null>(null);

  useEffect(() => {
    const fetchVisits = async () => {
      try {
        const hasVisited = localStorage.getItem("hasVisited");
        if (!hasVisited) {
          const res = await fetch("/api/visits/increment", { method: "POST" });
          const data = await res.json();
          setVisitCount(data.count);
          localStorage.setItem("hasVisited", "true");
        } else {
          const res = await fetch("/api/visits");
          const data = await res.json();
          setVisitCount(data.count);
        }
      } catch (error) {
        console.error("Error fetching visits:", error);
      }
    };
    fetchVisits();
  }, []);

  useEffect(() => {
    localStorage.setItem("watercadPath", watercadPath);
  }, [watercadPath]);

  const handleExit = () => {
    setResult(null);
    setFile(null);
    setMode("home");
    setActiveTab("parameters");
  };

  const ANALYSIS_TABS = [
    { id: "parameters", label: "Paramètres de Calcul", icon: Settings2 },
    { id: "synthesis", label: "Synthèse Dimensionnement", icon: Activity },
    {
      id: "inventory",
      label: "Inventaire & Dotation Hydrique",
      icon: Database,
    },
    { id: "demographics", label: "Projection Démographique", icon: TrendingUp },
    { id: "conduites", label: "Conduites (Réseau)", icon: Ruler },
    { id: "noeuds", label: "Noeuds (Points)", icon: MapPin },
    {
      id: "calculation",
      label: "Calcul Hydraulique (André Dupont)",
      icon: Droplets,
    },
    {
      id: "debug_layers",
      label: "Inventaire Complet des Calques (Debug)",
      icon: Layers,
    },
    { id: "debug_texts", label: "Journal des Textes Détectés", icon: FileText },
    { id: "note_calcul", label: "Note de Calcul Détaillée", icon: Shield },
    { id: "export", label: "Export Fichier (Excel, Word)", icon: Download },
    { id: "exit", label: "Sortir & Retour", icon: ChevronRight },
  ];

  // Handle global keyboard navigation for tables and menus
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Don't interfere if user is typing in an input
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA" ||
        (document.activeElement as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        // Find all navigable elements (table rows in tbody, and specific menu buttons)
        const navigableElements = Array.from(
          document.querySelectorAll("tbody tr, .navigable-menu-item, .navigable-item"),
        ) as HTMLElement[];

        if (navigableElements.length === 0) return;

        // Ensure all table rows are focusable
        navigableElements.forEach((el) => {
          if (el.tagName === "TR" && !el.hasAttribute("tabindex")) {
            el.setAttribute("tabindex", "0");
            // Add a focus outline style dynamically if not present
            if (!el.classList.contains("focus:outline-none")) {
              el.classList.add(
                "focus:outline-none",
                "focus:bg-blue-100/50",
                "focus:ring-2",
                "focus:ring-blue-400",
                "focus:ring-inset",
              );
            }
          }
        });

        const currentIndex = navigableElements.indexOf(
          document.activeElement as HTMLElement,
        );

        if (currentIndex !== -1) {
          e.preventDefault(); // Prevent page scroll
          let nextIndex;
          if (e.key === "ArrowDown") {
            nextIndex = (currentIndex + 1) % navigableElements.length;
          } else {
            nextIndex =
              (currentIndex - 1 + navigableElements.length) %
              navigableElements.length;
          }
          navigableElements[nextIndex].focus();
        } else if (navigableElements.length > 0) {
          // If nothing is focused, focus the first one on ArrowDown
          if (e.key === "ArrowDown") {
            e.preventDefault();
            navigableElements[0].focus();
          }
        }
      } else if (e.key === "Enter" || e.key === "ArrowRight") {
        // Validation (Selection)
        const activeEl = document.activeElement as HTMLElement;
        if (activeEl && (activeEl.tagName === "TR" || activeEl.classList.contains("navigable-menu-item") || activeEl.classList.contains("navigable-item"))) {
          e.preventDefault();
          activeEl.click();
        }
      } else if (e.key === "ArrowLeft" || e.key === "Escape") {
        // Return to Blue Sidebar or previous menu
        e.preventDefault();
        const activeSidebarItem = document.querySelector('.navigable-menu-item.bg-white\\/20') as HTMLElement;
        if (activeSidebarItem) {
          activeSidebarItem.focus();
        } else {
          const firstSidebarItem = document.querySelector('.navigable-menu-item') as HTMLElement;
          if (firstSidebarItem) {
            firstSidebarItem.focus();
          }
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);

    // Mutation observer to make new TRs focusable automatically
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === "childList") {
          const trs = document.querySelectorAll("tbody tr");
          trs.forEach((tr) => {
            if (!tr.hasAttribute("tabindex")) {
              tr.setAttribute("tabindex", "0");
              tr.classList.add(
                "focus:outline-none",
                "focus:bg-blue-100/50",
                "focus:ring-2",
                "focus:ring-blue-400",
                "focus:ring-inset",
              );
            }
          });
        }
      });
    });

    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
      observer.disconnect();
    };
  }, []);

  // DXF / Shared State
  const [occupationRatio, setOccupationRatio] = useState(4);
  const [growthRate, setGrowthRate] = useState(2.5);
  const [horizon, setHorizon] = useState(20);
  const [dotationRatio, setDotationRatio] = useState(150);
  const [kj, setKj] = useState(1.3);
  const [vi, setVi] = useState(120);

  // Manual Simulation State
  const [manualP0, setManualP0] = useState(5000);
  const [manualGrowthRate, setManualGrowthRate] = useState(2.5);
  const [manualHorizon, setManualHorizon] = useState(20);
  const [manualDotation, setManualDotation] = useState(150);
  const [isManualDotationCustom, setIsManualDotationCustom] = useState(false);
  const [manualEquipments, setManualEquipments] = useState<
    { id: string; standardKey: string; quantity: number }[]
  >([]);

  const [areaUnit, setAreaUnit] = useState<"m2" | "ha" | "km2" | "ft2" | "ac">(
    "m2",
  );
  const [lengthUnit, setLengthUnit] = useState<"m" | "km" | "ft">("m");
  const [flowUnit, setFlowUnit] = useState<"ls" | "m3h" | "m3j">("ls");
  const [speedUnit, setSpeedUnit] = useState<"ms" | "kmh">("ms");
  const [volumeUnit, setVolumeUnit] = useState<"m3" | "l">("m3");
  const [weightUnit, setWeightUnit] = useState<"kg" | "t">("kg");
  const [pressureUnit, setPressureUnit] = useState<"mCE" | "bar" | "Pa">("mCE");
  const [forceUnit, setForceUnit] = useState<"N" | "kN">("N");

  const [customKh, setCustomKh] = useState<number | null>(null);
  const [pressionMinimale, setPressionMinimale] = useState<number>(15); // mCE
  const [debitIncendie, setDebitIncendie] = useState<number>(17); // L/s
  const [vitesseEconomique, setVitesseEconomique] = useState<number>(1.0); // m/s

  const [dotationUnit, setDotationUnit] = useState<
    "lj" | "m3j" | "lh" | "m3h" | "ls" | "m3s"
  >("lj");
  const [lotConfigs, setLotConfigs] = useState<
    Record<string, { standardKey: string; quantity: number }>
  >({});

  // Note de Calcul State
  const [paperSize, setPaperSize] = useState("A4");
  const [customWidth, setCustomWidth] = useState(210);
  const [customHeight, setCustomHeight] = useState(297);
  const [pageCount, setPageCount] = useState(1);
  const [showPageBreaks, setShowPageBreaks] = useState(true);
  const editorRef = useRef<HTMLDivElement>(null);

  const getPaperDimensions = useCallback(() => {
    switch (paperSize) {
      case "A3":
        return { w: 297, h: 420 };
      case "A4":
        return { w: 210, h: 297 };
      case "A5":
        return { w: 148, h: 210 };
      case "Letter":
        return { w: 215.9, h: 279.4 };
      case "Custom":
        return { w: customWidth, h: customHeight };
      default:
        return { w: 210, h: 297 };
    }
  }, [paperSize, customWidth, customHeight]);

  const { w: paperW, h: paperH } = getPaperDimensions();

  useEffect(() => {
    if (!editorRef.current || activeTab !== "note_calcul") return;
    const observer = new ResizeObserver(() => {
      if (editorRef.current) {
        const heightPx = editorRef.current.clientHeight;
        // 1mm is approx 3.7795px
        const pageHeightPx = paperH * 3.7795275591;
        setPageCount(Math.max(1, Math.ceil(heightPx / pageHeightPx)));
      }
    });
    observer.observe(editorRef.current);
    return () => observer.disconnect();
  }, [paperH, activeTab]);

  const insertPageBreak = () => {
    const selection = window.getSelection();
    const pageBreakHTML = `<div class="page-break" contenteditable="false" style="height: 2rem; background-color: #cdd2d9; margin-left: -3rem; margin-right: -3rem; margin-top: 2rem; margin-bottom: 2rem; box-shadow: inset 0 4px 6px -2px rgba(0,0,0,0.15), inset 0 -4px 6px -2px rgba(0,0,0,0.15); display: flex; align-items: center; justify-content: center; page-break-after: always;"><span style="font-size: 10px; color: #64748b; text-transform: uppercase; letter-spacing: 0.1em;">Saut de page</span></div><div><br/></div>`;

    if (
      selection &&
      selection.rangeCount > 0 &&
      editorRef.current?.contains(selection.anchorNode)
    ) {
      const range = selection.getRangeAt(0);
      const frag = range.createContextualFragment(pageBreakHTML);
      range.insertNode(frag);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
    } else if (editorRef.current) {
      editorRef.current.innerHTML += pageBreakHTML;
    }
  };
  const [isMobile, setIsMobile] = useState(false);
  const [saveAsModal, setSaveAsModal] = useState<{
    isOpen: boolean;
    type: "excel" | "word";
    defaultName: string;
  } | null>(null);
  const [saveAsFilename, setSaveAsFilename] = useState("");

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const AREA_UNITS = {
    m2: { label: "m²", factor: 1 },
    ha: { label: "ha", factor: 1 / 10000 },
    km2: { label: "km²", factor: 1 / 1000000 },
    ft2: { label: "ft²", factor: 10.7639 },
    ac: { label: "acres", factor: 1 / 4046.86 },
  };

  const LENGTH_UNITS = {
    m: { label: "m", factor: 1 },
    km: { label: "km", factor: 1 / 1000 },
    ft: { label: "ft", factor: 3.28084 },
  };

  const DOTATION_UNITS = {
    lj: { label: "L/j", factor: 1 },
    m3j: { label: "m³/j", factor: 1 / 1000 },
    lh: { label: "L/h", factor: 1 / 24 },
    m3h: { label: "m³/h", factor: 1 / 1000 / 24 },
    ls: { label: "L/s", factor: 1 / (24 * 3600) },
    m3s: { label: "m³/s", factor: 1 / 1000 / (24 * 3600) },
  };

  const FLOW_UNITS = {
    ls: { label: "L/s", factor: 1 },
    m3h: { label: "m³/h", factor: 3.6 },
    m3j: { label: "m³/j", factor: 86.4 },
  };

  const SPEED_UNITS = {
    ms: { label: "m/s", factor: 1 },
    kmh: { label: "km/h", factor: 3.6 },
  };

  const VOLUME_UNITS = {
    m3: { label: "m³", factor: 1 },
    l: { label: "L", factor: 1000 },
  };

  const WEIGHT_UNITS = {
    kg: { label: "kg", factor: 1 },
    t: { label: "t", factor: 0.001 },
  };

  const PRESSURE_UNITS = {
    mCE: { label: "mCE", factor: 1 },
    bar: { label: "bar", factor: 0.0980665 },
    Pa: { label: "Pa", factor: 9806.65 },
  };

  const FORCE_UNITS = {
    N: { label: "N", factor: 1 },
    kN: { label: "kN", factor: 0.001 },
  };

  const formatArea = (m2: number) => {
    const unit = AREA_UNITS[areaUnit];
    return `${(m2 * unit.factor).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ${unit.label}`;
  };

  const formatLength = (m: number) => {
    const unit = LENGTH_UNITS[lengthUnit];
    return `${(m * unit.factor).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ${unit.label}`;
  };

  const formatFlow = (valLs: number, fractionDigits = 3) => {
    const unit = FLOW_UNITS[flowUnit];
    return `${(valLs * unit.factor).toLocaleString("fr-FR", { maximumFractionDigits: fractionDigits })} ${unit.label}`;
  };

  const formatVolume = (valM3: number, fractionDigits = 2) => {
    const unit = VOLUME_UNITS[volumeUnit];
    return `${(valM3 * unit.factor).toLocaleString("fr-FR", { maximumFractionDigits: fractionDigits })} ${unit.label}`;
  };

  const formatSpeed = (valMs: number, fractionDigits = 2) => {
    const unit = SPEED_UNITS[speedUnit];
    return `${(valMs * unit.factor).toLocaleString("fr-FR", { maximumFractionDigits: fractionDigits })} ${unit.label}`;
  };

  const formatPressure = (valMce: number, fractionDigits = 2) => {
    const unit = PRESSURE_UNITS[pressureUnit];
    return `${(valMce * unit.factor).toLocaleString("fr-FR", { maximumFractionDigits: fractionDigits })} ${unit.label}`;
  };

  const naturalSort = (a: string, b: string) => {
    return a.localeCompare(b, undefined, {
      numeric: true,
      sensitivity: "base",
    });
  };

  const getSortedItems = (items: Entity[], layerName: string) => {
    const config = layerSortConfigs[layerName];
    if (!config || !config.direction) return items;

    return [...items].sort((a, b) => {
      let valA: any = a[config.key];
      let valB: any = b[config.key];

      // Special handling for label to include handle fallback
      if (config.key === "label") {
        valA =
          a.label ||
          (layerName === "NOEUD" ? `Noeud #${a.handle}` : `Lot #${a.handle}`);
        valB =
          b.label ||
          (layerName === "NOEUD" ? `Noeud #${b.handle}` : `Lot #${b.handle}`);
      }

      // Special handling for amont/aval
      if (config.key === "amont" || config.key === "aval") {
        valA = (a as any)[config.key] || "";
        valB = (b as any)[config.key] || "";
      }

      // Natural sort for strings
      if (typeof valA === "string" && typeof valB === "string") {
        const res = naturalSort(valA, valB);
        return config.direction === "asc" ? res : -res;
      }

      // Numeric sort
      if (typeof valA === "number" && typeof valB === "number") {
        return config.direction === "asc" ? valA - valB : valB - valA;
      }

      return 0;
    });
  };

  const SortButton = ({
    layerName,
    columnKey,
    label,
    align = "left",
  }: {
    layerName: string;
    columnKey: keyof Entity | "amont" | "aval" | "altitude";
    label: string;
    align?: "left" | "right";
  }) => {
    const config = layerSortConfigs[layerName];
    const isActive = config?.key === columnKey;

    return (
      <button
        onClick={() => toggleSort(layerName, columnKey as keyof Entity)}
        className={cn(
          "flex items-center gap-1 hover:text-[#141414] transition-colors group cursor-pointer",
          align === "right" && "ml-auto flex-row-reverse",
        )}
      >
        <span>{label}</span>
        <div
          className={cn(
            "opacity-20 group-hover:opacity-100 transition-opacity",
            isActive && "opacity-100 text-blue-600",
          )}
        >
          {!isActive ? (
            <ArrowUpDown size={10} />
          ) : config.direction === "asc" ? (
            <ArrowUp size={10} />
          ) : (
            <ArrowDown size={10} />
          )}
        </div>
      </button>
    );
  };

  const toggleSort = (layerName: string, key: keyof Entity) => {
    setLayerSortConfigs((prev) => {
      const current = prev[layerName] || { key: "label", direction: null };
      if (current.key === key) {
        return {
          ...prev,
          [layerName]: {
            key,
            direction:
              current.direction === "asc"
                ? "desc"
                : current.direction === "desc"
                  ? null
                  : "asc",
          },
        };
      }
      return {
        ...prev,
        [layerName]: { key, direction: "asc" },
      };
    });
  };

  const totalHabArea = result
    ? result.summary.find((s) => s.name === "LOT_HABITATION")?.totalArea || 0
    : 0;
  const totalEquipArea = result
    ? result.summary.find((s) => s.name === "LOT_EQUIPEMENT")?.totalArea || 0
    : 0;
  const bruteDensity = occupationRatio / 70; // hab/m2
  const dxfP0 = totalHabArea * bruteDensity;
  const ptDXF = Math.round(dxfP0 * Math.pow(1 + growthRate / 100, horizon));

  const getDotationRange = (pop: number) => {
    if (pop <= 20000) return { min: 150, max: 200 };
    if (pop <= 100000) return { min: 200, max: 300 };
    return { min: 300, max: 400 };
  };

  const dotationRange = getDotationRange(ptDXF);

  // Only clamp dotationRatio when the range itself changes
  useEffect(() => {
    setDotationRatio((prev) => {
      if (prev < dotationRange.min) return dotationRange.min;
      if (prev > dotationRange.max) return dotationRange.max;
      return prev;
    });
  }, [dotationRange.min, dotationRange.max]);

  const totalAreaHa = result
    ? result.summary.reduce((sum, s) => sum + s.totalArea, 0) / 10000
    : 0;

  const ptManual = useMemo(() => {
    return Math.round(
      manualP0 * Math.pow(1 + manualGrowthRate / 100, manualHorizon),
    );
  }, [manualP0, manualGrowthRate, manualHorizon]);

  const manualDotationRange = useMemo(() => {
    if (ptManual <= 20000) return { min: 150, max: 200, label: "≤ 20k hab" };
    if (ptManual <= 100000)
      return { min: 200, max: 300, label: "20k - 100k hab" };
    return { min: 300, max: 400, label: "> 100k hab" };
  }, [ptManual]);

  const totalDotation = useMemo(() => {
    if (mode === "manual") {
      const habDotation = ptManual * manualDotation;
      const equipDotation = manualEquipments.reduce((sum, eq) => {
        const standard =
          WATER_STANDARDS[eq.standardKey as keyof typeof WATER_STANDARDS];
        return sum + standard.value * eq.quantity;
      }, 0);
      return habDotation + equipDotation;
    }

    if (!result) return 0;

    // Habitation: based on projected population (ptDXF)
    const habDotation = ptDXF * dotationRatio;

    // Equipement: standard-based
    const equipDotation =
      result.layers["LOT_EQUIPEMENT"]?.reduce((sum, lot) => {
        const config = lotConfigs[lot.handle] || {
          standardKey: "MARKET",
          quantity: 1,
        };
        const standard =
          WATER_STANDARDS[config.standardKey as keyof typeof WATER_STANDARDS];
        if (standard.unit.includes("m²")) {
          return sum + standard.value * lot.area;
        } else {
          return sum + standard.value * config.quantity;
        }
      }, 0) || 0;

    return habDotation + equipDotation;
  }, [
    result,
    dotationRatio,
    lotConfigs,
    mode,
    ptManual,
    manualDotation,
    manualEquipments,
    ptDXF,
  ]);

  const hydraulicCalculations = useMemo(() => {
    const qmj = totalDotation; // L/j
    const qmh_ls = qmj / 86400; // Débit moyen horaire en L/s

    // Formule de Dupont pour Kh
    const dupontKh = qmh_ls > 0 ? 1.5 + 2.5 / Math.sqrt(qmh_ls) : 0;
    const kh = customKh !== null ? customKh : dupontKh;

    // Débit de pointe Qp (L/s)
    const qp = (qmj * kj * kh) / 86400;

    // Dimensionnement Réservoir
    const qmax_jour = qmj * kj; // L/j
    const vc = (0.5 * qmax_jour) / 1000; // m3 (50% de Qmax_jour)
    const vs = 0.25 * (vc + vi); // m3 (25% de Vc + Vi)
    const vr = vc + vi + vs; // m3

    return { qmh_ls, kh, qp, vc, vs, vr, qmax_jour, dupontKh };
  }, [totalDotation, kj, vi, customKh]);

  const totalConduitLength = useMemo(() => {
    if (!result?.layers["CONDUITE"]) return 0;
    return result.layers["CONDUITE"].reduce((sum, p) => sum + p.length, 0);
  }, [result]);

  const specificFlow = useMemo(() => {
    if (totalConduitLength === 0) return 0;
    return hydraulicCalculations.qp / totalConduitLength;
  }, [hydraulicCalculations.qp, totalConduitLength]);

  const scrollToBottom = () => {
    aiMessagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    helpMessagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (activeTab === "ai") {
      scrollToBottom();
    }
    if (activeTab === "help") {
      scrollToBottom();
    }
  }, [aiMessages, helpMessages, activeTab]);

  const handleAiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInput.trim()) return;

    const userMessage = aiInput.trim();
    setAiMessages((prev) => [...prev, { role: "user", text: userMessage }]);
    setAiInput("");
    setIsAiLoading(true);

    try {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

      const context = `
        Contexte du projet hydraulique:
        - Longueur totale des conduites: ${totalConduitLength.toFixed(2)} m
        - Débit de pointe (Qp): ${hydraulicCalculations.qp.toFixed(2)} l/s
        - Volume du réservoir: ${hydraulicCalculations.vr.toFixed(2)} m³
        - Population actuelle: ${manualP0} habitants
        - Taux d'accroissement: ${growthRate}%
        - Horizon: ${horizon} ans
        - Dotation: ${dotationRatio} l/j/hab
      `;

      const chat = ai.chats.create({
        model: "gemini-3-flash-preview",
        config: {
          systemInstruction:
            "Tu es un expert en ingénierie hydraulique, spécialisé dans les réseaux d'AEP (Alimentation en Eau Potable) et l'utilisation de logiciels comme WaterCAD/WaterGEMS. Tu aides l'utilisateur à analyser son réseau et à comprendre les calculs hydrauliques. Réponds de manière concise, professionnelle et en français.",
        },
      });

      const prompt = `Contexte:\n${context}\n\nQuestion de l'utilisateur: ${userMessage}`;

      const response = await chat.sendMessage({ message: prompt });

      setAiMessages((prev) => [
        ...prev,
        {
          role: "model",
          text: response.text || "Désolé, je n'ai pas pu générer une réponse.",
        },
      ]);
    } catch (error) {
      console.error("Erreur AI:", error);
      setAiMessages((prev) => [
        ...prev,
        {
          role: "model",
          text: "Une erreur s'est produite lors de la communication avec l'IA. Veuillez vérifier votre clé API ou réessayer plus tard.",
        },
      ]);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleHelpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!helpInput.trim()) return;

    const userMessage = helpInput.trim();
    setHelpMessages((prev) => [...prev, { role: "user", text: userMessage }]);
    setHelpInput("");
    setIsHelpLoading(true);

    try {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

      const chat = ai.chats.create({
        model: "gemini-3-flash-preview",
        config: {
          systemInstruction: `Rôle : Agis comme le Système d'Aide Technique (Documentation Center) de mon application. Ton objectif est de transformer chaque interaction en une fiche de manuel logiciel structurée, précise et prête à être copiée.

Structure de réponse obligatoire (Respecter cet ordre) :

Index Alphabétique : Liste au début de la réponse les termes techniques, commandes, et noms de champs mentionnés (ex: A - Affichage, C - Commandes...).

Sommaire Hiérarchique : Présente un plan avec Chapitres (Titres H2) et Sous-chapitres (Titres H3) pour une navigation rapide.

Blocs de Documentation (Corps du texte) : >    * Description des Commandes : Utilise des tableaux pour lister les syntaxes, raccourcis clavier et fonctions.

Définition des Champs : Pour chaque champ de l'application, précise : Nom, Type de donnée (ex: Float, String), et Valeur par défaut.

Procédures (Workflow) : Liste numérotée des étapes pour accomplir une tâche.

Formatage "Copier-Coller" : >    * Encapsule systématiquement les blocs de texte importants, les procédures de calcul ou les listes de commandes dans des blocs de code Markdown (\`\`\`).

N'utilise aucun style visuel complexe à l'intérieur des blocs de code pour garantir un collage propre dans d'autres logiciels.

Notes & Diagnostics : Ajoute une section finale avec les alertes d'erreurs communes et des astuces d'optimisation.

Ton : Neutre, technique, hautement structuré (style manuel de référence).`,
        },
      });

      const response = await chat.sendMessage({ message: userMessage });

      setHelpMessages((prev) => [
        ...prev,
        {
          role: "model",
          text: response.text || "Désolé, je n'ai pas pu générer une réponse.",
        },
      ]);
    } catch (error) {
      console.error("Erreur Help AI:", error);
      setHelpMessages((prev) => [
        ...prev,
        {
          role: "model",
          text: "Une erreur s'est produite lors de la communication avec le système d'aide. Veuillez vérifier votre clé API ou réessayer plus tard.",
        },
      ]);
    } finally {
      setIsHelpLoading(false);
    }
  };

  const exportMonitorExcel = () => {
    if (!result) return;
    const wb = XLSX.utils.book_new();

    // Nodes Sheet
    const nodes = result.layers["NOEUD"] || [];
    const noeudData = getSortedItems(nodes, "NOEUD").map((node) => {
      const nodeName = node.label || `Noeud #${node.handle}`;
      const incomingPipe = result.layers["CONDUITE"]?.find(
        (p) => (p as any).aval === nodeName,
      );
      const nodeFlow = incomingPipe ? incomingPipe.length * specificFlow : 0;

      return {
        "Numéro de nœud": nodeName,
        X: node.centerX?.toFixed(2) || "N/A",
        Y: node.centerY?.toFixed(2) || "N/A",
        Z: node.altitude?.toFixed(2) || "N/A",
        "Pression (mCE)": pressionMinimale.toFixed(2),
        "Débit (L/s)": nodeFlow > 0 ? nodeFlow.toFixed(4) : "0.0000",
      };
    });
    const wsNoeud = XLSX.utils.json_to_sheet(noeudData);
    XLSX.utils.book_append_sheet(wb, wsNoeud, "Noeuds");

    // Pipes Sheet
    const pipes = result.layers["CONDUITE"] || [];
    const pipeData = getSortedItems(pipes, "CONDUITE").map((pipe) => {
      const q_ls = pipe.length * specificFlow;
      const q_m3s = q_ls / 1000;
      const d_m = 1.13 * Math.sqrt(q_m3s);
      const d_mm = d_m * 1000;
      const area = Math.PI * Math.pow(d_m / 2, 2);
      const v = area > 0 ? q_m3s / area : 0;

      return {
        "Nœud amont": (pipe as any).amont || "-",
        "Nœud aval": (pipe as any).aval || "-",
        "Diamètre (mm)": d_mm.toFixed(2),
        "Longueur (m)": pipe.length.toFixed(2),
        "Vitesse (m/s)": v.toFixed(2),
        "Débit (L/s)": q_ls.toFixed(4),
      };
    });
    const wsPipe = XLSX.utils.json_to_sheet(pipeData);
    XLSX.utils.book_append_sheet(wb, wsPipe, "Conduites");

    // Reservoir Sheet
    const reservoirData = [
      {
        "Volume du Réservoir (m³)": hydraulicCalculations.vr.toFixed(2),
      },
    ];
    const wsReservoir = XLSX.utils.json_to_sheet(reservoirData);
    XLSX.utils.book_append_sheet(wb, wsReservoir, "Réservoir");

    XLSX.writeFile(wb, "Resultats_Monitor.xlsx");
  };

  const exportWaterCADScript = async () => {
    if (!result) return;

    // Generate nodes data
    const nodes = result.layers["NOEUD"] || [];
    const noeudData = getSortedItems(nodes, "NOEUD").map((node) => {
      const nodeName = node.label || `Noeud #${node.handle}`;
      const incomingPipe = result.layers["CONDUITE"]?.find(
        (p) => (p as any).aval === nodeName,
      );
      const nodeFlow = incomingPipe ? incomingPipe.length * specificFlow : 0;

      return {
        "Numéro de nœud": nodeName,
        X: node.centerX || 0,
        Y: node.centerY || 0,
        Z: node.altitude || 0,
        Pression: pressionMinimale,
        Débit: nodeFlow,
      };
    });

    // Generate pipes data
    const pipes = result.layers["CONDUITE"] || [];
    const pipeData = getSortedItems(pipes, "CONDUITE").map((pipe) => {
      const q_ls = pipe.length * specificFlow;
      const q_m3s = q_ls / 1000;
      const d_m = 1.13 * Math.sqrt(q_m3s);
      const d_mm = d_m * 1000;
      const area = Math.PI * Math.pow(d_m / 2, 2);
      const v = area > 0 ? q_m3s / area : 0;

      return {
        "Nœud amont": (pipe as any).amont || "-",
        "Nœud aval": (pipe as any).aval || "-",
        Diamètre: d_mm,
        Longueur: pipe.length,
        Vitesse: v,
        Débit: q_ls,
      };
    });

    const scriptContent = `
# ==============================================================================
# SCRIPT D'AUTOMATISATION WATERCAD / WATERGEMS
# Généré automatiquement depuis l'application
# ==============================================================================

import sys
import subprocess
import os
import json

# --- DONNÉES INJECTÉES ---
NODES_DATA = ${JSON.stringify(noeudData, null, 2)}

PIPES_DATA = ${JSON.stringify(pipeData, null, 2)}

def install_requirements():
    """
    ÉTAPE 0 - AUTO-INSTALLATION :
    Vérifie la présence des bibliothèques nécessaires (pyshp, pythonnet).
    Si l'une d'elles est manquante, installe automatiquement via pip.
    """
    import subprocess
    import sys

    required_packages = ['pyshp', 'pythonnet', 'xlwt']
    missing_packages = []
    
    for package in required_packages:
        try:
            if package == 'pythonnet':
                __import__('clr')
            elif package == 'pyshp':
                __import__('shapefile')
            else:
                __import__(package)
        except Exception as e:
            missing_packages.append(package)
    
    if missing_packages:
        print(f"[INFO] Installation des bibliotheques manquantes : {', '.join(missing_packages)}...")
        try:
            subprocess.check_call([sys.executable, '-m', 'pip', 'install', *missing_packages])
            print("[INFO] Installation terminee avec succes.")
        except Exception as e:
            print(f"[ERREUR] Impossible d'installer les dependances : {e}")
            sys.exit(1)

def process_and_export_data(nodes_data, pipes_data, output_dir):
    """
    ÉTAPE 1 - TRAITEMENT ET MAPPING DES DONNÉES :
    Utilise pyshp pour exporter les données en format Esri Shapefile (.shp),
    et xlwt/csv pour exporter en Excel (.xls) et CSV.
    """
    try:
        import shapefile
        import xlwt
        import csv
        import os
        
        # Chemins de base pour les shapefiles (sans extension)
        shp_j_base = os.path.join(output_dir, "jonctions")
        shp_p_base = os.path.join(output_dir, "pipes")
        
        # Chemins pour Excel et CSV
        excel_j_path = os.path.join(output_dir, "jonction.xls")
        excel_p_path = os.path.join(output_dir, "pipe.xls")
        csv_j_path = os.path.join(output_dir, "jonction.csv")
        csv_p_path = os.path.join(output_dir, "pipe.csv")
        
        # --- EXCEL & CSV ---
        wb_j = xlwt.Workbook()
        ws_j = wb_j.add_sheet('Junctions')
        headers_j = ['Label', 'X', 'Y', 'Elévation', 'Pression', 'Débit']
        for col, h in enumerate(headers_j): ws_j.write(0, col, h)
            
        wb_p = xlwt.Workbook()
        ws_p = wb_p.add_sheet('Pipes')
        headers_p = ['Label', 'Start Node', 'Stop Node', 'Diamètre', 'Longueur', 'Vitesse', 'Débit']
        for col, h in enumerate(headers_p): ws_p.write(0, col, h)
            
        with open(csv_j_path, 'w', newline='', encoding='utf-8-sig') as fj:
            writer_j = csv.writer(fj, delimiter=',')
            writer_j.writerow(headers_j)
            row = 1
            for node in nodes_data:
                label = str(node.get('Numéro de nœud', ''))
                x = node.get('X', '')
                y = node.get('Y', '')
                z = node.get('Z', '')
                p = node.get('Pression', '')
                d = node.get('Débit', '')
                ws_j.write(row, 0, label)
                ws_j.write(row, 1, x)
                ws_j.write(row, 2, y)
                ws_j.write(row, 3, z)
                ws_j.write(row, 4, p)
                ws_j.write(row, 5, d)
                writer_j.writerow([label, x, y, z, p, d])
                row += 1
                
        with open(csv_p_path, 'w', newline='', encoding='utf-8-sig') as fp:
            writer_p = csv.writer(fp, delimiter=',')
            writer_p.writerow(headers_p)
            row = 1
            for pipe in pipes_data:
                amont = str(pipe.get('Nœud amont', ''))
                aval = str(pipe.get('Nœud aval', ''))
                label = f"P-{amont}-{aval}"
                diam = pipe.get('Diamètre', '')
                longueur = pipe.get('Longueur', '')
                vitesse = pipe.get('Vitesse', '')
                debit = pipe.get('Débit', '')
                ws_p.write(row, 0, label)
                ws_p.write(row, 1, amont)
                ws_p.write(row, 2, aval)
                ws_p.write(row, 3, diam)
                ws_p.write(row, 4, longueur)
                ws_p.write(row, 5, vitesse)
                ws_p.write(row, 6, debit)
                writer_p.writerow([label, amont, aval, diam, longueur, vitesse, debit])
                row += 1
                
        wb_j.save(excel_j_path)
        wb_p.save(excel_p_path)
        
        # --- SHAPEFILES ---
        w_j = shapefile.Writer(shp_j_base, shapeType=shapefile.POINT)
        w_j.field('Label', 'C', size=50)
        w_j.field('X', 'F', decimal=8)
        w_j.field('Y', 'F', decimal=8)
        w_j.field('Elevation', 'F', decimal=8)
        w_j.field('Pressure', 'F', decimal=8)
        w_j.field('Demand', 'F', decimal=8)
        
        for node in nodes_data:
            label = str(node.get('Numéro de nœud', ''))
            try: x = float(node.get('X', 0) or 0)
            except: x = 0.0
            try: y = float(node.get('Y', 0) or 0)
            except: y = 0.0
            try: z = float(node.get('Z', 0) or 0)
            except: z = 0.0
            try: p = float(node.get('Pression', 0) or 0)
            except: p = 0.0
            try: d = float(node.get('Débit', 0) or 0)
            except: d = 0.0
            
            w_j.point(x, y)
            w_j.record(label, x, y, z, p, d)
        w_j.close()
        
        node_coords = {}
        for node in nodes_data:
            label = str(node.get('Numéro de nœud', ''))
            try: x = float(node.get('X', 0) or 0)
            except: x = 0.0
            try: y = float(node.get('Y', 0) or 0)
            except: y = 0.0
            node_coords[label] = (x, y)
            
        w_p = shapefile.Writer(shp_p_base, shapeType=shapefile.POLYLINE)
        w_p.field('Label', 'C', size=50)
        w_p.field('StartNode', 'C', size=50)
        w_p.field('StopNode', 'C', size=50)
        w_p.field('Diameter', 'F', decimal=8)
        w_p.field('Length', 'F', decimal=8)
        w_p.field('Velocity', 'F', decimal=8)
        w_p.field('Flow', 'F', decimal=8)
        
        for pipe in pipes_data:
            amont = str(pipe.get('Nœud amont', ''))
            aval = str(pipe.get('Nœud aval', ''))
            label = f"P-{amont}-{aval}"
            try: diam = float(pipe.get('Diamètre', 0) or 0)
            except: diam = 0.0
            try: longueur = float(pipe.get('Longueur', 0) or 0)
            except: longueur = 0.0
            try: vitesse = float(pipe.get('Vitesse', 0) or 0)
            except: vitesse = 0.0
            try: debit = float(pipe.get('Débit', 0) or 0)
            except: debit = 0.0
            
            if amont in node_coords and aval in node_coords:
                w_p.line([[node_coords[amont], node_coords[aval]]])
            else:
                w_p.line([[[0,0], [0,0]]])
                
            w_p.record(label, amont, aval, diam, longueur, vitesse, debit)
        w_p.close()
        
        return True
    except Exception as e:
        print(f"[ERREUR] Erreur lors du traitement des donnees : {e}")
        return False

def launch_watercad():
    """
    ÉTAPE 2 - LANCEUR DU LOGICIEL :
    Lance l'exécutable WaterCAD.
    """
    try:
        # Chemin vers l'exécutable WaterGEMS/WaterCAD
        watercad_path = r"${watercadPath}"
        
        if os.path.exists(watercad_path):
            print(f"[INFO] Lancement de WaterCAD depuis : {watercad_path}")
            subprocess.Popen([watercad_path])
        else:
            print(f"[AVERTISSEMENT] L'executable WaterCAD n'a pas ete trouve a l'emplacement : {watercad_path}")
    except Exception as e:
        print(f"[ERREUR] Impossible de lancer WaterCAD : {e}")

def interact_with_waterobjects(project_path):
    """
    ÉTAPE 3 - SDK WATEROBJECTS.NET (AVANCÉ) :
    Structure de code utilisant pythonnet pour interagir avec l'API de WaterCAD.
    """
    try:
        import clr
        
        # Ajout des références aux DLLs de Bentley WaterObjects.NET
        dll_path = os.path.dirname(r"${watercadPath}")
        sys.path.append(dll_path)
    except Exception as e:
        print(f"[AVERTISSEMENT] Impossible de charger WaterObjects.NET : {e}")
        print("[INFO] Cette etape est optionnelle et necessite une installation complete de WaterCAD/WaterGEMS avec le SDK.")

if __name__ == "__main__":
    print("==================================================")
    print("DEBUT DU TRAITEMENT WATERCAD")
    print("==================================================")
    
    # 0. Vérification et installation des dépendances
    print("\\n[1/4] Verification des dependances Python...")
    install_requirements()
    
    # Dossier d'export (dossier courant du script)
    output_directory = os.path.dirname(os.path.abspath(__file__))
    
    # 1. Traitement et export des données
    print("\\n[2/4] Traitement des donnees et creation des fichiers (Shapefile, Excel, CSV)...")
    success = process_and_export_data(NODES_DATA, PIPES_DATA, output_directory)
    if success:
        print(f"[SUCCES] Fichiers generes dans : {output_directory}")
        print("  - jonctions.shp / pipes.shp (Shapefiles - Recommande)")
        print("  - jonction.xls / pipe.xls (Excel 97-2003)")
        print("  - jonction.csv / pipe.csv (CSV)")
    
    # 2. Lancement de WaterCAD
    print("\\n[3/4] Lancement de l'application WaterCAD...")
    launch_watercad()
    
    # 3. Instructions pour l'importation manuelle
    print("\\n[4/4] Instructions d'importation dans WaterCAD...")
    print("--------------------------------------------------")
    print("Pour importer ces donnees dans WaterCAD, utilisez l'outil ModelBuilder :")
    print("1. Dans WaterCAD, allez dans l'onglet 'Tools' > 'ModelBuilder'.")
    print("2. Cliquez sur 'New' pour creer une nouvelle connexion.")
    print("3. Choisissez 'Esri Shapefiles' dans la liste (ou 'Excel 2003/XP/2000/97 (8.0)' si vous preferez).")
    print(f"4. Cliquez sur Browse et selectionnez le dossier contenant les fichiers .shp (ou les fichiers .xls).")
    print("5. A l'etape de selection des tables, cochez les tables correspondantes.")
    print("6. Suivez l'assistant pour mapper les colonnes.")
    print("7. Terminez l'assistant (Build Model).")
    print("--------------------------------------------------")
    
    print("\\n==================================================")
    print("TRAITEMENT TERMINE")
    print("==================================================")
`;

    const appUrl = window.location.origin;
    const batContent = `@echo off
title Export WaterCAD
color 0B
echo ==============================================================================
echo LANCEMENT DE L'EXPORT WATERCAD
echo ==============================================================================
echo.

:: Verification si le fichier a bien ete extrait du ZIP
IF NOT EXIST "%~dp0watercad_sync.py" (
    echo [ERREUR CRITIQUE] Le fichier watercad_sync.py est introuvable.
    echo.
    echo Il semble que vous ayez lance ce fichier directement depuis le dossier ZIP
    echo sans l'avoir extrait au prealable.
    echo.
    echo [SOLUTION] :
    echo 1. Fermez cette fenetre.
    echo 2. Faites un clic droit sur le fichier "WaterCAD_Export.zip".
    echo 3. Choisissez "Extraire tout..." et validez.
    echo 4. Allez dans le nouveau dossier cree et lancez le fichier .bat.
    echo.
    pause
    exit /b 1
)

:: 1. Chercher l'executable Python (version 3.6 minimum requise pour les f-strings)
set PYTHON_CMD=python
python -c "import sys; sys.exit(0 if sys.version_info >= (3,6) else 1)" >nul 2>&1
IF %ERRORLEVEL% EQU 0 GOTO :RUN_SCRIPT

set PYTHON_CMD=py
py -c "import sys; sys.exit(0 if sys.version_info >= (3,6) else 1)" >nul 2>&1
IF %ERRORLEVEL% EQU 0 GOTO :RUN_SCRIPT

:: Si on arrive ici, Python n'est pas installe ou la version est trop ancienne
echo [INFO] Python 3.6+ n'est pas detecte sur ce systeme.

IF NOT EXIST "%~dp0python-3.12.2-amd64.exe" (
    echo [INFO] Telechargement de l'installateur Python en cours...
    curl -L -o "%~dp0python-3.12.2-amd64.exe" "https://www.python.org/ftp/python/3.12.2/python-3.12.2-amd64.exe"
    IF %ERRORLEVEL% NEQ 0 (
        echo [ERREUR] Le telechargement a echoue.
        echo Veuillez telecharger et installer Python manuellement depuis https://www.python.org/downloads/
        pause
        exit /b 1
    )
)

echo [INFO] Installation de Python en cours...
echo [INFO] L'interface d'installation de Python va s'ouvrir.
echo [INFO] VEUILLEZ SUIVRE LES INSTRUCTIONS A L'ECRAN.
echo [IMPORTANT] N'oubliez pas de cocher "Add Python to PATH" si l'option apparait !

:: Lancement de l'installateur avec l'interface graphique normale
start /wait "" "%~dp0python-3.12.2-amd64.exe"

echo.
echo ==============================================================================
echo [FIN DE L'INSTALLATION]
echo Si l'installation s'est terminee avec succes, Windows a besoin de 
echo rafraichir ses parametres pour detecter Python.
echo.
echo [ACTION REQUISE] :
echo 1. Fermez cette fenetre noire.
echo 2. Double-cliquez a nouveau sur ce fichier .bat pour lancer l'export.
echo ==============================================================================
echo.
pause
exit /b 0

:RUN_SCRIPT
echo [INFO] Execution du script avec %PYTHON_CMD%...
echo [INFO] Veuillez patienter pendant le traitement (cela peut prendre quelques instants)...
echo.

:: 2. Executer le script Python
%PYTHON_CMD% "%~dp0watercad_sync.py"

IF %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERREUR] Une erreur s'est produite lors de l'execution du script.
) ELSE (
    echo.
    echo [SUCCES] Traitement termine !
)

echo.
pause
exit /b 0
`;

    const zip = new JSZip();
    zip.file("watercad_sync.py", scriptContent);
    zip.file("run_watercad_export.bat", batContent);

    const content = await zip.generateAsync({ type: "blob" });

    // Dans un iframe cross-origin (comme AI Studio), showSaveFilePicker est bloqué.
    // On utilise donc la méthode de téléchargement classique.
    const url = URL.createObjectURL(content);
    const a = document.createElement("a");
    a.href = url;
    a.download = "WaterCAD_Export.zip";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setBatMessage(
      "Veuillez dézippé le dossier et réexécuter le bat pour que Windows prenne en charge les nouvelles modifications.",
    );
  };

  const exportToExcel = async (customFileName?: string) => {
    const wb = XLSX.utils.book_new();

    if (mode === "dxf" && result) {
      // Habitations Sheet
      const habData = getSortedItems(
        result.layers["LOT_HABITATION"] || [],
        "LOT_HABITATION",
      ).map((lot) => ({
        "Numéro / Nom": lot.label || `Lot #${lot.handle}`,
        "Surface (m²)": lot.area.toFixed(2),
        "Périmètre (m)": lot.perimeter.toFixed(2),
        "Dotation (L/j)": (dotationRatio * bruteDensity * lot.area).toFixed(0),
      }));
      const wsHab = XLSX.utils.json_to_sheet(habData);
      XLSX.utils.book_append_sheet(wb, wsHab, "Habitations");

      // Equipements Sheet
      const equipData = getSortedItems(
        result.layers["LOT_EQUIPEMENT"] || [],
        "LOT_EQUIPEMENT",
      ).map((lot) => {
        const config = lotConfigs[lot.handle] || {
          standardKey: "MARKET",
          quantity: 1,
        };
        const standard =
          WATER_STANDARDS[config.standardKey as keyof typeof WATER_STANDARDS];
        let dotation = 0;
        if (standard.unit.includes("m²")) {
          dotation = standard.value * lot.area;
        } else {
          dotation = standard.value * config.quantity;
        }

        return {
          "Nom / Numéro": lot.label || `Équip. #${lot.handle}`,
          Type: standard.label,
          "Surface (m²)": lot.area.toFixed(2),
          "Quantité Spécifiée": config.quantity,
          Unité: standard.unit,
          "Dotation (L/j)": dotation.toFixed(0),
        };
      });
      const wsEquip = XLSX.utils.json_to_sheet(equipData);
      XLSX.utils.book_append_sheet(wb, wsEquip, "Equipements");

      // Conduites Sheet
      const conduiteData = getSortedItems(
        result.layers["CONDUITE"] || [],
        "CONDUITE",
      ).map((pipe) => {
        const q_ls = pipe.length * specificFlow;
        const q_m3s = q_ls / 1000;
        const d_m = 1.13 * Math.sqrt(q_m3s);
        const d_mm = d_m * 1000;

        return {
          Amont: (pipe as any).amont || "?",
          Aval: (pipe as any).aval || "?",
          "Diamètre (mm)": d_mm.toFixed(2),
          "Longueur (m)": pipe.length.toFixed(2),
          "Débit Spécifique (L/s/m)": specificFlow.toFixed(6),
          "Débit Segment (L/s)": q_ls.toFixed(4),
        };
      });
      const wsConduite = XLSX.utils.json_to_sheet(conduiteData);
      XLSX.utils.book_append_sheet(wb, wsConduite, "Conduites (Réseau)");

      // Noeuds Sheet
      const nodes = result.layers["NOEUD"] || [];
      const noeudData = getSortedItems(nodes, "NOEUD").map((node) => {
        const nodeName = node.label || `Noeud #${node.handle}`;
        const incomingPipe = result.layers["CONDUITE"]?.find(
          (p) => (p as any).aval === nodeName,
        );
        const nodeFlow = incomingPipe ? incomingPipe.length * specificFlow : 0;

        return {
          "Nom / ID": nodeName,
          "Coordonnée X": node.centerX?.toFixed(2) || "N/A",
          "Coordonnée Y": node.centerY?.toFixed(2) || "N/A",
          "Altitude (m)": node.altitude?.toFixed(2) || "-",
          "Débit Segment (L/s)": nodeFlow > 0 ? nodeFlow.toFixed(4) : "-",
        };
      });
      const wsNoeud = XLSX.utils.json_to_sheet(noeudData);
      XLSX.utils.book_append_sheet(wb, wsNoeud, "Noeuds (Points)");
    } else if (mode === "manual") {
      // Manual Equipments Sheet
      const equipData = manualEquipments.map((eq) => {
        const standard =
          WATER_STANDARDS[eq.standardKey as keyof typeof WATER_STANDARDS];
        return {
          "Type d'Équipement": standard.label,
          Quantité: eq.quantity,
          Unité: standard.unit,
          "Norme (L/j/unité)": standard.value,
          "Dotation Totale (L/j)": (standard.value * eq.quantity).toFixed(0),
        };
      });
      const wsEquip = XLSX.utils.json_to_sheet(equipData);
      XLSX.utils.book_append_sheet(wb, wsEquip, "Équipements Manuels");
    }

    // Synthesis Sheet
    const synthesisData = [
      {
        Paramètre: "Mode d'Analyse",
        Valeur: mode === "manual" ? "Saisie Manuelle" : "Analyse DXF",
        Unité: "-",
      },
      {
        Paramètre: "Population Initiale (P0)",
        Valeur: mode === "manual" ? manualP0 : dxfP0,
        Unité: "hab",
      },
      {
        Paramètre: "Taux de Croissance (r)",
        Valeur: mode === "manual" ? manualGrowthRate : growthRate,
        Unité: "%",
      },
      {
        Paramètre: "Horizon (n)",
        Valeur: mode === "manual" ? manualHorizon : horizon,
        Unité: "ans",
      },
      {
        Paramètre: "Population Horizon (Pt)",
        Valeur: mode === "manual" ? ptManual : ptDXF,
        Unité: "hab",
      },
      {
        Paramètre: "Dotation de Base",
        Valeur: mode === "manual" ? manualDotation : dotationRatio,
        Unité: "L/j/hab",
      },
      {
        Paramètre: "Besoin Journalier Total (Qmj)",
        Valeur: totalDotation.toFixed(0),
        Unité: "L/j",
      },
      {
        Paramètre: "Débit Moyen Horaire (Qmh)",
        Valeur: hydraulicCalculations.qmh_ls.toFixed(3),
        Unité: "L/s",
      },
      {
        Paramètre: "Coefficient de pointe journalier (Kj)",
        Valeur: kj,
        Unité: "-",
      },
      {
        Paramètre: "Coefficient horaire (Kh)",
        Valeur: hydraulicCalculations.kh.toFixed(2),
        Unité: "-",
      },
      {
        Paramètre: "Débit de Pointe (Qp)",
        Valeur: hydraulicCalculations.qp.toFixed(3),
        Unité: "L/s",
      },
      {
        Paramètre: "Volume de Régulation (Vc)",
        Valeur: hydraulicCalculations.vc.toFixed(2),
        Unité: "m³",
      },
      { Paramètre: "Réserve Incendie (Vi)", Valeur: vi, Unité: "m³" },
      {
        Paramètre: "Réserve de Sécurité (Vs)",
        Valeur: hydraulicCalculations.vs.toFixed(2),
        Unité: "m³",
      },
      {
        Paramètre: "Volume Total Réservoir (Vr)",
        Valeur: Math.ceil(hydraulicCalculations.vr),
        Unité: "m³",
      },
    ];
    const wsSynth = XLSX.utils.json_to_sheet(synthesisData);
    XLSX.utils.book_append_sheet(wb, wsSynth, "Synthèse Hydraulique");

    const defaultFileName =
      mode === "manual"
        ? "Simulation_Hydraulique_Manuelle"
        : `Analyse_Hydraulique_${result?.filename.split(".")[0] || "DXF"}`;
    const fileName = customFileName || defaultFileName;

    try {
      XLSX.writeFile(wb, `${fileName}.xlsx`);
    } catch (err) {
      console.error("Erreur lors de la sauvegarde Excel:", err);
    }
  };

  const exportToWord = async (customFileName?: string) => {
    const defaultFileName =
      mode === "manual"
        ? "Simulation_Hydraulique_Manuelle"
        : `Note_de_Calcul_${result?.filename.split(".")[0] || "Hydraulique"}`;
    const fileName = customFileName || defaultFileName;
    const dateStr = new Date().toLocaleDateString("fr-FR");
    const refStr = `HYDRA-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

    const doc = new Document({
      sections: [
        {
          properties: {},
          children: [
            new Paragraph({
              text: "NOTE DE CALCUL",
              heading: HeadingLevel.HEADING_1,
              alignment: AlignmentType.CENTER,
              spacing: { after: 200 },
            }),
            new Paragraph({
              text: "Dimensionnement Hydraulique Urbaine",
              heading: HeadingLevel.HEADING_2,
              alignment: AlignmentType.CENTER,
              spacing: { after: 400 },
            }),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({ text: `Réf: ${refStr}`, bold: true, size: 20 }),
                new TextRun({ text: `\nDate: ${dateStr}`, size: 20 }),
              ],
              spacing: { after: 600 },
            }),

            new Paragraph({
              text: "01. INTRODUCTION ET HYPOTHÈSES",
              heading: HeadingLevel.HEADING_3,
              spacing: { before: 400, after: 200 },
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({ text: "Projet", bold: true }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: result?.filename || "Saisie Manuelle",
                        }),
                      ],
                    }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Population Initiale (P0)",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: `${mode === "manual" ? manualP0 : dxfP0} hab`,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Taux de Croissance (r)",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: `${mode === "manual" ? manualGrowthRate : growthRate} %`,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({ text: "Horizon (n)", bold: true }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: `${mode === "manual" ? manualHorizon : horizon} ans`,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Population Horizon (Pt)",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: `${mode === "manual" ? ptManual : ptDXF} hab`,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Dotation de Base",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: `${mode === "manual" ? manualDotation : dotationRatio} L/j/hab`,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),

            new Paragraph({
              text: "02. SYNTHÈSE DES BESOINS EN EAU",
              heading: HeadingLevel.HEADING_3,
              spacing: { before: 400, after: 200 },
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Besoin Journalier Total (Qmj)",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: `${totalDotation.toFixed(0)} L/j`,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Débit Moyen Horaire (Qmh)",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: `${hydraulicCalculations.qmh_ls.toFixed(3)} L/s`,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Coefficient de pointe journalier (Kj)",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [new Paragraph({ text: `${kj}` })],
                    }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Coefficient horaire (Kh)",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: `${hydraulicCalculations.kh.toFixed(2)}`,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Débit de Pointe (Qp)",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: `${hydraulicCalculations.qp.toFixed(3)} L/s`,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),

            new Paragraph({
              text: "03. DIMENSIONNEMENT DU RÉSERVOIR",
              heading: HeadingLevel.HEADING_3,
              spacing: { before: 400, after: 200 },
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Volume de Régulation (Vc)",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: `${hydraulicCalculations.vc.toFixed(2)} m³`,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Réserve Incendie (Vi)",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [new Paragraph({ text: `${vi} m³` })],
                    }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Réserve de Sécurité (Vs)",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: `${hydraulicCalculations.vs.toFixed(2)} m³`,
                        }),
                      ],
                    }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: "Volume Total Réservoir (Vr)",
                              bold: true,
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      children: [
                        new Paragraph({
                          text: `${Math.ceil(hydraulicCalculations.vr)} m³`,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),

            new Paragraph({
              children: [
                new TextRun({
                  text: "\n\nCe document constitue une note de calcul préliminaire générée par HydraEngine v1.1. Les résultats doivent être validés par un ingénieur conseil.",
                  italics: true,
                  size: 18,
                }),
              ],
              spacing: { before: 800 },
            }),
          ],
        },
      ],
    });

    try {
      const blob = await Packer.toBlob(doc);
      saveAs(blob, `${fileName}.docx`);
    } catch (err) {
      console.error("Erreur lors de la sauvegarde Word:", err);
    }
  };

  const handleExportClick = (type: "excel" | "word") => {
    const defaultName =
      type === "excel"
        ? mode === "manual"
          ? "Simulation_Hydraulique_Manuelle"
          : `Analyse_Hydraulique_${result?.filename.split(".")[0] || "DXF"}`
        : mode === "manual"
          ? "Simulation_Hydraulique_Manuelle"
          : `Note_de_Calcul_${result?.filename.split(".")[0] || "Hydraulique"}`;

    setSaveAsFilename(defaultName);
    setSaveAsModal({ isOpen: true, type, defaultName });
  };

  const handleSaveAsConfirm = () => {
    if (!saveAsModal) return;

    const finalName = saveAsFilename.trim() || saveAsModal.defaultName;

    if (saveAsModal.type === "excel") {
      exportToExcel(finalName);
    } else {
      exportToWord(finalName);
    }

    setSaveAsModal(null);
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && droppedFile.name.toLowerCase().endsWith(".dxf")) {
      setFile(droppedFile);
      setError(null);
    } else {
      setError("Veuillez sélectionner un fichier .DXF valide.");
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile && selectedFile.name.toLowerCase().endsWith(".dxf")) {
      setFile(selectedFile);
      setError(null);
    } else {
      setError("Veuillez sélectionner un fichier .DXF valide.");
    }
  };

  const analyzeFile = async (retryCount = 0, fileToAnalyze = file) => {
    if (!fileToAnalyze) return;

    setIsUploading(true);
    setError(null);
    if (retryCount === 0) {
      setUploadProgress(0);
      setEstimatedTimeLeft(12); // Initial estimate
    }

    const progressInterval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 95) return prev;
        return prev + (95 - prev) * 0.15;
      });
      setEstimatedTimeLeft((prev) => Math.max(1, prev - 1));
    }, 1000);

    const formData = new FormData();
    formData.append("file", fileToAnalyze);

    try {
      // First, try a simple GET to establish session if needed
      if (retryCount === 0) {
        await fetch("/api/health", { credentials: "include" }).catch(() => {});
      }

      const response = await fetch(`/api/analyze?t=${Date.now()}`, {
        method: "POST",
        body: formData,
        credentials: "include",
        headers: {
          Accept: "application/json",
        },
      }).catch((err) => {
        console.error("Fetch error:", err);
        throw new Error(
          "Erreur de connexion au serveur (Failed to fetch). Le fichier est peut-être trop volumineux, ou l'analyse a pris trop de temps.",
        );
      });

      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await response.text();

        // If we get the "Cookie check" page, try again up to 3 times
        if (text.includes("Cookie check")) {
          if (retryCount < 3) {
            clearInterval(progressInterval);
            const delay = (retryCount + 1) * 1000;
            console.log(
              `Establishing session (attempt ${retryCount + 1}), retrying in ${delay}ms...`,
            );
            await new Promise((resolve) => setTimeout(resolve, delay));
            return analyzeFile(retryCount + 1, fileToAnalyze);
          } else {
            // Session expired or proxy needs to refresh cookie. Force a page reload.
            console.warn(
              "Session expired. Reloading page to refresh cookie...",
            );
            window.location.reload();
            return;
          }
        }

        const snippet = text.substring(0, 100).replace(/<[^>]*>/g, "");
        console.error("Non-JSON response received:", text.substring(0, 500));
        throw new Error(
          `Le serveur a renvoyé du HTML (${response.status}). Cela arrive souvent lors de la première connexion ou si la session a expiré. Veuillez réessayer dans quelques secondes. (Snippet: ${snippet})`,
        );
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erreur lors de l'analyse du fichier");
      }

      setUploadProgress(100);
      setEstimatedTimeLeft(0);

      // Small delay to show 100%
      await new Promise((resolve) => setTimeout(resolve, 500));

      setResult(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      clearInterval(progressInterval);
      setIsUploading(false);
    }
  };

  const handleExecuteExample = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setIsUploading(true);
      setError(null);
      const response = await fetch("/Exemple.dxf");
      if (!response.ok) throw new Error("Failed to fetch Exemple.dxf");
      const blob = await response.blob();
      const exampleFile = new window.File([blob], "Exemple.dxf", {
        type: "application/dxf",
      });
      setFile(exampleFile);
      analyzeFile(0, exampleFile);
    } catch (err) {
      console.error(err);
      setError("Erreur lors du chargement du fichier exemple.");
      setIsUploading(false);
    }
  };

  const toggleLayer = (layerName: string) => {
    setExpandedLayers((prev) => ({
      ...prev,
      [layerName]: !prev[layerName],
    }));
  };

  // Compute usage grouping
  const usageGroups = result
    ? Object.entries(result.layers).reduce(
        (acc, [layerName, entities]) => {
          (entities as Entity[]).forEach((entity) => {
            const label = entity.label || "";
            const layerUpper = layerName.toUpperCase();
            const labelLower = label.toLowerCase();

            // Categorization logic: check layer name first, then label
            let category = "Autre";

            if (
              layerUpper.includes("HAB") ||
              layerUpper.includes("LOT") ||
              labelLower.includes("lot") ||
              labelLower.includes("hab") ||
              labelLower.includes("maison")
            ) {
              category = "Habitation";
            } else if (
              layerUpper.includes("EQUIP") ||
              labelLower.includes("ecole") ||
              labelLower.includes("hopital") ||
              labelLower.includes("stade") ||
              labelLower.includes("equipement")
            ) {
              category = "Équipement";
            } else if (
              layerUpper.includes("VERT") ||
              layerUpper.includes("PARC") ||
              labelLower.includes("vert") ||
              labelLower.includes("parc") ||
              labelLower.includes("jardin") ||
              labelLower.includes("place")
            ) {
              category = "Espace Vert";
            } else if (
              layerUpper.includes("ROUTE") ||
              layerUpper.includes("VOIRIE") ||
              labelLower.includes("route") ||
              labelLower.includes("voirie") ||
              labelLower.includes("rue")
            ) {
              category = "Voirie";
            }

            if (!acc[category])
              acc[category] = { count: 0, area: 0, items: [] };
            acc[category].count += 1;
            acc[category].area += entity.area;
            acc[category].items.push(entity);
          });
          return acc;
        },
        {} as Record<string, { count: number; area: number; items: Entity[] }>,
      )
    : null;

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case "Habitation":
        return (
          <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
            <FileText size={18} />
          </div>
        );
      case "Équipement":
        return (
          <div className="p-2 bg-orange-100 text-orange-600 rounded-lg">
            <Layers size={18} />
          </div>
        );
      case "Espace Vert":
        return (
          <div className="p-2 bg-green-100 text-green-600 rounded-lg">
            <CheckCircle2 size={18} />
          </div>
        );
      case "Voirie":
        return (
          <div className="p-2 bg-gray-100 text-gray-600 rounded-lg">
            <Ruler size={18} />
          </div>
        );
      default:
        return (
          <div className="p-2 bg-slate-100 text-slate-400 rounded-lg">
            <Info size={18} />
          </div>
        );
    }
  };

  return (
    <div
      className={cn(
        "min-h-screen font-sans relative overflow-hidden transition-colors duration-700 print:bg-transparent print:min-h-0 print:overflow-visible",
        (mode === "dxf" || mode === "manual") && !result
          ? "text-blue-950 selection:bg-blue-950/30 selection:text-blue-950"
          : "bg-[#e0e5ec] text-[#141414] selection:bg-[#141414] selection:text-[#E4E3E0]",
      )}
    >
      {/* Background elements */}
      {(mode === "dxf" || mode === "manual") && !result ? (
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden bg-gradient-to-tr from-[#0ea5e9] via-[#7dd3fc] to-[#fb923c]">
          <div className="absolute inset-0 backdrop-blur-[100px]"></div>
          {/* Grid lines */}
          <div
            className="absolute inset-0 opacity-20 blur-[1px]"
            style={{
              backgroundImage: `linear-gradient(to right, rgba(15, 23, 42, 0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.4) 1px, transparent 1px)`,
              backgroundSize: "80px 80px",
            }}
          ></div>
        </div>
      ) : (
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden bg-[#e0e5ec]">
          {/* 1. Topographic Texture (Light Gray) */}
          <div
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='400' height='400' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 200 Q 100 100, 200 200 T 400 200' fill='none' stroke='%239ba7b6' stroke-width='0.5'/%3E%3Cpath d='M0 300 Q 100 200, 200 300 T 400 300' fill='none' stroke='%239ba7b6' stroke-width='0.5'/%3E%3Cpath d='M0 100 Q 100 0, 200 100 T 400 100' fill='none' stroke='%239ba7b6' stroke-width='0.5'/%3E%3Cpath d='M0 250 Q 100 150, 200 250 T 400 250' fill='none' stroke='%239ba7b6' stroke-width='0.5'/%3E%3Cpath d='M0 150 Q 100 50, 200 150 T 400 150' fill='none' stroke='%239ba7b6' stroke-width='0.5'/%3E%3C/svg%3E")`,
              backgroundSize: "400px 400px",
            }}
          ></div>

          {/* 2. Graph Network (Light Gray) */}
          <div
            className="absolute inset-0 opacity-50"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='200' height='200' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='40' cy='50' r='1.5' fill='%2364748b'/%3E%3Ccircle cx='160' cy='100' r='1.5' fill='%2364748b'/%3E%3Ccircle cx='90' cy='150' r='1.5' fill='%2364748b'/%3E%3Ccircle cx='120' cy='40' r='1.5' fill='%2364748b'/%3E%3Cline x1='40' y1='50' x2='160' y2='100' stroke='%2394a3b8' stroke-width='0.5'/%3E%3Cline x1='160' y1='100' x2='90' y2='150' stroke='%2394a3b8' stroke-width='0.5'/%3E%3Cline x1='90' y1='150' x2='40' y2='50' stroke='%2394a3b8' stroke-width='0.5'/%3E%3Cline x1='120' y1='40' x2='40' y2='50' stroke='%2394a3b8' stroke-width='0.5'/%3E%3Cline x1='120' y1='40' x2='160' y2='100' stroke='%2394a3b8' stroke-width='0.5'/%3E%3C/svg%3E")`,
              backgroundSize: "200px 200px",
            }}
          ></div>

          {/* 3. 3D Cadastral/Hologram Plan (Bright Blue Lines) */}
          <div className="absolute left-[-5%] top-[-10%] w-[70%] h-[120%] opacity-80 perspective-[1200px]">
            <div
              className="w-full h-full"
              style={{
                transform: "rotateX(65deg) rotateZ(-35deg) scale(1.3)",
                backgroundImage: `linear-gradient(to right, rgba(59,130,246,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.4) 1px, transparent 1px)`,
                backgroundSize: "80px 80px",
              }}
            >
              {/* Glowing Hydraulic Network Lines - Complex */}
              <div className="absolute top-[25%] left-[15%] w-[45%] h-[2px] bg-blue-500 shadow-[0_0_20px_#3b82f6,0_0_5px_#60a5fa]"></div>
              <div className="absolute top-[25%] left-[60%] w-[2px] h-[45%] bg-blue-500 shadow-[0_0_20px_#3b82f6,0_0_5px_#60a5fa]"></div>
              <div className="absolute top-[70%] left-[35%] w-[25%] h-[2px] bg-blue-500 shadow-[0_0_20px_#3b82f6,0_0_5px_#60a5fa]"></div>
              <div className="absolute top-[45%] left-[35%] w-[2px] h-[25%] bg-blue-500 shadow-[0_0_20px_#3b82f6,0_0_5px_#60a5fa]"></div>
              <div className="absolute top-[35%] left-[25%] w-[2px] h-[35%] bg-cyan-400 shadow-[0_0_15px_#22d3ee,0_0_5px_#67e8f9]"></div>
              <div className="absolute top-[50%] left-[15%] w-[20%] h-[2px] bg-cyan-400 shadow-[0_0_15px_#22d3ee,0_0_5px_#67e8f9]"></div>

              {/* Additional complex lines */}
              <div className="absolute top-[15%] left-[30%] w-[2px] h-[20%] bg-blue-400 shadow-[0_0_15px_#3b82f6]"></div>
              <div className="absolute top-[15%] left-[30%] w-[15%] h-[2px] bg-blue-400 shadow-[0_0_15px_#3b82f6]"></div>
              <div className="absolute top-[60%] left-[45%] w-[20%] h-[2px] bg-cyan-500 shadow-[0_0_15px_#06b6d4]"></div>
              <div className="absolute top-[60%] left-[65%] w-[2px] h-[15%] bg-cyan-500 shadow-[0_0_15px_#06b6d4]"></div>
              <div className="absolute top-[85%] left-[20%] w-[30%] h-[2px] bg-blue-500 shadow-[0_0_20px_#3b82f6]"></div>
              <div className="absolute top-[75%] left-[20%] w-[2px] h-[10%] bg-blue-500 shadow-[0_0_20px_#3b82f6]"></div>

              {/* Nodes */}
              <div className="absolute top-[25%] left-[15%] w-3 h-3 bg-white rounded-full shadow-[0_0_20px_#ffffff,0_0_30px_#3b82f6] -translate-x-1.5 -translate-y-1.5"></div>
              <div className="absolute top-[25%] left-[60%] w-4 h-4 bg-blue-200 rounded-full shadow-[0_0_25px_#60a5fa,0_0_10px_#93c5fd] -translate-x-2 -translate-y-2"></div>
              <div className="absolute top-[70%] left-[60%] w-3 h-3 bg-white rounded-full shadow-[0_0_20px_#ffffff,0_0_30px_#3b82f6] -translate-x-1.5 -translate-y-1.5"></div>
              <div className="absolute top-[70%] left-[35%] w-3 h-3 bg-cyan-100 rounded-full shadow-[0_0_20px_#22d3ee,0_0_30px_#67e8f9] -translate-x-1.5 -translate-y-1.5"></div>
              <div className="absolute top-[35%] left-[25%] w-2 h-2 bg-white rounded-full shadow-[0_0_15px_#ffffff,0_0_20px_#22d3ee] -translate-x-1 -translate-y-1"></div>
              <div className="absolute top-[15%] left-[30%] w-2 h-2 bg-blue-100 rounded-full shadow-[0_0_15px_#93c5fd] -translate-x-1 -translate-y-1"></div>
              <div className="absolute top-[60%] left-[45%] w-2.5 h-2.5 bg-cyan-200 rounded-full shadow-[0_0_15px_#67e8f9] -translate-x-1.25 -translate-y-1.25"></div>
              <div className="absolute top-[85%] left-[50%] w-3 h-3 bg-blue-300 rounded-full shadow-[0_0_20px_#60a5fa] -translate-x-1.5 -translate-y-1.5"></div>
            </div>
          </div>

          {/* 4. Bright Orange Accent */}
          <div className="absolute bottom-[-15%] right-[-10%] w-[60%] h-[70%] bg-orange-500/30 rounded-full blur-[140px]"></div>
          <div className="absolute top-[10%] right-[5%] w-[30%] h-[40%] bg-orange-400/25 rounded-full blur-[120px]"></div>
        </div>
      )}

      {isMobile && (
        <div className="fixed inset-0 z-[100] bg-[#141414] text-[#E4E3E0] flex flex-col items-center justify-center p-8 text-center md:hidden">
          <Layers size={48} className="mb-6 text-blue-400" />
          <h2 className="text-2xl font-black uppercase tracking-tighter mb-4">
            Version Mobile en cours
          </h2>
          <p className="font-serif italic opacity-70 mb-8">
            HydraEngine est optimisé pour une utilisation sur grand écran
            (Tablette/Desktop) pour garantir la précision des calculs
            hydrauliques.
          </p>
          <button
            onClick={() => setIsMobile(false)}
            className="px-6 py-3 border border-[#E4E3E0] rounded-full text-[10px] font-bold uppercase tracking-widest hover:bg-[#E4E3E0] hover:text-[#141414] transition-all"
          >
            Continuer quand même
          </button>
        </div>
      )}
      {/* Header */}
      {!result && (
        <header className="px-10 py-8 flex justify-between items-center relative z-10">
          <div
            className="flex items-center gap-4 cursor-pointer group"
            onClick={() => setMode("home")}
          >
            <div className="w-12 h-12 bg-[#e0e5ec] rounded-xl flex items-center justify-center text-blue-600 shadow-[4px_4px_8px_#c3c8cf,-4px_-4px_8px_#fdffff] border border-white/10">
              <Layers size={24} strokeWidth={2} />
            </div>
            <div className="flex flex-col">
              <h1 className="text-xl font-bold tracking-tight text-[#2d3748]">
                HYDRAENGINE V1.1
              </h1>
              <p className="text-[10px] font-mono text-[#718096] uppercase tracking-widest">
                LOGICIEL D'INGÉNIERIE HYDRAULIQUE
              </p>
            </div>
          </div>
          {mode === 'home' && (
            <div className="absolute top-6 right-10 z-50 pointer-events-none bg-[#e0e5ec] rounded-2xl shadow-[4px_4px_10px_#c3c8cf,-4px_-4px_10px_#fdffff] border border-white/20 p-3 flex items-center justify-center">
              <img
                src="/m1.png"
                alt="Signature"
                className="h-[25vh] object-contain mix-blend-multiply"
              />
            </div>
          )}
        </header>
      )}

      <main
        className={cn(
          "mx-auto relative z-10",
          !result
            ? "max-w-7xl p-8"
            : "w-full h-screen print:h-auto print:overflow-visible",
        )}
      >
        <AnimatePresence mode="wait">
          {mode === "home" && (
            <motion.div
              key="home"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="flex flex-col items-center gap-10 py-12 max-w-6xl mx-auto relative z-10 print:hidden"
            >
              <div className="flex items-center gap-3 px-5 py-2.5 bg-[#e0e5ec] rounded-full shadow-[inset_3px_3px_6px_#c3c8cf,inset_-3px_-3px_6px_#fdffff] border border-white/20">
                <div className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </div>
                <span className="text-[11px] text-[#4a5568] font-mono uppercase tracking-widest font-bold">
                  Fréquentation d'accès au protocole :{" "}
                  <span className="text-emerald-600 ml-1">
                    {visitCount !== null ? visitCount : "..."}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 w-full">
                {/* Option A: DXF */}
                <button
                  onClick={() => setMode("dxf")}
                  className="group relative bg-[#e0e5ec] rounded-[2rem] p-10 text-left overflow-hidden cursor-pointer border border-white/10 shadow-[16px_16px_32px_#c3c8cf,-16px_-16px_32px_#fdffff] transition-all hover:shadow-[inset_6px_6px_12px_#c3c8cf,inset_-6px_-6px_12px_#fdffff] hover:scale-[0.99]"
                >
                  {/* Decorative background for card A */}
                  <div className="absolute right-0 top-0 bottom-0 w-full overflow-hidden pointer-events-none rounded-[2rem]">
                    {/* 3D Hologram Grid inside Card A */}
                    <div className="absolute right-[-20%] top-[-10%] w-[80%] h-[120%] opacity-60 perspective-[800px]">
                      <div
                        className="w-full h-full"
                        style={{
                          transform:
                            "rotateX(60deg) rotateZ(-40deg) scale(1.5)",
                          backgroundImage: `linear-gradient(to right, rgba(59,130,246,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.4) 1px, transparent 1px)`,
                          backgroundSize: "40px 40px",
                        }}
                      >
                        {/* Glowing lines */}
                        <div className="absolute top-[30%] left-[20%] w-[60%] h-[2px] bg-blue-500 shadow-[0_0_15px_#3b82f6]"></div>
                        <div className="absolute top-[30%] left-[60%] w-[2px] h-[50%] bg-blue-500 shadow-[0_0_15px_#3b82f6]"></div>
                        <div className="absolute top-[80%] left-[40%] w-[20%] h-[2px] bg-blue-500 shadow-[0_0_15px_#3b82f6]"></div>
                      </div>
                    </div>
                    {/* Document Icon Graphic */}
                    <div className="absolute right-[5%] top-[10%] opacity-70 mix-blend-overlay">
                      <FileText
                        size={180}
                        className="text-blue-500 drop-shadow-[0_0_20px_rgba(59,130,246,0.6)]"
                        strokeWidth={0.5}
                      />
                    </div>
                    <div className="absolute right-0 top-0 bottom-0 w-full bg-gradient-to-r from-[#e0e5ec] via-[#e0e5ec]/80 to-transparent"></div>
                  </div>

                  <div className="relative z-10 flex flex-col h-full">
                    <div className="w-20 h-20 mb-8 relative">
                      <div className="absolute inset-0 bg-[#e0e5ec] rounded-2xl shadow-[8px_8px_16px_#c3c8cf,-8px_-8px_16px_#fdffff] flex items-center justify-center text-blue-600 border border-white/10">
                        <Layers
                          size={36}
                          strokeWidth={1.5}
                          className="drop-shadow-[0_2px_6px_rgba(59,130,246,0.5)]"
                        />
                      </div>
                    </div>

                    <h2 className="text-2xl font-bold uppercase tracking-tight text-[#2d3748] mb-1">
                      SMART INGEST CAD-DXF
                    </h2>
                    <h3 className="text-xl font-serif italic text-[#2b6cb0] mb-6">
                      Intégration Intelligente CAO-DXF
                    </h3>

                    <p className="text-[15px] text-[#4a5568] leading-relaxed max-w-[280px] mb-12">
                      Extraction automatisée des polylignes et calculs de
                      surfaces directement depuis vos plans AutoCAD.
                    </p>

                    <div className="mt-auto">
                      <div className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#e0e5ec] shadow-[6px_6px_12px_#c3c8cf,-6px_-6px_12px_#fdffff] border border-white/10 text-[13px] font-bold uppercase tracking-widest text-[#1e293b] group-hover:shadow-[inset_3px_3px_6px_#c3c8cf,inset_-3px_-3px_6px_#fdffff] group-hover:text-blue-600 transition-all">
                        Amorcement du parsing <ChevronRight size={16} />
                      </div>
                    </div>
                  </div>
                </button>

                {/* Option B: Manual */}
                <button
                  onClick={() => setMode("manual")}
                  className="group relative bg-[#e0e5ec] rounded-[2rem] p-10 text-left overflow-hidden cursor-pointer border border-white/10 shadow-[16px_16px_32px_#c3c8cf,-16px_-16px_32px_#fdffff] transition-all hover:shadow-[inset_6px_6px_12px_#c3c8cf,inset_-6px_-6px_12px_#fdffff] hover:scale-[0.99]"
                >
                  {/* Decorative background for card B */}
                  <div className="absolute right-0 top-0 bottom-0 w-full overflow-hidden pointer-events-none rounded-[2rem]">
                    {/* Glowing Orange Wave/Network */}
                    <div className="absolute right-[-10%] top-[20%] w-[80%] h-[60%] opacity-80">
                      <svg
                        viewBox="0 0 200 100"
                        className="w-full h-full drop-shadow-[0_0_20px_rgba(249,115,22,0.6)]"
                      >
                        <path
                          d="M0 50 C 40 10, 60 90, 100 50 C 140 10, 160 90, 200 50"
                          fill="none"
                          stroke="#f97316"
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                        <path
                          d="M0 60 C 40 20, 60 100, 100 60 C 140 20, 160 100, 200 60"
                          fill="none"
                          stroke="#fdba74"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          opacity="0.8"
                        />
                        <circle
                          cx="100"
                          cy="50"
                          r="3"
                          fill="#fff"
                          className="drop-shadow-[0_0_8px_#fff]"
                        />
                        <circle
                          cx="200"
                          cy="50"
                          r="3"
                          fill="#fff"
                          className="drop-shadow-[0_0_8px_#fff]"
                        />
                      </svg>
                    </div>
                    {/* Data network nodes */}
                    <div className="absolute right-[10%] bottom-[20%] w-[40%] h-[40%] opacity-60">
                      <svg viewBox="0 0 100 100" className="w-full h-full">
                        <circle cx="20" cy="80" r="2.5" fill="#94a3b8" />
                        <circle cx="80" cy="20" r="2.5" fill="#94a3b8" />
                        <circle cx="50" cy="50" r="2.5" fill="#94a3b8" />
                        <line
                          x1="20"
                          y1="80"
                          x2="50"
                          y2="50"
                          stroke="#94a3b8"
                          strokeWidth="1.5"
                        />
                        <line
                          x1="50"
                          y1="50"
                          x2="80"
                          y2="20"
                          stroke="#94a3b8"
                          strokeWidth="1.5"
                        />
                      </svg>
                    </div>
                    <div className="absolute right-0 top-0 bottom-0 w-full bg-gradient-to-r from-[#e0e5ec] via-[#e0e5ec]/80 to-transparent"></div>
                  </div>

                  <div className="relative z-10 flex flex-col h-full">
                    <div className="w-20 h-20 mb-8 relative">
                      <div className="absolute inset-0 bg-[#e0e5ec] rounded-2xl shadow-[8px_8px_16px_#c3c8cf,-8px_-8px_16px_#fdffff] flex items-center justify-center text-orange-500 border border-white/10">
                        <TrendingUp
                          size={36}
                          strokeWidth={2}
                          className="drop-shadow-[0_2px_6px_rgba(249,115,22,0.5)]"
                        />
                      </div>
                    </div>

                    <h2 className="text-2xl font-bold uppercase tracking-tight text-[#2d3748] mb-1">
                      CONFIGURATEUR DYNAMIQUE
                    </h2>
                    <h3 className="text-xl font-serif italic text-[#c05621] mb-6">
                      Modélisation et Paramétrage Agile
                    </h3>

                    <p className="text-[15px] text-[#4a5568] leading-relaxed max-w-[280px] mb-12">
                      Simulations rapides basées sur des paramètres
                      démographiques et normatifs personnalisables.
                    </p>

                    <div className="mt-auto">
                      <div className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#e0e5ec] shadow-[6px_6px_12px_#c3c8cf,-6px_-6px_12px_#fdffff] border border-white/10 text-[13px] font-bold uppercase tracking-widest text-[#ea580c] group-hover:shadow-[inset_3px_3px_6px_#c3c8cf,inset_-3px_-3px_6px_#fdffff] transition-all">
                        LANCER LA MODÉLISATION <ChevronRight size={16} />
                      </div>
                    </div>
                  </div>
                </button>
              </div>
            </motion.div>
          )}

          {mode === "manual" && (
            <motion.div
              key="manual"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8"
            >
              {/* Manual Inputs */}
              <div className="lg:col-span-4 space-y-8">
                <div className="bg-[#e0f2fe]/20 backdrop-blur-3xl border-t border-l border-white/60 border-b border-r border-white/20 p-8 rounded-[24px] shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] font-sans font-bold text-blue-950 relative overflow-hidden">
                  <div className="absolute inset-0 rounded-[24px] border border-white/30 pointer-events-none"></div>
                  <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-8">
                      <h2 className="text-xl tracking-tight text-blue-950 drop-shadow-sm">
                        Paramètres Démographiques
                      </h2>
                      <button
                        onClick={() => setMode("home")}
                        className="px-4 py-2 bg-white/20 backdrop-blur-xl border-t border-l border-white/80 border-b border-r border-white/30 text-blue-950 text-[10px] uppercase font-bold tracking-wider rounded-[20px] shadow-[0_4px_15px_rgba(0,0,0,0.1),inset_0_0_15px_rgba(255,255,255,0.5)] hover:bg-white/30 hover:shadow-[0_0_25px_rgba(255,255,255,0.8)] transition-all cursor-pointer"
                      >
                        Retour
                      </button>
                    </div>

                    <div className="space-y-3">
                      <label className="text-xs font-bold uppercase tracking-widest text-blue-950 drop-shadow-sm">
                        Population Initiale (P₀)
                      </label>
                      <div className="flex items-center bg-white/10 backdrop-blur-xl border-t border-l border-white/40 border-b border-r border-white/10 rounded-[15px] shadow-[inset_0_2px_15px_rgba(0,0,0,0.1)] p-2">
                        <input
                          type="number"
                          value={manualP0}
                          onChange={(e) => setManualP0(Number(e.target.value))}
                          className="w-full bg-transparent p-2 text-sm font-mono focus:outline-none text-blue-950 placeholder-blue-950/50 drop-shadow-sm"
                        />
                        <div className="px-3 text-[10px] font-bold text-blue-950 opacity-80 drop-shadow-sm">
                          HAB.
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="text-xs font-bold uppercase tracking-widest text-blue-950 drop-shadow-sm">
                        Taux de Croissance (%)
                      </label>
                      <div className="flex items-center bg-white/10 backdrop-blur-xl border-t border-l border-white/40 border-b border-r border-white/10 rounded-[15px] shadow-[inset_0_2px_15px_rgba(0,0,0,0.1)] p-2">
                        <input
                          type="number"
                          step="0.1"
                          value={manualGrowthRate}
                          onChange={(e) =>
                            setManualGrowthRate(Number(e.target.value))
                          }
                          className="w-full bg-transparent p-2 text-sm font-mono focus:outline-none text-blue-950 placeholder-blue-950/50 drop-shadow-sm"
                        />
                        <div className="px-3 text-[10px] font-bold text-blue-950 opacity-80 drop-shadow-sm">
                          %
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="text-xs font-bold uppercase tracking-widest text-blue-950 drop-shadow-sm">
                        Horizon (Années)
                      </label>
                      <div className="flex items-center bg-white/10 backdrop-blur-xl border-t border-l border-white/40 border-b border-r border-white/10 rounded-[15px] shadow-[inset_0_2px_15px_rgba(0,0,0,0.1)] p-2">
                        <input
                          type="number"
                          value={manualHorizon}
                          onChange={(e) =>
                            setManualHorizon(Number(e.target.value))
                          }
                          className="w-full bg-transparent p-2 text-sm font-mono focus:outline-none text-blue-950 placeholder-blue-950/50 drop-shadow-sm"
                        />
                        <div className="px-3 text-[10px] font-bold text-blue-950 opacity-80 drop-shadow-sm">
                          ANS
                        </div>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-white/20">
                      <div className="flex items-center justify-between mb-4">
                        <label className="text-xs font-bold uppercase tracking-widest text-blue-950 drop-shadow-sm">
                          Dotation (L/j/hab)
                        </label>
                        <button
                          onClick={() =>
                            setIsManualDotationCustom(!isManualDotationCustom)
                          }
                          className="px-4 py-2 bg-white/20 backdrop-blur-xl border-t border-l border-white/80 border-b border-r border-white/30 text-blue-950 text-[9px] font-bold uppercase tracking-wider rounded-[20px] shadow-[0_4px_15px_rgba(0,0,0,0.1),inset_0_0_15px_rgba(255,255,255,0.5)] hover:bg-white/30 hover:shadow-[0_0_25px_rgba(255,255,255,0.8)] transition-all cursor-pointer"
                        >
                          {isManualDotationCustom
                            ? "Utiliser Normes"
                            : "Saisie Libre"}
                        </button>
                      </div>

                      {isManualDotationCustom ? (
                        <div className="flex items-center bg-white/10 backdrop-blur-xl border-t border-l border-white/40 border-b border-r border-white/10 rounded-[15px] shadow-[inset_0_2px_15px_rgba(0,0,0,0.1)] p-2">
                          <input
                            type="number"
                            value={manualDotation}
                            onChange={(e) =>
                              setManualDotation(Number(e.target.value))
                            }
                            className="w-full bg-transparent p-2 text-sm font-mono focus:outline-none text-blue-950 placeholder-blue-950/50 drop-shadow-sm"
                          />
                          <div className="px-3 text-[10px] font-bold text-blue-950 opacity-80 drop-shadow-sm">
                            L/J/H
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <select
                            value={manualDotation}
                            onChange={(e) =>
                              setManualDotation(Number(e.target.value))
                            }
                            className="w-full bg-white/10 backdrop-blur-xl border-t border-l border-white/40 border-b border-r border-white/10 rounded-[15px] shadow-[inset_0_2px_15px_rgba(0,0,0,0.1)] p-4 text-sm focus:outline-none appearance-none font-bold text-blue-950 drop-shadow-sm [&>option]:text-slate-800"
                          >
                            <option value={manualDotationRange.min}>
                              Minimum: {manualDotationRange.min} L/j/hab (
                              {manualDotationRange.label})
                            </option>
                            <option
                              value={
                                (manualDotationRange.min +
                                  manualDotationRange.max) /
                                2
                              }
                            >
                              Moyen:{" "}
                              {(manualDotationRange.min +
                                manualDotationRange.max) /
                                2}{" "}
                              L/j/hab
                            </option>
                            <option value={manualDotationRange.max}>
                              Maximum: {manualDotationRange.max} L/j/hab
                            </option>
                          </select>
                          <p className="text-[9px] text-blue-950 opacity-80 italic px-1 drop-shadow-sm">
                            Tranche normative basée sur Pf ={" "}
                            {ptManual.toLocaleString()} hab.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Manual Equipment Section */}
                <div className="bg-[#e0f2fe]/20 backdrop-blur-3xl border-t border-l border-white/60 border-b border-r border-white/20 p-8 rounded-[24px] shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] font-sans font-bold text-blue-950 relative overflow-hidden">
                  <div className="absolute inset-0 rounded-[24px] border border-white/30 pointer-events-none"></div>
                  <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-8">
                      <h2 className="text-xl tracking-tight text-blue-950 drop-shadow-sm">
                        Équipements Additionnels
                      </h2>
                      <button
                        onClick={() =>
                          setManualEquipments([
                            ...manualEquipments,
                            {
                              id: Math.random().toString(36).substr(2, 9),
                              standardKey: "MARKET",
                              quantity: 1,
                            },
                          ])
                        }
                        className="p-3 bg-white/20 backdrop-blur-xl border-t border-l border-white/80 border-b border-r border-white/30 text-blue-950 rounded-[20px] shadow-[0_4px_15px_rgba(0,0,0,0.1),inset_0_0_15px_rgba(255,255,255,0.5)] hover:bg-white/30 hover:shadow-[0_0_25px_rgba(255,255,255,0.8)] transition-all cursor-pointer"
                      >
                        <Plus size={16} />
                      </button>
                    </div>

                    <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
                      {manualEquipments.map((eq, idx) => (
                        <div
                          key={eq.id}
                          className="p-5 bg-white/10 backdrop-blur-xl border-t border-l border-white/40 border-b border-r border-white/10 rounded-[15px] shadow-[inset_0_2px_15px_rgba(0,0,0,0.1)] space-y-4"
                        >
                          <div className="flex items-center justify-between">
                            <select
                              value={eq.standardKey}
                              onChange={(e) => {
                                const newEqs = [...manualEquipments];
                                newEqs[idx].standardKey = e.target.value;
                                setManualEquipments(newEqs);
                              }}
                              className="bg-transparent text-xs font-bold uppercase focus:outline-none w-full text-blue-950 drop-shadow-sm [&>option]:text-slate-800"
                            >
                              {Object.entries(WATER_STANDARDS).map(
                                ([key, std]) => (
                                  <option key={key} value={key}>
                                    {std.label}
                                  </option>
                                ),
                              )}
                            </select>
                            <button
                              onClick={() =>
                                setManualEquipments(
                                  manualEquipments.filter(
                                    (item) => item.id !== eq.id,
                                  ),
                                )
                              }
                              className="text-blue-950/60 hover:text-blue-950 cursor-pointer transition-colors"
                            >
                              <Minus size={16} />
                            </button>
                          </div>
                          <div className="flex items-center gap-3">
                            <input
                              type="number"
                              value={eq.quantity}
                              onChange={(e) => {
                                const newEqs = [...manualEquipments];
                                newEqs[idx].quantity = Number(e.target.value);
                                setManualEquipments(newEqs);
                              }}
                              className="w-full bg-white/10 backdrop-blur-md border border-white/20 rounded-[10px] shadow-[inset_0_2px_10px_rgba(0,0,0,0.1)] p-3 text-sm font-mono focus:outline-none text-blue-950 placeholder-blue-950/50 drop-shadow-sm"
                            />
                            <span className="text-[9px] text-blue-950 drop-shadow-sm opacity-80 uppercase whitespace-nowrap">
                              {WATER_STANDARDS[
                                eq.standardKey as keyof typeof WATER_STANDARDS
                              ].unit.split("/")[1] || "unité"}
                            </span>
                          </div>
                        </div>
                      ))}
                      {manualEquipments.length === 0 && (
                        <p className="text-[10px] text-blue-950 drop-shadow-sm opacity-60 text-center py-4 italic">
                          Aucun équipement ajouté
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Manual Results */}
              <div className="lg:col-span-8 space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="bg-[#e0f2fe]/20 backdrop-blur-3xl text-blue-950 p-8 rounded-[24px] shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] border-t border-l border-white/60 border-b border-r border-white/20 font-sans font-bold relative overflow-hidden">
                    <div className="absolute inset-0 rounded-[24px] border border-white/30 pointer-events-none"></div>
                    <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                    <div className="relative z-10">
                      <p className="text-xs uppercase tracking-widest opacity-80 mb-2 text-blue-950 drop-shadow-sm">
                        Population Future (Pf)
                      </p>
                      <div className="text-4xl font-black tracking-tighter text-blue-950 drop-shadow-sm">
                        {ptManual.toLocaleString()}
                      </div>
                      <p className="text-[10px] opacity-60 mt-3 italic text-blue-950 drop-shadow-sm">
                        Calcul: P₀ × (1 + r)ⁿ
                      </p>
                    </div>
                  </div>
                  <div className="bg-[#e0f2fe]/20 backdrop-blur-3xl text-blue-950 p-8 rounded-[24px] shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] border-t border-l border-white/60 border-b border-r border-white/20 font-sans font-bold relative overflow-hidden">
                    <div className="absolute inset-0 rounded-[24px] border border-white/30 pointer-events-none"></div>
                    <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                    <div className="relative z-10">
                      <p className="text-xs uppercase tracking-widest opacity-80 mb-2 text-blue-950 drop-shadow-sm">
                        Besoin Journalier (Qmj)
                      </p>
                      <div className="text-4xl font-black tracking-tighter text-blue-950 drop-shadow-sm">
                        {totalDotation.toLocaleString()}
                      </div>
                      <p className="text-[10px] opacity-80 mt-3 italic text-blue-950 drop-shadow-sm">
                        L/j (Hab + Équip)
                      </p>
                    </div>
                  </div>
                  <div className="bg-[#e0f2fe]/20 backdrop-blur-3xl text-blue-950 p-8 rounded-[24px] shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] border-t border-l border-white/60 border-b border-r border-white/20 font-sans font-bold relative overflow-hidden">
                    <div className="absolute inset-0 rounded-[24px] border border-white/30 pointer-events-none"></div>
                    <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                    <div className="relative z-10">
                      <p className="text-xs uppercase tracking-widest opacity-80 mb-2 text-blue-950 drop-shadow-sm">
                        Débit de Pointe (Qp)
                      </p>
                      <div className="text-4xl font-black tracking-tighter text-blue-950 drop-shadow-sm">
                        {formatFlow(hydraulicCalculations.qp).split(" ")[0]}
                      </div>
                      <p className="text-[10px] opacity-80 mt-3 italic text-blue-950 drop-shadow-sm">
                        {formatFlow(hydraulicCalculations.qp).split(" ")[1]}{" "}
                        (André Dupont)
                      </p>
                    </div>
                  </div>
                </div>

                {/* Hydraulic Details Card */}
                <div className="bg-[#e0f2fe]/20 backdrop-blur-3xl border-t border-l border-white/60 border-b border-r border-white/20 rounded-[24px] overflow-hidden shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] font-sans font-bold text-blue-950 relative">
                  <div className="absolute inset-0 rounded-[24px] border border-white/30 pointer-events-none"></div>
                  <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                  <div className="relative z-10">
                    <div className="p-8 border-b border-white/20 bg-transparent">
                      <h3 className="text-2xl tracking-tight mb-8 text-blue-950 drop-shadow-sm">
                        Synthèse du Dimensionnement
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                        <div className="space-y-6">
                          <h4 className="text-xs font-bold uppercase tracking-widest text-blue-950 border-b border-white/20 pb-2 drop-shadow-sm">
                            Paramètres de Pointe
                          </h4>
                          <div className="space-y-4">
                            <div className="flex justify-between items-end">
                              <span className="text-sm opacity-80">
                                Coefficient Journalier (Kj)
                              </span>
                              <span className="font-mono font-bold">{kj}</span>
                            </div>
                            <div className="flex justify-between items-end">
                              <span className="text-sm opacity-80">
                                Débit Moyen Horaire (Qmh)
                              </span>
                              <span className="font-mono font-bold">
                                {formatFlow(hydraulicCalculations.qmh_ls)}
                              </span>
                            </div>
                            <div className="flex justify-between items-end">
                              <div className="flex flex-col">
                                <span className="text-sm opacity-80">
                                  Coefficient Horaire (Kh)
                                </span>
                                <span className="text-[9px] italic opacity-60">
                                  1.5 + 2.5 / √Qmh
                                </span>
                              </div>
                              <span className="font-mono font-bold text-blue-950">
                                {hydraulicCalculations.kh.toFixed(2)}
                              </span>
                            </div>
                            <div className="pt-4 border-t border-white/20 flex justify-between items-center">
                              <span className="text-lg font-bold">
                                Débit de Pointe (Qp)
                              </span>
                              <span className="text-2xl font-black text-blue-950 drop-shadow-sm">
                                {formatFlow(hydraulicCalculations.qp)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-6">
                          <h4 className="text-xs font-bold uppercase tracking-widest text-blue-950 border-b border-white/20 pb-2 drop-shadow-sm">
                            Volume du Réservoir
                          </h4>
                          <div className="space-y-4">
                            <div className="flex justify-between items-end">
                              <div className="flex flex-col">
                                <span className="text-sm opacity-80">
                                  Volume de Régulation (Vreg)
                                </span>
                                <span className="text-[9px] italic opacity-60">
                                  50% de Qmax_jour
                                </span>
                              </div>
                              <span className="font-mono font-bold">
                                {formatVolume(hydraulicCalculations.vc)}
                              </span>
                            </div>
                            <div className="flex justify-between items-end">
                              <span className="text-sm opacity-80">
                                Réserve Incendie (Vi)
                              </span>
                              <span className="font-mono font-bold">
                                {vi} m³
                              </span>
                            </div>
                            <div className="flex justify-between items-end">
                              <div className="flex flex-col">
                                <span className="text-sm opacity-80">
                                  Volume de Sécurité (Vs)
                                </span>
                                <span className="text-[9px] italic opacity-60">
                                  25% de (Vreg + Vi)
                                </span>
                              </div>
                              <span className="font-mono font-bold">
                                {hydraulicCalculations.vs.toFixed(2)} m³
                              </span>
                            </div>
                            <div className="pt-6 border-t border-white/20 flex justify-between items-center bg-white/10 backdrop-blur-xl shadow-[inset_0_2px_10px_rgba(0,0,0,0.1)] -mx-4 px-6 py-4 rounded-[15px]">
                              <span className="text-lg font-bold text-blue-950 drop-shadow-sm">
                                Volume Total (Vr)
                              </span>
                              <span className="text-3xl font-black text-blue-950">
                                {formatVolume(
                                  Math.ceil(hydraulicCalculations.vr),
                                  0,
                                )}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {mode === "dxf" && (
            <motion.div
              key="dxf"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={cn(
                !result
                  ? "grid grid-cols-1 lg:grid-cols-12 gap-8"
                  : "w-full h-full",
              )}
            >
              {!result ? (
                <>
                  {/* Upload Section */}
                  <div className="lg:col-span-4 space-y-8">
                    <div className="bg-[#e0f2fe]/20 backdrop-blur-3xl border-t border-l border-white/60 border-b border-r border-white/20 p-8 rounded-[24px] shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] font-sans font-bold text-blue-950 relative overflow-hidden">
                      <div className="absolute inset-0 rounded-[24px] border border-white/30 pointer-events-none"></div>
                      <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                      <div className="relative z-10">
                        <div className="flex items-center justify-between mb-8">
                          <h2 className="text-xl tracking-tight text-blue-950 drop-shadow-sm">
                            Analyse DXF Automatisée
                          </h2>
                          <button
                            onClick={() => setMode("home")}
                            className="px-4 py-2 bg-white/20 backdrop-blur-xl border-t border-l border-white/80 border-b border-r border-white/30 text-blue-950 text-[10px] uppercase font-bold tracking-wider rounded-[20px] shadow-[0_4px_15px_rgba(0,0,0,0.1),inset_0_0_15px_rgba(255,255,255,0.5)] hover:bg-white/30 hover:shadow-[0_0_25px_rgba(255,255,255,0.8)] transition-all cursor-pointer"
                          >
                            Retour
                          </button>
                        </div>

                        <div
                          onDragEnter={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                          }}
                          onDragLeave={(e) => {
                            e.preventDefault();
                            setIsDragging(false);
                          }}
                          onDrop={onDrop}
                          className={cn(
                            "rounded-[20px] p-10 text-center transition-all shadow-[inset_0_0_20px_rgba(255,255,255,0.3)]",
                            isDragging
                              ? "border-4 border-dashed border-blue-400 bg-blue-500/20 animate-blink-fast"
                              : file
                                ? "border border-solid border-white/80 bg-white/10 backdrop-blur-2xl"
                                : "border-2 border-dashed border-white/60 bg-white/5 backdrop-blur-xl",
                          )}
                        >
                          <input
                            type="file"
                            id="fileInput"
                            className="hidden"
                            accept=".dxf"
                            onChange={handleFileChange}
                          />
                          <div className="flex flex-col items-center gap-3">
                            {file ? (
                              <>
                                <FileText
                                  className="text-blue-950 drop-shadow-sm pointer-events-none"
                                  size={40}
                                />
                                <div className="space-y-1 pointer-events-none">
                                  <p className="font-medium text-sm truncate max-w-[200px] text-blue-950 drop-shadow-sm">
                                    {file.name}
                                  </p>
                                  <p className="text-[10px] text-blue-950 drop-shadow-sm opacity-80 font-mono">
                                    {(file.size / 1024).toFixed(2)} KB
                                  </p>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setFile(null);
                                  }}
                                  className="mt-2 px-3 py-1 bg-red-500/20 text-red-700 rounded-full text-xs hover:bg-red-500/30 transition-colors cursor-pointer"
                                >
                                  Supprimer
                                </button>
                              </>
                            ) : (
                              <>
                                <Upload
                                  className="text-blue-950/60 pointer-events-none"
                                  size={40}
                                />
                                <div className="space-y-3">
                                  <p className="text-sm font-medium text-blue-950 drop-shadow-sm pointer-events-none">
                                    Glissez votre fichier DXF ici
                                  </p>
                                  <div className="flex flex-col gap-2 mt-4">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        document
                                          .getElementById("fileInput")
                                          ?.click();
                                      }}
                                      className="px-4 py-2 bg-white/30 hover:bg-white/40 rounded-full text-[10px] text-blue-950 drop-shadow-sm font-bold uppercase tracking-widest transition-colors border border-white/50 shadow-sm cursor-pointer"
                                    >
                                      Parcourir mon PC
                                    </button>
                                    <button
                                      onClick={handleExecuteExample}
                                      className="px-4 py-2 bg-teal-600/20 hover:bg-teal-600/30 rounded-full text-[10px] text-teal-900 drop-shadow-sm font-bold uppercase tracking-widest transition-colors border border-teal-600/30 shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                      <Activity size={14} />
                                      Exécuter Exemple.dxf
                                    </button>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        {error && (
                          <div className="mt-4 p-3 bg-red-500/20 backdrop-blur-md border border-red-500/50 rounded-lg flex items-start gap-3 text-red-100">
                            <AlertCircle
                              size={18}
                              className="shrink-0 mt-0.5"
                            />
                            <p className="text-xs">{error}</p>
                          </div>
                        )}

                        <button
                          disabled={!file || isUploading}
                          onClick={() => analyzeFile()}
                          className={cn(
                            "w-full mt-8 py-4 rounded-[20px] font-bold uppercase tracking-widest text-sm transition-all flex items-center justify-center gap-2 cursor-pointer",
                            !file || isUploading
                              ? "bg-white/5 backdrop-blur-sm text-blue-950/40 cursor-not-allowed shadow-[inset_0_2px_5px_rgba(0,0,0,0.1)]"
                              : "bg-white/20 backdrop-blur-xl border-t border-l border-white/80 border-b border-r border-white/30 text-blue-950 shadow-[0_4px_15px_rgba(0,0,0,0.1),inset_0_0_15px_rgba(255,255,255,0.5)] hover:bg-white/30 hover:shadow-[0_0_25px_rgba(255,255,255,0.8)]",
                          )}
                        >
                          {isUploading ? (
                            <>
                              <Loader2 size={18} className="animate-spin" />
                              Analyse en cours...
                            </>
                          ) : (
                            <>
                              <CheckCircle2 size={18} />
                              Lancer l'Analyse
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-8">
                    {isUploading ? (
                      <div className="h-[400px] bg-[#e0f2fe]/20 backdrop-blur-3xl border-t border-l border-white/60 border-b border-r border-white/20 rounded-[24px] flex flex-col items-center justify-center p-12 shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] font-sans text-blue-950 relative overflow-hidden">
                        <div className="absolute inset-0 rounded-[24px] border border-white/30 pointer-events-none"></div>
                        <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>

                        <div className="relative z-10 w-full max-w-xl flex flex-col items-center">
                          {/* AutoCAD style loading icon/logo area */}
                          <div className="mb-8 relative">
                            <div className="absolute inset-0 bg-white blur-xl opacity-20 rounded-full"></div>
                            <Loader2
                              size={56}
                              className="animate-spin text-blue-950 drop-shadow-sm"
                            />
                          </div>

                          <h3 className="text-2xl font-light tracking-wide mb-2 text-blue-950 drop-shadow-sm">
                            Ouverture du fichier...
                          </h3>
                          <p className="text-sm text-blue-950 drop-shadow-sm opacity-80 mb-8 font-mono tracking-wider animate-pulse">
                            Analyse des entités DXF en cours
                          </p>

                          {/* Progress Bar Container */}
                          <div className="w-full h-6 bg-[#d4d4d4]/30 backdrop-blur-sm border-[2px] border-[#005bb5]/50 rounded-none overflow-hidden relative shadow-[inset_0_3px_6px_rgba(0,0,0,0.3)] mb-4">
                            <div
                              className="h-full transition-all duration-300 ease-out relative rounded-none"
                              style={{
                                width: `${Math.min(100, Math.max(0, uploadProgress))}%`,
                                backgroundColor: "rgba(0, 127, 255, 0.8)",
                                backgroundImage:
                                  "linear-gradient(to bottom, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.1) 40%, rgba(0,0,0,0.1) 60%, rgba(0,0,0,0.3) 100%)",
                                boxShadow:
                                  "inset 0 1px 3px rgba(255,255,255,0.8), inset 0 -1px 3px rgba(0,0,0,0.4)",
                              }}
                            >
                              {/* Water wave effect overlay */}
                              <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2MCIgaGVpZ2h0PSIyNCI+PHBhdGggZD0iTTAgMTIgUSAxNSA0IDMwIDEyIFQgNjAgMTIiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjQpIiBzdHJva2Utd2lkdGg9IjMiLz48cGF0aCBkPSJNMCAxOCBRIDE1IDI2IDMwIDE4IFQgNjAgMTgiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjIpIiBzdHJva2Utd2lkdGg9IjIiLz48L3N2Zz4=')] opacity-80 animate-wave"></div>
                            </div>
                            {/* Percentage Text inside the bar */}
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                              <span className="text-blue-950/70 font-black text-lg tracking-wider drop-shadow-[0_0_10px_rgba(255,255,255,1)] [text-shadow:0_0_15px_#fff,0_0_25px_#007FFF]">
                                {Math.round(uploadProgress)}%
                              </span>
                            </div>
                          </div>

                          {/* Stats / Loading Text */}
                          <div className="w-full flex flex-col items-center justify-center">
                            <div className="text-[#007FFF] font-bold tracking-widest text-xl mb-1 drop-shadow-[0_0_10px_rgba(0,127,255,0.5)]">
                              LOADING......
                            </div>
                            <div className="w-full flex justify-between items-center text-xs font-mono text-blue-950 drop-shadow-sm opacity-80 mt-2">
                              <span>Analyse en cours</span>
                              <span>
                                {estimatedTimeLeft} secondes restantes
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="h-[400px] bg-[#e0f2fe]/20 backdrop-blur-3xl border border-dashed border-white/60 rounded-[24px] flex flex-col items-center justify-center text-center p-12 shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] font-sans font-bold text-blue-950 relative overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                        <div className="relative z-10 flex flex-col items-center">
                          <Layers
                            size={64}
                            strokeWidth={1}
                            className="mb-4 text-blue-950 drop-shadow-sm"
                          />
                          <h3 className="text-xl font-serif italic text-blue-950 drop-shadow-sm">
                            Aucun résultat à afficher
                          </h3>
                          <p className="text-sm max-w-xs mt-2 text-blue-950 drop-shadow-sm opacity-80">
                            Importez un fichier DXF pour commencer l'extraction
                            automatique des données.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* Main Content Area */}
                  <CovadisMockup
                    activeTab={activeTab}
                    setActiveTab={(tab) => {
                      if (tab === "exit") {
                        handleExit();
                      } else {
                        setActiveTab(tab);
                      }
                    }}
                    onExit={handleExit}
                    onHome={() => {
                      setMode("home");
                      setResult(null);
                      setFile(null);
                    }}
                    onRefresh={() => {
                      // Simuler un rafraîchissement global
                      const currentTab = activeTab;
                      setActiveTab("");
                      setTimeout(() => setActiveTab(currentTab), 50);
                    }}
                    onBackToDXF={() => {
                      setResult(null);
                      setFile(null);
                    }}
                    onExportWord={() => {}}
                    onExportExcel={() => {}}
                    stats={{
                      status: "Terminé avec succès",
                      layersAnalyzed: result.summary.length,
                      entitiesFound: Object.values(result.layers).flat().length,
                      totalArea: `${(result.summary.reduce((acc, s) => acc + s.totalArea, 0) / 10000).toFixed(2)} ha`,
                      totalLength: `${(result.summary.reduce((acc, s) => acc + s.totalLength, 0) / 1000).toFixed(2)} km`,
                      nodesCount: result.layers["NOEUD"]?.length || 0,
                      pipesCount: result.layers["CONDUITE"]?.length || 0,
                    }}
                    projectReference={projectReference}
                    setProjectReference={setProjectReference}
                    projectOwner={projectOwner}
                    setProjectOwner={setProjectOwner}
                    projectLocation={projectLocation}
                    setProjectLocation={setProjectLocation}
                    paperSize={paperSize}
                    setPaperSize={setPaperSize}
                    customWidth={customWidth}
                    setCustomWidth={setCustomWidth}
                    customHeight={customHeight}
                    setCustomHeight={setCustomHeight}
                    pageCount={pageCount}
                    insertPageBreak={insertPageBreak}
                    showPageBreaks={showPageBreaks}
                    setShowPageBreaks={setShowPageBreaks}
                  >
                    {activeTab === "parameters" && (
                      <div className="space-y-6 max-w-4xl mx-auto">
                        {/* Section supérieure : Données techniques */}
                        <div className="bg-slate-800/60 backdrop-blur-xl border border-white/10 p-8 rounded-2xl shadow-2xl relative overflow-hidden">
                          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-cyan-500/0 via-cyan-500/50 to-cyan-500/0"></div>
                          <h3 className="text-xs uppercase tracking-widest font-bold mb-8 text-slate-300 flex items-center gap-2">
                            <Settings2 size={16} className="text-cyan-400" />
                            Paramètres de Calcul
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
                            <div className="space-y-8">
                              <div className="flex flex-col">
                                <label className="text-xs uppercase font-semibold text-slate-400 mb-1">
                                  Kj (Défaut 1.3)
                                </label>
                                <input
                                  type="number"
                                  step="0.1"
                                  value={kj}
                                  onChange={(e) =>
                                    setKj(Number(e.target.value))
                                  }
                                  className="bg-transparent text-cyan-400 border-b border-cyan-400/30 focus:border-cyan-400 focus:outline-none w-full text-2xl font-mono pb-1 transition-colors"
                                />
                              </div>
                              <div className="flex flex-col">
                                <label className="text-xs uppercase font-semibold text-slate-400 mb-1">
                                  Vi (Incendie m³)
                                </label>
                                <input
                                  type="number"
                                  value={vi}
                                  onChange={(e) =>
                                    setVi(Number(e.target.value))
                                  }
                                  className="bg-transparent text-cyan-400 border-b border-cyan-400/30 focus:border-cyan-400 focus:outline-none w-full text-2xl font-mono pb-1 transition-colors"
                                />
                              </div>
                              <div className="flex flex-col">
                                <label className="text-xs uppercase font-semibold text-slate-400 mb-1">
                                  Kh (Forcé)
                                </label>
                                <input
                                  type="number"
                                  step="0.1"
                                  placeholder={hydraulicCalculations.dupontKh.toFixed(
                                    2,
                                  )}
                                  value={customKh !== null ? customKh : ""}
                                  onChange={(e) =>
                                    setCustomKh(
                                      e.target.value
                                        ? Number(e.target.value)
                                        : null,
                                    )
                                  }
                                  className="bg-transparent text-cyan-400 border-b border-cyan-400/30 focus:border-cyan-400 focus:outline-none w-full text-2xl font-mono pb-1 transition-colors placeholder:opacity-30"
                                />
                              </div>
                            </div>
                            <div className="space-y-8">
                              <div className="flex flex-col">
                                <label className="text-xs uppercase font-semibold text-slate-400 mb-1">
                                  Pression Minimale (mCE)
                                </label>
                                <input
                                  type="number"
                                  step="1"
                                  value={pressionMinimale}
                                  onChange={(e) =>
                                    setPressionMinimale(Number(e.target.value))
                                  }
                                  className="bg-transparent text-cyan-400 border-b border-cyan-400/30 focus:border-cyan-400 focus:outline-none w-full text-2xl font-mono pb-1 transition-colors"
                                />
                              </div>
                              <div className="flex flex-col">
                                <label
                                  className="text-xs uppercase font-semibold text-slate-400 mb-1"
                                  title="Débit Incendie Simultané (ex: 17 L/s)"
                                >
                                  Débit Incendie (L/s)
                                </label>
                                <input
                                  type="number"
                                  step="1"
                                  value={debitIncendie}
                                  onChange={(e) =>
                                    setDebitIncendie(Number(e.target.value))
                                  }
                                  className="bg-transparent text-cyan-400 border-b border-cyan-400/30 focus:border-cyan-400 focus:outline-none w-full text-2xl font-mono pb-1 transition-colors"
                                />
                              </div>
                              <div className="flex flex-col">
                                <label
                                  className="text-xs uppercase font-semibold text-slate-400 mb-1"
                                  title="Souvent entre 0,5 et 1,2 m/s"
                                >
                                  Vitesse Économique (m/s)
                                </label>
                                <input
                                  type="number"
                                  step="0.1"
                                  value={vitesseEconomique}
                                  onChange={(e) =>
                                    setVitesseEconomique(Number(e.target.value))
                                  }
                                  className="bg-transparent text-cyan-400 border-b border-cyan-400/30 focus:border-cyan-400 focus:outline-none w-full text-2xl font-mono pb-1 transition-colors"
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Section inférieure : Unités de Mesure */}
                        <div className="bg-slate-800/60 backdrop-blur-xl border border-white/10 p-8 rounded-2xl shadow-2xl">
                          <h3 className="text-xs uppercase tracking-widest font-bold mb-6 text-slate-300">
                            Unités de Mesure
                          </h3>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            {/* Capsule Surface */}
                            <div className="flex items-center justify-between bg-slate-900/50 border border-white/5 px-4 py-3 rounded-xl hover:bg-slate-900/80 transition-colors group">
                              <div className="flex items-center gap-2">
                                <Square
                                  size={16}
                                  className="text-cyan-500 opacity-80 group-hover:opacity-100 transition-opacity"
                                />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Surface
                                </span>
                              </div>
                              <div className="relative flex items-center">
                                <select
                                  value={areaUnit}
                                  onChange={(e) =>
                                    setAreaUnit(e.target.value as any)
                                  }
                                  className="appearance-none bg-transparent text-cyan-400 font-bold text-xs focus:outline-none cursor-pointer pr-4 text-right"
                                >
                                  {Object.entries(AREA_UNITS).map(
                                    ([key, unit]) => (
                                      <option
                                        key={key}
                                        value={key}
                                        className="bg-slate-800 text-cyan-400"
                                      >
                                        {unit.label}
                                      </option>
                                    ),
                                  )}
                                </select>
                                <ChevronDown
                                  size={12}
                                  className="text-cyan-500 absolute right-0 pointer-events-none"
                                />
                              </div>
                            </div>

                            {/* Capsule Longueur */}
                            <div className="flex items-center justify-between bg-slate-900/50 border border-white/5 px-4 py-3 rounded-xl hover:bg-slate-900/80 transition-colors group">
                              <div className="flex items-center gap-2">
                                <Ruler
                                  size={16}
                                  className="text-cyan-500 opacity-80 group-hover:opacity-100 transition-opacity"
                                />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Longueur
                                </span>
                              </div>
                              <div className="relative flex items-center">
                                <select
                                  value={lengthUnit}
                                  onChange={(e) =>
                                    setLengthUnit(e.target.value as any)
                                  }
                                  className="appearance-none bg-transparent text-cyan-400 font-bold text-xs focus:outline-none cursor-pointer pr-4 text-right"
                                >
                                  {Object.entries(LENGTH_UNITS).map(
                                    ([key, unit]) => (
                                      <option
                                        key={key}
                                        value={key}
                                        className="bg-slate-800 text-cyan-400"
                                      >
                                        {unit.label}
                                      </option>
                                    ),
                                  )}
                                </select>
                                <ChevronDown
                                  size={12}
                                  className="text-cyan-500 absolute right-0 pointer-events-none"
                                />
                              </div>
                            </div>

                            {/* Capsule Débit (Highlighted) */}
                            <div className="flex items-center justify-between bg-slate-900/80 border border-cyan-500/50 px-4 py-3 rounded-xl shadow-[0_0_15px_rgba(6,182,212,0.3)] group relative overflow-hidden">
                              <div className="absolute inset-0 bg-cyan-500/5 pointer-events-none"></div>
                              <div className="flex items-center gap-2 relative z-10">
                                <Droplets size={16} className="text-cyan-400" />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                                  Débit
                                </span>
                              </div>
                              <div className="relative flex items-center z-10">
                                <select
                                  value={flowUnit}
                                  onChange={(e) =>
                                    setFlowUnit(e.target.value as any)
                                  }
                                  className="appearance-none bg-transparent text-cyan-300 font-bold text-xs focus:outline-none cursor-pointer pr-4 text-right drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]"
                                >
                                  {Object.entries(FLOW_UNITS).map(
                                    ([key, unit]) => (
                                      <option
                                        key={key}
                                        value={key}
                                        className="bg-slate-800 text-cyan-400"
                                      >
                                        {unit.label}
                                      </option>
                                    ),
                                  )}
                                </select>
                                <ChevronDown
                                  size={12}
                                  className="text-cyan-400 absolute right-0 pointer-events-none"
                                />
                              </div>
                            </div>

                            {/* Capsule Vitesse */}
                            <div className="flex items-center justify-between bg-slate-900/50 border border-white/5 px-4 py-3 rounded-xl hover:bg-slate-900/80 transition-colors group">
                              <div className="flex items-center gap-2">
                                <Activity
                                  size={16}
                                  className="text-cyan-500 opacity-80 group-hover:opacity-100 transition-opacity"
                                />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Vitesse
                                </span>
                              </div>
                              <div className="relative flex items-center">
                                <select
                                  value={speedUnit}
                                  onChange={(e) =>
                                    setSpeedUnit(e.target.value as any)
                                  }
                                  className="appearance-none bg-transparent text-cyan-400 font-bold text-xs focus:outline-none cursor-pointer pr-4 text-right"
                                >
                                  {Object.entries(SPEED_UNITS).map(
                                    ([key, unit]) => (
                                      <option
                                        key={key}
                                        value={key}
                                        className="bg-slate-800 text-cyan-400"
                                      >
                                        {unit.label}
                                      </option>
                                    ),
                                  )}
                                </select>
                                <ChevronDown
                                  size={12}
                                  className="text-cyan-500 absolute right-0 pointer-events-none"
                                />
                              </div>
                            </div>

                            {/* Capsule Volume */}
                            <div className="flex items-center justify-between bg-slate-900/50 border border-white/5 px-4 py-3 rounded-xl hover:bg-slate-900/80 transition-colors group">
                              <div className="flex items-center gap-2">
                                <Database
                                  size={16}
                                  className="text-cyan-500 opacity-80 group-hover:opacity-100 transition-opacity"
                                />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Volume
                                </span>
                              </div>
                              <div className="relative flex items-center">
                                <select
                                  value={volumeUnit}
                                  onChange={(e) =>
                                    setVolumeUnit(e.target.value as any)
                                  }
                                  className="appearance-none bg-transparent text-cyan-400 font-bold text-xs focus:outline-none cursor-pointer pr-4 text-right"
                                >
                                  {Object.entries(VOLUME_UNITS).map(
                                    ([key, unit]) => (
                                      <option
                                        key={key}
                                        value={key}
                                        className="bg-slate-800 text-cyan-400"
                                      >
                                        {unit.label}
                                      </option>
                                    ),
                                  )}
                                </select>
                                <ChevronDown
                                  size={12}
                                  className="text-cyan-500 absolute right-0 pointer-events-none"
                                />
                              </div>
                            </div>

                            {/* Capsule Poids */}
                            <div className="flex items-center justify-between bg-slate-900/50 border border-white/5 px-4 py-3 rounded-xl hover:bg-slate-900/80 transition-colors group">
                              <div className="flex items-center gap-2">
                                <Minus
                                  size={16}
                                  className="text-cyan-500 opacity-80 group-hover:opacity-100 transition-opacity"
                                />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Poids
                                </span>
                              </div>
                              <div className="relative flex items-center">
                                <select
                                  value={weightUnit}
                                  onChange={(e) =>
                                    setWeightUnit(e.target.value as any)
                                  }
                                  className="appearance-none bg-transparent text-cyan-400 font-bold text-xs focus:outline-none cursor-pointer pr-4 text-right"
                                >
                                  {Object.entries(WEIGHT_UNITS).map(
                                    ([key, unit]) => (
                                      <option
                                        key={key}
                                        value={key}
                                        className="bg-slate-800 text-cyan-400"
                                      >
                                        {unit.label}
                                      </option>
                                    ),
                                  )}
                                </select>
                                <ChevronDown
                                  size={12}
                                  className="text-cyan-500 absolute right-0 pointer-events-none"
                                />
                              </div>
                            </div>

                            {/* Capsule Pression */}
                            <div className="flex items-center justify-between bg-slate-900/50 border border-white/5 px-4 py-3 rounded-xl hover:bg-slate-900/80 transition-colors group">
                              <div className="flex items-center gap-2">
                                <ArrowDown
                                  size={16}
                                  className="text-cyan-500 opacity-80 group-hover:opacity-100 transition-opacity"
                                />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Pression
                                </span>
                              </div>
                              <div className="relative flex items-center">
                                <select
                                  value={pressureUnit}
                                  onChange={(e) =>
                                    setPressureUnit(e.target.value as any)
                                  }
                                  className="appearance-none bg-transparent text-cyan-400 font-bold text-xs focus:outline-none cursor-pointer pr-4 text-right"
                                >
                                  {Object.entries(PRESSURE_UNITS).map(
                                    ([key, unit]) => (
                                      <option
                                        key={key}
                                        value={key}
                                        className="bg-slate-800 text-cyan-400"
                                      >
                                        {unit.label}
                                      </option>
                                    ),
                                  )}
                                </select>
                                <ChevronDown
                                  size={12}
                                  className="text-cyan-500 absolute right-0 pointer-events-none"
                                />
                              </div>
                            </div>

                            {/* Capsule Force */}
                            <div className="flex items-center justify-between bg-slate-900/50 border border-white/5 px-4 py-3 rounded-xl hover:bg-slate-900/80 transition-colors group">
                              <div className="flex items-center gap-2">
                                <ArrowUpDown
                                  size={16}
                                  className="text-cyan-500 opacity-80 group-hover:opacity-100 transition-opacity"
                                />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Force
                                </span>
                              </div>
                              <div className="relative flex items-center">
                                <select
                                  value={forceUnit}
                                  onChange={(e) =>
                                    setForceUnit(e.target.value as any)
                                  }
                                  className="appearance-none bg-transparent text-cyan-400 font-bold text-xs focus:outline-none cursor-pointer pr-4 text-right"
                                >
                                  {Object.entries(FORCE_UNITS).map(
                                    ([key, unit]) => (
                                      <option
                                        key={key}
                                        value={key}
                                        className="bg-slate-800 text-cyan-400"
                                      >
                                        {unit.label}
                                      </option>
                                    ),
                                  )}
                                </select>
                                <ChevronDown
                                  size={12}
                                  className="text-cyan-500 absolute right-0 pointer-events-none"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeTab === "synthesis" && (
                      <div className="space-y-6">
                        {/* Hydraulic Summary Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <div className="bg-[#e0f2fe]/20 backdrop-blur-3xl text-blue-950 p-6 rounded-[24px] shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] border-t border-l border-white/60 border-b border-r border-white/20 relative overflow-hidden">
                            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                            <div className="relative z-10">
                              <p className="text-[10px] uppercase tracking-widest opacity-80 mb-1 drop-shadow-sm">
                                Besoin Journalier (Qmj)
                              </p>
                              <div className="text-3xl font-black tracking-tighter drop-shadow-sm">
                                {totalDotation.toLocaleString("fr-FR", {
                                  maximumFractionDigits: 0,
                                })}
                              </div>
                              <p className="text-[10px] opacity-80 mt-2 italic drop-shadow-sm">
                                L/j (Hab + Équip)
                              </p>
                            </div>
                          </div>
                          <div className="bg-[#e0f2fe]/20 backdrop-blur-3xl text-blue-950 p-6 rounded-[24px] shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] border-t border-l border-white/60 border-b border-r border-white/20 relative overflow-hidden">
                            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                            <div className="relative z-10">
                              <p className="text-[10px] uppercase tracking-widest opacity-80 mb-1 drop-shadow-sm">
                                Débit de Pointe (Qp)
                              </p>
                              <div className="text-3xl font-black tracking-tighter drop-shadow-sm">
                                {
                                  formatFlow(hydraulicCalculations.qp).split(
                                    " ",
                                  )[0]
                                }
                              </div>
                              <p className="text-[10px] opacity-80 mt-2 italic drop-shadow-sm">
                                {
                                  formatFlow(hydraulicCalculations.qp).split(
                                    " ",
                                  )[1]
                                }{" "}
                                (André Dupont)
                              </p>
                            </div>
                          </div>
                          <div className="bg-[#e0f2fe]/20 backdrop-blur-3xl text-blue-950 p-6 rounded-[24px] shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] border-t border-l border-white/60 border-b border-r border-white/20 relative overflow-hidden">
                            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                            <div className="relative z-10">
                              <p className="text-[10px] uppercase tracking-widest opacity-80 mb-1 drop-shadow-sm">
                                Volume Réservoir (Vr)
                              </p>
                              <div className="text-3xl font-black tracking-tighter drop-shadow-sm">
                                {
                                  formatVolume(
                                    Math.ceil(hydraulicCalculations.vr),
                                    0,
                                  ).split(" ")[0]
                                }
                              </div>
                              <p className="text-[10px] opacity-80 mt-2 italic drop-shadow-sm">
                                {
                                  formatVolume(
                                    Math.ceil(hydraulicCalculations.vr),
                                    0,
                                  ).split(" ")[1]
                                }{" "}
                                (Total)
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Detailed Synthesis Card */}
                        <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 rounded-3xl overflow-hidden shadow-[8px_8px_0px_0px_rgba(20,20,20,1)]">
                          <div className="p-8 border-b border-[#141414]/10 bg-slate-50/50">
                            <h3 className="text-2xl font-serif italic mb-6">
                              Synthèse du Dimensionnement Hydraulique
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                              <div className="space-y-6">
                                <h4 className="text-xs font-bold uppercase tracking-widest text-blue-800 border-b border-blue-100 pb-2">
                                  Paramètres de Pointe
                                </h4>
                                <div className="space-y-4">
                                  <div className="flex justify-between items-end">
                                    <span className="text-sm opacity-60">
                                      Coefficient Journalier (Kj)
                                    </span>
                                    <span className="font-mono font-bold">
                                      {kj}
                                    </span>
                                  </div>
                                  <div className="flex justify-between items-end">
                                    <span className="text-sm opacity-60">
                                      Débit Moyen Horaire (Qmh)
                                    </span>
                                    <span className="font-mono font-bold">
                                      {formatFlow(hydraulicCalculations.qmh_ls)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between items-end">
                                    <div className="flex flex-col">
                                      <span className="text-sm opacity-60">
                                        Coefficient Horaire (Kh)
                                      </span>
                                      <span className="text-[9px] italic opacity-40">
                                        1.5 + 2.5 / √Qmh
                                      </span>
                                    </div>
                                    <span className="font-mono font-bold text-blue-600">
                                      {hydraulicCalculations.kh.toFixed(2)}
                                    </span>
                                  </div>
                                  <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
                                    <span className="text-lg font-bold">
                                      Débit de Pointe (Qp)
                                    </span>
                                    <span className="text-2xl font-black text-blue-700">
                                      {formatFlow(hydraulicCalculations.qp)}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="space-y-6">
                                <h4 className="text-xs font-bold uppercase tracking-widest text-orange-800 border-b border-orange-100 pb-2">
                                  Volume du Réservoir
                                </h4>
                                <div className="space-y-4">
                                  <div className="flex justify-between items-end">
                                    <div className="flex flex-col">
                                      <span className="text-sm opacity-60">
                                        Volume de Régulation (Vreg)
                                      </span>
                                      <span className="text-[9px] italic opacity-40">
                                        50% de Qmax_jour
                                      </span>
                                    </div>
                                    <span className="font-mono font-bold">
                                      {formatVolume(hydraulicCalculations.vc)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between items-end">
                                    <span className="text-sm opacity-60">
                                      Réserve Incendie (Vi)
                                    </span>
                                    <span className="font-mono font-bold">
                                      {vi} m³
                                    </span>
                                  </div>
                                  <div className="flex justify-between items-end">
                                    <div className="flex flex-col">
                                      <span className="text-sm opacity-60">
                                        Volume de Sécurité (Vs)
                                      </span>
                                      <span className="text-[9px] italic opacity-40">
                                        25% de (Vreg + Vi)
                                      </span>
                                    </div>
                                    <span className="font-mono font-bold">
                                      {hydraulicCalculations.vs.toFixed(2)} m³
                                    </span>
                                  </div>
                                  <div className="pt-4 border-t border-slate-100 flex justify-between items-center bg-orange-50 -mx-4 px-4 py-2 rounded-xl">
                                    <span className="text-lg font-bold text-orange-900">
                                      Volume Total (Vr)
                                    </span>
                                    <span className="text-2xl font-black text-orange-600">
                                      {formatVolume(
                                        Math.ceil(hydraulicCalculations.vr),
                                        0,
                                      )}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeTab === "inventory" && (
                      <div className="space-y-8">
                        <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
                          <h3 className="font-serif italic text-xl mb-6">
                            Inventaire du Réseau et des Lots
                          </h3>

                          <div className="grid grid-cols-1 gap-8">
                            {/* LOT_HABITATION */}
                            {result.layers["LOT_HABITATION"] && (
                              <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 rounded-2xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(59,130,246,0.3)]">
                                <div className="bg-[#e0f2fe]/20 backdrop-blur-md border-b border-white/20 text-blue-100 p-3 flex justify-between items-center">
                                  <div className="flex items-center gap-2">
                                    <FileText size={14} />
                                    <h4 className="font-bold uppercase tracking-tight text-[10px]">
                                      Habitations
                                    </h4>
                                  </div>
                                  <span className="text-[9px] font-mono bg-white/10 px-2 py-0.5 rounded">
                                    {result.layers["LOT_HABITATION"].length}{" "}
                                    lots
                                  </span>
                                </div>
                                <div className="max-h-[400px] overflow-y-auto">
                                  <table className="w-full text-[10px] font-mono">
                                    <thead className="sticky top-0 bg-white shadow-sm z-10">
                                      <tr className="border-b border-[#141414]/10 text-left opacity-40 uppercase">
                                        <th className="p-2 font-normal">
                                          Numéro / Nom
                                        </th>
                                        <th className="p-2 font-normal text-right">
                                          Surf ({AREA_UNITS[areaUnit].label})
                                        </th>
                                        <th className="p-2 font-normal text-right">
                                          Per ({LENGTH_UNITS[lengthUnit].label})
                                        </th>
                                        <th className="p-2 font-normal text-right">
                                          Dotation (
                                          {DOTATION_UNITS[dotationUnit].label})
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {getSortedItems(
                                        result.layers["LOT_HABITATION"],
                                        "LOT_HABITATION",
                                      ).map((lot, i) => (
                                        <tr
                                          key={i}
                                          className="border-b border-[#141414]/5 hover:bg-blue-50 transition-colors"
                                        >
                                          <td className="p-2 font-bold text-blue-700">
                                            {lot.label || `Lot #${lot.handle}`}
                                          </td>
                                          <td className="p-2 text-right font-bold">
                                            {(
                                              lot.area *
                                              AREA_UNITS[areaUnit].factor
                                            ).toLocaleString("fr-FR", {
                                              maximumFractionDigits: 2,
                                            })}
                                          </td>
                                          <td className="p-2 text-right">
                                            {(
                                              lot.perimeter *
                                              LENGTH_UNITS[lengthUnit].factor
                                            ).toLocaleString("fr-FR", {
                                              maximumFractionDigits: 2,
                                            })}
                                          </td>
                                          <td className="p-2 text-right font-bold text-blue-600">
                                            {(
                                              dotationRatio *
                                              bruteDensity *
                                              lot.area *
                                              DOTATION_UNITS[dotationUnit]
                                                .factor
                                            ).toLocaleString("fr-FR", {
                                              maximumFractionDigits:
                                                dotationUnit.includes("s")
                                                  ? 4
                                                  : 2,
                                            })}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}

                            {/* LOT_EQUIPEMENT */}
                            {result.layers["LOT_EQUIPEMENT"] && (
                              <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 rounded-2xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(16,185,129,0.3)]">
                                <div className="bg-[#d1fae5]/20 backdrop-blur-md border-b border-white/20 text-emerald-100 p-3 flex justify-between items-center">
                                  <div className="flex items-center gap-2">
                                    <Database size={14} />
                                    <h4 className="font-bold uppercase tracking-tight text-[10px]">
                                      Équipements
                                    </h4>
                                  </div>
                                  <span className="text-[9px] font-mono bg-white/10 px-2 py-0.5 rounded">
                                    {result.layers["LOT_EQUIPEMENT"].length}{" "}
                                    entités
                                  </span>
                                </div>
                                <div className="max-h-[400px] overflow-y-auto">
                                  <table className="w-full text-[10px] font-mono">
                                    <thead className="sticky top-0 bg-white shadow-sm z-10">
                                      <tr className="border-b border-[#141414]/10 text-left opacity-40 uppercase">
                                        <th className="p-2 font-normal">
                                          Désignation
                                        </th>
                                        <th className="p-2 font-normal text-right">
                                          Surf ({AREA_UNITS[areaUnit].label})
                                        </th>
                                        <th className="p-2 font-normal text-right">
                                          Usage
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {result.layers["LOT_EQUIPEMENT"].map(
                                        (eq, i) => (
                                          <tr
                                            key={i}
                                            className="border-b border-[#141414]/5 hover:bg-emerald-50 transition-colors"
                                          >
                                            <td className="p-2 font-bold text-emerald-700">
                                              {eq.label ||
                                                `Équipement #${eq.handle}`}
                                            </td>
                                            <td className="p-2 text-right font-bold">
                                              {(
                                                eq.area *
                                                AREA_UNITS[areaUnit].factor
                                              ).toLocaleString("fr-FR", {
                                                maximumFractionDigits: 2,
                                              })}
                                            </td>
                                            <td className="p-2 text-right">
                                              <select
                                                value={
                                                  lotConfigs[`eq-${eq.handle}`]
                                                    ?.standardKey || ""
                                                }
                                                onChange={(e) =>
                                                  setLotConfigs((prev) => ({
                                                    ...prev,
                                                    [`eq-${eq.handle}`]: {
                                                      standardKey:
                                                        e.target.value,
                                                      quantity:
                                                        prev[`eq-${eq.handle}`]
                                                          ?.quantity || 1,
                                                    },
                                                  }))
                                                }
                                                className="bg-emerald-50 text-[9px] border-none rounded p-0.5 focus:ring-0"
                                              >
                                                <option value="">
                                                  Sélectionner un usage
                                                </option>
                                                {Object.entries(
                                                  WATER_STANDARDS,
                                                ).map(([key, std]) => (
                                                  <option key={key} value={key}>
                                                    {std.label}
                                                  </option>
                                                ))}
                                              </select>
                                            </td>
                                          </tr>
                                        ),
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
                          <h3 className="text-xs uppercase tracking-widest font-bold mb-6">
                            Dotation Hydrique & Ratios
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-4">
                              <div className="flex items-center justify-between">
                                <label className="text-[10px] uppercase font-bold text-blue-800">
                                  Ratio d'occupation (hab/famille)
                                </label>
                                <div className="flex items-center bg-white border border-blue-300 rounded overflow-hidden">
                                  <button
                                    onClick={() =>
                                      setOccupationRatio(
                                        Math.max(1, occupationRatio - 1),
                                      )
                                    }
                                    className="p-1 hover:bg-blue-50 text-blue-600 cursor-pointer"
                                  >
                                    <Minus size={10} />
                                  </button>
                                  <input
                                    type="number"
                                    value={occupationRatio}
                                    onChange={(e) =>
                                      setOccupationRatio(Number(e.target.value))
                                    }
                                    className="w-12 p-1 text-[10px] font-mono text-center focus:outline-none"
                                  />
                                  <button
                                    onClick={() =>
                                      setOccupationRatio(occupationRatio + 1)
                                    }
                                    className="p-1 hover:bg-blue-50 text-blue-600 cursor-pointer"
                                  >
                                    <Plus size={10} />
                                  </button>
                                </div>
                              </div>
                              <div className="flex items-center justify-between">
                                <label className="text-[10px] uppercase font-bold text-blue-800">
                                  Ratio Dotation (L/j/hab)
                                </label>
                                <div className="flex items-center bg-white border border-blue-300 rounded overflow-hidden">
                                  <button
                                    onClick={() =>
                                      setDotationRatio(
                                        Math.max(
                                          dotationRange.min,
                                          dotationRatio - 5,
                                        ),
                                      )
                                    }
                                    className="p-1 hover:bg-blue-50 text-blue-600 cursor-pointer"
                                  >
                                    <Minus size={10} />
                                  </button>
                                  <input
                                    type="number"
                                    value={dotationRatio}
                                    onChange={(e) =>
                                      setDotationRatio(Number(e.target.value))
                                    }
                                    className="w-12 p-1 text-[10px] font-mono text-center focus:outline-none"
                                  />
                                  <button
                                    onClick={() =>
                                      setDotationRatio(
                                        Math.min(
                                          dotationRange.max,
                                          dotationRatio + 5,
                                        ),
                                      )
                                    }
                                    className="p-1 hover:bg-blue-50 text-blue-600 cursor-pointer"
                                  >
                                    <Plus size={10} />
                                  </button>
                                </div>
                              </div>
                            </div>
                            <div className="bg-[#e0f2fe]/20 backdrop-blur-3xl border-t border-l border-white/60 border-b border-r border-white/20 p-6 rounded-[24px] text-blue-100 flex flex-col justify-center shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] relative overflow-hidden">
                              <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                              <div className="relative z-10">
                                <p className="text-[10px] uppercase tracking-widest opacity-80 mb-2 drop-shadow-sm">
                                  Total Dotation (Hab + Équip)
                                </p>
                                <div className="text-4xl font-black drop-shadow-sm">
                                  {(
                                    totalDotation *
                                    DOTATION_UNITS[dotationUnit].factor
                                  ).toLocaleString("fr-FR", {
                                    maximumFractionDigits: 2,
                                  })}
                                  <span className="text-lg font-normal ml-2">
                                    {DOTATION_UNITS[dotationUnit].label}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeTab === "demographics" && (
                      <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 p-8 rounded-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
                        <div className="flex items-center gap-3 mb-8">
                          <TrendingUp className="text-indigo-600" size={24} />
                          <h3 className="font-serif italic text-2xl">
                            Projection Démographique
                          </h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                          <div className="space-y-6">
                            <div className="flex flex-col gap-2">
                              <label className="text-xs font-bold uppercase tracking-widest opacity-50">
                                Taux de Croissance Annuel (%)
                              </label>
                              <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
                                <button
                                  onClick={() =>
                                    setGrowthRate(
                                      Math.max(
                                        0,
                                        Number((growthRate - 0.1).toFixed(1)),
                                      ),
                                    )
                                  }
                                  className="p-3 hover:bg-slate-200 cursor-pointer"
                                >
                                  <Minus size={16} />
                                </button>
                                <input
                                  type="number"
                                  value={growthRate}
                                  onChange={(e) =>
                                    setGrowthRate(Number(e.target.value))
                                  }
                                  className="w-full text-center font-mono font-bold bg-transparent focus:outline-none"
                                />
                                <button
                                  onClick={() =>
                                    setGrowthRate(
                                      Number((growthRate + 0.1).toFixed(1)),
                                    )
                                  }
                                  className="p-3 hover:bg-slate-200 cursor-pointer"
                                >
                                  <Plus size={16} />
                                </button>
                              </div>
                            </div>
                            <div className="flex flex-col gap-2">
                              <label className="text-xs font-bold uppercase tracking-widest opacity-50">
                                Horizon Temporel (Années)
                              </label>
                              <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
                                <button
                                  onClick={() =>
                                    setHorizon(Math.max(1, horizon - 1))
                                  }
                                  className="p-3 hover:bg-slate-200 cursor-pointer"
                                >
                                  <Minus size={16} />
                                </button>
                                <input
                                  type="number"
                                  value={horizon}
                                  onChange={(e) =>
                                    setHorizon(Number(e.target.value))
                                  }
                                  className="w-full text-center font-mono font-bold bg-transparent focus:outline-none"
                                />
                                <button
                                  onClick={() => setHorizon(horizon + 1)}
                                  className="p-3 hover:bg-slate-200 cursor-pointer"
                                >
                                  <Plus size={16} />
                                </button>
                              </div>
                            </div>
                          </div>
                          <div className="bg-[#e0f2fe]/20 backdrop-blur-3xl border-t border-l border-white/60 border-b border-r border-white/20 rounded-[24px] p-8 text-blue-100 flex flex-col justify-center shadow-[0_16px_40px_rgba(0,0,0,0.1),inset_0_0_30px_rgba(255,255,255,0.5)] relative overflow-hidden">
                            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-white/10 pointer-events-none"></div>
                            <div className="relative z-10">
                              <p className="text-xs uppercase tracking-[0.2em] opacity-80 mb-4 drop-shadow-sm">
                                Population à l'horizon{" "}
                                {new Date().getFullYear() + horizon}
                              </p>
                              <div className="text-5xl font-black tracking-tighter mb-2 drop-shadow-sm">
                                {Math.round(ptDXF).toLocaleString("fr-FR")}
                              </div>
                              <p className="text-sm opacity-80 italic drop-shadow-sm">
                                habitants (Projection géométrique)
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeTab === "conduites" && (
                      <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
                        <div className="flex items-center justify-between mb-6">
                          <h3 className="font-serif italic text-xl">
                            Conduites (Réseau)
                          </h3>
                          <span className="text-[10px] font-mono bg-slate-100 px-2 py-1 rounded">
                            {result.layers["CONDUITE"]?.length || 0} segments
                          </span>
                        </div>
                        {result.layers["CONDUITE"] ? (
                          <div className="overflow-x-auto">
                            <table className="w-full text-[10px] font-mono">
                              <thead>
                                <tr className="border-b border-[#141414]/10 text-left opacity-40 uppercase">
                                  <th className="p-2">ID / Handle</th>
                                  <th className="p-2">Amont</th>
                                  <th className="p-2">Aval</th>
                                  <th className="p-2">Diamètre (mm)</th>
                                  <th className="p-2 text-right">
                                    Longueur ({LENGTH_UNITS[lengthUnit].label})
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {result.layers["CONDUITE"].map((pipe, i) => {
                                  const q_ls = pipe.length * specificFlow;
                                  const q_m3s = q_ls / 1000;
                                  const d_m = 1.13 * Math.sqrt(q_m3s);
                                  const d_mm = d_m * 1000;
                                  return (
                                    <tr
                                      key={i}
                                      className="border-b border-[#141414]/5 hover:bg-slate-50"
                                    >
                                      <td className="p-2 font-bold">
                                        #{pipe.handle}
                                      </td>
                                      <td className="p-2">
                                        {pipe.amont || "-"}
                                      </td>
                                      <td className="p-2">
                                        {pipe.aval || "-"}
                                      </td>
                                      <td className="p-2 font-bold text-blue-600">
                                        {d_mm.toFixed(2)}
                                      </td>
                                      <td className="p-2 text-right">
                                        {(
                                          pipe.length *
                                          LENGTH_UNITS[lengthUnit].factor
                                        ).toLocaleString("fr-FR", {
                                          maximumFractionDigits: 2,
                                        })}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="text-xs opacity-50 italic">
                            Aucune conduite détectée.
                          </p>
                        )}
                      </div>
                    )}

                    {activeTab === "noeuds" && (
                      <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
                        <div className="flex items-center justify-between mb-6">
                          <h3 className="font-serif italic text-xl">
                            Noeuds (Points)
                          </h3>
                          <span className="text-[10px] font-mono bg-slate-100 px-2 py-1 rounded">
                            {result.layers["NOEUD"]?.length || 0} points
                          </span>
                        </div>
                        {result.layers["NOEUD"] ? (
                          <div className="overflow-x-auto">
                            <table className="w-full text-[10px] font-mono">
                              <thead>
                                <tr className="border-b border-[#141414]/10 text-left opacity-40 uppercase">
                                  <th className="p-2">ID / Handle</th>
                                  <th className="p-2">Label</th>
                                  <th className="p-2 text-right">
                                    Altitude (m)
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {result.layers["NOEUD"].map((node, i) => (
                                  <tr
                                    key={i}
                                    className="border-b border-[#141414]/5 hover:bg-slate-50"
                                  >
                                    <td className="p-2 font-bold">
                                      #{node.handle}
                                    </td>
                                    <td className="p-2">{node.label || "-"}</td>
                                    <td className="p-2 text-right font-bold text-blue-600">
                                      {node.altitude?.toFixed(2) || "-"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="text-xs opacity-50 italic">
                            Aucun noeud détecté.
                          </p>
                        )}
                      </div>
                    )}

                    {activeTab === "calculation" && (
                      <div className="space-y-6">
                        <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
                          <h3 className="font-serif italic text-xl mb-6">
                            Calcul Hydraulique (André Dupont)
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-4">
                              <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                                <p className="text-[10px] uppercase font-bold text-blue-800 mb-1">
                                  Débit de Pointe (Qp)
                                </p>
                                <div className="text-3xl font-black text-blue-700">
                                  {formatFlow(hydraulicCalculations.qp)}
                                </div>
                              </div>
                              <div className="p-4 bg-orange-50 rounded-xl border border-orange-100">
                                <p className="text-[10px] uppercase font-bold text-orange-800 mb-1">
                                  Volume Réservoir (Vr)
                                </p>
                                <div className="text-3xl font-black text-orange-700">
                                  {formatVolume(
                                    Math.ceil(hydraulicCalculations.vr),
                                    0,
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="text-xs space-y-2 opacity-70">
                              <p className="font-bold uppercase">
                                Formules utilisées :
                              </p>
                              <ul className="list-disc pl-4 space-y-1">
                                <li>Qmh = Qmj / (24 * 3600)</li>
                                <li>Kh = 1.5 + 2.5 / √Qmh</li>
                                <li>Qp = Kh * Qmh</li>
                                <li>
                                  Vr = Vreg (50% Qmax) + Vi + Vs (25% Vreg+Vi)
                                </li>
                              </ul>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeTab === "debug_layers" && (
                      <div className="space-y-4">
                        <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border-x border-t border-white/10 transition-all duration-300 flex items-center justify-between px-6 py-4 rounded-t-2xl">
                          <div className="flex items-center gap-2">
                            <Layers size={16} className="text-blue-400" />
                            <h3 className="font-serif italic text-lg">
                              Inventaire Complet des Calques (Debug)
                            </h3>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2 bg-white/5 p-1 rounded-lg">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDebugViewMode("table");
                                }}
                                className={cn(
                                  "px-3 py-1 rounded-md text-[10px] font-bold uppercase transition-all cursor-pointer",
                                  debugViewMode === "table"
                                    ? "bg-white text-slate-900"
                                    : "text-white/40 hover:text-white/70",
                                )}
                              >
                                Plus de Détails
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDebugViewMode("cards");
                                }}
                                className={cn(
                                  "px-3 py-1 rounded-md text-[10px] font-bold uppercase transition-all cursor-pointer",
                                  debugViewMode === "cards"
                                    ? "bg-white text-slate-900"
                                    : "text-white/40 hover:text-white/70",
                                )}
                              >
                                Moins de Détails
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border-x border-b border-white/10 p-6 rounded-b-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
                          {debugViewMode === "table" ? (
                            <div className="overflow-x-auto">
                              <table className="w-full text-[10px] font-mono text-white">
                                <thead>
                                  <tr className="border-b border-white/10 text-left opacity-60 uppercase">
                                    <th className="p-2">Nom du Calque</th>
                                    <th className="p-2 text-right">Entités</th>
                                    <th className="p-2 text-right">
                                      Surface Totale
                                    </th>
                                    <th className="p-2 text-right">
                                      Linéaire Total
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {result.summary.map((layer, idx) => (
                                    <tr
                                      key={idx}
                                      className="border-b border-white/10 hover:bg-slate-50 hover:text-black transition-colors"
                                    >
                                      <td className="p-2 font-bold">
                                        {layer.name}
                                      </td>
                                      <td className="p-2 text-right">
                                        {layer.count}
                                      </td>
                                      <td className="p-2 text-right">
                                        {formatArea(layer.totalArea)}
                                      </td>
                                      <td className="p-2 text-right">
                                        {formatLength(layer.totalLength)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                              {result.summary.map((layer, idx) => (
                                <div
                                  key={idx}
                                  className="bg-slate-50 border border-slate-200 p-3 rounded-xl text-black"
                                >
                                  <div className="font-bold text-xs mb-1 truncate">
                                    {layer.name}
                                  </div>
                                  <div className="text-[10px] opacity-50">
                                    {layer.count} entités
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {activeTab === "debug_texts" && (
                      <div className="space-y-4">
                        <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border-x border-t border-white/10 transition-all duration-300 flex items-center justify-between px-6 py-4 rounded-t-2xl">
                          <div className="flex items-center gap-2">
                            <FileText size={16} className="text-blue-400" />
                            <h3 className="font-serif italic text-lg">
                              Journal des Textes Détectés (
                              {result.textCount || 0})
                            </h3>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2 bg-white/5 p-1 rounded-lg">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDebugViewMode("table");
                                }}
                                className={cn(
                                  "px-3 py-1 rounded-md text-[10px] font-bold uppercase transition-all cursor-pointer",
                                  debugViewMode === "table"
                                    ? "bg-white text-slate-900"
                                    : "text-white/40 hover:text-white/70",
                                )}
                              >
                                Plus de Détails
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDebugViewMode("cards");
                                }}
                                className={cn(
                                  "px-3 py-1 rounded-md text-[10px] font-bold uppercase transition-all cursor-pointer",
                                  debugViewMode === "cards"
                                    ? "bg-white text-slate-900"
                                    : "text-white/40 hover:text-white/70",
                                )}
                              >
                                Moins de Détails
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border-x border-b border-white/10 p-6 rounded-b-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
                          {result.allTexts ? (
                            debugViewMode === "table" ? (
                              <div className="overflow-x-auto">
                                <table className="w-full text-[10px] font-mono">
                                  <thead>
                                    <tr className="border-b border-[#141414]/10 text-left opacity-40 uppercase">
                                      <th className="p-2">Texte</th>
                                      <th className="p-2">Calque</th>
                                      <th className="p-2 text-right">
                                        Position X
                                      </th>
                                      <th className="p-2 text-right">
                                        Position Y
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {result.allTexts.map((t, idx) => (
                                      <tr
                                        key={idx}
                                        className="border-b border-[#141414]/5 hover:bg-slate-50"
                                      >
                                        <td className="p-2 font-bold text-blue-600">
                                          {t.text}
                                        </td>
                                        <td className="p-2 opacity-50">
                                          {t.layer}
                                        </td>
                                        <td className="p-2 text-right">
                                          {t.x.toFixed(2)}
                                        </td>
                                        <td className="p-2 text-right">
                                          {t.y.toFixed(2)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            ) : (
                              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                                {result.allTexts.map((t, idx) => (
                                  <div
                                    key={idx}
                                    className="bg-slate-50 border border-slate-200 p-3 rounded-xl text-[10px] font-mono"
                                  >
                                    <div className="font-bold text-blue-600 mb-1 truncate">
                                      {t.text}
                                    </div>
                                    <div className="opacity-50 truncate">
                                      Layer: {t.layer}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )
                          ) : (
                            <p className="text-xs opacity-50 italic">
                              Aucun texte détecté.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {activeTab === "monitor" && (
                      <div className="flex flex-col gap-6 w-full max-w-6xl mx-auto pb-12">
                        <div className="flex justify-between items-center bg-slate-800/60 backdrop-blur-xl p-4 rounded-2xl border border-white/10 shadow-lg relative z-50">
                          <h2 className="text-xl font-serif italic text-white flex items-center gap-2">
                            <Monitor className="text-cyan-400" />
                            Résultats de Calcul (Monitor)
                          </h2>
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2">
                              <label className="text-xs text-slate-400 font-medium whitespace-nowrap">
                                Chemin WaterCAD:
                              </label>
                              <div className="flex items-center">
                                <input
                                  type="text"
                                  value={watercadPath}
                                  onChange={(e) =>
                                    setWatercadPath(e.target.value)
                                  }
                                  className="bg-slate-900/50 border border-white/10 rounded-l-lg px-3 py-1.5 text-xs text-white w-64 focus:outline-none focus:border-blue-500/50 transition-colors"
                                  placeholder="C:\\Program Files (x86)\\Bentley\\WaterGEMS\\WaterGEMS.exe"
                                />
                                <label
                                  className="bg-slate-700 hover:bg-slate-600 border border-white/10 border-l-0 px-3 py-1.5 text-xs text-white cursor-pointer transition-colors flex items-center justify-center"
                                  title="Rechercher sur l'explorateur Windows"
                                >
                                  <Search size={14} />
                                  <input
                                    type="file"
                                    accept=".exe"
                                    className="hidden"
                                    onChange={(e) => {
                                      if (
                                        e.target.files &&
                                        e.target.files.length > 0
                                      ) {
                                        const file = e.target.files[0];
                                        setWatercadPath(file.name);
                                      }
                                    }}
                                  />
                                </label>
                                <div className="relative group">
                                  <button
                                    className="bg-slate-700 hover:bg-slate-600 border border-white/10 border-l-0 rounded-r-lg px-3 py-1.5 text-xs text-white cursor-pointer transition-colors flex items-center justify-center h-full"
                                    title="Chemins par défaut"
                                  >
                                    <ChevronDown size={14} />
                                  </button>
                                  <div className="absolute right-0 mt-1 w-80 bg-slate-800 border border-white/10 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
                                    <div className="p-2 text-[10px] text-slate-400 border-b border-white/10">
                                      Chemins d'installation fréquents :
                                    </div>
                                    <button
                                      onClick={() =>
                                        setWatercadPath(
                                          "C:\\\\Program Files (x86)\\\\Bentley\\\\WaterGEMS\\\\WaterGEMS.exe",
                                        )
                                      }
                                      className="w-full text-left px-3 py-2 text-xs text-white hover:bg-slate-700 transition-colors"
                                    >
                                      WaterGEMS (x86)
                                    </button>
                                    <button
                                      onClick={() =>
                                        setWatercadPath(
                                          "C:\\\\Program Files (x86)\\\\Bentley\\\\WaterGEMS\\\\x64\\\\WaterGEMS.exe",
                                        )
                                      }
                                      className="w-full text-left px-3 py-2 text-xs text-white hover:bg-slate-700 transition-colors"
                                    >
                                      WaterGEMS (x64 dans x86)
                                    </button>
                                    <button
                                      onClick={() =>
                                        setWatercadPath(
                                          "C:\\\\Program Files\\\\Bentley\\\\WaterGEMS\\\\WaterGEMS.exe",
                                        )
                                      }
                                      className="w-full text-left px-3 py-2 text-xs text-white hover:bg-slate-700 transition-colors"
                                    >
                                      WaterGEMS (64-bit)
                                    </button>
                                    <button
                                      onClick={() =>
                                        setWatercadPath(
                                          "C:\\\\Program Files (x86)\\\\Bentley\\\\WaterCAD\\\\WaterCAD.exe",
                                        )
                                      }
                                      className="w-full text-left px-3 py-2 text-xs text-white hover:bg-slate-700 transition-colors"
                                    >
                                      WaterCAD (x86)
                                    </button>
                                    <button
                                      onClick={() =>
                                        setWatercadPath(
                                          "C:\\\\Program Files\\\\Bentley\\\\WaterCAD\\\\WaterCAD.exe",
                                        )
                                      }
                                      className="w-full text-left px-3 py-2 text-xs text-white hover:bg-slate-700 rounded-b-lg transition-colors"
                                    >
                                      WaterCAD (64-bit)
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={exportWaterCADScript}
                              title="Exécuté fichier bat pour Automatiser le Reseau vers Watecad "
                              className="flex items-center gap-2 px-4 py-2 bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 rounded-lg border border-blue-500/30 transition-colors text-sm font-bold cursor-pointer"
                            >
                              <Terminal size={16} />
                              Export WaterCAD (Modéliser)
                            </button>
                            <button
                              onClick={exportMonitorExcel}
                              className="flex items-center gap-2 px-4 py-2 bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-400 rounded-lg border border-emerald-500/30 transition-colors text-sm font-bold cursor-pointer"
                            >
                              <FileSpreadsheet size={16} />
                              Exporter Excel
                            </button>
                          </div>
                        </div>

                        {/* Reservoir Volume */}
                        <div className="bg-slate-800/60 backdrop-blur-xl border border-white/10 p-6 rounded-2xl shadow-lg">
                          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                            <Cylinder className="text-blue-400" />
                            Volume du Réservoir
                          </h3>
                          <div className="text-3xl font-mono text-cyan-400 font-bold">
                            {hydraulicCalculations.vr.toFixed(2)}{" "}
                            <span className="text-lg text-slate-400">m³</span>
                          </div>
                        </div>

                        {/* Nodes Table */}
                        <div className="bg-slate-800/60 backdrop-blur-xl border border-white/10 p-6 rounded-2xl shadow-lg overflow-hidden flex flex-col">
                          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                            <MapPin className="text-indigo-400" />
                            Table des Nœuds
                          </h3>
                          <div className="overflow-auto max-h-[400px] custom-scrollbar">
                            <table className="w-full text-left text-sm text-slate-300">
                              <thead className="bg-slate-900/50 sticky top-0 z-10">
                                <tr>
                                  <th className="p-3 font-semibold">
                                    Numéro de Nœud
                                  </th>
                                  <th className="p-3 font-semibold">X</th>
                                  <th className="p-3 font-semibold">Y</th>
                                  <th className="p-3 font-semibold">Z</th>
                                  <th className="p-3 font-semibold">
                                    Pression (mCE)
                                  </th>
                                  <th className="p-3 font-semibold">
                                    Débit (L/s)
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/5">
                                {getSortedItems(
                                  result.layers["NOEUD"] || [],
                                  "NOEUD",
                                ).map((node, i) => {
                                  const nodeName =
                                    node.label || `Noeud #${node.handle}`;
                                  const incomingPipe = result.layers[
                                    "CONDUITE"
                                  ]?.find((p) => (p as any).aval === nodeName);
                                  const nodeFlow = incomingPipe
                                    ? incomingPipe.length * specificFlow
                                    : 0;
                                  return (
                                    <tr
                                      key={i}
                                      className="hover:bg-white/5 transition-colors"
                                    >
                                      <td className="p-3 font-mono text-indigo-300">
                                        {nodeName}
                                      </td>
                                      <td className="p-3 font-mono">
                                        {node.centerX?.toFixed(2) || "-"}
                                      </td>
                                      <td className="p-3 font-mono">
                                        {node.centerY?.toFixed(2) || "-"}
                                      </td>
                                      <td className="p-3 font-mono">
                                        {node.altitude?.toFixed(2) || "-"}
                                      </td>
                                      <td className="p-3 font-mono text-emerald-400">
                                        {pressionMinimale.toFixed(2)}
                                      </td>
                                      <td className="p-3 font-mono text-cyan-400">
                                        {nodeFlow > 0
                                          ? nodeFlow.toFixed(4)
                                          : "-"}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Pipes Table */}
                        <div className="bg-slate-800/60 backdrop-blur-xl border border-white/10 p-6 rounded-2xl shadow-lg overflow-hidden flex flex-col">
                          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                            <Activity className="text-teal-400" />
                            Table des Conduites
                          </h3>
                          <div className="overflow-auto max-h-[400px] custom-scrollbar">
                            <table className="w-full text-left text-sm text-slate-300">
                              <thead className="bg-slate-900/50 sticky top-0 z-10">
                                <tr>
                                  <th className="p-3 font-semibold">
                                    Nœud Amont
                                  </th>
                                  <th className="p-3 font-semibold">
                                    Nœud Aval
                                  </th>
                                  <th className="p-3 font-semibold">
                                    Diamètre (mm)
                                  </th>
                                  <th className="p-3 font-semibold">
                                    Longueur (m)
                                  </th>
                                  <th className="p-3 font-semibold">
                                    Vitesse (m/s)
                                  </th>
                                  <th className="p-3 font-semibold">
                                    Débit (L/s)
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/5">
                                {getSortedItems(
                                  result.layers["CONDUITE"] || [],
                                  "CONDUITE",
                                ).map((pipe, i) => {
                                  const q_ls = pipe.length * specificFlow;
                                  const q_m3s = q_ls / 1000;
                                  const d_m = 1.13 * Math.sqrt(q_m3s);
                                  const d_mm = d_m * 1000;
                                  const area = Math.PI * Math.pow(d_m / 2, 2);
                                  const v = area > 0 ? q_m3s / area : 0;
                                  return (
                                    <tr
                                      key={i}
                                      className="hover:bg-white/5 transition-colors"
                                    >
                                      <td className="p-3 font-mono text-indigo-300">
                                        {(pipe as any).amont || "-"}
                                      </td>
                                      <td className="p-3 font-mono text-indigo-300">
                                        {(pipe as any).aval || "-"}
                                      </td>
                                      <td className="p-3 font-mono text-orange-300">
                                        {d_mm.toFixed(2)}
                                      </td>
                                      <td className="p-3 font-mono">
                                        {pipe.length.toFixed(2)}
                                      </td>
                                      <td className="p-3 font-mono text-yellow-300">
                                        {v.toFixed(2)}
                                      </td>
                                      <td className="p-3 font-mono text-cyan-400">
                                        {q_ls.toFixed(4)}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeTab === "ai" && (
                      <div className="flex flex-col h-[600px] w-full max-w-4xl mx-auto bg-slate-800/60 backdrop-blur-xl border border-white/10 rounded-2xl shadow-lg overflow-hidden select-text">
                        <div className="flex items-center gap-3 p-4 bg-slate-900/50 border-b border-white/10">
                          <Bot className="text-purple-400" size={24} />
                          <div>
                            <h2 className="text-lg font-bold text-white">
                              Assistant IA Hydraulique
                            </h2>
                            <p className="text-xs text-slate-400">
                              Posez vos questions sur le dimensionnement ou
                              l'utilisation de WaterCAD
                            </p>
                          </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                          {aiMessages.map((msg, idx) => (
                            <div
                              key={idx}
                              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                            >
                              <div
                                className={`max-w-[80%] p-3 rounded-2xl ${
                                  msg.role === "user"
                                    ? "bg-blue-600 text-white rounded-tr-none"
                                    : "bg-slate-700 text-slate-200 rounded-tl-none border border-white/5"
                                }`}
                              >
                                {msg.role === "model" && (
                                  <Sparkles
                                    size={14}
                                    className="text-purple-400 mb-1"
                                  />
                                )}
                                <p className="text-sm whitespace-pre-wrap leading-relaxed">
                                  {msg.text}
                                </p>
                              </div>
                            </div>
                          ))}
                          {isAiLoading && (
                            <div className="flex justify-start">
                              <div className="bg-slate-700 text-slate-200 p-3 rounded-2xl rounded-tl-none border border-white/5 flex items-center gap-2">
                                <Loader2
                                  size={16}
                                  className="animate-spin text-purple-400"
                                />
                                <span className="text-sm text-slate-400">
                                  L'assistant réfléchit...
                                </span>
                              </div>
                            </div>
                          )}
                          <div ref={aiMessagesEndRef} />
                        </div>

                        <form
                          onSubmit={handleAiSubmit}
                          className="p-4 bg-slate-900/50 border-t border-white/10 flex gap-2"
                        >
                          <input
                            type="text"
                            value={aiInput}
                            onChange={(e) => setAiInput(e.target.value)}
                            placeholder="Posez une question (ex: Comment optimiser les diamètres ?)"
                            className="flex-1 bg-slate-800 border border-white/10 rounded-xl px-4 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                            disabled={isAiLoading}
                          />
                          <button
                            type="submit"
                            disabled={isAiLoading || !aiInput.trim()}
                            className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white p-2 rounded-xl transition-colors flex items-center justify-center"
                          >
                            <Send size={20} />
                          </button>
                        </form>
                      </div>
                    )}

                    {activeTab === "note_calcul" && (
                      <div className="flex flex-col gap-4 items-center w-full">
                        {/* Document Container with Rulers */}
                        <div className="relative bg-[#cdd2d9] p-8 rounded-xl overflow-auto max-w-full custom-scrollbar flex justify-center shadow-inner print:bg-transparent print:p-0 print:shadow-none print:overflow-visible">
                          <div className="relative print:w-full">
                            {/* Horizontal Ruler */}
                            <div
                              className="absolute -top-5 left-0 right-0 h-5 bg-white border border-slate-300 pointer-events-none flex items-end print:hidden"
                              style={{
                                backgroundImage:
                                  "repeating-linear-gradient(to right, #64748b 0, #64748b 1px, transparent 1px, transparent 10mm), repeating-linear-gradient(to right, #cbd5e1 0, #cbd5e1 1px, transparent 1px, transparent 2mm)",
                                backgroundSize: "100% 40%, 100% 20%",
                                backgroundPosition: "bottom, bottom",
                                backgroundRepeat: "no-repeat, no-repeat",
                              }}
                            ></div>

                            {/* Vertical Ruler */}
                            <div
                              className="absolute -left-5 top-0 bottom-0 w-5 bg-white border border-slate-300 pointer-events-none flex justify-end print:hidden"
                              style={{
                                backgroundImage:
                                  "repeating-linear-gradient(to bottom, #64748b 0, #64748b 1px, transparent 1px, transparent 10mm), repeating-linear-gradient(to bottom, #cbd5e1 0, #cbd5e1 1px, transparent 1px, transparent 2mm)",
                                backgroundSize: "40% 100%, 20% 100%",
                                backgroundPosition: "right, right",
                                backgroundRepeat: "no-repeat, no-repeat",
                              }}
                            ></div>

                            {/* Corner Square */}
                            <div className="absolute -top-5 -left-5 w-5 h-5 bg-slate-100 border border-slate-300 pointer-events-none print:hidden"></div>

                            <div
                              ref={editorRef}
                              id="editor-page"
                              className={cn(
                                "bg-white shadow-md p-12 font-serif text-slate-800 relative shrink-0 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all print:shadow-none",
                                !showPageBreaks && "hide-page-breaks",
                              )}
                              style={{
                                width: `${paperW}mm`,
                                minHeight: `${paperH}mm`,
                              }}
                              contentEditable={true}
                              suppressContentEditableWarning={true}
                              spellCheck={true}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  document.execCommand("insertLineBreak");
                                  // Ensure the new line is scrolled into view
                                  setTimeout(() => {
                                    const selection = window.getSelection();
                                    if (selection && selection.focusNode) {
                                      const element =
                                        selection.focusNode instanceof Element
                                          ? selection.focusNode
                                          : selection.focusNode.parentElement;
                                      element?.scrollIntoView({
                                        behavior: "smooth",
                                        block: "nearest",
                                      });
                                    }
                                  }, 10);
                                }
                              }}
                            >
                              {/* Watermark/Header Decoration */}
                              <div
                                className="absolute top-0 right-0 w-32 h-32 bg-blue-50 rounded-bl-full -z-0 opacity-50 pointer-events-none"
                                contentEditable={false}
                              />

                              <div className="relative z-10">
                                <div className="flex justify-between items-start border-b-2 border-slate-900 pb-8 mb-12">
                                  <div className="text-left">
                                    <h1 className="text-3xl font-black uppercase tracking-tighter text-slate-800 leading-none mb-2">
                                      Note de Calcul
                                    </h1>
                                    <p className="text-xs font-bold text-blue-600 uppercase tracking-[0.2em]">
                                      Dimensionnement Hydraulique
                                    </p>
                                  </div>
                                  <div className="text-right text-[10px] font-mono uppercase tracking-widest opacity-60">
                                    <p>
                                      Réf:{" "}
                                      {projectReference || "Non renseignée"}
                                    </p>
                                    <p>
                                      Date:{" "}
                                      {new Date().toLocaleDateString("fr-FR")}
                                    </p>
                                  </div>
                                </div>

                                <div className="space-y-12">
                                  {/* 1. Introduction */}
                                  <section>
                                    <div className="flex items-center gap-4 mb-6">
                                      <span className="w-8 h-8 bg-blue-900/50 border border-white/10 text-blue-100 flex items-center justify-center font-bold text-sm rounded-lg shadow-inner">
                                        01
                                      </span>
                                      <h2 className="text-xl font-bold uppercase tracking-tight">
                                        Introduction et Hypothèses
                                      </h2>
                                    </div>
                                    <div className="grid grid-cols-2 gap-x-12 gap-y-4 text-sm bg-slate-50 p-6 rounded-2xl border border-slate-100">
                                      <div className="space-y-4">
                                        <div>
                                          <p className="text-[10px] uppercase font-bold opacity-40 mb-1">
                                            Projet
                                          </p>
                                          <p className="font-bold text-slate-800">
                                            {result.filename}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="text-[10px] uppercase font-bold opacity-40 mb-1">
                                            Maître d'ouvrage
                                          </p>
                                          <p className="font-bold text-slate-800">
                                            {projectOwner || "Non renseigné"}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="text-[10px] uppercase font-bold opacity-40 mb-1">
                                            Population Initiale (P0)
                                          </p>
                                          <p className="font-bold text-slate-800">
                                            {Math.round(dxfP0).toLocaleString()}{" "}
                                            hab
                                          </p>
                                        </div>
                                      </div>
                                      <div className="space-y-4">
                                        <div>
                                          <p className="text-[10px] uppercase font-bold opacity-40 mb-1">
                                            Localité
                                          </p>
                                          <p className="font-bold text-slate-800">
                                            {projectLocation ||
                                              "Non renseignée"}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="text-[10px] uppercase font-bold opacity-40 mb-1">
                                            Horizon de Calcul
                                          </p>
                                          <p className="font-bold text-slate-800">
                                            {horizon} ans (
                                            {new Date().getFullYear() + horizon}
                                            )
                                          </p>
                                        </div>
                                        <div>
                                          <p className="text-[10px] uppercase font-bold opacity-40 mb-1">
                                            Taux de Croissance Annuel
                                          </p>
                                          <p className="font-bold text-slate-800">
                                            {growthRate}%
                                          </p>
                                        </div>
                                      </div>
                                    </div>
                                  </section>

                                  {/* 2. Besoins en Eau */}
                                  <section>
                                    <div className="flex items-center gap-4 mb-6">
                                      <span className="w-8 h-8 bg-blue-900/50 border border-white/10 text-blue-100 flex items-center justify-center font-bold text-sm rounded-lg shadow-inner">
                                        02
                                      </span>
                                      <h2 className="text-xl font-bold uppercase tracking-tight">
                                        Analyse des Besoins en Eau
                                      </h2>
                                    </div>
                                    <div className="space-y-6">
                                      <div className="p-6 border-2 border-blue-100 rounded-2xl bg-blue-50/30">
                                        <div className="flex justify-between items-center mb-4">
                                          <h3 className="text-sm font-bold text-blue-900">
                                            Dotation Démographique
                                          </h3>
                                          <span className="text-xs font-mono bg-blue-100 px-2 py-1 rounded text-blue-700">
                                            {dotationRatio} L/j/hab
                                          </span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-8">
                                          <div className="p-4 bg-white rounded-xl shadow-sm">
                                            <p className="text-[10px] uppercase font-bold opacity-40 mb-1">
                                              Population Future (Pf)
                                            </p>
                                            <p className="text-2xl font-black text-slate-800">
                                              {ptDXF.toLocaleString()} hab
                                            </p>
                                          </div>
                                          <div className="p-4 bg-white rounded-xl shadow-sm">
                                            <p className="text-[10px] uppercase font-bold opacity-40 mb-1">
                                              Besoin Journalier (Qmj)
                                            </p>
                                            <p className="text-2xl font-black text-blue-600">
                                              {totalDotation.toLocaleString(
                                                "fr-FR",
                                                { maximumFractionDigits: 0 },
                                              )}{" "}
                                              L/j
                                            </p>
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  </section>

                                  {/* 3. Dimensionnement Hydraulique */}
                                  <section>
                                    <div className="flex items-center gap-4 mb-6">
                                      <span className="w-8 h-8 bg-blue-900/50 border border-white/10 text-blue-100 flex items-center justify-center font-bold text-sm rounded-lg shadow-inner">
                                        03
                                      </span>
                                      <h2 className="text-xl font-bold uppercase tracking-tight">
                                        Dimensionnement Hydraulique
                                      </h2>
                                    </div>
                                    <div className="grid grid-cols-2 gap-8">
                                      <div className="space-y-4">
                                        <div className="flex justify-between border-b border-slate-100 pb-2">
                                          <span className="text-sm opacity-60">
                                            Coeff. de Pointe Journalier (Kj)
                                          </span>
                                          <span className="font-bold">
                                            {kj}
                                          </span>
                                        </div>
                                        <div className="flex justify-between border-b border-slate-100 pb-2">
                                          <span className="text-sm opacity-60">
                                            Coeff. de Pointe Horaire (Kh)
                                          </span>
                                          <span className="font-bold">
                                            {hydraulicCalculations.kh.toFixed(
                                              2,
                                            )}
                                          </span>
                                        </div>
                                        <div className="flex justify-between pt-2">
                                          <span className="text-sm font-bold">
                                            Débit de Pointe (Qp)
                                          </span>
                                          <span className="text-lg font-black text-blue-600">
                                            {formatFlow(
                                              hydraulicCalculations.qp,
                                            )}
                                          </span>
                                        </div>
                                      </div>
                                      <div className="p-6 bg-blue-900/50 border border-white/10 text-blue-100 rounded-2xl shadow-inner">
                                        <p className="text-[10px] uppercase font-bold opacity-50 mb-4">
                                          Volume de Stockage (Vr)
                                        </p>
                                        <div className="text-4xl font-black mb-2">
                                          {formatVolume(
                                            Math.ceil(hydraulicCalculations.vr),
                                            0,
                                          )}
                                        </div>
                                        <div className="space-y-1 text-[10px] opacity-60 font-mono">
                                          <p>
                                            Régulation:{" "}
                                            {formatVolume(
                                              hydraulicCalculations.vc,
                                              1,
                                            )}
                                          </p>
                                          <p>Incendie: {vi} m³</p>
                                          <p>
                                            Sécurité:{" "}
                                            {hydraulicCalculations.vs.toFixed(
                                              1,
                                            )}{" "}
                                            m³
                                          </p>
                                        </div>
                                      </div>
                                    </div>
                                  </section>

                                  {/* 4. Tableau des Conduites */}
                                  {result.layers["CONDUITE"] &&
                                    result.layers["CONDUITE"].length > 0 && (
                                      <>
                                        <div
                                          className="page-break"
                                          contentEditable={false}
                                          style={{
                                            height: "2rem",
                                            backgroundColor: "#cdd2d9",
                                            marginLeft: "-3rem",
                                            marginRight: "-3rem",
                                            marginTop: "2rem",
                                            marginBottom: "2rem",
                                            boxShadow:
                                              "inset 0 4px 6px -2px rgba(0,0,0,0.15), inset 0 -4px 6px -2px rgba(0,0,0,0.15)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            pageBreakBefore: "always",
                                          }}
                                        >
                                          <span
                                            style={{
                                              fontSize: "10px",
                                              color: "#64748b",
                                              textTransform: "uppercase",
                                              letterSpacing: "0.1em",
                                            }}
                                          >
                                            Saut de page
                                          </span>
                                        </div>
                                        <section>
                                          <div className="flex items-center gap-4 mb-6">
                                            <span className="w-8 h-8 bg-blue-900/50 border border-white/10 text-blue-100 flex items-center justify-center font-bold text-sm rounded-lg shadow-inner">
                                              04
                                            </span>
                                            <h2 className="text-xl font-bold uppercase tracking-tight">
                                              Tableau des Conduites
                                            </h2>
                                          </div>
                                          <div className="overflow-x-auto border border-slate-200 rounded-xl">
                                            <table className="w-full text-xs font-mono text-left">
                                              <thead className="bg-slate-50 border-b border-slate-200">
                                                <tr className="uppercase tracking-wider opacity-70">
                                                  <th className="p-3 font-bold">
                                                    Nœud Amont
                                                  </th>
                                                  <th className="p-3 font-bold">
                                                    Nœud Aval
                                                  </th>
                                                  <th className="p-3 font-bold text-right">
                                                    Longueur (m)
                                                  </th>
                                                  <th className="p-3 font-bold text-right">
                                                    Diamètre (mm)
                                                  </th>
                                                  <th className="p-3 font-bold text-right">
                                                    Débit (L/s)
                                                  </th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-slate-100">
                                                {getSortedItems(
                                                  result.layers["CONDUITE"],
                                                  "CONDUITE",
                                                ).map((pipe, i) => {
                                                  const q_ls =
                                                    pipe.length * specificFlow;
                                                  const q_m3s = q_ls / 1000;
                                                  const d_m =
                                                    1.13 * Math.sqrt(q_m3s);
                                                  const d_mm = d_m * 1000;
                                                  return (
                                                    <tr
                                                      key={i}
                                                      className="hover:bg-slate-50/50"
                                                    >
                                                      <td className="p-3">
                                                        {(pipe as any).amont ||
                                                          "-"}
                                                      </td>
                                                      <td className="p-3">
                                                        {(pipe as any).aval ||
                                                          "-"}
                                                      </td>
                                                      <td className="p-3 text-right">
                                                        {pipe.length.toFixed(2)}
                                                      </td>
                                                      <td className="p-3 text-right font-bold text-blue-600">
                                                        {d_mm.toFixed(2)}
                                                      </td>
                                                      <td className="p-3 text-right font-bold text-slate-700">
                                                        {q_ls.toFixed(4)}
                                                      </td>
                                                    </tr>
                                                  );
                                                })}
                                              </tbody>
                                            </table>
                                          </div>
                                        </section>
                                      </>
                                    )}

                                  {/* 5. Tableau des Noeuds */}
                                  {result.layers["NOEUD"] &&
                                    result.layers["NOEUD"].length > 0 && (
                                      <>
                                        <div
                                          className="page-break"
                                          contentEditable={false}
                                          style={{
                                            height: "2rem",
                                            backgroundColor: "#cdd2d9",
                                            marginLeft: "-3rem",
                                            marginRight: "-3rem",
                                            marginTop: "2rem",
                                            marginBottom: "2rem",
                                            boxShadow:
                                              "inset 0 4px 6px -2px rgba(0,0,0,0.15), inset 0 -4px 6px -2px rgba(0,0,0,0.15)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            pageBreakBefore: "always",
                                          }}
                                        >
                                          <span
                                            style={{
                                              fontSize: "10px",
                                              color: "#64748b",
                                              textTransform: "uppercase",
                                              letterSpacing: "0.1em",
                                            }}
                                          >
                                            Saut de page
                                          </span>
                                        </div>
                                        <section>
                                          <div className="flex items-center gap-4 mb-6">
                                            <span className="w-8 h-8 bg-blue-900/50 border border-white/10 text-blue-100 flex items-center justify-center font-bold text-sm rounded-lg shadow-inner">
                                              {result.layers["CONDUITE"] &&
                                              result.layers["CONDUITE"].length >
                                                0
                                                ? "05"
                                                : "04"}
                                            </span>
                                            <h2 className="text-xl font-bold uppercase tracking-tight">
                                              Tableau des Nœuds
                                            </h2>
                                          </div>
                                          <div className="overflow-x-auto border border-slate-200 rounded-xl">
                                            <table className="w-full text-xs font-mono text-left">
                                              <thead className="bg-slate-50 border-b border-slate-200">
                                                <tr className="uppercase tracking-wider opacity-70">
                                                  <th className="p-3 font-bold">
                                                    N° Nœud
                                                  </th>
                                                  <th className="p-3 font-bold">
                                                    Coordonnées (X, Y)
                                                  </th>
                                                  <th className="p-3 font-bold text-right">
                                                    Altitude (m)
                                                  </th>
                                                  <th className="p-3 font-bold text-right">
                                                    Débit (L/s)
                                                  </th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-slate-100">
                                                {getSortedItems(
                                                  result.layers["NOEUD"],
                                                  "NOEUD",
                                                ).map((node, i) => {
                                                  const nodeName =
                                                    node.label ||
                                                    `Noeud #${node.handle}`;
                                                  const incomingPipe =
                                                    result.layers[
                                                      "CONDUITE"
                                                    ]?.find(
                                                      (p) =>
                                                        (p as any).aval ===
                                                        nodeName,
                                                    );
                                                  const nodeFlow = incomingPipe
                                                    ? incomingPipe.length *
                                                      specificFlow
                                                    : 0;

                                                  return (
                                                    <tr
                                                      key={i}
                                                      className="hover:bg-slate-50/50"
                                                    >
                                                      <td className="p-3 font-bold">
                                                        {nodeName}
                                                      </td>
                                                      <td className="p-3 text-slate-500">
                                                        {node.centerX?.toFixed(
                                                          2,
                                                        ) || "-"}
                                                        ,{" "}
                                                        {node.centerY?.toFixed(
                                                          2,
                                                        ) || "-"}
                                                      </td>
                                                      <td className="p-3 text-right">
                                                        {node.altitude?.toFixed(
                                                          2,
                                                        ) || "-"}
                                                      </td>
                                                      <td className="p-3 text-right font-bold text-slate-700">
                                                        {nodeFlow.toFixed(4)}
                                                      </td>
                                                    </tr>
                                                  );
                                                })}
                                              </tbody>
                                            </table>
                                          </div>
                                        </section>
                                      </>
                                    )}
                                </div>

                                {/* User Profile Signature Section */}
                                {(userProfile.nomPrenom ||
                                  userProfile.diplome ||
                                  userProfile.specialite) && (
                                  <div className="mt-16 flex justify-end">
                                    <div className="text-right border-t border-slate-300 pt-4 min-w-[250px]">
                                      <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-2">
                                        Établi par :
                                      </p>
                                      {userProfile.nomPrenom && (
                                        <p className="text-sm font-bold text-slate-800">
                                          {userProfile.nomPrenom}
                                        </p>
                                      )}
                                      {userProfile.diplome && (
                                        <p className="text-xs text-slate-600">
                                          {userProfile.diplome}
                                        </p>
                                      )}
                                      {userProfile.specialite && (
                                        <p className="text-xs text-slate-600 italic">
                                          {userProfile.specialite}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                )}

                                <div className="mt-24 pt-8 border-t border-slate-200 flex justify-between items-end">
                                  <div className="text-[10px] opacity-40 italic max-w-[300px]">
                                    Ce document constitue une note de calcul
                                    préliminaire générée par HydraEngine v1.1.
                                    Les résultats doivent être validés par un
                                    ingénieur conseil.
                                  </div>
                                  <div className="text-[10px] font-bold uppercase tracking-widest opacity-20">
                                    Page 01 /{" "}
                                    {pageCount < 10
                                      ? `0${pageCount}`
                                      : pageCount}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeTab === "reservoir" && (
                      <Reservoir3D
                        volume={Math.ceil(hydraulicCalculations.vr)}
                      />
                    )}

                    {activeTab === "map" && (
                      <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 p-2 rounded-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] flex flex-col items-center justify-center min-h-[500px] relative z-0">
                        {result ? (
                          <NetworkMap
                            layers={result.layers}
                            specificFlow={specificFlow}
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center p-8">
                            <Map size={48} className="text-cyan-400 mb-4" />
                            <h3 className="font-serif italic text-2xl mb-2">
                              Vue Plan (Carte)
                            </h3>
                            <p className="text-slate-400 text-center max-w-md">
                              Veuillez importer un fichier DXF pour visualiser
                              le plan sur la carte.
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {activeTab === "profile" && (
                      <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 p-8 rounded-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] max-w-4xl mx-auto">
                        <div className="flex items-center gap-4 mb-8 border-b border-white/10 pb-6">
                          <div className="p-4 bg-cyan-500/20 rounded-2xl border border-cyan-500/30">
                            <User size={32} className="text-cyan-400" />
                          </div>
                          <div>
                            <h3 className="font-serif italic text-3xl text-white">
                              Profil Utilisateur
                            </h3>
                            <p className="text-slate-400 text-sm mt-1">
                              Saisissez vos informations professionnelles et vos
                              préférences.
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {/* Nom et prénom */}
                          <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                              <User size={14} /> Nom et prénom
                            </label>
                            <input
                              type="text"
                              placeholder="Ex: Jean Dupont"
                              value={userProfile.nomPrenom}
                              onChange={(e) =>
                                setUserProfile({
                                  ...userProfile,
                                  nomPrenom: e.target.value,
                                })
                              }
                              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-cyan-500 transition-colors"
                            />
                          </div>

                          {/* Diplôme */}
                          <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                              <GraduationCap size={14} /> Diplôme
                            </label>
                            <input
                              type="text"
                              placeholder="Ex: Ingénieur d'État"
                              value={userProfile.diplome}
                              onChange={(e) =>
                                setUserProfile({
                                  ...userProfile,
                                  diplome: e.target.value,
                                })
                              }
                              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-cyan-500 transition-colors"
                            />
                          </div>

                          {/* Spécialité */}
                          <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                              <BookOpen size={14} /> Spécialité
                            </label>
                            <input
                              type="text"
                              placeholder="Ex: Hydraulique"
                              value={userProfile.specialite}
                              onChange={(e) =>
                                setUserProfile({
                                  ...userProfile,
                                  specialite: e.target.value,
                                })
                              }
                              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-cyan-500 transition-colors"
                            />
                          </div>

                          {/* Grade */}
                          <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                              <Award size={14} /> Grade
                            </label>
                            <input
                              type="text"
                              placeholder="Ex: Ingénieur Principal"
                              value={userProfile.grade}
                              onChange={(e) =>
                                setUserProfile({
                                  ...userProfile,
                                  grade: e.target.value,
                                })
                              }
                              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-cyan-500 transition-colors"
                            />
                          </div>

                          {/* Poste occupé actuellement */}
                          <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                              <Briefcase size={14} /> Poste occupé actuellement
                            </label>
                            <input
                              type="text"
                              placeholder="Ex: Chef de Projet"
                              value={userProfile.poste}
                              onChange={(e) =>
                                setUserProfile({
                                  ...userProfile,
                                  poste: e.target.value,
                                })
                              }
                              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-cyan-500 transition-colors"
                            />
                          </div>

                          {/* Expérience dans le domaine */}
                          <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                              <Clock size={14} /> Expérience dans le domaine
                            </label>
                            <input
                              type="text"
                              placeholder="Ex: 10 ans"
                              value={userProfile.experience}
                              onChange={(e) =>
                                setUserProfile({
                                  ...userProfile,
                                  experience: e.target.value,
                                })
                              }
                              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-cyan-500 transition-colors"
                            />
                          </div>

                          {/* Autres */}
                          <div className="space-y-2 md:col-span-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                              <FileText size={14} /> Autres informations
                            </label>
                            <textarea
                              placeholder="Informations complémentaires..."
                              rows={3}
                              value={userProfile.autres}
                              onChange={(e) =>
                                setUserProfile({
                                  ...userProfile,
                                  autres: e.target.value,
                                })
                              }
                              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-cyan-500 transition-colors resize-none"
                            ></textarea>
                          </div>

                          {/* Notification & Evaluation */}
                          <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6 mt-4 p-6 bg-[#141414]/30 rounded-2xl border border-white/5">
                            {/* Notification */}
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="p-2 bg-indigo-500/20 rounded-lg text-indigo-400">
                                  <Bell size={20} />
                                </div>
                                <div>
                                  <h4 className="text-sm font-bold text-slate-200">
                                    Notifications
                                  </h4>
                                  <p className="text-xs text-slate-400">
                                    Activer les alertes du logiciel
                                  </p>
                                </div>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  className="sr-only peer"
                                  defaultChecked
                                />
                                <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500"></div>
                              </label>
                            </div>

                            {/* Évaluation en Étoile */}
                            <div className="flex flex-col justify-center">
                              <h4 className="text-sm font-bold text-slate-200 mb-2 flex items-center gap-2">
                                Évaluation du logiciel
                              </h4>
                              <div className="flex items-center gap-2">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <button
                                    key={star}
                                    onClick={() => setUserRating(star)}
                                    className={`transition-all duration-200 hover:scale-110 ${
                                      userRating >= star
                                        ? "text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]"
                                        : "text-slate-600 hover:text-yellow-400/50"
                                    }`}
                                  >
                                    <Star
                                      size={28}
                                      fill={
                                        userRating >= star
                                          ? "currentColor"
                                          : "none"
                                      }
                                    />
                                  </button>
                                ))}
                                <span className="ml-3 text-xs font-mono text-slate-400">
                                  {userRating > 0
                                    ? `${userRating}/5`
                                    : "Non noté"}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-8 flex justify-end">
                          <button className="bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white px-6 py-2 rounded-xl font-medium transition-colors shadow-[0_0_15px_rgba(8,145,178,0.4)] border border-white/20">
                            Enregistrer le profil
                          </button>
                        </div>
                      </div>
                    )}

                    {activeTab === "help" && (
                      <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 p-8 rounded-2xl shadow-lg overflow-y-auto max-h-[800px] select-text">
                        <div className="mb-10 p-8 bg-gradient-to-br from-slate-800/80 to-slate-900/80 border border-cyan-500/30 rounded-2xl shadow-[0_0_30px_rgba(34,211,238,0.15)] relative overflow-hidden">
                          <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-cyan-400 to-blue-500"></div>
                          <div className="absolute -top-24 -right-24 w-48 h-48 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>
                          <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>

                          <div className="relative z-10 text-center space-y-4">
                            <h3 className="font-serif italic text-2xl md:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-blue-400 tracking-wide drop-shadow-sm">
                              Une Création Signée le 01 JAN 2026 : M. Merabet
                              Bencheikh
                            </h3>
                            <div className="w-24 h-px bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent mx-auto my-4"></div>
                            <p className="font-sans text-lg md:text-xl text-slate-300 font-medium tracking-wide">
                              Ingénieur Expert (Institut d'Hydraulique de
                              Tlemcen, Algérie – 1997).
                            </p>
                            <p className="font-serif italic text-base md:text-lg text-slate-400 leading-relaxed max-w-4xl mx-auto mt-6">
                              À la croisée du savoir-faire académique et de
                              l'innovation de terrain, ce projet propose une
                              approche visionnaire dédiée à l'excellence et à la
                              gestion durable des ressources hydrauliques.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 mb-8 border-b border-white/10 pb-4">
                          <HelpCircle className="text-cyan-400" size={32} />
                          <div>
                            <h2 className="text-2xl font-bold text-white m-0">
                              Aide & Support
                            </h2>
                            <p className="text-sm text-slate-400 mt-1">
                              Manuel technique et structure de référence
                            </p>
                          </div>
                        </div>

                        <div className="space-y-8 text-sm leading-relaxed">
                          {/* 1 - Index Alphabétique */}
                          <section>
                            <h3 className="text-xl font-bold text-cyan-400 mb-4">
                              1 - Index Alphabétique
                            </h3>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-slate-300">
                              <div
                                onClick={() =>
                                  document
                                    .getElementById("doc-analyse-dxf")
                                    ?.scrollIntoView({ behavior: "smooth" })
                                }
                                className="cursor-pointer hover:text-cyan-300 transition-colors"
                              >
                                <strong className="text-white">A</strong> -
                                Analyse DXF, Assistant IA
                              </div>
                              <div
                                onClick={() =>
                                  document
                                    .getElementById("doc-conduites")
                                    ?.scrollIntoView({ behavior: "smooth" })
                                }
                                className="cursor-pointer hover:text-cyan-300 transition-colors"
                              >
                                <strong className="text-white">C</strong> -
                                Conduites, Coef. de pointe
                              </div>
                              <div
                                onClick={() =>
                                  document
                                    .getElementById("doc-debit")
                                    ?.scrollIntoView({ behavior: "smooth" })
                                }
                                className="cursor-pointer hover:text-cyan-300 transition-colors"
                              >
                                <strong className="text-white">D</strong> -
                                Débit de Pointe (Qp), Dotation
                              </div>
                              <div
                                onClick={() =>
                                  document
                                    .getElementById("doc-export")
                                    ?.scrollIntoView({ behavior: "smooth" })
                                }
                                className="cursor-pointer hover:text-cyan-300 transition-colors"
                              >
                                <strong className="text-white">E</strong> -
                                Export Excel, Export Word
                              </div>
                              <div
                                onClick={() =>
                                  document
                                    .getElementById("doc-horizon")
                                    ?.scrollIntoView({ behavior: "smooth" })
                                }
                                className="cursor-pointer hover:text-cyan-300 transition-colors"
                              >
                                <strong className="text-white">H</strong> -
                                Horizon (n)
                              </div>
                              <div
                                onClick={() =>
                                  document
                                    .getElementById("doc-lots")
                                    ?.scrollIntoView({ behavior: "smooth" })
                                }
                                className="cursor-pointer hover:text-cyan-300 transition-colors"
                              >
                                <strong className="text-white">L</strong> - Lots
                                (Habitation, Équipement)
                              </div>
                              <div
                                onClick={() =>
                                  document
                                    .getElementById("doc-noeuds")
                                    ?.scrollIntoView({ behavior: "smooth" })
                                }
                                className="cursor-pointer hover:text-cyan-300 transition-colors"
                              >
                                <strong className="text-white">N</strong> -
                                Noeuds
                              </div>
                              <div
                                onClick={() =>
                                  document
                                    .getElementById("doc-population")
                                    ?.scrollIntoView({ behavior: "smooth" })
                                }
                                className="cursor-pointer hover:text-cyan-300 transition-colors"
                              >
                                <strong className="text-white">P</strong> -
                                Population (P0), Profil
                              </div>
                              <div
                                onClick={() =>
                                  document
                                    .getElementById("doc-reservoir")
                                    ?.scrollIntoView({ behavior: "smooth" })
                                }
                                className="cursor-pointer hover:text-cyan-300 transition-colors"
                              >
                                <strong className="text-white">R</strong> -
                                Réservoir (Volume Vr)
                              </div>
                            </div>
                          </section>

                          {/* 2 - Sommaire Hiérarchique */}
                          <section>
                            <h3 className="text-xl font-bold text-cyan-400 mb-4">
                              2 - Sommaire Hiérarchique
                            </h3>
                            <div className="space-y-6 text-slate-300 ml-4">
                              <div>
                                <h4 className="text-lg font-bold text-white border-b border-white/10 pb-1 mb-4">
                                  Protocole de Préparation des Entités
                                  Graphiques DXF
                                </h4>
                                <div className="space-y-5 text-slate-300">
                                  <div>
                                    <h5 className="font-bold text-cyan-300">
                                      1. Structuration de l'Environnement
                                      (Calques)
                                    </h5>
                                    <p className="mt-1">
                                      La première étape consiste à organiser
                                      votre dessin pour que chaque entité soit
                                      isolée et identifiable. Utilisez la
                                      commande CALQUE (LAYER) pour créer la
                                      nomenclature suivante :
                                    </p>
                                    <ul className="list-disc ml-6 mt-2 space-y-1">
                                      <li>
                                        <strong>HABITATION :</strong> Pour les
                                        polygones de surfaces de lots.
                                      </li>
                                      <li>
                                        <strong>ÉQUIPEMENT :</strong> Pour les
                                        structures spécifiques.
                                      </li>
                                      <li>
                                        <strong>CONDUITE :</strong> Uniquement
                                        pour les Polylignes (réseau).
                                      </li>
                                      <li>
                                        <strong>NŒUD :</strong> Pour les points
                                        de connexion ou sommets.
                                      </li>
                                    </ul>
                                  </div>
                                  <div>
                                    <h5 className="font-bold text-cyan-300">
                                      2. Géométrisation des Entités
                                    </h5>
                                    <p className="mt-1">
                                      Pour garantir l'intégrité des données lors
                                      de l'export DXF, respectez strictement les
                                      types d'objets :
                                    </p>
                                    <ul className="list-disc ml-6 mt-2 space-y-1">
                                      <li>
                                        <strong>Réseaux (Conduites) :</strong>{" "}
                                        Utilisez impérativement la commande
                                        PLIGNE (PLINE). Contrairement à la ligne
                                        simple, la polyligne conserve la
                                        continuité du segment, ce qui est
                                        crucial pour le calcul de l'ingestion.
                                      </li>
                                      <li>
                                        <strong>
                                          Surfaces (Habitation/Équipement) :
                                        </strong>{" "}
                                        Utilisez des Polylignes fermées ou des
                                        Polygones. Assurez-vous que chaque
                                        contour est clos (Propriétés -&gt; Fermé
                                        : Oui) pour éviter les erreurs de calcul
                                        de surface.
                                      </li>
                                    </ul>
                                  </div>
                                  <div>
                                    <h5 className="font-bold text-cyan-300">
                                      3. Traitement du Levé Topographique (MNT)
                                    </h5>
                                    <p className="mt-1">
                                      Pour transformer vos données de terrain en
                                      entités exploitables :
                                    </p>
                                    <ul className="list-decimal ml-6 mt-2 space-y-1">
                                      <li>
                                        Générez votre MNT (Modèle Numérique de
                                        Terrain) via vos points de levé.
                                      </li>
                                      <li>
                                        Une fois le maillage créé, utilisez la
                                        commande DECOMPOS (EXPLODE) sur le MNT.
                                      </li>
                                      <li>
                                        Ciblez les arêtes pour les convertir en
                                        Polylignes : cela permet d'isoler chaque
                                        sommet (nœud) de manière géométrique.
                                      </li>
                                    </ul>
                                    <p className="mt-2">
                                      Ajoutez des sommets a l'aide de la commande (Covadis 2D/Constructions Géométriques/Dessin d'entités/LIGNE:Gisement+Distance)
                                    </p>
                                  </div>
                                  <div>
                                    <h5 className="font-bold text-cyan-300">
                                      4. Automatisation de la Numérotation
                                      (TCOUNT)
                                    </h5>
                                    <p className="mt-1">
                                      Pour numéroter rapidement vos nœuds ou vos
                                      lots sans erreur manuelle :
                                    </p>
                                    <ul className="list-decimal ml-6 mt-2 space-y-1">
                                      <li>
                                        Placez vos textes (ou blocs) sur les
                                        nœuds ou au centre des lots.
                                      </li>
                                      <li>
                                        Lancez la commande TCOUNT (Express
                                        Tools).
                                      </li>
                                      <li>Sélectionnez vos objets textes.</li>
                                      <li>
                                        Choisissez l'ordre (X, Y ou l'ordre de
                                        sélection).
                                      </li>
                                      <li>
                                        Définissez l'incrément (ex: 1,1 pour
                                        commencer à 1 et ajouter 1 à chaque
                                        fois) et choisissez l'option Overwrite
                                        pour remplacer le texte existant.
                                      </li>
                                    </ul>
                                  </div>
                                  <div>
                                    <h5 className="font-bold text-cyan-300">
                                      5. Division Équitable des Surfaces
                                      (DIVDSURF)
                                    </h5>
                                    <p className="mt-1">
                                      Si vous devez segmenter une zone en
                                      parcelles de surfaces identiques :
                                    </p>
                                    <ul className="list-decimal ml-6 mt-2 space-y-1">
                                      <li>
                                        Utilisez la commande DIVDSURF (souvent
                                        disponible via des applicatifs topo ou
                                        LISP spécifiques sur AutoCAD).
                                      </li>
                                      <li>
                                        Sélectionnez le polygone "parent" (votre
                                        contour fermé).
                                      </li>
                                      <li>
                                        Indiquez la surface cible ou le nombre
                                        de divisions souhaitées.
                                      </li>
                                      <li>
                                        Le logiciel générera des polylignes
                                        fermées créant des surfaces égales.
                                      </li>
                                    </ul>
                                  </div>
                                  <div>
                                    <h5 className="font-bold text-cyan-300">
                                      Export Final
                                    </h5>
                                    <p className="mt-1">
                                      Une fois le dessin propre :
                                    </p>
                                    <ul className="list-decimal ml-6 mt-2 space-y-1">
                                      <li>Lancez SAUVESOUS (SAVEAS).</li>
                                      <li>
                                        Sélectionnez le format DXF AutoCAD
                                        (*.dxf).
                                      </li>
                                      <li>
                                        Dans les options, assurez-vous de
                                        choisir un format compatible avec votre
                                        logiciel cible (souvent le format
                                        AutoCAD 2010 DXF est le plus stable).
                                      </li>
                                    </ul>
                                  </div>
                                </div>
                              </div>
                              <div>
                                <h4 className="text-lg font-bold text-white border-b border-white/10 pb-1 mb-2">
                                  Chapitre 1 : Introduction et Interface
                                </h4>
                                <p className="mb-2">
                                  <strong>Définition :</strong> Présentation
                                  générale de l'environnement de travail
                                  d'HydraEngine. L'interface est divisée en un
                                  panneau latéral de navigation et un espace
                                  principal de visualisation.
                                </p>
                                <p className="text-slate-400 italic">
                                  <strong>Exemple :</strong> Utilisez la barre
                                  d'icônes verte en haut pour basculer
                                  rapidement entre la vue Carte, le Profil en
                                  long et les Paramètres.
                                </p>
                              </div>
                              <div>
                                <h4 className="text-lg font-bold text-white border-b border-white/10 pb-1 mb-2">
                                  Chapitre 2 : Importation et Saisie
                                </h4>
                                <p className="mb-2">
                                  <strong>Définition :</strong> Méthodes pour
                                  intégrer les données topographiques et
                                  géométriques du projet.
                                </p>
                                <ul className="list-disc ml-6 space-y-2">
                                  <li>
                                    <strong>2.1. Importation DXF :</strong>{" "}
                                    Extraction automatique depuis un plan
                                    AutoCAD. <br />
                                    <span className="text-slate-400 italic">
                                      Exemple : Glissez-déposez le fichier
                                      "Plan_Reseau_V2.dxf" pour générer
                                      instantanément les conduites et noeuds.
                                    </span>
                                  </li>
                                  <li>
                                    <strong>2.2. Mode Saisie Manuelle :</strong>{" "}
                                    Entrée directe des valeurs sans plan. <br />
                                    <span className="text-slate-400 italic">
                                      Exemple : Saisissez manuellement "1500 m"
                                      pour la longueur totale si vous n'avez pas
                                      de fichier CAO.
                                    </span>
                                  </li>
                                </ul>
                              </div>
                              <div>
                                <h4 className="text-lg font-bold text-white border-b border-white/10 pb-1 mb-2">
                                  Chapitre 3 : Paramètres de Calcul
                                </h4>
                                <p className="mb-2">
                                  <strong>Définition :</strong> Configuration
                                  des variables démographiques et hydrauliques
                                  qui influencent le dimensionnement.
                                </p>
                                <p className="text-slate-400 italic">
                                  <strong>Exemple :</strong> Modifiez le "Taux
                                  d'accroissement (r)" à 3% pour simuler une
                                  zone à fort développement urbain sur un
                                  horizon de 20 ans.
                                </p>
                              </div>
                              <div>
                                <h4 className="text-lg font-bold text-white border-b border-white/10 pb-1 mb-2">
                                  Chapitre 4 : Résultats et Exportation
                                </h4>
                                <p className="mb-2">
                                  <strong>Définition :</strong> Analyse des
                                  résultats générés (débits, volumes) et
                                  génération des livrables.
                                </p>
                                <p className="text-slate-400 italic">
                                  <strong>Exemple :</strong> Cliquez sur "Export
                                  Excel" pour obtenir un tableur contenant le
                                  détail de chaque noeud et conduite pour votre
                                  dossier d'exécution.
                                </p>
                              </div>
                            </div>
                          </section>

                          {/* 3 - Blocs de Documentation */}
                          <section>
                            <h3 className="text-xl font-bold text-cyan-400 mb-4">
                              3 - Blocs de Documentation
                            </h3>
                            <div className="overflow-x-auto">
                              <table className="w-full text-left border-collapse">
                                <thead>
                                  <tr className="border-b border-white/20 text-white">
                                    <th className="p-3">Commande / Bouton</th>
                                    <th className="p-3">Fonction</th>
                                    <th className="p-3">Emplacement</th>
                                  </tr>
                                </thead>
                                <tbody className="text-slate-300">
                                  <tr
                                    id="doc-analyse-dxf"
                                    className="border-b border-white/10 scroll-mt-6"
                                  >
                                    <td className="p-3 font-bold text-cyan-300">
                                      Importer DXF
                                    </td>
                                    <td className="p-3">
                                      Charge et analyse un fichier AutoCAD
                                      (.dxf) pour extraire le réseau.
                                    </td>
                                    <td className="p-3">Écran d'accueil</td>
                                  </tr>
                                  <tr className="border-b border-white/10">
                                    <td className="p-3 font-bold text-cyan-300">
                                      Saisie Manuelle
                                    </td>
                                    <td className="p-3">
                                      Permet d'entrer les données sans fichier
                                      CAO.
                                    </td>
                                    <td className="p-3">Écran d'accueil</td>
                                  </tr>
                                  <tr className="border-b border-white/10">
                                    <td className="p-3 font-bold text-cyan-300">
                                      Assistant IA
                                    </td>
                                    <td className="p-3">
                                      Ouvre le chat avec l'expert hydraulique
                                      virtuel.
                                    </td>
                                    <td className="p-3">Barre de navigation</td>
                                  </tr>
                                  <tr
                                    id="doc-export"
                                    className="border-b border-white/10 scroll-mt-6"
                                  >
                                    <td className="p-3 font-bold text-cyan-300">
                                      Export Excel / Word
                                    </td>
                                    <td className="p-3">
                                      Génère les rapports et tableurs de
                                      résultats.
                                    </td>
                                    <td className="p-3">Onglet Exportation</td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          </section>

                          {/* 4 - Définition des Champs */}
                          <section>
                            <h3 className="text-xl font-bold text-cyan-400 mb-4">
                              4 - Définition des Champs et Termes Techniques
                            </h3>
                            <ul className="space-y-4 text-slate-300">
                              <li id="doc-population" className="scroll-mt-6">
                                <strong className="text-white">
                                  Population Initiale (P0) :
                                </strong>{" "}
                                <span className="text-xs bg-slate-700 px-2 py-1 rounded text-cyan-300">
                                  Integer
                                </span>{" "}
                                - Population actuelle de la zone d'étude.{" "}
                                <em>Valeur par défaut: 0</em>.
                              </li>
                              <li>
                                <strong className="text-white">
                                  Taux d'accroissement (r) :
                                </strong>{" "}
                                <span className="text-xs bg-slate-700 px-2 py-1 rounded text-cyan-300">
                                  Float
                                </span>{" "}
                                - Pourcentage de croissance annuelle de la
                                population. <em>Valeur par défaut: 2.5%</em>.
                              </li>
                              <li id="doc-horizon" className="scroll-mt-6">
                                <strong className="text-white">
                                  Horizon (n) :
                                </strong>{" "}
                                <span className="text-xs bg-slate-700 px-2 py-1 rounded text-cyan-300">
                                  Integer
                                </span>{" "}
                                - Nombre d'années pour la projection
                                démographique.{" "}
                                <em>Valeur par défaut: 20 ans</em>.
                              </li>
                              <li id="doc-debit" className="scroll-mt-6">
                                <strong className="text-white">
                                  Dotation :
                                </strong>{" "}
                                <span className="text-xs bg-slate-700 px-2 py-1 rounded text-cyan-300">
                                  Float
                                </span>{" "}
                                - Consommation journalière moyenne par habitant
                                (L/j/hab). <em>Valeur par défaut: 150</em>.
                              </li>
                              <li id="doc-conduites" className="scroll-mt-6">
                                <strong className="text-white">
                                  Conduites (Réseau) :
                                </strong>{" "}
                                <span className="text-xs bg-slate-700 px-2 py-1 rounded text-cyan-300">
                                  Geometry/Array
                                </span>{" "}
                                - Segments de tuyauterie reliant les noeuds,
                                extraits du calque DXF correspondant.
                              </li>
                              <li id="doc-noeuds" className="scroll-mt-6">
                                <strong className="text-white">
                                  Noeuds (Points) :
                                </strong>{" "}
                                <span className="text-xs bg-slate-700 px-2 py-1 rounded text-cyan-300">
                                  Geometry/Array
                                </span>{" "}
                                - Points de jonction, de consommation ou de
                                changement de direction du réseau.
                              </li>
                              <li id="doc-lots" className="scroll-mt-6">
                                <strong className="text-white">
                                  Lots (Habitation/Équipement) :
                                </strong>{" "}
                                <span className="text-xs bg-slate-700 px-2 py-1 rounded text-cyan-300">
                                  Geometry/Polygon
                                </span>{" "}
                                - Surfaces représentant les zones desservies,
                                utilisées pour la répartition spatiale des
                                débits.
                              </li>
                              <li id="doc-reservoir" className="scroll-mt-6">
                                <strong className="text-white">
                                  Réservoir (Volume Vr) :
                                </strong>{" "}
                                <span className="text-xs bg-slate-700 px-2 py-1 rounded text-cyan-300">
                                  Float
                                </span>{" "}
                                - Ouvrage de stockage dont le volume est
                                dimensionné selon les besoins de régulation,
                                d'incendie et de sécurité.
                              </li>
                            </ul>
                          </section>

                          {/* 5 - Procédures (Workflow) */}
                          <section>
                            <h3 className="text-xl font-bold text-cyan-400 mb-4">
                              5 - Procédures (Workflow)
                            </h3>
                            <ol className="list-decimal ml-5 space-y-2 text-slate-300">
                              <li>
                                Lancer l'application et choisir le mode de
                                travail (Analyse DXF ou Saisie Manuelle).
                              </li>
                              <li>
                                En mode DXF, glisser-déposer le fichier
                                contenant les calques requis (CONDUITE, NOEUD,
                                LOT_HABITATION).
                              </li>
                              <li>
                                Naviguer vers l'onglet{" "}
                                <strong>Paramètres</strong> pour définir la
                                démographie (P0, r, n) et la dotation.
                              </li>
                              <li>
                                Consulter l'onglet <strong>Synthèse</strong>{" "}
                                pour vérifier les débits calculés (Qmj, Qp) et
                                le volume du réservoir (Vr).
                              </li>
                              <li>
                                Aller dans l'onglet <strong>Exportation</strong>{" "}
                                pour télécharger la note de calcul (Word) ou les
                                tableaux (Excel).
                              </li>
                            </ol>
                          </section>

                          {/* 6 & 7 - Formatage "Copier-Coller" & Style Visuel */}
                          <section>
                            <h3 className="text-xl font-bold text-cyan-400 mb-4">
                              6 & 7 - Formatage "Copier-Coller" & Style Visuel
                            </h3>
                            <p className="text-slate-400 mb-2">
                              Formules hydrauliques principales utilisées par le
                              moteur de calcul (prêtes à être copiées sans
                              formatage complexe) :
                            </p>
                            <pre className="bg-black/50 p-4 rounded-lg overflow-x-auto text-slate-300 font-mono text-sm border border-white/10">
                              {`// Formules Hydrauliques Principales
Population_Future (Pt) = P0 * (1 + r/100)^n
Besoin_Journalier (Qmj) = Pt * Dotation
Debit_Moyen_Horaire (Qmh) = Qmj / 24
Debit_Pointe (Qp) = Qmh * Kj * Kh
Volume_Reservoir (Vr) = Vc + Vi + Vs`}
                            </pre>
                          </section>

                          {/* 8 - Notes & Diagnostics */}
                          <section>
                            <h3 className="text-xl font-bold text-cyan-400 mb-4">
                              8 - Notes & Diagnostics
                            </h3>
                            <div className="bg-red-900/20 border border-red-500/30 p-4 rounded-lg mb-4">
                              <h4 className="font-bold text-red-400 mb-1">
                                Alerte : Calques introuvables
                              </h4>
                              <p className="text-slate-300">
                                Si l'analyse DXF échoue, vérifiez que votre
                                fichier AutoCAD contient exactement les noms de
                                calques attendus (ex:{" "}
                                <code className="bg-black/30 px-1 rounded">
                                  CONDUITE
                                </code>
                                ,{" "}
                                <code className="bg-black/30 px-1 rounded">
                                  NOEUD
                                </code>
                                ). La casse est importante.
                              </p>
                            </div>
                            <div className="bg-emerald-900/20 border border-emerald-500/30 p-4 rounded-lg">
                              <h4 className="font-bold text-emerald-400 mb-1">
                                Astuce d'optimisation
                              </h4>
                              <p className="text-slate-300">
                                Purgez votre fichier DXF sur AutoCAD (commande{" "}
                                <code className="bg-black/30 px-1 rounded">
                                  PURGER
                                </code>
                                ) avant l'importation pour réduire la taille du
                                fichier et accélérer considérablement l'analyse
                                géométrique.
                              </p>
                            </div>
                          </section>

                          {/* 9 - Ton */}
                          <section>
                            <h3 className="text-xl font-bold text-cyan-400 mb-4">
                              9 - Ton
                            </h3>
                            <p className="text-slate-300 italic">
                              La documentation ci-dessus est rédigée sur un ton
                              neutre, technique et hautement structuré,
                              conformément aux exigences d'un manuel de
                              référence professionnel.
                            </p>
                          </section>
                        </div>
                      </div>
                    )}

                    {activeTab === "export" && (
                      <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 p-8 rounded-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
                        <h3 className="font-serif italic text-2xl mb-8">
                          Exportation des Données
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                          <button
                            onClick={() => handleExportClick("excel")}
                            className="flex flex-col items-center gap-4 p-8 bg-slate-700/50 border-2 border-emerald-500/30 rounded-3xl hover:bg-slate-700 hover:border-emerald-500/50 transition-all group shadow-lg"
                          >
                            <div className="p-4 bg-gradient-to-br from-emerald-500 to-emerald-700 text-white rounded-2xl group-hover:scale-110 transition-transform shadow-[0_0_15px_rgba(16,185,129,0.4)]">
                              <Download size={32} />
                            </div>
                            <div className="text-center">
                              <span className="block font-bold text-emerald-100">
                                Format Excel (.xlsx)
                              </span>
                              <span className="text-[10px] text-emerald-400 uppercase font-bold tracking-widest">
                                Inventaire & Calculs
                              </span>
                            </div>
                          </button>
                          <button
                            onClick={() => handleExportClick("word")}
                            className="flex flex-col items-center gap-4 p-8 bg-slate-700/50 border-2 border-blue-500/30 rounded-3xl hover:bg-slate-700 hover:border-blue-500/50 transition-all group shadow-lg"
                          >
                            <div className="p-4 bg-gradient-to-br from-blue-500 to-blue-700 text-white rounded-2xl group-hover:scale-110 transition-transform shadow-[0_0_15px_rgba(59,130,246,0.4)]">
                              <FileText size={32} />
                            </div>
                            <div className="text-center">
                              <span className="block font-bold text-blue-100">
                                Format Word (.docx)
                              </span>
                              <span className="text-[10px] text-blue-400 uppercase font-bold tracking-widest">
                                Note de Calcul Détaillée
                              </span>
                            </div>
                          </button>
                        </div>
                      </div>
                    )}

                    {!["parameters", "synthesis", "help"].includes(
                      activeTab,
                    ) && (
                      <>
                        {/* Debug Section */}
                        {activeTab !== "inventory" && (
                          <AnimatePresence>
                            {showDebug && result && result.allTexts && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden"
                              >
                                <div className="bg-orange-50 border border-orange-200 p-6 rounded-2xl">
                                  <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-xs font-bold uppercase tracking-widest text-orange-700">
                                      Diagnostic : Textes détectés dans le
                                      fichier
                                    </h3>
                                    <span className="text-[10px] text-orange-600 font-mono italic">
                                      Total: {result.allTexts.length}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
                                    {result.allTexts.map((t, idx) => (
                                      <div
                                        key={idx}
                                        className="bg-white/50 border border-orange-200 p-2 rounded text-[10px] font-mono hover:bg-white transition-colors"
                                        title={`Texte: ${t.text} | Calque: ${t.layer} | X: ${t.x} | Y: ${t.y}`}
                                      >
                                        <div className="flex justify-between items-start mb-1">
                                          <span className="opacity-40 mr-1">
                                            {idx + 1}.
                                          </span>
                                          <span className="font-bold text-orange-700 truncate flex-1">
                                            {t.text}
                                          </span>
                                        </div>
                                        <div className="text-[8px] opacity-50 flex flex-col gap-0.5">
                                          <span className="truncate">
                                            Layer: {t.layer}
                                          </span>
                                          <span className="text-blue-600">
                                            X: {t.x.toFixed(2)} | Y:{" "}
                                            {t.y.toFixed(2)}
                                          </span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        )}

                        {![
                          "inventory",
                          "conduites",
                          "noeuds",
                          "debug_layers",
                          "debug_texts",
                          "note_calcul",
                          "export",
                          "demographics",
                          "calculation",
                          "reservoir",
                          "map",
                          "profile",
                          "monitor",
                          "ai",
                          "help",
                        ].includes(activeTab) && (
                          <div className="flex flex-wrap gap-4 mb-6">
                            <div className="flex items-center gap-2 bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 px-3 py-2 rounded-xl shadow-[2px_2px_0px_0px_rgba(20,20,20,1)]">
                              <Square size={14} className="text-blue-600" />
                              <span className="text-[10px] font-bold uppercase tracking-wider opacity-50">
                                Unité Surface:
                              </span>
                              <select
                                value={areaUnit}
                                onChange={(e) =>
                                  setAreaUnit(e.target.value as any)
                                }
                                className="text-xs font-bold bg-transparent focus:outline-none cursor-pointer"
                              >
                                {Object.entries(AREA_UNITS).map(
                                  ([key, unit]) => (
                                    <option key={key} value={key}>
                                      {unit.label}
                                    </option>
                                  ),
                                )}
                              </select>
                            </div>
                            <div className="flex items-center gap-2 bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 px-3 py-2 rounded-xl shadow-[2px_2px_0px_0px_rgba(20,20,20,1)]">
                              <Ruler size={14} className="text-orange-600" />
                              <span className="text-[10px] font-bold uppercase tracking-wider opacity-50">
                                Unité Longueur:
                              </span>
                              <select
                                value={lengthUnit}
                                onChange={(e) =>
                                  setLengthUnit(e.target.value as any)
                                }
                                className="text-xs font-bold bg-transparent focus:outline-none cursor-pointer"
                              >
                                {Object.entries(LENGTH_UNITS).map(
                                  ([key, unit]) => (
                                    <option key={key} value={key}>
                                      {unit.label}
                                    </option>
                                  ),
                                )}
                              </select>
                            </div>
                          </div>
                        )}

                        {/* Summary Cards */}
                        {![
                          "debug_layers",
                          "debug_texts",
                          "note_calcul",
                          "export",
                          "profile",
                          "monitor",
                          "ai",
                          "help",
                          "map",
                        ].includes(activeTab) && (
                          <div className="grid grid-cols-1 gap-4">
                            <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 p-4 rounded-xl relative group max-w-sm">
                              <div className="flex justify-between items-start mb-1">
                                <p className="text-[10px] uppercase font-mono opacity-50">
                                  Besoin Journalier (Qmj)
                                </p>
                                <select
                                  value={dotationUnit}
                                  onChange={(e) =>
                                    setDotationUnit(e.target.value as any)
                                  }
                                  className="text-[9px] font-bold bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded border border-blue-100 focus:outline-none cursor-pointer"
                                >
                                  {Object.entries(DOTATION_UNITS).map(
                                    ([key, unit]) => (
                                      <option key={key} value={key}>
                                        {unit.label}
                                      </option>
                                    ),
                                  )}
                                </select>
                              </div>
                              <p className="text-3xl font-bold text-blue-600">
                                {(
                                  totalDotation *
                                  DOTATION_UNITS[dotationUnit].factor
                                ).toLocaleString("fr-FR", {
                                  maximumFractionDigits: dotationUnit.includes(
                                    "s",
                                  )
                                    ? 4
                                    : 2,
                                })}
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Specific Lots Inventory (Requested) */}
                        {![
                          "debug_layers",
                          "debug_texts",
                          "note_calcul",
                          "export",
                          "reservoir",
                          "map",
                          "profile",
                          "monitor",
                          "ai",
                          "help",
                        ].includes(activeTab) &&
                          (result.layers["LOT_HABITATION"] ||
                            result.layers["LOT_EQUIPEMENT"] ||
                            result.layers["CONDUITE"] ||
                            result.layers["NOEUD"]) && (
                            <div className="space-y-4">
                              <h3 className="font-serif italic text-xl">
                                Inventaire du Réseau et des Lots
                              </h3>
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {/* LOT_HABITATION: Numéro et Nom */}
                                {activeTab !== "conduites" &&
                                  activeTab !== "noeuds" &&
                                  result.layers["LOT_HABITATION"] && (
                                    <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 rounded-2xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(59,130,246,0.3)]">
                                      <div className="bg-[#e0f2fe]/20 backdrop-blur-md border-b border-white/20 text-blue-100 p-3 flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                          <FileText size={14} />
                                          <h4 className="font-bold uppercase tracking-tight text-[10px]">
                                            Habitations (Numéro & Nom)
                                          </h4>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          <button
                                            onClick={() =>
                                              toggleSort(
                                                "LOT_HABITATION",
                                                "label",
                                              )
                                            }
                                            className="text-[8px] bg-white/10 px-2 py-0.5 rounded hover:bg-white/30 transition-colors flex items-center gap-1"
                                          >
                                            <Settings2 size={10} /> Nom / Numéro
                                          </button>
                                          <span className="text-[9px] font-mono bg-white/10 px-2 py-0.5 rounded">
                                            {
                                              result.layers["LOT_HABITATION"]
                                                .length
                                            }{" "}
                                            lots
                                          </span>
                                        </div>
                                      </div>
                                      <div className="max-h-[350px] overflow-y-auto">
                                        <table className="w-full text-[10px] font-mono">
                                          <thead className="sticky top-0 bg-white shadow-sm z-10">
                                            <tr className="border-b border-[#141414]/10 text-left opacity-40 uppercase">
                                              <th
                                                className="p-2 font-normal cursor-pointer hover:bg-blue-50 transition-colors group"
                                                onClick={() =>
                                                  toggleSort(
                                                    "LOT_HABITATION",
                                                    "label",
                                                  )
                                                }
                                              >
                                                <div className="flex items-center gap-1">
                                                  Numéro / Nom
                                                  {layerSortConfigs[
                                                    "LOT_HABITATION"
                                                  ]?.key === "label" &&
                                                    layerSortConfigs[
                                                      "LOT_HABITATION"
                                                    ]?.direction && (
                                                      <span className="text-[8px]">
                                                        {layerSortConfigs[
                                                          "LOT_HABITATION"
                                                        ].direction === "asc"
                                                          ? "↑"
                                                          : "↓"}
                                                      </span>
                                                    )}
                                                </div>
                                              </th>
                                              <th
                                                className="p-2 font-normal text-right cursor-pointer hover:bg-blue-50 transition-colors group"
                                                onClick={() =>
                                                  toggleSort(
                                                    "LOT_HABITATION",
                                                    "area",
                                                  )
                                                }
                                              >
                                                <div className="flex items-center justify-end gap-1">
                                                  Surf (
                                                  {AREA_UNITS[areaUnit].label})
                                                  {layerSortConfigs[
                                                    "LOT_HABITATION"
                                                  ]?.key === "area" &&
                                                    layerSortConfigs[
                                                      "LOT_HABITATION"
                                                    ]?.direction && (
                                                      <span className="text-[8px]">
                                                        {layerSortConfigs[
                                                          "LOT_HABITATION"
                                                        ].direction === "asc"
                                                          ? "↑"
                                                          : "↓"}
                                                      </span>
                                                    )}
                                                </div>
                                              </th>
                                              <th
                                                className="p-2 font-normal text-right cursor-pointer hover:bg-blue-50 transition-colors group"
                                                onClick={() =>
                                                  toggleSort(
                                                    "LOT_HABITATION",
                                                    "perimeter",
                                                  )
                                                }
                                              >
                                                <div className="flex items-center justify-end gap-1">
                                                  Per (
                                                  {
                                                    LENGTH_UNITS[lengthUnit]
                                                      .label
                                                  }
                                                  )
                                                  {layerSortConfigs[
                                                    "LOT_HABITATION"
                                                  ]?.key === "perimeter" &&
                                                    layerSortConfigs[
                                                      "LOT_HABITATION"
                                                    ]?.direction && (
                                                      <span className="text-[8px]">
                                                        {layerSortConfigs[
                                                          "LOT_HABITATION"
                                                        ].direction === "asc"
                                                          ? "↑"
                                                          : "↓"}
                                                      </span>
                                                    )}
                                                </div>
                                              </th>
                                              <th
                                                className="p-2 font-normal text-right cursor-pointer hover:bg-blue-50 transition-colors group"
                                                onClick={() =>
                                                  toggleSort(
                                                    "LOT_HABITATION",
                                                    "length",
                                                  )
                                                }
                                              >
                                                <div className="flex items-center justify-end gap-1">
                                                  DOTATION
                                                  <select
                                                    value={dotationUnit}
                                                    onChange={(e) =>
                                                      setDotationUnit(
                                                        e.target.value as any,
                                                      )
                                                    }
                                                    className="bg-transparent text-[8px] border-none focus:ring-0 p-0 cursor-pointer opacity-60 hover:opacity-100 transition-opacity"
                                                  >
                                                    {Object.entries(
                                                      DOTATION_UNITS,
                                                    ).map(([key, unit]) => (
                                                      <option
                                                        key={key}
                                                        value={key}
                                                        className="bg-white text-black"
                                                      >
                                                        {unit.label}
                                                      </option>
                                                    ))}
                                                  </select>
                                                  {layerSortConfigs[
                                                    "LOT_HABITATION"
                                                  ]?.key === "length" &&
                                                    layerSortConfigs[
                                                      "LOT_HABITATION"
                                                    ]?.direction && (
                                                      <span className="text-[8px]">
                                                        {layerSortConfigs[
                                                          "LOT_HABITATION"
                                                        ].direction === "asc"
                                                          ? "↑"
                                                          : "↓"}
                                                      </span>
                                                    )}
                                                </div>
                                              </th>
                                              <th className="p-2 font-normal text-center">
                                                Coins
                                              </th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {getSortedItems(
                                              result.layers["LOT_HABITATION"],
                                              "LOT_HABITATION",
                                            ).map((lot, i) => (
                                              <React.Fragment key={i}>
                                                <tr className="border-b border-[#141414]/5 hover:bg-blue-50 transition-colors">
                                                  <td className="p-2 font-bold text-blue-700">
                                                    {lot.label ||
                                                      `Lot #${lot.handle}`}
                                                  </td>
                                                  <td className="p-2 text-right font-bold">
                                                    {(
                                                      lot.area *
                                                      AREA_UNITS[areaUnit]
                                                        .factor
                                                    ).toLocaleString("fr-FR", {
                                                      maximumFractionDigits: 2,
                                                    })}
                                                  </td>
                                                  <td className="p-2 text-right">
                                                    {(
                                                      lot.perimeter *
                                                      LENGTH_UNITS[lengthUnit]
                                                        .factor
                                                    ).toLocaleString("fr-FR", {
                                                      maximumFractionDigits: 2,
                                                    })}
                                                  </td>
                                                  <td className="p-2 text-right font-bold text-blue-600">
                                                    {(
                                                      dotationRatio *
                                                      bruteDensity *
                                                      lot.area *
                                                      DOTATION_UNITS[
                                                        dotationUnit
                                                      ].factor
                                                    ).toLocaleString("fr-FR", {
                                                      maximumFractionDigits:
                                                        dotationUnit.includes(
                                                          "s",
                                                        )
                                                          ? 4
                                                          : 2,
                                                    })}
                                                  </td>
                                                  <td className="p-2 text-center">
                                                    <button
                                                      onClick={() =>
                                                        toggleLayer(
                                                          `lot-h-${i}`,
                                                        )
                                                      }
                                                      className="text-[9px] bg-blue-100 text-blue-600 px-2 py-0.5 rounded hover:bg-blue-200"
                                                    >
                                                      {expandedLayers[
                                                        `lot-h-${i}`
                                                      ]
                                                        ? "Masquer"
                                                        : "Voir"}
                                                    </button>
                                                  </td>
                                                </tr>
                                                {expandedLayers[`lot-h-${i}`] &&
                                                  lot.vertices && (
                                                    <tr>
                                                      <td
                                                        colSpan={5}
                                                        className="p-2 bg-blue-50/50"
                                                      >
                                                        <div className="grid grid-cols-4 gap-2 text-[8px] font-mono opacity-70">
                                                          {lot.vertices.map(
                                                            (v, idx) => (
                                                              <div
                                                                key={idx}
                                                                className="bg-white p-1 border border-blue-200 rounded"
                                                              >
                                                                P{idx + 1}:{" "}
                                                                {v.x.toFixed(2)}
                                                                ,{" "}
                                                                {v.y.toFixed(2)}
                                                              </div>
                                                            ),
                                                          )}
                                                        </div>
                                                      </td>
                                                    </tr>
                                                  )}
                                              </React.Fragment>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>

                                      {/* Density Calculation Summary */}
                                      <div className="p-3 bg-blue-50 border-t border-blue-100">
                                        <div className="flex flex-col gap-3">
                                          <div className="flex items-center justify-between">
                                            <label className="text-[10px] uppercase font-bold text-blue-800">
                                              Ratio d'occupation (hab/famille)
                                            </label>
                                            <div className="flex items-center bg-white border border-blue-300 rounded overflow-hidden">
                                              <button
                                                onClick={() =>
                                                  setOccupationRatio(
                                                    Math.max(
                                                      1,
                                                      occupationRatio - 1,
                                                    ),
                                                  )
                                                }
                                                className="p-1 hover:bg-blue-50 text-blue-600 transition-colors"
                                              >
                                                <Minus size={10} />
                                              </button>
                                              <input
                                                type="number"
                                                value={occupationRatio}
                                                onChange={(e) =>
                                                  setOccupationRatio(
                                                    Number(e.target.value),
                                                  )
                                                }
                                                onBlur={() => {
                                                  if (occupationRatio < 1)
                                                    setOccupationRatio(1);
                                                }}
                                                className="w-12 p-1 text-[10px] font-mono text-center focus:outline-none bg-transparent"
                                              />
                                              <button
                                                onClick={() =>
                                                  setOccupationRatio(
                                                    occupationRatio + 1,
                                                  )
                                                }
                                                className="p-1 hover:bg-blue-50 text-blue-600 transition-colors"
                                              >
                                                <Plus size={10} />
                                              </button>
                                            </div>
                                          </div>

                                          <div className="flex items-center justify-between">
                                            <div className="flex flex-col">
                                              <label className="text-[10px] uppercase font-bold text-blue-800">
                                                Ratio Dotation (L/j/hab)
                                              </label>
                                              <span className="text-[8px] text-blue-500 italic">
                                                Intervalle: [{dotationRange.min}
                                                -{dotationRange.max}]
                                              </span>
                                            </div>
                                            <div className="flex items-center bg-white border border-blue-300 rounded overflow-hidden">
                                              <button
                                                onClick={() =>
                                                  setDotationRatio(
                                                    Math.max(
                                                      dotationRange.min,
                                                      dotationRatio - 5,
                                                    ),
                                                  )
                                                }
                                                className="p-1 hover:bg-blue-50 text-blue-600 transition-colors"
                                              >
                                                <Minus size={10} />
                                              </button>
                                              <input
                                                type="number"
                                                value={dotationRatio}
                                                onChange={(e) =>
                                                  setDotationRatio(
                                                    Number(e.target.value),
                                                  )
                                                }
                                                onBlur={() => {
                                                  if (
                                                    dotationRatio <
                                                    dotationRange.min
                                                  )
                                                    setDotationRatio(
                                                      dotationRange.min,
                                                    );
                                                  if (
                                                    dotationRatio >
                                                    dotationRange.max
                                                  )
                                                    setDotationRatio(
                                                      dotationRange.max,
                                                    );
                                                }}
                                                className="w-12 text-[10px] text-center font-bold focus:outline-none bg-transparent"
                                              />
                                              <button
                                                onClick={() =>
                                                  setDotationRatio(
                                                    Math.min(
                                                      dotationRange.max,
                                                      dotationRatio + 5,
                                                    ),
                                                  )
                                                }
                                                className="p-1 hover:bg-blue-50 text-blue-600 transition-colors"
                                              >
                                                <Plus size={10} />
                                              </button>
                                            </div>
                                          </div>

                                          <div className="grid grid-cols-2 gap-2">
                                            <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 p-2 rounded border border-white/10 shadow-sm">
                                              <div className="text-[8px] uppercase opacity-50">
                                                Surf. Habitation
                                              </div>
                                              <div className="text-[11px] font-bold">
                                                {formatArea(totalHabArea)}
                                              </div>
                                            </div>
                                            <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 p-2 rounded border border-white/10 shadow-sm">
                                              <div className="text-[8px] uppercase opacity-50">
                                                Surf. Équipement
                                              </div>
                                              <div className="text-[11px] font-bold">
                                                {formatArea(totalEquipArea)}
                                              </div>
                                            </div>
                                            <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 p-2 rounded border border-white/10 shadow-sm col-span-2">
                                              <div className="text-[8px] uppercase opacity-50">
                                                Population Est. (actuel)
                                              </div>
                                              <div className="text-[11px] font-bold">
                                                {Math.round(
                                                  dxfP0,
                                                ).toLocaleString("fr-FR")}{" "}
                                                hab
                                              </div>
                                            </div>
                                            <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 p-2 rounded border border-white/10 shadow-sm col-span-2 flex justify-between items-center">
                                              <div className="text-[8px] uppercase font-bold text-blue-600">
                                                Densité Brute
                                              </div>
                                              <div className="text-[13px] font-black text-blue-700">
                                                {(() => {
                                                  const densityInUnit =
                                                    bruteDensity /
                                                    AREA_UNITS[areaUnit].factor;
                                                  return densityInUnit.toLocaleString(
                                                    "fr-FR",
                                                    {
                                                      minimumFractionDigits: 2,
                                                      maximumFractionDigits: 2,
                                                    },
                                                  );
                                                })()}{" "}
                                                <span className="text-[9px] font-normal">
                                                  hab/
                                                  {AREA_UNITS[areaUnit].label}
                                                </span>
                                              </div>
                                            </div>

                                            <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-2 rounded-xl border border-white/20 shadow-[0_0_15px_rgba(37,99,235,0.4)] col-span-2 flex justify-between items-center text-white">
                                              <div className="flex flex-col">
                                                <div className="text-[9px] uppercase font-bold">
                                                  Total Dotation (Hab + Équip)
                                                </div>
                                                <select
                                                  value={dotationUnit}
                                                  onChange={(e) =>
                                                    setDotationUnit(
                                                      e.target.value as any,
                                                    )
                                                  }
                                                  className="bg-white/10 text-[8px] border-none focus:ring-0 rounded p-0 cursor-pointer hover:bg-white/20 transition-colors text-white"
                                                >
                                                  {Object.entries(
                                                    DOTATION_UNITS,
                                                  ).map(([key, unit]) => (
                                                    <option
                                                      key={key}
                                                      value={key}
                                                      className="bg-slate-800 text-white"
                                                    >
                                                      {unit.label}
                                                    </option>
                                                  ))}
                                                </select>
                                              </div>
                                              <div className="text-[15px] font-black">
                                                {(
                                                  totalDotation *
                                                  DOTATION_UNITS[dotationUnit]
                                                    .factor
                                                ).toLocaleString("fr-FR", {
                                                  maximumFractionDigits:
                                                    dotationUnit.includes("s")
                                                      ? 4
                                                      : 2,
                                                })}{" "}
                                                <span className="text-[10px] font-normal">
                                                  {
                                                    DOTATION_UNITS[dotationUnit]
                                                      .label
                                                  }
                                                </span>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Windows 11 Style Demographic Projection */}
                                      <div className="p-4 bg-white/50 backdrop-blur-md border-t border-[#141414]/5">
                                        <div className="flex items-center gap-2 mb-4">
                                          <div className="p-1.5 bg-indigo-100 text-indigo-600 rounded-lg">
                                            <TrendingUp size={14} />
                                          </div>
                                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-indigo-900">
                                            Projection Démographique
                                          </h4>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                                          <div className="space-y-3">
                                            <div className="flex flex-col gap-1.5">
                                              <label className="text-[9px] font-semibold text-slate-500 flex items-center gap-1">
                                                <TrendingUp size={10} /> TAUX DE
                                                CROISSANCE ANNUEL (%)
                                              </label>
                                              <div className="flex items-center bg-white/80 border border-slate-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
                                                <button
                                                  onClick={() =>
                                                    setGrowthRate(
                                                      Math.max(
                                                        0,
                                                        Number(
                                                          (
                                                            growthRate - 0.1
                                                          ).toFixed(1),
                                                        ),
                                                      ),
                                                    )
                                                  }
                                                  className="p-2 hover:bg-slate-100 text-slate-500 transition-colors"
                                                >
                                                  <Minus size={12} />
                                                </button>
                                                <input
                                                  type="number"
                                                  step="0.1"
                                                  value={growthRate}
                                                  onChange={(e) =>
                                                    setGrowthRate(
                                                      Number(e.target.value),
                                                    )
                                                  }
                                                  onBlur={() => {
                                                    if (growthRate < 0)
                                                      setGrowthRate(0);
                                                  }}
                                                  className="w-full p-2 text-[11px] font-mono text-center bg-transparent focus:outline-none"
                                                />
                                                <button
                                                  onClick={() =>
                                                    setGrowthRate(
                                                      Number(
                                                        (
                                                          growthRate + 0.1
                                                        ).toFixed(1),
                                                      ),
                                                    )
                                                  }
                                                  className="p-2 hover:bg-slate-100 text-slate-500 transition-colors"
                                                >
                                                  <Plus size={12} />
                                                </button>
                                                <span className="pr-3 text-[10px] text-slate-400 font-mono">
                                                  %
                                                </span>
                                              </div>
                                            </div>

                                            <div className="flex flex-col gap-1.5">
                                              <label className="text-[9px] font-semibold text-slate-500 flex items-center gap-1">
                                                <Calendar size={10} /> HORIZON
                                                TEMPOREL (ANNÉES)
                                              </label>
                                              <div className="flex items-center bg-white/80 border border-slate-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
                                                <button
                                                  onClick={() =>
                                                    setHorizon(
                                                      Math.max(1, horizon - 1),
                                                    )
                                                  }
                                                  className="p-2 hover:bg-slate-100 text-slate-500 transition-colors"
                                                >
                                                  <Minus size={12} />
                                                </button>
                                                <input
                                                  type="number"
                                                  value={horizon}
                                                  onChange={(e) =>
                                                    setHorizon(
                                                      Number(e.target.value),
                                                    )
                                                  }
                                                  onBlur={() => {
                                                    if (horizon < 1)
                                                      setHorizon(1);
                                                  }}
                                                  className="w-full p-2 text-[11px] font-mono text-center bg-transparent focus:outline-none"
                                                />
                                                <button
                                                  onClick={() =>
                                                    setHorizon(horizon + 1)
                                                  }
                                                  className="p-2 hover:bg-slate-100 text-slate-500 transition-colors"
                                                >
                                                  <Plus size={12} />
                                                </button>
                                                <span className="pr-3 text-[10px] text-slate-400 font-mono">
                                                  ans
                                                </span>
                                              </div>
                                            </div>
                                          </div>

                                          <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-2xl p-4 text-white shadow-[0_0_15px_rgba(79,70,229,0.4)] flex flex-col justify-between border border-white/20">
                                            <div className="flex justify-between items-start">
                                              <div className="p-2 bg-white/10 rounded-xl backdrop-blur-sm">
                                                <Users size={16} />
                                              </div>
                                              <div className="text-right">
                                                <div className="text-[8px] font-bold uppercase tracking-widest opacity-70">
                                                  Population Initiale (P₀)
                                                </div>
                                                <div className="text-lg font-mono font-bold">
                                                  {Math.round(
                                                    dxfP0,
                                                  ).toLocaleString("fr-FR")}
                                                </div>
                                              </div>
                                            </div>

                                            <div className="mt-4">
                                              <div className="text-[8px] font-bold uppercase tracking-widest opacity-70">
                                                Projection à {horizon} ans
                                              </div>
                                              <div className="text-3xl font-black tracking-tight">
                                                {Math.round(
                                                  ptDXF,
                                                ).toLocaleString("fr-FR")}
                                                <span className="text-xs font-normal ml-1 opacity-80 text-indigo-100">
                                                  hab.
                                                </span>
                                              </div>
                                            </div>
                                          </div>
                                        </div>

                                        <div className="h-[160px] w-full bg-slate-50/50 rounded-2xl p-2 border border-slate-100">
                                          <ResponsiveContainer
                                            width="100%"
                                            height="100%"
                                          >
                                            <AreaChart
                                              data={Array.from(
                                                { length: horizon + 1 },
                                                (_, i) => {
                                                  const chartP0 = dxfP0;
                                                  return {
                                                    year: i,
                                                    pop: Math.round(
                                                      chartP0 *
                                                        Math.pow(
                                                          1 + growthRate / 100,
                                                          i,
                                                        ),
                                                    ),
                                                  };
                                                },
                                              )}
                                            >
                                              <defs>
                                                <linearGradient
                                                  id="colorPop"
                                                  x1="0"
                                                  y1="0"
                                                  x2="0"
                                                  y2="1"
                                                >
                                                  <stop
                                                    offset="5%"
                                                    stopColor="#6366f1"
                                                    stopOpacity={0.3}
                                                  />
                                                  <stop
                                                    offset="95%"
                                                    stopColor="#6366f1"
                                                    stopOpacity={0}
                                                  />
                                                </linearGradient>
                                              </defs>
                                              <CartesianGrid
                                                strokeDasharray="3 3"
                                                vertical={false}
                                                stroke="#e2e8f0"
                                              />
                                              <XAxis
                                                dataKey="year"
                                                fontSize={8}
                                                tickLine={false}
                                                axisLine={false}
                                                tick={{ fill: "#64748b" }}
                                                label={{
                                                  value: "Années",
                                                  position: "insideBottom",
                                                  offset: -5,
                                                  fontSize: 8,
                                                  fill: "#94a3b8",
                                                }}
                                              />
                                              <YAxis
                                                fontSize={8}
                                                tickLine={false}
                                                axisLine={false}
                                                tick={{ fill: "#64748b" }}
                                                width={30}
                                              />
                                              <Tooltip
                                                contentStyle={{
                                                  borderRadius: "12px",
                                                  border: "none",
                                                  boxShadow:
                                                    "0 10px 15px -3px rgb(0 0 0 / 0.1)",
                                                  fontSize: "10px",
                                                  fontFamily: "monospace",
                                                }}
                                                cursor={{
                                                  stroke: "#6366f1",
                                                  strokeWidth: 1,
                                                }}
                                              />
                                              <Area
                                                type="monotone"
                                                dataKey="pop"
                                                name="Population"
                                                stroke="#6366f1"
                                                strokeWidth={2}
                                                fillOpacity={1}
                                                fill="url(#colorPop)"
                                              />
                                            </AreaChart>
                                          </ResponsiveContainer>
                                        </div>
                                      </div>
                                    </div>
                                  )}

                                {/* LOT_EQUIPEMENT: Nom et Numéro */}
                                {![
                                  "inventory",
                                  "demographics",
                                  "conduites",
                                  "noeuds",
                                  "debug_texts",
                                  "profile",
                                  "monitor",
                                  "ai",
                                  "help",
                                ].includes(activeTab) &&
                                  result.layers["LOT_EQUIPEMENT"] && (
                                    <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 rounded-2xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(249,115,22,0.3)]">
                                      <div className="bg-[#ffedd5]/20 backdrop-blur-md border-b border-white/20 text-orange-100 p-3 flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                          <Database size={14} />
                                          <h4 className="font-bold uppercase tracking-tight text-[10px]">
                                            Équipements (Nom & Numéro)
                                          </h4>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          <button
                                            onClick={() =>
                                              toggleSort(
                                                "LOT_EQUIPEMENT",
                                                "label",
                                              )
                                            }
                                            className="text-[8px] bg-white/10 px-2 py-0.5 rounded hover:bg-white/30 transition-colors flex items-center gap-1"
                                          >
                                            <Settings2 size={10} /> Nom / Numéro
                                          </button>
                                          <span className="text-[9px] font-mono bg-white/10 px-2 py-0.5 rounded">
                                            {
                                              result.layers["LOT_EQUIPEMENT"]
                                                .length
                                            }{" "}
                                            lots
                                          </span>
                                        </div>
                                      </div>
                                      <div className="max-h-[450px] overflow-y-auto">
                                        <table className="w-full text-[10px] font-mono">
                                          <thead className="sticky top-0 bg-white shadow-sm z-10">
                                            <tr className="border-b border-[#141414]/10 text-left opacity-40 uppercase">
                                              <th
                                                className="p-2 font-normal cursor-pointer hover:bg-orange-50 transition-colors group"
                                                onClick={() =>
                                                  toggleSort(
                                                    "LOT_EQUIPEMENT",
                                                    "label",
                                                  )
                                                }
                                              >
                                                <div className="flex items-center gap-1">
                                                  Nom / Numéro
                                                  {layerSortConfigs[
                                                    "LOT_EQUIPEMENT"
                                                  ]?.key === "label" &&
                                                    layerSortConfigs[
                                                      "LOT_EQUIPEMENT"
                                                    ]?.direction && (
                                                      <span className="text-[8px]">
                                                        {layerSortConfigs[
                                                          "LOT_EQUIPEMENT"
                                                        ].direction === "asc"
                                                          ? "↑"
                                                          : "↓"}
                                                      </span>
                                                    )}
                                                </div>
                                              </th>
                                              <th className="p-2 font-normal">
                                                Configuration Usage
                                              </th>
                                              <th
                                                className="p-2 font-normal text-right cursor-pointer hover:bg-orange-50 transition-colors group"
                                                onClick={() =>
                                                  toggleSort(
                                                    "LOT_EQUIPEMENT",
                                                    "area",
                                                  )
                                                }
                                              >
                                                <div className="flex items-center justify-end gap-1">
                                                  Surf (
                                                  {AREA_UNITS[areaUnit].label})
                                                  {layerSortConfigs[
                                                    "LOT_EQUIPEMENT"
                                                  ]?.key === "area" &&
                                                    layerSortConfigs[
                                                      "LOT_EQUIPEMENT"
                                                    ]?.direction && (
                                                      <span className="text-[8px]">
                                                        {layerSortConfigs[
                                                          "LOT_EQUIPEMENT"
                                                        ].direction === "asc"
                                                          ? "↑"
                                                          : "↓"}
                                                      </span>
                                                    )}
                                                </div>
                                              </th>
                                              <th
                                                className="p-2 font-normal text-right cursor-pointer hover:bg-orange-50 transition-colors group"
                                                onClick={() =>
                                                  toggleSort(
                                                    "LOT_EQUIPEMENT",
                                                    "length",
                                                  )
                                                }
                                              >
                                                <div className="flex items-center justify-end gap-1">
                                                  DOTATION
                                                  <select
                                                    value={dotationUnit}
                                                    onChange={(e) =>
                                                      setDotationUnit(
                                                        e.target.value as any,
                                                      )
                                                    }
                                                    className="bg-transparent text-[8px] border-none focus:ring-0 p-0 cursor-pointer opacity-60 hover:opacity-100 transition-opacity"
                                                  >
                                                    {Object.entries(
                                                      DOTATION_UNITS,
                                                    ).map(([key, unit]) => (
                                                      <option
                                                        key={key}
                                                        value={key}
                                                        className="bg-white text-black"
                                                      >
                                                        {unit.label}
                                                      </option>
                                                    ))}
                                                  </select>
                                                  {layerSortConfigs[
                                                    "LOT_EQUIPEMENT"
                                                  ]?.key === "length" &&
                                                    layerSortConfigs[
                                                      "LOT_EQUIPEMENT"
                                                    ]?.direction && (
                                                      <span className="text-[8px]">
                                                        {layerSortConfigs[
                                                          "LOT_EQUIPEMENT"
                                                        ].direction === "asc"
                                                          ? "↑"
                                                          : "↓"}
                                                      </span>
                                                    )}
                                                </div>
                                              </th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {getSortedItems(
                                              result.layers["LOT_EQUIPEMENT"],
                                              "LOT_EQUIPEMENT",
                                            ).map((lot, i) => {
                                              const config = lotConfigs[
                                                lot.handle
                                              ] || {
                                                standardKey: "MARKET",
                                                quantity: 1,
                                              };
                                              const standard =
                                                WATER_STANDARDS[
                                                  config.standardKey as keyof typeof WATER_STANDARDS
                                                ];
                                              const isSurfaceBased =
                                                standard.unit.includes("m²");

                                              return (
                                                <tr
                                                  key={i}
                                                  className="border-b border-[#141414]/5 hover:bg-orange-50 transition-colors"
                                                >
                                                  <td className="p-2 font-bold text-orange-700">
                                                    {lot.label ||
                                                      `Équip. #${lot.handle}`}
                                                  </td>
                                                  <td className="p-2">
                                                    <div className="flex flex-col gap-1">
                                                      <select
                                                        value={
                                                          config.standardKey
                                                        }
                                                        onChange={(e) =>
                                                          setLotConfigs(
                                                            (prev) => ({
                                                              ...prev,
                                                              [lot.handle]: {
                                                                ...config,
                                                                standardKey:
                                                                  e.target
                                                                    .value,
                                                              },
                                                            }),
                                                          )
                                                        }
                                                        className="text-[9px] bg-orange-50 border border-orange-200 rounded px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-orange-500"
                                                      >
                                                        {Object.entries(
                                                          WATER_STANDARDS,
                                                        ).map(([key, std]) => (
                                                          <option
                                                            key={key}
                                                            value={key}
                                                          >
                                                            {std.label}
                                                          </option>
                                                        ))}
                                                      </select>
                                                      {!isSurfaceBased && (
                                                        <div className="flex items-center gap-1">
                                                          <input
                                                            type="number"
                                                            value={
                                                              config.quantity
                                                            }
                                                            onChange={(e) =>
                                                              setLotConfigs(
                                                                (prev) => ({
                                                                  ...prev,
                                                                  [lot.handle]:
                                                                    {
                                                                      ...config,
                                                                      quantity:
                                                                        Number(
                                                                          e
                                                                            .target
                                                                            .value,
                                                                        ),
                                                                    },
                                                                }),
                                                              )
                                                            }
                                                            className="w-12 text-[9px] border border-orange-200 rounded px-1 py-0.5"
                                                          />
                                                          <span className="text-[8px] opacity-50">
                                                            {
                                                              standard.unit.split(
                                                                "/",
                                                              )[1]
                                                            }
                                                          </span>
                                                        </div>
                                                      )}
                                                    </div>
                                                  </td>
                                                  <td className="p-2 text-right font-bold">
                                                    {(
                                                      lot.area *
                                                      AREA_UNITS[areaUnit]
                                                        .factor
                                                    ).toLocaleString("fr-FR", {
                                                      maximumFractionDigits: 2,
                                                    })}
                                                  </td>
                                                  <td className="p-2 text-right font-bold text-orange-600">
                                                    {(() => {
                                                      let dot = 0;
                                                      if (isSurfaceBased) {
                                                        dot =
                                                          standard.value *
                                                          lot.area;
                                                      } else {
                                                        dot =
                                                          standard.value *
                                                          config.quantity;
                                                      }
                                                      return (
                                                        dot *
                                                        DOTATION_UNITS[
                                                          dotationUnit
                                                        ].factor
                                                      ).toLocaleString(
                                                        "fr-FR",
                                                        {
                                                          maximumFractionDigits:
                                                            dotationUnit.includes(
                                                              "s",
                                                            )
                                                              ? 4
                                                              : 2,
                                                        },
                                                      );
                                                    })()}
                                                  </td>
                                                </tr>
                                              );
                                            })}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  )}

                                {/* Message d'aide si les calques attendus sont absents */}
                                {!(
                                  result.layers["CONDUITE"] ||
                                  result.layers["NOEUD"] ||
                                  result.layers["LOT_HABITATION"] ||
                                  result.layers["LOT_EQUIPEMENT"]
                                ) && (
                                  <div className="col-span-full bg-orange-50 border border-orange-200 rounded-2xl p-6 text-center">
                                    <AlertCircle
                                      className="mx-auto text-orange-500 mb-2"
                                      size={24}
                                    />
                                    <h4 className="font-bold text-orange-900 uppercase text-[10px] tracking-widest mb-2">
                                      Analyse Partielle
                                    </h4>
                                    <p className="text-[11px] text-orange-800 max-w-md mx-auto leading-relaxed">
                                      Les calques spécifiques{" "}
                                      <span className="font-bold">
                                        CONDUITE
                                      </span>{" "}
                                      ou{" "}
                                      <span className="font-bold">NOEUD</span>{" "}
                                      n'ont pas été détectés. Assurez-vous que
                                      vos calques DXF contiennent ces mots-clés
                                      (ex: "Réseau_Conduites", "Points_Noeuds").
                                    </p>
                                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                                      {Object.keys(result.layers).map((l) => (
                                        <span
                                          key={l}
                                          className="text-[8px] font-mono bg-white px-2 py-1 rounded border border-orange-100 opacity-60"
                                        >
                                          {l}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* CONDUITE: Réseau de Distribution */}
                                {![
                                  "inventory",
                                  "demographics",
                                  "noeuds",
                                  "calculation",
                                  "debug_texts",
                                  "synthesis",
                                  "profile",
                                  "monitor",
                                  "ai",
                                  "help",
                                ].includes(activeTab) &&
                                  result.layers["CONDUITE"] && (
                                    <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 rounded-2xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(20,184,166,0.3)]">
                                      <div className="bg-[#ccfbf1]/20 backdrop-blur-md border-b border-white/20 text-teal-100 p-3 flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                          <Activity size={14} />
                                          <h4 className="font-bold uppercase tracking-tight text-[10px]">
                                            Conduites (Réseau)
                                          </h4>
                                        </div>
                                        <div className="flex flex-col items-end gap-1">
                                          <div className="flex items-center gap-2">
                                            <span className="text-[9px] font-mono bg-white/10 px-2 py-0.5 rounded">
                                              Total:{" "}
                                              {totalConduitLength.toLocaleString(
                                                "fr-FR",
                                                { maximumFractionDigits: 2 },
                                              )}{" "}
                                              {LENGTH_UNITS[lengthUnit].label}
                                            </span>
                                            <span className="text-[9px] font-mono bg-white/10 px-2 py-0.5 rounded">
                                              q_spéc: {specificFlow.toFixed(6)}{" "}
                                              L/s/m
                                            </span>
                                          </div>
                                          <span className="text-[8px] font-mono opacity-70">
                                            {result.layers["CONDUITE"].length}{" "}
                                            segments
                                          </span>
                                        </div>
                                      </div>
                                      <div className="max-h-[350px] overflow-y-auto">
                                        <table className="w-full text-[10px] font-mono">
                                          <thead className="sticky top-0 bg-white shadow-sm z-10">
                                            <tr className="border-b border-[#141414]/10 text-left opacity-40 uppercase">
                                              <th className="p-2 font-normal">
                                                <SortButton
                                                  layerName="CONDUITE"
                                                  columnKey="amont"
                                                  label="Amont → Aval"
                                                />
                                              </th>
                                              <th className="p-2 font-normal text-right">
                                                <SortButton
                                                  layerName="CONDUITE"
                                                  columnKey="length"
                                                  label={`Long. (${LENGTH_UNITS[lengthUnit].label})`}
                                                  align="right"
                                                />
                                              </th>
                                              <th className="p-2 font-normal text-right">
                                                Débit Seg. (L/s)
                                              </th>
                                              <th className="p-2 font-normal text-right">
                                                Diamètre (mm)
                                              </th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {getSortedItems(
                                              result.layers["CONDUITE"],
                                              "CONDUITE",
                                            ).map((pipe, i) => {
                                              const q_ls =
                                                pipe.length * specificFlow;
                                              const q_m3s = q_ls / 1000;
                                              const d_m =
                                                1.13 * Math.sqrt(q_m3s);
                                              const d_mm = d_m * 1000;
                                              return (
                                                <tr
                                                  key={i}
                                                  className="border-b border-[#141414]/5 hover:bg-teal-50 transition-colors"
                                                >
                                                  <td className="p-2 font-bold text-teal-700">
                                                    <div className="flex items-center gap-1">
                                                      <span className="bg-teal-100 px-1 rounded">
                                                        {(pipe as any).amont ||
                                                          "?"}
                                                      </span>
                                                      <ChevronRight
                                                        size={10}
                                                        className="opacity-30"
                                                      />
                                                      <span className="bg-teal-100 px-1 rounded">
                                                        {(pipe as any).aval ||
                                                          "?"}
                                                      </span>
                                                    </div>
                                                  </td>
                                                  <td className="p-2 text-right font-bold">
                                                    {(
                                                      pipe.length *
                                                      LENGTH_UNITS[lengthUnit]
                                                        .factor
                                                    ).toLocaleString("fr-FR", {
                                                      maximumFractionDigits: 2,
                                                    })}
                                                  </td>
                                                  <td className="p-2 text-right font-bold text-teal-600">
                                                    {q_ls.toFixed(4)}
                                                  </td>
                                                  <td className="p-2 text-right font-bold text-blue-600">
                                                    {d_mm.toFixed(2)}
                                                  </td>
                                                </tr>
                                              );
                                            })}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  )}

                                {/* NOEUD: Points de Connexion */}
                                {![
                                  "inventory",
                                  "demographics",
                                  "conduites",
                                  "calculation",
                                  "debug_texts",
                                  "synthesis",
                                  "profile",
                                  "monitor",
                                  "ai",
                                  "help",
                                ].includes(activeTab) &&
                                  (result.layers["NOEUD"] ||
                                    result.layers["MNT"]) && (
                                    <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 rounded-2xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(99,102,241,0.3)]">
                                      <div className="bg-[#e0e7ff]/20 backdrop-blur-md border-b border-white/20 text-indigo-100 p-3 flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                          <MapPin size={14} />
                                          <h4 className="font-bold uppercase tracking-tight text-[10px]">
                                            Noeuds (Points)
                                          </h4>
                                        </div>
                                        <span className="text-[9px] font-mono bg-white/10 px-2 py-0.5 rounded">
                                          {result.layers["NOEUD"]?.length || 0}{" "}
                                          Nœuds
                                        </span>
                                      </div>
                                      <div className="max-h-[350px] overflow-y-auto">
                                        <table className="w-full text-[10px] font-mono">
                                          <thead className="sticky top-0 bg-white shadow-sm z-10">
                                            <tr className="border-b border-[#141414]/10 text-left opacity-40 uppercase">
                                              <th className="p-2 font-normal">
                                                <SortButton
                                                  layerName="NOEUD"
                                                  columnKey="label"
                                                  label="Nom / ID"
                                                />
                                              </th>
                                              <th className="p-2 font-normal text-right">
                                                <SortButton
                                                  layerName="NOEUD"
                                                  columnKey="centerX"
                                                  label="Coordonnées (X, Y)"
                                                  align="right"
                                                />
                                              </th>
                                              <th className="p-2 font-normal text-right">
                                                <SortButton
                                                  layerName="NOEUD"
                                                  columnKey="altitude"
                                                  label="Altitude (m)"
                                                  align="right"
                                                />
                                              </th>
                                              <th className="p-2 font-normal text-right">
                                                Débit Seg. (L/s)
                                              </th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {(() => {
                                              const nodes =
                                                result.layers["NOEUD"] || [];

                                              return getSortedItems(
                                                nodes,
                                                "NOEUD",
                                              ).map((node, i) => {
                                                const nodeName =
                                                  node.label ||
                                                  `Noeud #${node.handle}`;
                                                // Find conduit where this node is 'aval'
                                                const incomingPipe =
                                                  result.layers[
                                                    "CONDUITE"
                                                  ]?.find(
                                                    (p) =>
                                                      (p as any).aval ===
                                                      nodeName,
                                                  );
                                                const nodeFlow = incomingPipe
                                                  ? incomingPipe.length *
                                                    specificFlow
                                                  : 0;

                                                return (
                                                  <tr
                                                    key={i}
                                                    className="border-b border-[#141414]/5 hover:bg-indigo-50 transition-colors"
                                                  >
                                                    <td className="p-2 font-bold text-indigo-700">
                                                      {nodeName}
                                                    </td>
                                                    <td className="p-2 text-right opacity-60">
                                                      {node.centerX !==
                                                      undefined
                                                        ? `${node.centerX.toFixed(2)}, ${node.centerY.toFixed(2)}`
                                                        : "N/A"}
                                                    </td>
                                                    <td className="p-2 text-right font-bold text-indigo-600">
                                                      {node.altitude !==
                                                        undefined &&
                                                      node.altitude !== 0
                                                        ? node.altitude.toFixed(
                                                            2,
                                                          )
                                                        : "-"}
                                                    </td>
                                                    <td className="p-2 text-right font-bold text-indigo-600">
                                                      {nodeFlow > 0
                                                        ? nodeFlow.toFixed(4)
                                                        : "-"}
                                                    </td>
                                                  </tr>
                                                );
                                              });
                                            })()}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  )}

                                {/* Module de Calcul Hydraulique (André Dupont) */}
                                {![
                                  "inventory",
                                  "demographics",
                                  "conduites",
                                  "noeuds",
                                  "debug_layers",
                                  "debug_texts",
                                  "export",
                                  "map",
                                  "profile",
                                  "monitor",
                                  "ai",
                                  "help",
                                ].includes(activeTab) &&
                                  result && (
                                    <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 rounded-2xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(16,185,129,0.3)]">
                                      <div className="bg-[#d1fae5]/20 backdrop-blur-md border-b border-white/20 text-emerald-100 p-3 flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                          <Droplets size={16} />
                                          <h4 className="font-bold uppercase tracking-tight text-[10px]">
                                            Calcul Hydraulique (André Dupont)
                                          </h4>
                                        </div>
                                        <span className="text-[9px] font-mono bg-white/10 px-2 py-0.5 rounded">
                                          Méthode Dupont
                                        </span>
                                      </div>

                                      <div className="p-4 space-y-6">
                                        {/* Paramètres d'entrée */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                          <div className="space-y-3">
                                            <div className="flex flex-col gap-1.5">
                                              <label className="text-[9px] font-semibold text-slate-500 flex items-center gap-1 uppercase">
                                                <Activity size={10} /> Coeff. de
                                                pointe journalier (Kj)
                                              </label>
                                              <div className="flex items-center bg-emerald-50 border border-emerald-100 rounded-xl overflow-hidden">
                                                <button
                                                  onClick={() =>
                                                    setKj(
                                                      Math.max(
                                                        1,
                                                        Number(
                                                          (kj - 0.1).toFixed(1),
                                                        ),
                                                      ),
                                                    )
                                                  }
                                                  className="p-2 hover:bg-emerald-100 text-emerald-600 transition-colors"
                                                >
                                                  <Minus size={12} />
                                                </button>
                                                <input
                                                  type="number"
                                                  step="0.1"
                                                  value={kj}
                                                  onChange={(e) =>
                                                    setKj(
                                                      Number(e.target.value),
                                                    )
                                                  }
                                                  className="w-full p-2 text-[11px] font-mono text-center bg-transparent focus:outline-none"
                                                />
                                                <button
                                                  onClick={() =>
                                                    setKj(
                                                      Number(
                                                        (kj + 0.1).toFixed(1),
                                                      ),
                                                    )
                                                  }
                                                  className="p-2 hover:bg-emerald-100 text-emerald-600 transition-colors"
                                                >
                                                  <Plus size={12} />
                                                </button>
                                              </div>
                                            </div>

                                            <div className="flex flex-col gap-1.5">
                                              <label className="text-[9px] font-semibold text-slate-500 flex items-center gap-1 uppercase">
                                                <Shield size={10} /> Réserve
                                                Incendie (Vi) - m³
                                              </label>
                                              <div className="flex items-center bg-emerald-50 border border-emerald-100 rounded-xl overflow-hidden">
                                                <button
                                                  onClick={() =>
                                                    setVi(Math.max(0, vi - 10))
                                                  }
                                                  className="p-2 hover:bg-emerald-100 text-emerald-600 transition-colors"
                                                >
                                                  <Minus size={12} />
                                                </button>
                                                <input
                                                  type="number"
                                                  value={vi}
                                                  onChange={(e) =>
                                                    setVi(
                                                      Number(e.target.value),
                                                    )
                                                  }
                                                  className="w-full p-2 text-[11px] font-mono text-center bg-transparent focus:outline-none"
                                                />
                                                <button
                                                  onClick={() => setVi(vi + 10)}
                                                  className="p-2 hover:bg-emerald-100 text-emerald-600 transition-colors"
                                                >
                                                  <Plus size={12} />
                                                </button>
                                              </div>
                                            </div>
                                          </div>

                                          {/* Résultats Débits */}
                                          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 space-y-3">
                                            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                                              <span className="text-[9px] text-slate-500 uppercase font-semibold">
                                                Débit Moyen (Qmh)
                                              </span>
                                              <span className="text-[12px] font-mono font-bold text-slate-700">
                                                {formatFlow(
                                                  hydraulicCalculations.qmh_ls,
                                                )}
                                              </span>
                                            </div>
                                            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                                              <span className="text-[9px] text-slate-500 uppercase font-semibold">
                                                Coeff. Horaire (Kh)
                                              </span>
                                              <span className="text-[12px] font-mono font-bold text-emerald-600">
                                                {hydraulicCalculations.kh.toFixed(
                                                  2,
                                                )}
                                              </span>
                                            </div>
                                            <div className="flex justify-between items-center pt-1">
                                              <span className="text-[10px] text-emerald-700 uppercase font-black">
                                                Débit de Pointe (Qp)
                                              </span>
                                              <span className="text-[16px] font-mono font-black text-emerald-700">
                                                {formatFlow(
                                                  hydraulicCalculations.qp,
                                                )}
                                              </span>
                                            </div>
                                          </div>
                                        </div>

                                        {/* Dimensionnement Réservoir */}
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                          <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 p-3 rounded-xl border border-white/10 shadow-sm">
                                            <div className="text-[8px] uppercase font-bold text-slate-400 mb-1">
                                              Réserve Consommation (Vc)
                                            </div>
                                            <div className="text-[14px] font-black text-emerald-600">
                                              {formatVolume(
                                                hydraulicCalculations.vc,
                                              )}
                                            </div>
                                            <div className="text-[7px] text-slate-400 italic">
                                              50% de Qmax_jour
                                            </div>
                                          </div>
                                          <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 p-3 rounded-xl border border-white/10 shadow-sm">
                                            <div className="text-[8px] uppercase font-bold text-slate-400 mb-1">
                                              Réserve Incendie (Vi)
                                            </div>
                                            <div className="text-[14px] font-black text-orange-600">
                                              {vi.toFixed(2)} m³
                                            </div>
                                            <div className="text-[7px] text-slate-400 italic">
                                              Fixe (2h de protection)
                                            </div>
                                          </div>
                                          <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 p-3 rounded-xl border border-white/10 shadow-sm">
                                            <div className="text-[8px] uppercase font-bold text-slate-400 mb-1">
                                              Réserve Sécurité (Vs)
                                            </div>
                                            <div className="text-[14px] font-black text-blue-600">
                                              {hydraulicCalculations.vs.toFixed(
                                                2,
                                              )}{" "}
                                              m³
                                            </div>
                                            <div className="text-[7px] text-slate-400 italic">
                                              25% de (Vc + Vi)
                                            </div>
                                          </div>
                                        </div>

                                        <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-2xl p-4 text-white shadow-[0_0_15px_rgba(16,185,129,0.4)] flex justify-between items-center border border-white/20">
                                          <div>
                                            <div className="text-[9px] uppercase font-bold opacity-70 mb-1">
                                              Volume Total du Réservoir (Vr)
                                            </div>
                                            <div className="text-[24px] font-black leading-none">
                                              {formatVolume(
                                                Math.ceil(
                                                  hydraulicCalculations.vr,
                                                ),
                                                0,
                                              )}
                                            </div>
                                          </div>
                                          <div className="p-3 bg-white/10 rounded-2xl backdrop-blur-md">
                                            <Droplets
                                              size={24}
                                              className="text-white"
                                            />
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                              </div>
                            </div>
                          )}

                        {/* Layers List */}
                        {![
                          "inventory",
                          "demographics",
                          "conduites",
                          "noeuds",
                          "calculation",
                          "debug_texts",
                          "note_calcul",
                          "export",
                          "synthesis",
                          "reservoir",
                          "map",
                          "profile",
                          "monitor",
                          "ai",
                          "help",
                        ].includes(activeTab) && (
                          <div
                            className={cn(
                              "bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 rounded-2xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] transition-all duration-500",
                              !isLayerDebugExpanded &&
                                activeTab !== "debug_layers" &&
                                "h-2 bg-[#141414] border-none shadow-none cursor-pointer hover:h-4",
                            )}
                            onClick={() =>
                              !isLayerDebugExpanded &&
                              activeTab !== "debug_layers" &&
                              setIsLayerDebugExpanded(true)
                            }
                          >
                            {(isLayerDebugExpanded ||
                              activeTab === "debug_layers") && (
                              <div className="bg-[#141414] text-[#E4E3E0] p-4 flex justify-between items-center">
                                <div className="flex items-center gap-4">
                                  <h3 className="text-xs uppercase tracking-widest font-bold">
                                    Inventaire Complet des Calques (Debug)
                                  </h3>
                                  <div className="flex bg-white/5 p-0.5 rounded-lg border border-white/5">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setDebugViewMode("table");
                                      }}
                                      className={cn(
                                        "px-2 py-1 text-[8px] uppercase font-bold rounded-md transition-all",
                                        debugViewMode === "table"
                                          ? "bg-white text-[#141414]"
                                          : "text-white/50 hover:text-white",
                                      )}
                                    >
                                      Tableau
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setDebugViewMode("cards");
                                      }}
                                      className={cn(
                                        "px-2 py-1 text-[8px] uppercase font-bold rounded-md transition-all",
                                        debugViewMode === "cards"
                                          ? "bg-white text-[#141414]"
                                          : "text-white/50 hover:text-white",
                                      )}
                                    >
                                      Cartes
                                    </button>
                                  </div>
                                </div>
                                <div className="flex items-center gap-4">
                                  <span className="text-[10px] font-mono opacity-50 uppercase hidden sm:inline">
                                    {result.filename}
                                  </span>
                                </div>
                              </div>
                            )}

                            <AnimatePresence>
                              {(isLayerDebugExpanded ||
                                activeTab === "debug_layers") && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden"
                                >
                                  {result.mntPoints &&
                                  result.mntPoints.length > 0 ? (
                                    <div className="p-4 bg-emerald-50 border-b border-[#141414]/10">
                                      <div className="flex items-center justify-between mb-2">
                                        <p className="text-[10px] text-emerald-800 font-bold uppercase tracking-tight">
                                          <MapPin
                                            size={12}
                                            className="inline mr-1"
                                          />
                                          {result.mntPoints.length} Points Topo
                                          Détectés (TopoAlt/MNT)
                                        </p>
                                        <span className="text-[9px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-mono">
                                          Détection "ID" AutoCAD + Interpolation
                                          Linéaire 5 points Active
                                        </span>
                                      </div>
                                      <p className="text-[9px] text-emerald-600 opacity-80 leading-relaxed">
                                        L'application a trouvé des altitudes
                                        dans les calques :{" "}
                                        {Array.from(
                                          new Set(
                                            result.mntPoints.map(
                                              (m) => m.originalLayer,
                                            ),
                                          ),
                                        ).join(", ")}
                                        . Ces valeurs sont utilisées pour
                                        interpoler l'altitude de chaque noeud.
                                      </p>
                                    </div>
                                  ) : (
                                    <div className="p-4 bg-red-50 border-b border-[#141414]/10">
                                      <p className="text-[10px] text-red-800 font-bold uppercase tracking-tight">
                                        <AlertCircle
                                          size={12}
                                          className="inline mr-1"
                                        />
                                        Aucun Point Topo Détecté
                                      </p>
                                      <p className="text-[9px] text-red-600 opacity-80 mt-1">
                                        Vérifiez que votre fichier contient un
                                        calque avec l'un des mots-clés :{" "}
                                        <strong>
                                          TOPO, MNT, ALT, Z, TERRAIN, COTE,
                                          NIVEAU
                                        </strong>
                                        . Les données doivent être des points
                                        avec une coordonnée Z ou des textes
                                        numériques (ex: "125.50").
                                      </p>
                                    </div>
                                  )}

                                  <div className="divide-y divide-[#141414]/10">
                                    {result.summary.map((layer) => (
                                      <div key={layer.name} className="group">
                                        <button
                                          onClick={() =>
                                            toggleLayer(layer.name)
                                          }
                                          className="w-full p-4 flex items-center justify-between hover:bg-[#141414]/5 transition-colors text-left"
                                        >
                                          <div className="flex items-center gap-4">
                                            <div
                                              className={cn(
                                                "transition-transform duration-200",
                                                expandedLayers[layer.name]
                                                  ? "rotate-90"
                                                  : "",
                                              )}
                                            >
                                              <ChevronRight size={16} />
                                            </div>
                                            <div>
                                              <p className="font-bold text-sm uppercase tracking-tight">
                                                {layer.name}
                                              </p>
                                              <p className="text-[10px] font-mono opacity-50 uppercase">
                                                {layer.count} entités
                                                identifiées
                                              </p>
                                            </div>
                                          </div>
                                          <div className="flex gap-8 text-right">
                                            <div className="hidden sm:block">
                                              <p className="text-[9px] uppercase font-mono opacity-40">
                                                Surface
                                              </p>
                                              <p className="text-xs font-bold">
                                                {formatArea(layer.totalArea)}
                                              </p>
                                            </div>
                                            <div className="hidden sm:block">
                                              <p className="text-[9px] uppercase font-mono opacity-40">
                                                Linéaire
                                              </p>
                                              <p className="text-xs font-bold">
                                                {formatLength(
                                                  layer.totalLength,
                                                )}
                                              </p>
                                            </div>
                                            {layer.altitudes &&
                                              layer.altitudes.length > 0 && (
                                                <div className="hidden sm:block">
                                                  <p className="text-[9px] uppercase font-mono opacity-40">
                                                    Altitudes
                                                  </p>
                                                  <p className="text-xs font-bold text-emerald-600">
                                                    {layer.altitudes.length}{" "}
                                                    détectées
                                                  </p>
                                                </div>
                                              )}
                                          </div>
                                        </button>

                                        <AnimatePresence>
                                          {expandedLayers[layer.name] && (
                                            <motion.div
                                              initial={{
                                                height: 0,
                                                opacity: 0,
                                              }}
                                              animate={{
                                                height: "auto",
                                                opacity: 1,
                                              }}
                                              exit={{ height: 0, opacity: 0 }}
                                              className="overflow-hidden bg-[#F5F5F5] text-black"
                                            >
                                              <div className="p-4 pt-0">
                                                {layer.altitudes &&
                                                  layer.altitudes.length >
                                                    0 && (
                                                    <div className="mb-4 bg-emerald-50 p-3 rounded-xl border border-emerald-100">
                                                      <p className="text-[9px] uppercase font-bold text-emerald-700 mb-2">
                                                        Altitudes extraites
                                                        (TopoAlt/MNT)
                                                      </p>
                                                      <div className="flex flex-wrap gap-1.5">
                                                        {layer.altitudes
                                                          .slice(0, 50)
                                                          .map((alt, idx) => (
                                                            <span
                                                              key={idx}
                                                              className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded text-[10px] font-mono border border-emerald-100"
                                                            >
                                                              {alt.toFixed(2)}m
                                                            </span>
                                                          ))}
                                                        {layer.altitudes
                                                          .length > 50 && (
                                                          <span className="text-[10px] text-slate-400 italic">
                                                            +
                                                            {layer.altitudes
                                                              .length - 50}{" "}
                                                            autres...
                                                          </span>
                                                        )}
                                                      </div>
                                                    </div>
                                                  )}

                                                {debugViewMode === "table" ? (
                                                  <table className="w-full text-[11px] font-mono text-black">
                                                    <thead>
                                                      <tr className="border-b border-[#141414]/20 text-left opacity-80 uppercase">
                                                        <th className="py-2 font-normal">
                                                          Handle
                                                        </th>
                                                        <th
                                                          className="py-2 font-normal cursor-pointer hover:bg-[#141414]/5"
                                                          onClick={() =>
                                                            toggleSort(
                                                              layer.name,
                                                              "label",
                                                            )
                                                          }
                                                        >
                                                          <div className="flex items-center gap-1">
                                                            Label/Usage
                                                            {layerSortConfigs[
                                                              layer.name
                                                            ]?.key ===
                                                              "label" &&
                                                              layerSortConfigs[
                                                                layer.name
                                                              ]?.direction && (
                                                                <span className="text-[8px]">
                                                                  {layerSortConfigs[
                                                                    layer.name
                                                                  ]
                                                                    .direction ===
                                                                  "asc"
                                                                    ? "↑"
                                                                    : "↓"}
                                                                </span>
                                                              )}
                                                          </div>
                                                        </th>
                                                        <th className="py-2 font-normal">
                                                          Type
                                                        </th>
                                                        <th
                                                          className="py-2 font-normal text-right cursor-pointer hover:bg-[#141414]/5"
                                                          onClick={() =>
                                                            toggleSort(
                                                              layer.name,
                                                              "area",
                                                            )
                                                          }
                                                        >
                                                          <div className="flex items-center justify-end gap-1">
                                                            Aire (
                                                            {
                                                              AREA_UNITS[
                                                                areaUnit
                                                              ].label
                                                            }
                                                            )
                                                            {layerSortConfigs[
                                                              layer.name
                                                            ]?.key === "area" &&
                                                              layerSortConfigs[
                                                                layer.name
                                                              ]?.direction && (
                                                                <span className="text-[8px]">
                                                                  {layerSortConfigs[
                                                                    layer.name
                                                                  ]
                                                                    .direction ===
                                                                  "asc"
                                                                    ? "↑"
                                                                    : "↓"}
                                                                </span>
                                                              )}
                                                          </div>
                                                        </th>
                                                        <th
                                                          className="py-2 font-normal text-right cursor-pointer hover:bg-[#141414]/5"
                                                          onClick={() =>
                                                            toggleSort(
                                                              layer.name,
                                                              "perimeter",
                                                            )
                                                          }
                                                        >
                                                          <div className="flex items-center justify-end gap-1">
                                                            Périm. (
                                                            {
                                                              LENGTH_UNITS[
                                                                lengthUnit
                                                              ].label
                                                            }
                                                            )
                                                            {layerSortConfigs[
                                                              layer.name
                                                            ]?.key ===
                                                              "perimeter" &&
                                                              layerSortConfigs[
                                                                layer.name
                                                              ]?.direction && (
                                                                <span className="text-[8px]">
                                                                  {layerSortConfigs[
                                                                    layer.name
                                                                  ]
                                                                    .direction ===
                                                                  "asc"
                                                                    ? "↑"
                                                                    : "↓"}
                                                                </span>
                                                              )}
                                                          </div>
                                                        </th>
                                                      </tr>
                                                    </thead>
                                                    <tbody>
                                                      {getSortedItems(
                                                        result.layers[
                                                          layer.name
                                                        ],
                                                        layer.name,
                                                      ).map((entity, idx) => (
                                                        <tr
                                                          key={
                                                            entity.handle + idx
                                                          }
                                                          className="border-b border-[#141414]/10 hover:bg-[#141414]/10 transition-colors"
                                                        >
                                                          <td className="py-2 opacity-50">
                                                            #{entity.handle}
                                                          </td>
                                                          <td className="py-2 font-bold text-[#141414]">
                                                            {entity.label || (
                                                              <span className="opacity-20 italic">
                                                                Sans étiquette
                                                              </span>
                                                            )}
                                                          </td>
                                                          <td className="py-2 opacity-50">
                                                            {entity.type}
                                                          </td>
                                                          <td className="py-2 text-right">
                                                            {(
                                                              entity.area *
                                                              AREA_UNITS[
                                                                areaUnit
                                                              ].factor
                                                            ).toLocaleString(
                                                              "fr-FR",
                                                              {
                                                                maximumFractionDigits: 2,
                                                              },
                                                            )}
                                                          </td>
                                                          <td className="py-2 text-right">
                                                            {(
                                                              entity.perimeter *
                                                              LENGTH_UNITS[
                                                                lengthUnit
                                                              ].factor
                                                            ).toLocaleString(
                                                              "fr-FR",
                                                              {
                                                                maximumFractionDigits: 2,
                                                              },
                                                            )}
                                                          </td>
                                                        </tr>
                                                      ))}
                                                    </tbody>
                                                  </table>
                                                ) : (
                                                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
                                                    {getSortedItems(
                                                      result.layers[layer.name],
                                                      layer.name,
                                                    ).map((entity, idx) => (
                                                      <div
                                                        key={
                                                          entity.handle + idx
                                                        }
                                                        className="text-[9px] font-mono bg-white p-2 rounded border border-[#141414]/5 flex flex-col hover:border-[#141414]/20 transition-colors"
                                                      >
                                                        <span className="font-bold text-[#141414] truncate">
                                                          {entity.label || (
                                                            <span className="opacity-20 italic">
                                                              Sans étiquette
                                                            </span>
                                                          )}
                                                        </span>
                                                        <span className="opacity-40 text-[8px] mt-1">
                                                          #{entity.handle} •{" "}
                                                          {entity.type}
                                                        </span>
                                                        <div className="mt-2 pt-2 border-t border-[#141414]/5 flex flex-col gap-0.5">
                                                          <div className="flex justify-between">
                                                            <span className="opacity-40">
                                                              Aire:
                                                            </span>
                                                            <span className="font-bold">
                                                              {(
                                                                entity.area *
                                                                AREA_UNITS[
                                                                  areaUnit
                                                                ].factor
                                                              ).toLocaleString(
                                                                "fr-FR",
                                                                {
                                                                  maximumFractionDigits: 1,
                                                                },
                                                              )}
                                                            </span>
                                                          </div>
                                                          <div className="flex justify-between">
                                                            <span className="opacity-40">
                                                              Pér:
                                                            </span>
                                                            <span className="font-bold">
                                                              {(
                                                                entity.perimeter *
                                                                LENGTH_UNITS[
                                                                  lengthUnit
                                                                ].factor
                                                              ).toLocaleString(
                                                                "fr-FR",
                                                                {
                                                                  maximumFractionDigits: 1,
                                                                },
                                                              )}
                                                            </span>
                                                          </div>
                                                        </div>
                                                      </div>
                                                    ))}
                                                  </div>
                                                )}
                                              </div>
                                            </motion.div>
                                          )}
                                        </AnimatePresence>
                                      </div>
                                    ))}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}

                        {/* Debug: Text Detection Journal */}
                        {![
                          "inventory",
                          "demographics",
                          "conduites",
                          "noeuds",
                          "calculation",
                          "debug_layers",
                          "debug_texts",
                          "note_calcul",
                          "export",
                          "synthesis",
                          "reservoir",
                          "map",
                          "profile",
                          "monitor",
                          "ai",
                          "help",
                        ].includes(activeTab) &&
                          result.textCount !== undefined &&
                          result.textCount > 0 && (
                            <div className="bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 rounded-2xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(59,130,246,0.1)]">
                              <div className="bg-blue-50 p-4 border-b border-blue-100 flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                  <Info size={14} className="text-blue-600" />
                                  <h3 className="text-[10px] uppercase tracking-widest font-bold text-blue-800">
                                    Journal des Textes Détectés (
                                    {result.textCount})
                                  </h3>
                                </div>
                                <button
                                  onClick={() =>
                                    setIsTextDebugExpanded(!isTextDebugExpanded)
                                  }
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-blue-200 rounded-lg text-[10px] font-bold text-blue-600 hover:bg-blue-50 transition-colors shadow-sm"
                                >
                                  {isTextDebugExpanded
                                    ? "Moins de détails"
                                    : "Plus de détails"}
                                  <ChevronRight
                                    size={12}
                                    className={cn(
                                      "transition-transform",
                                      isTextDebugExpanded ? "rotate-90" : "",
                                    )}
                                  />
                                </button>
                              </div>

                              <AnimatePresence>
                                {isTextDebugExpanded && (
                                  <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="overflow-hidden"
                                  >
                                    <div className="p-4 bg-blue-50/30 border-t border-blue-100">
                                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {(
                                          Object.values(
                                            result.layers,
                                          ).flat() as Entity[]
                                        )
                                          .filter((e) => e.label)
                                          .map((e, i) => (
                                            <div
                                              key={i}
                                              className="bg-slate-800/60 backdrop-blur-xl text-slate-200 p-3 rounded-xl border border-white/10 shadow-sm hover:border-blue-300 transition-all group"
                                            >
                                              <div className="flex justify-between items-start mb-2">
                                                <span className="text-[10px] font-mono text-blue-400">
                                                  #{e.handle}
                                                </span>
                                                <span className="text-[8px] uppercase font-bold px-1.5 py-0.5 bg-blue-100 text-blue-600 rounded">
                                                  Texte
                                                </span>
                                              </div>
                                              <p className="text-xs font-bold text-slate-200 mb-2 group-hover:text-blue-600 transition-colors">
                                                {e.label}
                                              </p>
                                              {e.vertices &&
                                                e.vertices.length > 0 && (
                                                  <div className="flex items-center gap-3 text-[9px] text-slate-400 font-mono">
                                                    <div className="flex items-center gap-1">
                                                      <span className="opacity-50">
                                                        X:
                                                      </span>
                                                      <span>
                                                        {e.vertices[0].x.toFixed(
                                                          1,
                                                        )}
                                                      </span>
                                                    </div>
                                                    <div className="flex items-center gap-1">
                                                      <span className="opacity-50">
                                                        Y:
                                                      </span>
                                                      <span>
                                                        {e.vertices[0].y.toFixed(
                                                          1,
                                                        )}
                                                      </span>
                                                    </div>
                                                  </div>
                                                )}
                                            </div>
                                          ))}
                                      </div>

                                      {(
                                        Object.values(
                                          result.layers,
                                        ).flat() as Entity[]
                                      ).filter((e) => e.label).length === 0 && (
                                        <div className="text-center py-8 bg-slate-800/60 backdrop-blur-xl text-slate-200 rounded-xl border border-dashed border-white/20">
                                          <p className="text-xs text-blue-800 font-medium mb-1">
                                            Aucune association automatique
                                            réussie.
                                          </p>
                                          <p className="text-[10px] opacity-50 max-w-xs mx-auto">
                                            Les textes ont été extraits du
                                            fichier, mais ils sont trop éloignés
                                            des formes géométriques pour être
                                            associés automatiquement.
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          )}
                      </>
                    )}
                  </CovadisMockup>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      {!result && (
        <footer className="mt-12 border-t border-[#141414] p-8 bg-white/50">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest">
              © 2026 CAD Lot Analyzer • Moteur d'analyse géométrique haute
              précision
            </p>
            <div className="flex gap-6">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-[10px] font-mono uppercase tracking-widest opacity-50">
                  Serveur Actif
                </span>
              </div>
            </div>
          </div>
        </footer>
      )}

      {/* Save As Modal */}
      <AnimatePresence>
        {saveAsModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl border border-[#141414]/10 w-full max-w-md overflow-hidden"
            >
              <div className="p-6 border-b border-[#141414]/10 flex items-center gap-3">
                <div
                  className={`p-3 rounded-xl ${saveAsModal.type === "excel" ? "bg-emerald-100 text-emerald-600" : "bg-blue-100 text-blue-600"}`}
                >
                  {saveAsModal.type === "excel" ? (
                    <Download size={24} />
                  ) : (
                    <FileText size={24} />
                  )}
                </div>
                <div>
                  <h3 className="font-serif italic text-xl">
                    Enregistrer sous
                  </h3>
                  <p className="text-xs opacity-60 font-mono uppercase tracking-widest">
                    Format{" "}
                    {saveAsModal.type === "excel"
                      ? "Excel (.xlsx)"
                      : "Word (.docx)"}
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-widest opacity-60 mb-2">
                    Nom du fichier
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={saveAsFilename}
                      onChange={(e) => setSaveAsFilename(e.target.value)}
                      className="w-full p-4 pr-16 bg-slate-50 border border-[#141414]/20 rounded-xl focus:ring-2 focus:ring-[#141414] focus:border-transparent outline-none transition-all font-mono text-sm"
                      placeholder={saveAsModal.defaultName}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSaveAsConfirm();
                        if (e.key === "Escape") setSaveAsModal(null);
                      }}
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold opacity-40 pointer-events-none">
                      {saveAsModal.type === "excel" ? ".xlsx" : ".docx"}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-slate-800/80 border-t border-white/10 flex justify-end gap-3">
                <button
                  onClick={() => setSaveAsModal(null)}
                  className="px-6 py-3 rounded-xl font-bold text-sm text-slate-300 hover:bg-white/10 transition-colors"
                >
                  Annuler
                </button>
                <button
                  onClick={handleSaveAsConfirm}
                  className={`px-6 py-3 rounded-xl font-bold text-sm text-white transition-colors shadow-lg ${
                    saveAsModal.type === "excel"
                      ? "bg-emerald-600 hover:bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.4)]"
                      : "bg-blue-600 hover:bg-blue-500 shadow-[0_0_15px_rgba(37,99,235,0.4)]"
                  }`}
                >
                  Enregistrer
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {batMessage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-800 border border-white/10 p-6 rounded-2xl shadow-2xl max-w-md w-full"
            >
              <div className="flex items-center gap-3 mb-4 text-purple-400">
                <FileArchive size={24} />
                <h3 className="text-lg font-bold text-white">
                  Exécution Batch
                </h3>
              </div>
              <p className="text-slate-300 whitespace-pre-wrap mb-6 leading-relaxed">
                {batMessage}
              </p>
              <div className="flex justify-end">
                <button
                  onClick={() => setBatMessage(null)}
                  className="px-6 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl transition-colors font-bold shadow-lg shadow-purple-500/20"
                >
                  Compris
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
