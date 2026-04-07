import React, { useEffect, useState, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, Polygon, Polyline, CircleMarker, Popup, useMap, ScaleControl, Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Map as MapIcon, Satellite, Moon, Sun, Grid3X3, RefreshCw, Copy, Check, Activity, AlertTriangle, AlertCircle } from 'lucide-react';

interface NetworkMapProps {
  layers: Record<string, any[]>;
  specificFlow: number;
}

// Helper to fit bounds
const FitBounds = ({ bounds }: { bounds: L.LatLngBoundsExpression | null }) => {
  const map = useMap();
  useEffect(() => {
    if (bounds) {
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [map, bounds]);
  return null;
};

// DXF Grid Component
const DXFGrid = ({ transform, showGrid }: { transform: any, showGrid: boolean }) => {
  const map = useMap();
  const [bounds, setBounds] = useState(map.getBounds());

  useEffect(() => {
    const onMoveEnd = () => {
      setBounds(map.getBounds());
    };
    map.on('moveend', onMoveEnd);
    map.on('zoomend', onMoveEnd);
    return () => {
      map.off('moveend', onMoveEnd);
      map.off('zoomend', onMoveEnd);
    };
  }, [map]);

  if (!showGrid) return null;

  const widthMeters = map.distance(bounds.getNorthWest(), bounds.getNorthEast());
  
  let interval = 1000; 
  if (widthMeters > 500000) interval = 100000; 
  else if (widthMeters > 50000) interval = 10000; 
  else if (widthMeters > 5000) interval = 1000; 
  else if (widthMeters > 500) interval = 100; 
  else interval = 10; 

  const minLng = bounds.getWest();
  const maxLng = bounds.getEast();
  const minLat = bounds.getSouth();
  const maxLat = bounds.getNorth();

  const minX = (minLng - transform.offsetX) / transform.scaleX;
  const maxX = (maxLng - transform.offsetX) / transform.scaleX;
  const minY = (minLat - transform.offsetY) / transform.scaleY;
  const maxY = (maxLat - transform.offsetY) / transform.scaleY;

  const startX = Math.floor(minX / interval) * interval;
  const startY = Math.floor(minY / interval) * interval;

  const lines = [];
  const xLabels = [];
  const yLabels = [];

  for (let x = startX; x <= maxX; x += interval) {
    const lng = x * transform.scaleX + transform.offsetX;
    lines.push([[minLat, lng], [maxLat, lng]]);
    xLabels.push({ pos: [minLat + (maxLat - minLat) * 0.05, lng], text: `X: ${x}m` });
  }

  for (let y = startY; y <= maxY; y += interval) {
    const lat = y * transform.scaleY + transform.offsetY;
    lines.push([[lat, minLng], [lat, maxLng]]);
    yLabels.push({ pos: [lat, minLng + (maxLng - minLng) * 0.05], text: `Y: ${y}m` });
  }

  const createLabelIcon = (text: string) => L.divIcon({
    className: 'bg-transparent',
    html: `<div class="text-[10px] font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap bg-white/80 dark:bg-slate-800/80 px-1.5 py-0.5 rounded shadow-sm border border-slate-300 dark:border-slate-600">${text}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0]
  });

  return (
    <>
      {lines.map((pos, i) => (
        <Polyline key={`grid-line-${i}`} positions={pos as any} pathOptions={{ color: '#888', weight: 1, opacity: 0.5, dashArray: '4, 4' }} interactive={false} />
      ))}
      {xLabels.map((lbl, i) => (
        <Marker key={`grid-xlbl-${i}`} position={lbl.pos as any} icon={createLabelIcon(lbl.text)} interactive={false} />
      ))}
      {yLabels.map((lbl, i) => (
        <Marker key={`grid-ylbl-${i}`} position={lbl.pos as any} icon={createLabelIcon(lbl.text)} interactive={false} />
      ))}
    </>
  );
};

const CopyButton = ({ textToCopy }: { textToCopy: string }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button 
      onClick={handleCopy}
      className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors"
      title="Copier"
    >
      {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
    </button>
  );
};

const CopyableRow = ({ label, value, textToCopy }: { label: string, value: React.ReactNode, textToCopy?: string }) => (
  <div className="flex justify-between items-center group py-0.5 gap-2">
    <p className="text-sm"><strong>{label}:</strong> {value}</p>
    <div className="opacity-0 group-hover:opacity-100 transition-opacity">
      <CopyButton textToCopy={textToCopy || String(value)} />
    </div>
  </div>
);

export const NetworkMap: React.FC<NetworkMapProps> = ({ layers, specificFlow }) => {
  const [nodes, setNodes] = useState<any[]>([]);
  const [mapTheme, setMapTheme] = useState<'light' | 'dark'>('light');
  const [mapType, setMapType] = useState<'map' | 'satellite'>('map');
  const [showGrid, setShowGrid] = useState(false);

  const [nodeInputs, setNodeInputs] = useState<Record<string, {altitude?: string, pression?: string, numerisation?: string, debit?: string}>>({});
  const [pipeInputs, setPipeInputs] = useState<Record<string, {diametre?: string, vitesse?: string, numerisation?: string, debit?: string}>>({});

  const [selectedElement, setSelectedElement] = useState<any>(null);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);

  // 1. Calculate Bounding Box and Transformation
  const transform = useMemo(() => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let hasData = false;

    Object.values(layers).flat().forEach((entity: any) => {
      if (entity.vertices && entity.vertices.length > 0) {
        entity.vertices.forEach((v: any) => {
          if (v.x < minX) minX = v.x;
          if (v.y < minY) minY = v.y;
          if (v.x > maxX) maxX = v.x;
          if (v.y > maxY) maxY = v.y;
          hasData = true;
        });
      } else if (entity.centerX !== undefined && entity.centerY !== undefined) {
        if (entity.centerX < minX) minX = entity.centerX;
        if (entity.centerY < minY) minY = entity.centerY;
        if (entity.centerX > maxX) maxX = entity.centerX;
        if (entity.centerY > maxY) maxY = entity.centerY;
        hasData = true;
      }
    });

    if (!hasData) {
      return { scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0, centerLat: 28.0, centerLng: 3.0 };
    }

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    // Target center: [32.779564, -0.544218]
    const targetLat = 32.779564;
    const targetLng = -0.544218;

    // Earth radius in meters
    const R = 6378137;
    
    // Meters per degree latitude is roughly constant
    const metersPerDegreeLat = (Math.PI / 180) * R;
    // Meters per degree longitude shrinks with the cosine of latitude
    const metersPerDegreeLng = metersPerDegreeLat * Math.cos(targetLat * (Math.PI / 180));

    const scaleY = 1 / metersPerDegreeLat;
    const scaleX = 1 / metersPerDegreeLng;

    return {
      scaleX,
      scaleY,
      offsetX: targetLng - (centerX * scaleX),
      offsetY: targetLat - (centerY * scaleY),
      centerLat: targetLat,
      centerLng: targetLng
    };
  }, [layers]);

  // Calculate Qibla angle
  const qiblaAngle = useMemo(() => {
    const lat = transform.centerLat;
    const lng = transform.centerLng;
    const meccaLat = 21.422487;
    const meccaLng = 39.826206;
    
    const latRad = lat * (Math.PI / 180);
    const lngRad = lng * (Math.PI / 180);
    const meccaLatRad = meccaLat * (Math.PI / 180);
    const meccaLngRad = meccaLng * (Math.PI / 180);
    
    const y = Math.sin(meccaLngRad - lngRad);
    const x = Math.cos(latRad) * Math.tan(meccaLatRad) - Math.sin(latRad) * Math.cos(meccaLngRad - lngRad);
    
    let qibla = Math.atan2(y, x) * (180 / Math.PI);
    return (qibla + 360) % 360;
  }, [transform]);

  // Convert DXF (x,y) to Leaflet [lat, lng]
  const convertCoords = (x: number, y: number): [number, number] => {
    const lng = (x * transform.scaleX) + transform.offsetX;
    const lat = (y * transform.scaleY) + transform.offsetY;
    return [lat, lng];
  };

  // 2. Prepare Data
  const habitations = useMemo(() => {
    return (layers['LOT_HABITATION'] || []).map(h => ({
      ...h,
      latLngs: h.vertices ? h.vertices.map((v: any) => convertCoords(v.x, v.y)) : []
    })).filter(h => h.latLngs.length > 0);
  }, [layers, transform]);

  const equipements = useMemo(() => {
    return (layers['LOT_EQUIPEMENT'] || []).map(e => ({
      ...e,
      latLngs: e.vertices ? e.vertices.map((v: any) => convertCoords(v.x, v.y)) : []
    })).filter(e => e.latLngs.length > 0);
  }, [layers, transform]);

  const conduites = useMemo(() => {
    return (layers['CONDUITE'] || []).map(c => ({
      ...c,
      dotation: c.length ? c.length * specificFlow : 0,
      latLngs: c.vertices ? c.vertices.map((v: any) => convertCoords(v.x, v.y)) : []
    })).filter(c => c.latLngs.length > 0);
  }, [layers, transform, specificFlow]);

  const initialNodes = useMemo(() => {
    return (layers['NOEUD'] || []).map(n => {
      const nodeName = n.label || `Noeud #${n.handle}`;
      const incomingPipe = (layers['CONDUITE'] || []).find((p: any) => p.aval === nodeName);
      const dotation = incomingPipe ? incomingPipe.length * specificFlow : 0;
      
      return {
        ...n,
        nodeName,
        dotation,
        latLng: (n.centerX !== undefined && n.centerY !== undefined) ? convertCoords(n.centerX, n.centerY) : null,
        status: Math.random() > 0.2 ? 'online' : 'offline' // Mock initial status
      };
    }).filter(n => n.latLng !== null);
  }, [layers, transform, specificFlow]);

  // 3. Dynamic Updates for Nodes
  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes]);

  const navigableItems = useMemo(() => {
    return [
      ...nodes.map(n => ({ ...n, elementType: 'node' })),
      ...conduites.map(c => ({ ...c, elementType: 'conduite' }))
    ];
  }, [nodes, conduites]);

  const containerRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (
      document.activeElement?.tagName === "INPUT" ||
      document.activeElement?.tagName === "TEXTAREA" ||
      (document.activeElement as HTMLElement)?.isContentEditable
    ) {
      return;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      setFocusedIndex(prev => {
        if (prev === -1) return 0;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
          return (prev + 1) % navigableItems.length;
        } else {
          return (prev - 1 + navigableItems.length) % navigableItems.length;
        }
      });
    } else if (e.key === 'Enter') {
      if (focusedIndex !== -1) {
        e.preventDefault();
        e.stopPropagation();
        setSelectedElement(navigableItems[focusedIndex]);
      }
    }
  };

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.focus();
    }
  }, []);

  const handleElementSelect = (element: any, type: 'node' | 'conduite') => {
    setSelectedElement({ ...element, elementType: type });
    const index = navigableItems.findIndex(item => 
      (type === 'node' && item.nodeName === element.nodeName) || 
      (type === 'conduite' && item.handle === element.handle)
    );
    if (index !== -1) setFocusedIndex(index);
  };

  const handleManualRefresh = () => {
    setNodes(currentNodes => 
      currentNodes.map(node => ({
        ...node,
        // Randomly flip status for demonstration
        status: Math.random() > 0.1 ? node.status : (node.status === 'online' ? 'offline' : 'online')
      }))
    );
  };

  // Calculate bounds for all elements to fit the map
  const bounds = useMemo(() => {
    const allLatLngs: [number, number][] = [];
    habitations.forEach(h => allLatLngs.push(...h.latLngs));
    equipements.forEach(e => allLatLngs.push(...e.latLngs));
    conduites.forEach(c => allLatLngs.push(...c.latLngs));
    nodes.forEach(n => { if (n.latLng) allLatLngs.push(n.latLng); });

    if (allLatLngs.length > 0) {
      return L.latLngBounds(allLatLngs);
    }
    return null;
  }, [habitations, equipements, conduites, nodes]);

  const handlePing = (nodeId: string) => {
    alert(`Ping envoyé au nœud ${nodeId}`);
  };

  const tileUrl = useMemo(() => {
    if (mapType === 'satellite') return 'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}';
    return mapTheme === 'dark' 
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
  }, [mapType, mapTheme]);

  // Helper to get status info
  const getStatusInfo = (value: number) => {
    if (value > 0) return { color: '#22c55e', text: 'Statut : En ligne', isBlinking: false, icon: <Activity size={16} /> };
    if (value === 0) return { color: '#f97316', text: 'Statut : Passif', isBlinking: false, icon: <AlertCircle size={16} /> };
    return { color: '#ef4444', text: 'Statut : Déficit', isBlinking: true, icon: <AlertTriangle size={16} /> };
  };

  return (
    <div 
      className="flex flex-col w-full h-full gap-4 focus:outline-none focus:ring-2 focus:ring-blue-500/50 rounded-xl"
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <div id="map_container" className={`w-full h-[500px] rounded-xl overflow-hidden border border-white/20 shadow-lg relative z-0 ${mapTheme === 'dark' ? 'dark' : ''}`}>
        
        {/* Map Controls */}
        <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2">
          <div className="bg-slate-800/90 backdrop-blur p-1 rounded-lg border border-white/10 flex shadow-lg">
            <button 
              onClick={handleManualRefresh}
              className="p-2 rounded-md transition-colors text-slate-400 hover:text-white"
              title="Rafraîchir les statuts"
            ><RefreshCw size={16} /></button>
          </div>
          <div className="bg-slate-800/90 backdrop-blur p-1 rounded-lg border border-white/10 flex shadow-lg">
            <button 
              onClick={() => setMapTheme('light')}
              className={`p-2 rounded-md transition-colors ${mapTheme === 'light' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'}`}
              title="Thème Clair"
            ><Sun size={16} /></button>
            <button 
              onClick={() => setMapTheme('dark')}
              className={`p-2 rounded-md transition-colors ${mapTheme === 'dark' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'}`}
              title="Thème Sombre"
            ><Moon size={16} /></button>
          </div>
          <div className="bg-slate-800/90 backdrop-blur p-1 rounded-lg border border-white/10 flex shadow-lg">
            <button 
              onClick={() => setMapType('map')}
              className={`p-2 rounded-md transition-colors ${mapType === 'map' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'}`}
              title="Vue Plan"
            ><MapIcon size={16} /></button>
            <button 
              onClick={() => setMapType('satellite')}
              className={`p-2 rounded-md transition-colors ${mapType === 'satellite' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'}`}
              title="Vue Satellite"
            ><Satellite size={16} /></button>
          </div>
          <div className="bg-slate-800/90 backdrop-blur p-1 rounded-lg border border-white/10 flex shadow-lg">
            <button 
              onClick={() => setShowGrid(!showGrid)}
              className={`p-2 rounded-md transition-colors ${showGrid ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'}`}
              title="Carroyage (Grille X/Y)"
            ><Grid3X3 size={16} /></button>
          </div>
        </div>

        {/* Compass and Qibla */}
        <div className="absolute bottom-8 right-4 z-[1000] flex flex-col items-center gap-4 pointer-events-none">
          {/* Compass */}
          <div className="relative w-16 h-16 bg-white/80 dark:bg-slate-800/80 backdrop-blur rounded-full flex items-center justify-center shadow-lg border border-slate-200 dark:border-slate-700 pointer-events-auto" title="Boussole">
            <div className="absolute top-1 text-[10px] font-bold text-red-500">N</div>
            <div className="absolute bottom-1 text-[10px] font-bold text-slate-700 dark:text-slate-300">S</div>
            <div className="absolute left-1 text-[10px] font-bold text-slate-700 dark:text-slate-300">O</div>
            <div className="absolute right-1 text-[10px] font-bold text-slate-700 dark:text-slate-300">E</div>
            <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[16px] border-b-red-500 absolute top-3"></div>
            <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[16px] border-t-slate-400 absolute bottom-3"></div>
            <div className="w-2 h-2 bg-white rounded-full z-10 shadow"></div>
          </div>
          
          {/* Qibla */}
          <div className="relative w-14 h-14 bg-white/80 dark:bg-slate-800/80 backdrop-blur rounded-full flex items-center justify-center shadow-lg border border-slate-200 dark:border-slate-700 pointer-events-auto" title="Direction de la Mecque (Qibla)">
            <div className="absolute inset-0 flex items-center justify-center transition-transform duration-1000" style={{ transform: `rotate(${qiblaAngle}deg)` }}>
              <div className="w-1 h-6 bg-gradient-to-b from-emerald-500 to-transparent rounded-full absolute top-2"></div>
              <div className="absolute top-0 text-[12px]">🕋</div>
            </div>
            <div className="w-2 h-2 bg-emerald-500 rounded-full z-10"></div>
          </div>
        </div>

        <MapContainer 
          center={[transform.centerLat, transform.centerLng]} 
          zoom={6} 
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url={tileUrl}
          />
          
          <ScaleControl position="bottomleft" imperial={false} />
          
          <DXFGrid transform={transform} showGrid={showGrid} />

          {bounds && <FitBounds bounds={bounds} />}

          {/* Habitations (Polygons) */}
          {habitations.map((hab, idx) => (
            <Polygon 
              key={`hab-${idx}`} 
              positions={hab.latLngs} 
              pathOptions={{ color: '#3b82f6', fillColor: '#3b82f6', fillOpacity: 0.2, weight: 1 }}
            >
              <Popup>
                <div className="font-sans min-w-[180px]">
                  <h4 className="font-bold text-blue-600 mb-1 border-b pb-1">Habitation</h4>
                  <CopyableRow label="ID/Nom" value={hab.label || `#${hab.handle}`} />
                  <CopyableRow label="Surface" value={`${hab.area?.toFixed(2)} m²`} />
                </div>
              </Popup>
            </Polygon>
          ))}

          {/* Equipements (Polygons) */}
          {equipements.map((eq, idx) => (
            <Polygon 
              key={`eq-${idx}`} 
              positions={eq.latLngs} 
              pathOptions={{ color: '#f97316', fillColor: '#f97316', fillOpacity: 0.4, weight: 2 }}
            >
              <Popup>
                <div className="font-sans min-w-[180px]">
                  <h4 className="font-bold text-orange-600 mb-1 border-b pb-1">Équipement</h4>
                  <CopyableRow label="ID/Nom" value={eq.label || `#${eq.handle}`} />
                  <CopyableRow label="Surface" value={`${eq.area?.toFixed(2)} m²`} />
                </div>
              </Popup>
            </Polygon>
          ))}

          {/* Conduites (Polylines) */}
          {conduites.map((cond, idx) => {
            const inputDebit = pipeInputs[cond.handle]?.debit;
            const qLs = inputDebit !== undefined && inputDebit !== '' ? parseFloat(inputDebit) : (cond.dotation || 0);
            
            const statusInfo = getStatusInfo(qLs);
            const isFocused = focusedIndex !== -1 && navigableItems[focusedIndex]?.elementType === 'conduite' && navigableItems[focusedIndex]?.handle === cond.handle;
            const isSelected = selectedElement?.elementType === 'conduite' && selectedElement?.handle === cond.handle;

            const weight = isSelected ? 6 : (isFocused ? 5 : 3);
            const color = isFocused ? '#fbbf24' : (isSelected ? '#3b82f6' : statusInfo.color);

            return (
              <Polyline 
                key={`cond-${idx}`} 
                positions={cond.latLngs} 
                pathOptions={{ color, weight, className: statusInfo.isBlinking ? 'animate-pulse' : '' }}
                eventHandlers={{ click: () => handleElementSelect(cond, 'conduite') }}
              />
            );
          })}

          {/* Noeuds (CircleMarkers) */}
          {nodes.map((node, idx) => {
            const inputDebit = nodeInputs[node.nodeName]?.debit;
            const debit = inputDebit !== undefined && inputDebit !== '' ? parseFloat(inputDebit) : (node.dotation || 0);
            
            const statusInfo = getStatusInfo(debit);
            const isFocused = focusedIndex !== -1 && navigableItems[focusedIndex]?.elementType === 'node' && navigableItems[focusedIndex]?.nodeName === node.nodeName;
            const isSelected = selectedElement?.elementType === 'node' && selectedElement?.nodeName === node.nodeName;

            const weight = isSelected ? 4 : (isFocused ? 3 : 2);
            const color = isFocused ? '#fbbf24' : (isSelected ? '#3b82f6' : statusInfo.color);

            return (
            <CircleMarker 
              key={`node-${idx}`} 
              center={node.latLng}
              radius={isSelected ? 14 : (isFocused ? 12 : 10)}
              pathOptions={{ 
                color: color, 
                fillColor: statusInfo.color, 
                fillOpacity: 0.9, 
                weight: weight,
                className: statusInfo.isBlinking ? 'animate-pulse' : ''
              }}
              eventHandlers={{ click: () => handleElementSelect(node, 'node') }}
            >
              <Tooltip 
                direction="center" 
                permanent 
                className="node-label-tooltip"
              >
                {node.label || node.handle}
              </Tooltip>
            </CircleMarker>
            );
          })}
        </MapContainer>
      </div>

      {/* Selected Element Details Panel */}
      {selectedElement && (
        <div className="bg-slate-800/90 backdrop-blur-xl text-slate-200 border border-white/10 p-4 rounded-xl shadow-[0px_-4px_10px_rgba(0,0,0,0.2)] w-full">
          {selectedElement.elementType === 'conduite' ? (() => {
            const cond = selectedElement;
            const inputDiametre = pipeInputs[cond.handle]?.diametre;
            const inputDebit = pipeInputs[cond.handle]?.debit;
            const inputVitesse = pipeInputs[cond.handle]?.vitesse;
            const inputNumerisation = pipeInputs[cond.handle]?.numerisation;

            const qLs = inputDebit !== undefined && inputDebit !== '' ? parseFloat(inputDebit) : (cond.dotation || 0);
            const qM3s = qLs / 1000;
            
            let diameterMeters = 1.13 * Math.sqrt(qM3s);
            let diameterMm = diameterMeters * 1000;
            
            if (inputDiametre !== undefined && inputDiametre !== '') {
              diameterMm = parseFloat(inputDiametre);
              diameterMeters = diameterMm / 1000;
            }

            const area = Math.PI * Math.pow(diameterMeters / 2, 2);
            const calculatedVitesse = area > 0 ? (qM3s / area) : 0;
            const displayVitesse = inputVitesse !== undefined && inputVitesse !== '' ? parseFloat(inputVitesse) : calculatedVitesse;
            const displayNumerisation = inputNumerisation !== undefined && inputNumerisation !== '' ? inputNumerisation : `(${cond.amont || '?'}-${cond.aval || '?'})`;
            const statusInfo = getStatusInfo(qLs);

            return (
              <div className="font-sans">
                <div className="flex justify-between items-center border-b border-white/10 pb-2 mb-3">
                  <h4 className="font-bold text-lg text-white flex items-center gap-2">
                    <div className={`p-1.5 rounded-full ${statusInfo.isBlinking ? 'animate-pulse' : ''}`} style={{ backgroundColor: statusInfo.color }}>
                      {statusInfo.icon}
                    </div>
                    Conduite #{cond.handle}
                  </h4>
                  <div className="flex items-center gap-4">
                    <span className="font-bold px-3 py-1 rounded-full text-xs" style={{ backgroundColor: `${statusInfo.color}33`, color: statusInfo.color, border: `1px solid ${statusInfo.color}` }}>
                      {statusInfo.text}
                    </span>
                    <CopyButton textToCopy={`Conduite ID: #${cond.handle}\nNumérisation: ${displayNumerisation}\nDiamètre (D): ${diameterMeters.toFixed(3)} m (${diameterMm.toFixed(0)} mm)\nLongueur: ${cond.length?.toFixed(2)} m\nDébit (Q): ${qLs.toFixed(4)} L/s\nVitesse (V): ${displayVitesse.toFixed(3)} m/s\nAmont: ${cond.amont || 'N/A'}\nAval: ${cond.aval || 'N/A'}`} />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                  <CopyableRow label="Numérisation" value={displayNumerisation} />
                  <CopyableRow label="Diamètre (D)" value={`${diameterMeters.toFixed(3)} m (${diameterMm.toFixed(0)} mm)`} />
                  <CopyableRow label="Longueur" value={`${cond.length?.toFixed(2)} m`} />
                  <CopyableRow label="Débit (Q)" value={`${qLs.toFixed(4)} L/s`} />
                  <CopyableRow label="Vitesse (V)" value={`${displayVitesse.toFixed(3)} m/s`} />
                  <CopyableRow label="Amont" value={cond.amont || 'N/A'} />
                  <CopyableRow label="Aval" value={cond.aval || 'N/A'} />
                </div>
                
                <div className="border-t border-white/10 pt-3">
                  <h5 className="text-xs font-bold text-slate-400 uppercase mb-2">Saisie Libre</h5>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">Diamètre (mm)</label>
                      <input 
                        type="text" 
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs focus:outline-none focus:border-blue-500 text-white" 
                        value={pipeInputs[cond.handle]?.diametre || ''}
                        onChange={(e) => setPipeInputs(prev => ({...prev, [cond.handle]: {...prev[cond.handle], diametre: e.target.value}}))}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">Vitesse (m/s)</label>
                      <input 
                        type="text" 
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs focus:outline-none focus:border-blue-500 text-white" 
                        value={pipeInputs[cond.handle]?.vitesse || ''}
                        onChange={(e) => setPipeInputs(prev => ({...prev, [cond.handle]: {...prev[cond.handle], vitesse: e.target.value}}))}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">Numérisation</label>
                      <input 
                        type="text" 
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs focus:outline-none focus:border-blue-500 text-white" 
                        value={pipeInputs[cond.handle]?.numerisation || ''}
                        onChange={(e) => setPipeInputs(prev => ({...prev, [cond.handle]: {...prev[cond.handle], numerisation: e.target.value}}))}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">Débit (L/s)</label>
                      <input 
                        type="text" 
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs focus:outline-none focus:border-blue-500 text-white" 
                        value={pipeInputs[cond.handle]?.debit || ''}
                        onChange={(e) => setPipeInputs(prev => ({...prev, [cond.handle]: {...prev[cond.handle], debit: e.target.value}}))}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })() : (() => {
            const node = selectedElement;
            const maxAltitude = Math.max(0, ...nodes.map(n => n.altitude || 0));
            const chargeHydraulique = maxAltitude + 15;

            const inputAltitude = nodeInputs[node.nodeName]?.altitude;
            const inputPression = nodeInputs[node.nodeName]?.pression;
            const inputNumerisation = nodeInputs[node.nodeName]?.numerisation;
            const inputDebit = nodeInputs[node.nodeName]?.debit;

            const z = inputAltitude !== undefined && inputAltitude !== '' ? parseFloat(inputAltitude) : (node.altitude || 0);
            const debit = inputDebit !== undefined && inputDebit !== '' ? parseFloat(inputDebit) : (node.dotation || 0);
            const displayNumerisation = inputNumerisation !== undefined && inputNumerisation !== '' ? inputNumerisation : `Noeud ${node.nodeName}`;

            const calculatedPressionHead = chargeHydraulique - z;
            const calculatedPressionBar = calculatedPressionHead / 10.197;
            const displayPression = inputPression !== undefined && inputPression !== '' ? parseFloat(inputPression) : calculatedPressionBar;
            const statusInfo = getStatusInfo(debit);

            return (
              <div className="font-sans">
                <div className="flex justify-between items-center border-b border-white/10 pb-2 mb-3">
                  <h4 className="font-bold text-lg text-white flex items-center gap-2">
                    <div className={`p-1.5 rounded-full ${statusInfo.isBlinking ? 'animate-pulse' : ''}`} style={{ backgroundColor: statusInfo.color }}>
                      {statusInfo.icon}
                    </div>
                    Nœud Réseau {node.nodeName}
                  </h4>
                  <div className="flex items-center gap-4">
                    <span className="font-bold px-3 py-1 rounded-full text-xs" style={{ backgroundColor: `${statusInfo.color}33`, color: statusInfo.color, border: `1px solid ${statusInfo.color}` }}>
                      {statusInfo.text}
                    </span>
                    <CopyButton textToCopy={`Nœud Réseau\nID/Hôte: ${node.nodeName}\nNumérisation: ${displayNumerisation}\nCoordonnées (X, Y, Z): ${node.centerX?.toFixed(2)}, ${node.centerY?.toFixed(2)}, ${z.toFixed(2)}\nDébit: ${debit.toFixed(4)} L/s\nPression (Bernoulli): ${displayPression.toFixed(2)} bar`} />
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                  <CopyableRow label="Numérisation" value={displayNumerisation} />
                  <CopyableRow label="Coord (X, Y)" value={`${node.centerX?.toFixed(2)}, ${node.centerY?.toFixed(2)}`} />
                  <CopyableRow label="Altitude (Z)" value={`${z.toFixed(2)} m`} />
                  <CopyableRow label="Débit" value={`${debit.toFixed(4)} L/s`} />
                  <CopyableRow label="Pression" value={`${displayPression.toFixed(2)} bar`} />
                  <CopyableRow label="Charge (mCE)" value={`${calculatedPressionHead.toFixed(2)} mCE`} />
                </div>

                <div className="border-t border-white/10 pt-3">
                  <h5 className="text-xs font-bold text-slate-400 uppercase mb-2">Saisie Libre</h5>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">Altitude (Z)</label>
                      <input 
                        type="text" 
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs focus:outline-none focus:border-blue-500 text-white" 
                        value={nodeInputs[node.nodeName]?.altitude || ''}
                        onChange={(e) => setNodeInputs(prev => ({...prev, [node.nodeName]: {...prev[node.nodeName], altitude: e.target.value}}))}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">Pression (bar)</label>
                      <input 
                        type="text" 
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs focus:outline-none focus:border-blue-500 text-white" 
                        value={nodeInputs[node.nodeName]?.pression || ''}
                        onChange={(e) => setNodeInputs(prev => ({...prev, [node.nodeName]: {...prev[node.nodeName], pression: e.target.value}}))}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">Numérisation</label>
                      <input 
                        type="text" 
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs focus:outline-none focus:border-blue-500 text-white" 
                        value={nodeInputs[node.nodeName]?.numerisation || ''}
                        onChange={(e) => setNodeInputs(prev => ({...prev, [node.nodeName]: {...prev[node.nodeName], numerisation: e.target.value}}))}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block mb-1">Débit (L/s)</label>
                      <input 
                        type="text" 
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs focus:outline-none focus:border-blue-500 text-white" 
                        value={nodeInputs[node.nodeName]?.debit || ''}
                        onChange={(e) => setNodeInputs(prev => ({...prev, [node.nodeName]: {...prev[node.nodeName], debit: e.target.value}}))}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
