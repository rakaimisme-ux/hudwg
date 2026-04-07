import React from "react";
import {
  FileText,
  Search,
  Settings,
  HelpCircle,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Layout,
  Database,
  TrendingUp,
  Ruler,
  MapPin,
  Droplets,
  Layers,
  Download,
  LogOut,
  Maximize2,
  Minimize2,
  X,
  FileSpreadsheet,
  Copy,
  ClipboardPaste,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Type,
  Grid,
  Home,
  Activity,
  Map,
  Cylinder,
  User,
  Monitor,
  Users,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Calendar,
  Plus,
  Minus,
  Shield,
  Globe,
  Square,
  Undo,
  Redo,
  Scissors,
  Bot,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";

const popData = [
  { name: "2022", val: 400 },
  { name: "2023", val: 600 },
  { name: "2024", val: 800 },
  { name: "2025", val: 1000 },
  { name: "2026", val: 1300 },
];

const dotationData = [
  { name: "Hab", val: 400 },
  { name: "Equip", val: 300 },
  { name: "Total", val: 700 },
];

interface CovadisMockupProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onExit: () => void;
  onHome?: () => void;
  onRefresh?: () => void;
  onBackToDXF?: () => void;
  onExportWord: () => void;
  onExportExcel: () => void;
  stats: {
    status: string;
    layersAnalyzed: number;
    entitiesFound: number;
    totalArea: string;
    totalLength: string;
    nodesCount?: number;
    pipesCount?: number;
  };
  projectReference?: string;
  setProjectReference?: (val: string) => void;
  projectOwner?: string;
  setProjectOwner?: (val: string) => void;
  projectLocation?: string;
  setProjectLocation?: (val: string) => void;
  paperSize?: string;
  setPaperSize?: (val: string) => void;
  customWidth?: number;
  setCustomWidth?: (val: number) => void;
  customHeight?: number;
  setCustomHeight?: (val: number) => void;
  pageCount?: number;
  insertPageBreak?: () => void;
  showPageBreaks?: boolean;
  setShowPageBreaks?: (val: boolean) => void;
  children: React.ReactNode;
}

export default function CovadisMockup({
  activeTab,
  setActiveTab,
  onExit,
  onHome,
  onRefresh,
  onBackToDXF,
  onExportWord,
  onExportExcel,
  stats,
  projectReference,
  setProjectReference,
  projectOwner,
  setProjectOwner,
  projectLocation,
  setProjectLocation,
  paperSize = "A4",
  setPaperSize,
  customWidth = 210,
  setCustomWidth,
  customHeight = 297,
  setCustomHeight,
  pageCount = 1,
  insertPageBreak,
  showPageBreaks = true,
  setShowPageBreaks,
  children,
}: CovadisMockupProps) {
  const [activeRibbonTab, setActiveRibbonTab] = React.useState("Accueil");
  const [showFileMenu, setShowFileMenu] = React.useState(false);
  const [focusedFileMenuItem, setFocusedFileMenuItem] = React.useState(-1);
  const [focusedIconIndex, setFocusedIconIndex] = React.useState(-1);
  const [zoomLevel, setZoomLevel] = React.useState(100);

  const icons = [
    { id: 'home', icon: Home, title: "Affiche la fenêtre du menu principal", action: () => (onHome ? onHome() : setActiveTab("synthesis")) },
    { id: 'refresh', icon: Activity, title: "Déclencher une fonction de rafraîchissement global des données sur la vue active", action: () => onRefresh && onRefresh() },
    { id: 'map', icon: Map, title: "Intègre un conteneur pour un viewer DXF (affichage plan et calques).", action: () => setActiveTab("map") },
    { id: 'reservoir', icon: Cylinder, title: "Affiche un graphique de remplissage de réservoir (Données dynamiques).", action: () => setActiveTab("reservoir") },
    { id: 'profile', icon: User, title: "Formulaire de saisie pour profil utilisateur et réglages notifications.", action: () => setActiveTab("profile") },
    { id: 'monitor', icon: Monitor, title: "Résultats de Calcul (Monitor)", action: () => setActiveTab("monitor") },
    { id: 'ai', icon: Bot, title: "Assistant AI", action: () => setActiveTab("ai") },
    { id: 'help', icon: HelpCircle, title: "Ouvre la section aide/documentation.", action: () => setActiveTab("help") },
    { id: 'logout', icon: LogOut, title: "Déconnexion / Quitter la session.", action: onExit },
  ];
  const [wordCount, setWordCount] = React.useState(0);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (activeTab !== "note_calcul") return;
    const editor = document.getElementById("editor-page");
    if (!editor) return;
    editor.style.transform = `scale(${zoomLevel / 100})`;
    editor.style.transformOrigin = "top center";
  }, [zoomLevel, activeTab]);

  React.useEffect(() => {
    if (activeTab !== "note_calcul") return;
    const editor = document.getElementById("editor-page");
    if (!editor) return;

    const updateWordCount = () => {
      const text = editor.innerText || "";
      const count = text
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 0).length;
      setWordCount(count);
    };

    // Initial count
    updateWordCount();

    // Setup observer for content changes
    const observer = new MutationObserver(updateWordCount);
    observer.observe(editor, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    editor.addEventListener("input", updateWordCount);
    return () => {
      observer.disconnect();
      editor.removeEventListener("input", updateWordCount);
    };
  }, [activeTab]);

  React.useEffect(() => {
    if (!showFileMenu) setFocusedFileMenuItem(-1);
  }, [showFileMenu]);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA" ||
        document.activeElement?.id === "editor-page" ||
        (document.activeElement as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      const tabs = [
        "Fichier",
        "Accueil",
        "Insertion",
        "Mise en page",
        "Références",
        "Publipostage",
        "Révision",
        "Affichage",
      ];
      const currentIndex = tabs.indexOf(activeRibbonTab);

      // 1. Handle File Menu if open
      if (showFileMenu) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setFocusedFileMenuItem((prev) => (prev + 1) % 5);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setFocusedFileMenuItem((prev) => (prev - 1 + 5) % 5);
        } else if (e.key === "Enter" && focusedFileMenuItem !== -1) {
          e.preventDefault();
          const actions = ["nouveau", "ouvrir", "enregistrer", "imprimer", "imprimer"];
          handleFileAction(actions[focusedFileMenuItem]);
        } else if (e.key === "Escape" || e.key === "ArrowLeft") {
          e.preventDefault();
          setShowFileMenu(false);
        }
        return;
      }

      // 2. Handle Green Bar Icons if focused
      if (focusedIconIndex !== -1) {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          setFocusedIconIndex((prev) => (prev + 1) % icons.length);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          setFocusedIconIndex((prev) => (prev - 1 + icons.length) % icons.length);
        } else if (e.key === "Enter" || e.key === "ArrowDown") {
          e.preventDefault();
          icons[focusedIconIndex].action();
        } else if (e.key === "Escape") {
          e.preventDefault();
          setFocusedIconIndex(-1);
          // Return to sidebar
          const activeSidebarItem = document.querySelector('.navigable-menu-item.bg-white\\/20') as HTMLElement;
          if (activeSidebarItem) activeSidebarItem.focus();
        }
        return;
      }

      // 3. Handle Ribbon Tabs if in note_calcul
      if (activeTab === "note_calcul") {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          const nextIndex = (currentIndex + 1) % tabs.length;
          setActiveRibbonTab(tabs[nextIndex]);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          const prevIndex = (currentIndex - 1 + tabs.length) % tabs.length;
          setActiveRibbonTab(tabs[prevIndex]);
        } else if ((e.key === "Enter" || e.key === "ArrowDown") && activeRibbonTab === "Fichier") {
          e.preventDefault();
          setShowFileMenu(true);
          setFocusedFileMenuItem(0);
        } else if (e.key === "Escape") {
          e.preventDefault();
          // Return to Green Bar
          setFocusedIconIndex(0);
        }
      } else {
        // Not in note_calcul, maybe Escape goes to Green Bar?
        if (e.key === "Escape") {
          e.preventDefault();
          setFocusedIconIndex(0);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab, activeRibbonTab, showFileMenu, focusedFileMenuItem, focusedIconIndex]);

  const handleFileAction = (action: string) => {
    setShowFileMenu(false);
    const editor = document.getElementById("editor-page");
    if (!editor) return;

    switch (action) {
      case "nouveau":
        editor.innerHTML = "";
        break;
      case "ouvrir":
        fileInputRef.current?.click();
        break;
      case "enregistrer":
        const blob = new Blob([editor.innerHTML], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "document.html";
        a.click();
        URL.revokeObjectURL(url);
        break;
      case "imprimer":
        const printWindow = window.open("", "_blank");
        if (printWindow) {
          const styles = Array.from(
            document.querySelectorAll('style, link[rel="stylesheet"]'),
          )
            .map((el) => el.outerHTML)
            .join("\n");

          printWindow.document.write(`
            <!DOCTYPE html>
            <html>
              <head>
                <title>Impression - Note de Calcul</title>
                ${styles}
                <style>
                  @page {
                    size: A4;
                    margin: 0;
                  }
                  body {
                    margin: 0;
                    padding: 0;
                    background: #f4f1ea;
                    display: flex;
                    justify-content: center;
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                  }
                  .print-page {
                    width: 210mm;
                    min-height: 297mm;
                    background: white;
                    padding: 3rem;
                    margin: 2rem auto;
                    box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
                    font-family: ui-serif, Georgia, Cambria, "Times New Roman", Times, serif;
                    color: #1e293b;
                    position: relative;
                    overflow: hidden;
                  }
                  @media print {
                    body {
                      background: white;
                    }
                    .print-page {
                      margin: 0;
                      box-shadow: none;
                    }
                  }
                </style>
              </head>
              <body>
                <div class="print-page">
                  ${editor.innerHTML}
                </div>
                <script>
                  window.onload = () => {
                    setTimeout(() => {
                      window.print();
                    }, 500);
                  };
                </script>
              </body>
            </html>
          `);
          printWindow.document.close();
        }
        break;
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const editor = document.getElementById("editor-page");
      if (editor && event.target?.result) {
        editor.innerHTML = event.target.result as string;
      }
    };
    reader.readAsText(file);
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFormat = (command: string, value?: string) => {
    document.execCommand(command, false, value);
  };

  const handleInsert = (type: string) => {
    if (type === "page_break") {
      document.execCommand(
        "insertHTML",
        false,
        '<hr style="page-break-after: always; border: 0; border-top: 1px dashed #ccc; margin: 20px 0;" />',
      );
    } else if (type === "table") {
      document.execCommand(
        "insertHTML",
        false,
        '<table border="1" style="width: 100%; border-collapse: collapse; margin: 10px 0;"><tr><td style="padding: 5px;">Cellule 1</td><td style="padding: 5px;">Cellule 2</td></tr><tr><td style="padding: 5px;">Cellule 3</td><td style="padding: 5px;">Cellule 4</td></tr></table><br/>',
      );
    } else if (type === "text_box") {
      document.execCommand(
        "insertHTML",
        false,
        '<div style="border: 1px solid #000; padding: 10px; margin: 10px 0; min-height: 50px;">Texte ici...</div><br/>',
      );
    }
  };

  const handleLayout = (type: string) => {
    const editor = document.getElementById("editor-page");
    if (!editor) return;

    if (type === "margins") {
      const currentPadding = editor.style.padding;
      editor.style.padding = currentPadding === "2rem" ? "3rem" : "2rem";
    } else if (type === "orientation") {
      const isLandscape = editor.style.width === "297mm";
      if (isLandscape) {
        editor.style.width = "210mm";
        editor.style.minHeight = "297mm";
      } else {
        editor.style.width = "297mm";
        editor.style.minHeight = "210mm";
      }
    } else if (type === "size") {
      const currentWidth = editor.style.width;
      if (currentWidth === "210mm") {
        editor.style.width = "297mm";
        editor.style.minHeight = "420mm";
        alert("Taille de page modifiée : A3 (297x420mm)");
      } else if (currentWidth === "297mm") {
        editor.style.width = "216mm";
        editor.style.minHeight = "279mm";
        alert("Taille de page modifiée : Letter (216x279mm)");
      } else {
        editor.style.width = "210mm";
        editor.style.minHeight = "297mm";
        alert("Taille de page modifiée : A4 (210x297mm)");
      }
    }
  };

  const handleReference = (type: string) => {
    if (type === "toc") {
      document.execCommand(
        "insertHTML",
        false,
        '<div style="background: #f9f9f9; padding: 10px; border: 1px solid #ccc; margin-bottom: 20px;"><strong>Table des matières</strong><br/>1. Introduction<br/>2. Calculs<br/>3. Conclusion</div><br/>',
      );
    } else if (type === "note") {
      document.execCommand("insertHTML", false, "<sup>[1]</sup>");
    }
  };

  const handleReview = (type: string) => {
    if (type === "spellcheck") {
      const editor = document.getElementById("editor-page");
      if (editor) {
        const current = editor.getAttribute("spellcheck");
        editor.setAttribute(
          "spellcheck",
          current === "true" ? "false" : "true",
        );
        alert(
          `Vérification orthographique ${current === "true" ? "désactivée" : "activée"}`,
        );
      }
    } else if (type === "stats") {
      const editor = document.getElementById("editor-page");
      if (editor) {
        const text = editor.innerText || "";
        const wordCount = text
          .trim()
          .split(/\s+/)
          .filter((w) => w.length > 0).length;
        alert(
          `Statistiques :\nMots : ${wordCount}\nCaractères : ${text.length}`,
        );
      }
    }
  };

  const handleView = (type: string) => {
    const editor = document.getElementById("editor-page");
    if (!editor) return;

    if (type === "read_mode") {
      if (!document.fullscreenElement) {
        editor.requestFullscreen().catch((err) => {
          alert(`Erreur lors du passage en plein écran: ${err.message}`);
        });
      } else {
        document.exitFullscreen();
      }
    } else if (type === "zoom") {
      setZoomLevel((prev) => {
        if (prev === 100) return 125;
        if (prev === 125) return 150;
        if (prev === 150) return 75;
        return 100;
      });
    } else if (type === "page") {
      setZoomLevel(100);
    }
  };

  const handleMailing = () => {
    alert("Fonctionnalité de publipostage non disponible dans cette version.");
  };

  return (
    <div className="flex flex-row h-screen w-full bg-[#1e293b] text-slate-200 font-sans overflow-hidden select-none print:bg-transparent print:h-auto print:overflow-visible">
      {/* VERTICAL MENU BAR (Sidebar) */}
      <nav className="bg-sky-400 w-64 flex flex-col border-r border-white/10 shadow-md z-20 shrink-0 overflow-y-auto custom-scrollbar print:hidden">
        <div className="flex items-center gap-3 border-b border-white/10 p-4 shrink-0">
          <div className="w-8 h-8 min-w-8 bg-blue-600 rounded flex items-center justify-center text-white font-bold text-sm">
            C
          </div>
          <span className="font-semibold tracking-tight text-sm text-white leading-tight">
            HUDWG-Hydro-Urbain-DIGITAL WATER GRID
          </span>
        </div>

        <div className="flex flex-col gap-1 p-2 shrink-0">
          <button
            onClick={onBackToDXF}
            className="flex items-center gap-3 px-3 py-2 bg-[#2563eb] text-white rounded text-xs font-semibold shadow-lg transition-all hover:bg-blue-500 cursor-pointer mb-2"
            title="Analyse DXF Automatisée"
          >
            <Search size={16} />
            <span>Analyse DXF</span>
          </button>

          <SidebarItem
            icon={<Settings size={16} />}
            label="Paramètres"
            active={activeTab === "parameters"}
            onClick={() => setActiveTab("parameters")}
          />
          <SidebarItem
            icon={<Layout size={16} />}
            label="Synthèse"
            active={activeTab === "synthesis"}
            onClick={() => setActiveTab("synthesis")}
          />
          <SidebarItem
            icon={<Database size={16} />}
            label="Inventaire"
            active={activeTab === "inventory"}
            onClick={() => setActiveTab("inventory")}
          />
          <SidebarItem
            icon={<TrendingUp size={16} />}
            label="Démographie"
            active={activeTab === "demographics"}
            onClick={() => setActiveTab("demographics")}
          />
          <SidebarItem
            icon={<Ruler size={16} />}
            label="Conduites"
            active={activeTab === "conduites"}
            onClick={() => setActiveTab("conduites")}
          />
          <SidebarItem
            icon={<MapPin size={16} />}
            label="Noeuds"
            active={activeTab === "noeuds"}
            onClick={() => setActiveTab("noeuds")}
          />
          <SidebarItem
            icon={<Droplets size={16} />}
            label="Calcul"
            active={activeTab === "calculation"}
            onClick={() => setActiveTab("calculation")}
          />
          <SidebarItem
            icon={<Layers size={16} />}
            label="Calques"
            active={activeTab === "debug_layers"}
            onClick={() => setActiveTab("debug_layers")}
          />
          <SidebarItem
            icon={<FileText size={16} />}
            label="Textes"
            active={activeTab === "debug_texts"}
            onClick={() => setActiveTab("debug_texts")}
          />

          <button
            onClick={() => setActiveTab("note_calcul")}
            className={`navigable-menu-item flex items-center gap-3 px-3 py-2 rounded text-xs font-bold transition-all cursor-pointer mt-2 mb-2 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white/10 ${activeTab === "note_calcul" ? "cyan-halo text-white" : "text-white hover:bg-white/10"}`}
            title="Note de Calcul Détaillée"
            tabIndex={0}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" ||
                e.key === "ArrowRight"
              ) {
                e.preventDefault();
                setActiveTab("note_calcul");
              }
            }}
          >
            <FileText size={16} />
            <span>Note de Calcul</span>
          </button>

          <SidebarItem
            icon={<Download size={16} />}
            label="Export"
            active={activeTab === "export"}
            onClick={() => setActiveTab("export")}
          />
          <SidebarItem
            icon={<LogOut size={16} />}
            label="Sortir"
            onClick={onExit}
          />
        </div>
      </nav>

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* WINDOW HEADER */}
        <header className="h-12 bg-[#0f172a] flex items-center justify-between px-4 border-b border-white/5 shrink-0">
          <div className="flex items-center gap-4">
            <div className="text-slate-400">
              <Layout size={18} />
            </div>
            <h1 className="text-lg font-semibold text-white tracking-tight">
              Calcul- Module Hydraulique Urbaine
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab("export")}
              className="flex items-center gap-2 px-3 py-1.5 bg-[#2563eb] hover:bg-blue-600 text-white rounded text-xs font-semibold transition-all shadow-md cursor-pointer"
            >
              <FileSpreadsheet size={14} />
              Export Fichier (Excel, Word)
            </button>
            <div
              className="text-slate-400 hover:text-white cursor-pointer ml-2"
              onClick={() => setActiveTab("parameters")}
              title="Option de paramètre de calcul"
            >
              <Settings size={16} />
            </div>

            <div className="flex items-center ml-2 gap-3 pl-4">
              <Minus
                size={14}
                className="text-slate-400 hover:text-white cursor-pointer"
              />
              <Square
                size={12}
                className="text-slate-400 hover:text-white cursor-pointer"
              />
              <X
                size={14}
                className="text-slate-400 hover:text-red-500 cursor-pointer"
                onClick={onExit}
              />
            </div>
          </div>
        </header>

        {/* MAIN CONTENT */}
        <main className="flex-1 flex flex-col relative overflow-hidden bg-[#0f172a]">
          {/* HORIZONTAL ICON BAR (Moved from Top to Main Content) */}
          <div className="h-12 bg-metal-green-brushed flex flex-row items-center px-4 gap-6 border-b border-white/10 z-30 print:hidden shrink-0">
            {icons.map((icon, index) => {
              const IconComponent = icon.icon;
              const isActive = activeTab === icon.id || (icon.id === 'home' && activeTab === 'synthesis');
              return (
                <div
                  key={icon.id}
                  className={`cursor-pointer transition-all p-1.5 rounded-lg flex items-center justify-center ${icon.id === 'help' ? 'ml-auto' : ''} ${
                    focusedIconIndex === index 
                      ? "bg-white/20 ring-2 ring-cyan-400 scale-110 text-cyan-300" 
                      : (isActive ? "text-cyan-400" : (icon.id === 'ai' ? "text-purple-400" : "text-white/70 hover:text-white"))
                  }`}
                  title={icon.title}
                  onClick={() => {
                    setFocusedIconIndex(index);
                    icon.action();
                  }}
                >
                  <IconComponent size={20} />
                </div>
              );
            })}
          </div>

          {/* DASHBOARD STATS */}
          {activeTab !== "parameters" && (
            <section className="bg-[#1e293b] px-6 py-3 flex items-center gap-8 border-b border-white/5 shadow-inner text-sm">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">
                  Statut de l'Analyse DXF :
                </span>
                <span className="text-emerald-400 font-semibold">Terminé</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Calques DXF Analysés :</span>
                <span className="text-emerald-400 font-semibold">
                  {stats.layersAnalyzed}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Noeuds Détectés :</span>
                <span className="text-emerald-400 font-semibold">
                  {stats.nodesCount || 0}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Conduites Détectées :</span>
                <span className="text-emerald-400 font-semibold">
                  {stats.pipesCount || 0}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Erreurs Géométriques :</span>
                <span className="text-emerald-400 font-semibold">0</span>
              </div>
            </section>
          )}

          {/* MAIN CONTENT AREA */}
          <div className="flex-1 overflow-hidden flex flex-col bg-[#f4f1ea] print:bg-transparent print:overflow-visible">
            {activeTab === "note_calcul" ? (
              <div className="flex flex-col h-full print:h-auto print:block">
                {/* Simulated Word Ribbon */}
                <div className="bg-[#f3f2f1] border-b border-slate-300 flex flex-col shrink-0 relative print:hidden">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept=".txt,.html"
                    className="hidden"
                  />
                  <div className="flex items-center gap-1 px-2 pt-1">
                    <div
                      className="relative"
                      onMouseEnter={() => setActiveRibbonTab("Fichier")}
                    >
                      <div
                        onClick={() => setShowFileMenu(!showFileMenu)}
                        className={`px-3 py-1 text-[11px] rounded-t cursor-pointer transition-colors ${
                          activeRibbonTab === "Fichier"
                            ? "text-white bg-[#2b579a] font-medium relative z-10"
                            : "text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        Fichier
                      </div>
                      {showFileMenu && (
                        <div className="absolute top-full left-0 mt-0 w-48 bg-white border border-slate-300 shadow-lg py-1 z-50 rounded-b">
                          <div
                            onClick={() => handleFileAction("nouveau")}
                            onMouseEnter={() => setFocusedFileMenuItem(0)}
                            className={`px-4 py-2 text-[12px] text-slate-700 cursor-pointer ${focusedFileMenuItem === 0 ? "bg-slate-100" : "hover:bg-slate-100"}`}
                          >
                            Nouveau
                          </div>
                          <div
                            onClick={() => handleFileAction("ouvrir")}
                            onMouseEnter={() => setFocusedFileMenuItem(1)}
                            className={`px-4 py-2 text-[12px] text-slate-700 cursor-pointer ${focusedFileMenuItem === 1 ? "bg-slate-100" : "hover:bg-slate-100"}`}
                          >
                            Ouvrir...
                          </div>
                          <div
                            onClick={() => handleFileAction("enregistrer")}
                            onMouseEnter={() => setFocusedFileMenuItem(2)}
                            className={`px-4 py-2 text-[12px] text-slate-700 cursor-pointer ${focusedFileMenuItem === 2 ? "bg-slate-100" : "hover:bg-slate-100"}`}
                          >
                            Enregistrer sous...
                          </div>
                          <div className="h-px bg-slate-200 my-1"></div>
                          <div
                            onClick={() => handleFileAction("imprimer")}
                            onMouseEnter={() => setFocusedFileMenuItem(3)}
                            className={`px-4 py-2 text-[12px] text-slate-700 cursor-pointer ${focusedFileMenuItem === 3 ? "bg-slate-100" : "hover:bg-slate-100"}`}
                          >
                            Aperçu avant impression
                          </div>
                          <div
                            onClick={() => handleFileAction("imprimer")}
                            onMouseEnter={() => setFocusedFileMenuItem(4)}
                            className={`px-4 py-2 text-[12px] text-slate-700 cursor-pointer ${focusedFileMenuItem === 4 ? "bg-slate-100" : "hover:bg-slate-100"}`}
                          >
                            Imprimer
                          </div>
                        </div>
                      )}
                    </div>
                    {[
                      "Accueil",
                      "Insertion",
                      "Mise en page",
                      "Références",
                      "Publipostage",
                      "Révision",
                      "Affichage",
                    ].map((tab) => (
                      <div
                        key={tab}
                        onClick={() => setActiveRibbonTab(tab)}
                        onMouseEnter={() => setActiveRibbonTab(tab)}
                        className={`px-3 py-1 text-[11px] rounded-t cursor-pointer transition-colors ${
                          activeRibbonTab === tab
                            ? "text-white bg-[#2b579a] font-medium relative z-10"
                            : "text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {tab}
                      </div>
                    ))}
                  </div>
                  <div className="bg-white px-2 py-1.5 flex items-center gap-4 border-t border-slate-300 shadow-sm min-h-[42px]">
                    {activeRibbonTab === "Accueil" && (
                      <>
                        <div className="flex items-center gap-1 border-r border-slate-200 pr-4">
                          <button
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleFormat("undo")}
                            className="p-1 hover:bg-slate-100 rounded text-slate-600"
                            title="Annuler"
                          >
                            <Undo size={14} />
                          </button>
                          <button
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleFormat("redo")}
                            className="p-1 hover:bg-slate-100 rounded text-slate-600"
                            title="Rétablir"
                          >
                            <Redo size={14} />
                          </button>
                        </div>
                        <div className="flex items-center gap-1 border-r border-slate-200 pr-4">
                          <button
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleFormat("copy")}
                            className="p-1 hover:bg-slate-100 rounded text-slate-600"
                            title="Copier"
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleFormat("paste")}
                            className="p-1 hover:bg-slate-100 rounded text-slate-600"
                            title="Coller"
                          >
                            <ClipboardPaste size={14} />
                          </button>
                        </div>
                        <div className="flex items-center gap-2 border-r border-slate-200 pr-4">
                          <select
                            onChange={(e) =>
                              handleFormat("fontName", e.target.value)
                            }
                            className="text-[11px] border border-slate-300 rounded px-1 py-0.5 bg-white text-slate-700 w-24"
                            defaultValue="Calibri"
                          >
                            <option value="Calibri">Calibri</option>
                            <option value="Arial">Arial</option>
                            <option value="Times New Roman">
                              Times New Roman
                            </option>
                          </select>
                          <select
                            onChange={(e) =>
                              handleFormat("fontSize", e.target.value)
                            }
                            className="text-[11px] border border-slate-300 rounded px-1 py-0.5 bg-white text-slate-700 w-12"
                            defaultValue="3"
                          >
                            <option value="1">8</option>
                            <option value="2">10</option>
                            <option value="3">11</option>
                            <option value="4">12</option>
                            <option value="5">14</option>
                            <option value="6">16</option>
                            <option value="7">18</option>
                          </select>
                          <div className="flex items-center gap-0.5 ml-1">
                            <button
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => handleFormat("bold")}
                              className="p-1 hover:bg-slate-100 rounded text-slate-700 font-bold text-[11px] w-6 text-center"
                              title="Gras"
                            >
                              G
                            </button>
                            <button
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => handleFormat("italic")}
                              className="p-1 hover:bg-slate-100 rounded text-slate-700 italic text-[11px] w-6 text-center"
                              title="Italique"
                            >
                              I
                            </button>
                            <button
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => handleFormat("underline")}
                              className="p-1 hover:bg-slate-100 rounded text-slate-700 underline text-[11px] w-6 text-center"
                              title="Souligné"
                            >
                              S
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 border-r border-slate-200 pr-4">
                          <button
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleFormat("justifyLeft")}
                            className="p-1 hover:bg-slate-100 rounded text-slate-600"
                            title="Aligner à gauche"
                          >
                            <AlignLeft size={14} />
                          </button>
                          <button
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleFormat("justifyCenter")}
                            className="p-1 hover:bg-slate-100 rounded text-slate-600"
                            title="Centrer"
                          >
                            <AlignCenter size={14} />
                          </button>
                          <button
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleFormat("justifyRight")}
                            className="p-1 hover:bg-slate-100 rounded text-slate-600"
                            title="Aligner à droite"
                          >
                            <AlignRight size={14} />
                          </button>
                          <button
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleFormat("justifyFull")}
                            className="p-1 hover:bg-slate-100 rounded text-slate-600"
                            title="Justifier"
                          >
                            <AlignJustify size={14} />
                          </button>
                        </div>
                      </>
                    )}

                    {activeRibbonTab === "Insertion" && (
                      <div className="flex items-center gap-4 text-slate-500 text-[11px]">
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleInsert("page_break")}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <Layout size={16} />
                          </div>
                          <span>Page vierge</span>
                        </div>
                        <div className="w-px h-8 bg-slate-200 mx-2"></div>
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => insertPageBreak?.()}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <Scissors size={16} />
                          </div>
                          <span>Saut de page</span>
                        </div>
                        <div className="w-px h-8 bg-slate-200 mx-2"></div>
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleInsert("table")}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <Grid size={16} />
                          </div>
                          <span>Tableau</span>
                        </div>
                        <div className="w-px h-8 bg-slate-200 mx-2"></div>
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleInsert("text_box")}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <Type size={16} />
                          </div>
                          <span>Zone de texte</span>
                        </div>
                      </div>
                    )}

                    {activeRibbonTab === "Mise en page" && (
                      <div className="flex items-center gap-4 text-slate-500 text-[11px]">
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleLayout("margins")}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <Layout size={16} />
                          </div>
                          <span>Marges</span>
                        </div>
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleLayout("orientation")}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <Layout size={16} className="rotate-90" />
                          </div>
                          <span>Orientation</span>
                        </div>
                        <div className="w-px h-8 bg-slate-200 mx-2"></div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400">
                            Taille de papier
                          </label>
                          <select
                            value={paperSize}
                            onChange={(e) => setPaperSize?.(e.target.value)}
                            className="bg-white text-xs text-slate-700 border border-slate-300 rounded px-2 py-1 focus:outline-none focus:border-blue-500"
                          >
                            <option value="A4">A4 (210x297mm)</option>
                            <option value="A3">A3 (297x420mm)</option>
                            <option value="A5">A5 (148x210mm)</option>
                            <option value="Letter">Letter (216x279mm)</option>
                            <option value="Custom">Personnalisé...</option>
                          </select>
                        </div>
                        {paperSize === "Custom" && (
                          <div className="flex items-center gap-2 text-xs">
                            <input
                              type="number"
                              value={customWidth}
                              onChange={(e) =>
                                setCustomWidth?.(Number(e.target.value))
                              }
                              className="w-16 bg-white border border-slate-300 rounded px-2 py-1 text-slate-700 focus:outline-none focus:border-blue-500"
                            />
                            <span className="text-slate-400">x</span>
                            <input
                              type="number"
                              value={customHeight}
                              onChange={(e) =>
                                setCustomHeight?.(Number(e.target.value))
                              }
                              className="w-16 bg-white border border-slate-300 rounded px-2 py-1 text-slate-700 focus:outline-none focus:border-blue-500"
                            />
                            <span className="text-slate-400">mm</span>
                          </div>
                        )}
                      </div>
                    )}

                    {activeRibbonTab === "Références" && (
                      <div className="flex items-center gap-6 text-slate-500 text-[11px] px-2">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400">
                            Références du projet
                          </label>
                          <input
                            type="text"
                            value={projectReference || ""}
                            onChange={(e) =>
                              setProjectReference?.(e.target.value)
                            }
                            className="border border-slate-300 rounded px-2 py-1 w-48 text-slate-700 focus:outline-none focus:border-blue-500"
                            placeholder="Ex: PROJ-2026-001"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400">
                            Maître d'ouvrage
                          </label>
                          <input
                            type="text"
                            value={projectOwner || ""}
                            onChange={(e) => setProjectOwner?.(e.target.value)}
                            className="border border-slate-300 rounded px-2 py-1 w-48 text-slate-700 focus:outline-none focus:border-blue-500"
                            placeholder="Ex: Commune de Paris"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400">
                            Localité
                          </label>
                          <input
                            type="text"
                            value={projectLocation || ""}
                            onChange={(e) =>
                              setProjectLocation?.(e.target.value)
                            }
                            className="border border-slate-300 rounded px-2 py-1 w-48 text-slate-700 focus:outline-none focus:border-blue-500"
                            placeholder="Ex: Paris, 75000"
                          />
                        </div>
                        <div className="w-px h-8 bg-slate-200 mx-2"></div>
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleReference("toc")}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <FileText size={16} />
                          </div>
                          <span>Table des matières</span>
                        </div>
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleReference("note")}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <Plus size={16} />
                          </div>
                          <span>Insérer une note</span>
                        </div>
                      </div>
                    )}

                    {activeRibbonTab === "Publipostage" && (
                      <div className="flex items-center gap-4 text-slate-500 text-[11px]">
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={handleMailing}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <Users size={16} />
                          </div>
                          <span>Sélectionner les destinataires</span>
                        </div>
                      </div>
                    )}

                    {activeRibbonTab === "Révision" && (
                      <div className="flex items-center gap-4 text-slate-500 text-[11px]">
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleReview("spellcheck")}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <CheckCircle2 size={16} />
                          </div>
                          <span>Grammaire et orthographe</span>
                        </div>
                        <div className="w-px h-8 bg-slate-200 mx-2"></div>
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleReview("stats")}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <Type size={16} />
                          </div>
                          <span>Statistiques</span>
                        </div>
                      </div>
                    )}

                    {activeRibbonTab === "Affichage" && (
                      <div className="flex items-center gap-4 text-slate-500 text-[11px]">
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleView("read_mode")}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <Layout size={16} />
                          </div>
                          <span>Mode Lecture</span>
                        </div>
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleView("page")}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <FileText size={16} />
                          </div>
                          <span>Page</span>
                        </div>
                        <div className="w-px h-8 bg-slate-200 mx-2"></div>
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => setShowPageBreaks?.(!showPageBreaks)}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div
                            className={`p-1 rounded ${showPageBreaks ? "bg-blue-100 text-blue-600" : "bg-slate-100"}`}
                          >
                            <Layers size={16} />
                          </div>
                          <span>Sauts de page</span>
                        </div>
                        <div className="w-px h-8 bg-slate-200 mx-2"></div>
                        <div
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleView("zoom")}
                          className="flex flex-col items-center gap-1 cursor-pointer hover:text-slate-700"
                        >
                          <div className="p-1 bg-slate-100 rounded">
                            <Maximize2 size={16} />
                          </div>
                          <span>Zoom</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Pages Container */}
                <div className="flex-1 overflow-auto bg-[#e1e1e1] p-8 flex flex-col items-center gap-8">
                  {children}
                </div>

                {/* Status Bar */}
                <div className="h-6 bg-[#0078d7] text-white flex items-center justify-between px-4 text-[10px] shrink-0">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => alert("Navigation de page")}
                      className="hover:bg-white/20 px-2 py-0.5 rounded transition-colors"
                    >
                      Page 1 sur {pageCount}
                    </button>
                    <button
                      onClick={() => handleReview("stats")}
                      className="hover:bg-white/20 px-2 py-0.5 rounded transition-colors"
                    >
                      {wordCount} mots
                    </button>
                    <button
                      onClick={() =>
                        alert("Sélection de la langue: Français (France)")
                      }
                      className="hover:bg-white/20 px-2 py-0.5 rounded transition-colors"
                    >
                      Français (France)
                    </button>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleView("read_mode")}
                        className="p-1 hover:bg-white/20 rounded transition-colors"
                        title="Mode Lecture"
                      >
                        <Layout size={12} className="opacity-70" />
                      </button>
                      <button
                        onClick={() => handleView("page")}
                        className="p-1 hover:bg-white/20 rounded transition-colors bg-white/10"
                        title="Page"
                      >
                        <FileText size={12} />
                      </button>
                      <button
                        onClick={() => alert("Mode Web")}
                        className="p-1 hover:bg-white/20 rounded transition-colors"
                        title="Mode Web"
                      >
                        <Globe size={12} className="opacity-70" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          setZoomLevel((prev) => Math.max(10, prev - 10))
                        }
                        className="p-1 hover:bg-white/20 rounded transition-colors opacity-70"
                      >
                        -
                      </button>
                      <div
                        className="w-24 h-1 bg-white/30 rounded-full relative cursor-pointer"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const x = e.clientX - rect.left;
                          const percentage = Math.max(
                            0,
                            Math.min(1, x / rect.width),
                          );
                          setZoomLevel(Math.round(10 + percentage * 190));
                        }}
                      >
                        <div
                          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-4 bg-white rounded-sm shadow cursor-grab active:cursor-grabbing"
                          style={{
                            left: `${Math.max(0, Math.min(100, ((zoomLevel - 10) / 190) * 100))}%`,
                          }}
                        ></div>
                      </div>
                      <button
                        onClick={() =>
                          setZoomLevel((prev) => Math.min(200, prev + 10))
                        }
                        className="p-1 hover:bg-white/20 rounded transition-colors opacity-70"
                      >
                        +
                      </button>
                      <button
                        onClick={() => setZoomLevel(100)}
                        className="hover:bg-white/20 px-1 py-0.5 rounded transition-colors w-10 text-right"
                      >
                        {zoomLevel}%
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 p-4 overflow-auto bg-gradient-to-br from-slate-900 via-[#0f172a] to-teal-950 relative tab-content-wrapper">
                {/* Abstract Background Elements */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-500/10 blur-[100px]"></div>
                  <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-teal-500/10 blur-[120px]"></div>
                  <div className="absolute top-[40%] left-[60%] w-[30%] h-[30%] rounded-full bg-cyan-500/5 blur-[80px]"></div>
                </div>
                <div className="relative z-10">{children}</div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

// HELPER COMPONENTS
const SidebarItem = ({
  icon,
  label,
  hasSub,
  isOpen,
  active,
  className,
  onClick,
  onMouseEnter,
  collapsed,
  id,
}: any) => (
  <div
    tabIndex={0}
    id={id}
    onClick={onClick}
    onMouseEnter={onMouseEnter}
    onKeyDown={(e) => {
      if (
        e.key === "Enter" ||
        e.key === "ArrowRight"
      ) {
        e.preventDefault();
        onClick();
      }
    }}
    className={`navigable-menu-item flex items-center justify-start px-3 py-2 rounded text-[12px] font-medium transition-all group cursor-pointer whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-white/10 ${active ? "bg-white/20 text-white shadow-inner border border-white/10" : "text-white/80 hover:bg-white/10 hover:text-white"} ${className}`}
    title={label}
  >
    <div className="flex items-center gap-3">
      <span
        className={
          active ? "text-white" : "text-white/80 group-hover:text-white"
        }
      >
        {icon}
      </span>
      <span>{label}</span>
    </div>
  </div>
);

const SubItem = ({ icon, label, active, onClick, collapsed }: any) => (
  <div
    onClick={onClick}
    className={`flex items-center py-1.5 text-[11px] cursor-pointer transition-colors ${collapsed ? "px-0 justify-center" : "gap-2 px-3"} ${active ? "text-blue-400 font-bold" : "text-slate-300 hover:text-white"}`}
    title={collapsed ? label : undefined}
  >
    <span className={active ? "text-blue-400" : "text-slate-500"}>{icon}</span>
    {!collapsed && <span className="whitespace-nowrap">{label}</span>}
  </div>
);

const Page = ({ children, number }: any) => (
  <div className="w-[420px] h-[594px] bg-white shadow-md flex flex-col shrink-0 relative border border-slate-300">
    <div className="flex-1 overflow-hidden text-slate-900">{children}</div>
    <div className="p-4 text-[8px] font-bold text-slate-900 flex justify-end">
      <span>Page {number}</span>
    </div>
  </div>
);
