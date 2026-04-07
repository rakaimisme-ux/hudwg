import express from 'express';
import multer from 'multer';
import DxfParser from 'dxf-parser';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import cors from 'cors';

const app = express();
console.log('Initializing server...');
app.use(cors({
  origin: true, // Reflect the request origin
  credentials: true
}));
app.use(express.json());

// Request logger
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

// Helper functions for geometry
function calculateArea(vertices: any[]) {
  let area = 0;
  for (let i = 0; i < vertices.length; i++) {
    let j = (i + 1) % vertices.length;
    area += vertices[i].x * vertices[j].y;
    area -= vertices[j].x * vertices[i].y;
  }
  return Math.abs(area) / 2;
}

function calculatePerimeter(vertices: any[], closed: boolean) {
  let perimeter = 0;
  for (let i = 0; i < vertices.length - 1; i++) {
    perimeter += Math.sqrt(
      Math.pow(vertices[i + 1].x - vertices[i].x, 2) +
      Math.pow(vertices[i + 1].y - vertices[i].y, 2)
    );
  }
  if (closed && vertices.length > 2) {
    const last = vertices[vertices.length - 1];
    const first = vertices[0];
    perimeter += Math.sqrt(
      Math.pow(last.x - first.x, 2) + Math.pow(last.y - first.y, 2)
    );
  }
  return perimeter;
}

function isPointInPolygon(point: { x: number; y: number }, polygon: any[]) {
  const x = point.x, y = point.y;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y;
    const xj = polygon[j].x, yj = polygon[j].y;
    const intersect = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointToSegmentDistance(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) {
  const l2 = Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2);
  if (l2 === 0) return Math.sqrt(Math.pow(p.x - a.x, 2) + Math.pow(p.y - a.y, 2));
  let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.sqrt(Math.pow(p.x - (a.x + t * (b.x - a.x)), 2) + Math.pow(p.y - (a.y + t * (b.y - a.y)), 2));
}

function pointToPolygonDistance(p: { x: number; y: number }, polygon: any[]) {
  let minD = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const j = (i + 1) % polygon.length;
    const d = pointToSegmentDistance(p, polygon[i], polygon[j]);
    if (d < minD) minD = d;
  }
  return minD;
}

function rotatePoint(x: number, y: number, angle: number) {
  const rad = (Math.PI / 180) * angle;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: x * cos - y * sin,
    y: x * sin + y * cos
  };
}

function getStandardLayerName(rawLayerName: string) {
  if (!rawLayerName) return '0';
  const normalized = rawLayerName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
  
  if (normalized.includes('CONDUIT') || normalized.includes('RESEAU') || normalized.includes('AEP') || normalized.includes('TUYAU') || normalized.includes('PIPE')) return 'CONDUITE';
  if (normalized.includes('NOEUD') || normalized.includes('NODE') || normalized.includes('POINT')) return 'NOEUD';
  if (normalized.includes('HABITATION') || normalized.includes('LOT_HAB') || normalized === 'HAB') return 'LOT_HABITATION';
  if (normalized.includes('EQUIPEMENT') || normalized.includes('LOT_EQ') || normalized === 'EQ') return 'LOT_EQUIPEMENT';
  if (normalized.includes('MNT')) return 'MNT';
  if (normalized.includes('TOPOALT')) return 'TOPOALT';
  if (normalized.includes('TERRAIN')) return 'TERRAIN';
  
  return rawLayerName.trim();
}

async function startServer() {
  console.log('Starting server function...');
  const isProd = process.env.NODE_ENV === 'production';
  const port = 3000;

  // 1. Health check (very simple, no dependencies)
  app.get('/api/health', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.json({ status: 'ok', message: 'CAD Analyzer API is running', timestamp: new Date().toISOString() });
  });

  // 1.5. Visit Counter
  const VISITS_FILE = path.join(process.cwd(), 'visits.json');
  
  const getVisits = () => {
    try {
      if (fs.existsSync(VISITS_FILE)) {
        const data = fs.readFileSync(VISITS_FILE, 'utf8');
        return JSON.parse(data).count || 0;
      }
    } catch (e) {
      console.error('Error reading visits file:', e);
    }
    return 0;
  };

  const incrementVisits = () => {
    const count = getVisits() + 1;
    try {
      fs.writeFileSync(VISITS_FILE, JSON.stringify({ count }));
    } catch (e) {
      console.error('Error writing visits file:', e);
    }
    return count;
  };

  app.get('/api/visits', (req, res) => {
    res.json({ count: getVisits() });
  });

  app.post('/api/visits/increment', (req, res) => {
    res.json({ count: incrementVisits() });
  });

  // 2. Main Analysis Route
  app.post(['/api/analyze', '/api/analyze/'], upload.single('file'), (req: any, res: any) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    console.log(`[${new Date().toISOString()}] Analysis request: ${req.file?.originalname} (${req.file?.size} bytes)`);
    
    if (!req.file) {
      console.error('No file uploaded in request');
      return res.status(400).json({ error: 'Aucun fichier n\'a été téléchargé.' });
    }

    try {
      // @ts-ignore
      const DxfParserClass = DxfParser.default || DxfParser;
      const parser = new DxfParserClass();
      const dxfContent = req.file.buffer.toString('utf-8');
      const dxf = parser.parseSync(dxfContent);

      if (!dxf) throw new Error('Failed to parse DXF');

      const entities = dxf.entities || [];
      const layers: Record<string, any[]> = {};
      const textSources: { text: string; x: number; y: number; layer?: string }[] = [];

      // Helper to clean AutoCAD formatting from text
      const cleanText = (text: any) => {
        if (text === null || text === undefined) return '';
        const str = String(text);
        return str
          .replace(/\\P/g, ' ')
          .replace(/\{[^;]+;/g, '')
          .replace(/\}/g, '')
          .replace(/\\f[^;]+;/g, '')
          .replace(/\\S[^;]+;/g, '')
          .trim();
      };

      entities.forEach((e: any) => {
        if (!e) return;
        
        // Handle TEXT, MTEXT and ATTDEF
        if (e.type === 'TEXT' || e.type === 'MTEXT' || e.type === 'ATTDEF') {
          const pos = e.position || e.insertionPoint || e.startPoint || e.textMidPoint || { x: 0, y: 0 };
          const rawText = e.text || e.value || e.defaultValue || '';
          const cleaned = cleanText(rawText);
          if (cleaned) {
            textSources.push({ text: cleaned, x: Number(pos.x) || 0, y: Number(pos.y) || 0, layer: e.layer });
          }
        } 
        else if (e.type === 'DIMENSION') {
          const pos = e.textMidPoint || e.insertionPoint || e.position || e.startPoint || { x: 0, y: 0 };
          const rawText = e.text || '';
          const cleaned = cleanText(rawText);
          if (cleaned && cleaned !== '<>') {
            textSources.push({ text: cleaned, x: Number(pos.x) || 0, y: Number(pos.y) || 0, layer: e.layer });
          }
        }
        else if (e.type === 'LEADER' || e.type === 'MULTILEADER') {
          const pos = e.position || e.insertionPoint || e.startPoint || (e.vertices && e.vertices[0]) || { x: 0, y: 0 };
          const rawText = e.text || e.value || '';
          const cleaned = cleanText(rawText);
          if (cleaned) {
            textSources.push({ text: cleaned, x: Number(pos.x) || 0, y: Number(pos.y) || 0, layer: e.layer });
          }
        }
        else if (e.type === 'INSERT') {
          const insPos = e.insertionPoint || { x: 0, y: 0 };
          const rotation = e.rotation || 0;
          const scale = e.scale || { x: 1, y: 1, z: 1 };
          const block = dxf.blocks ? dxf.blocks[e.name] : null;
          const origin = (block as any)?.origin || { x: 0, y: 0 };

          if (Array.isArray(e.attributes)) {
            e.attributes.forEach((attr: any) => {
              const aPos = attr.insertionPoint || attr.position || insPos;
              const rawText = attr.value || attr.text || '';
              const cleaned = cleanText(rawText);
              if (cleaned) {
                textSources.push({ text: cleaned, x: Number(aPos.x) || 0, y: Number(aPos.y) || 0, layer: attr.layer || e.layer });
              }
            });
          }
          if (block && Array.isArray(block.entities)) {
            block.entities.forEach((be: any) => {
              if (be.type === 'TEXT' || be.type === 'MTEXT' || be.type === 'ATTDEF') {
                const bPos = be.position || be.insertionPoint || be.startPoint || be.textMidPoint || { x: 0, y: 0 };
                const rawText = be.text || be.value || be.defaultValue || '';
                const cleaned = cleanText(rawText);
                if (cleaned) {
                  // Apply block transformation with origin offset
                  let tx = (Number(bPos.x) - Number(origin.x)) * (scale.x || 1);
                  let ty = (Number(bPos.y) - Number(origin.y)) * (scale.y || 1);
                  
                  if (rotation !== 0) {
                    const rotated = rotatePoint(tx, ty, rotation);
                    tx = rotated.x;
                    ty = rotated.y;
                  }

                  textSources.push({ 
                    text: cleaned, 
                    x: Number(insPos.x) + tx, 
                    y: Number(insPos.y) + ty, 
                    layer: be.layer || e.layer 
                  });
                }
              }
            });
          }
        }
      });

      const mntPoints: { x: number, y: number, z: number, originalLayer: string }[] = [];
      
      // Keywords for topography layers
      const topoKeywords = ['TOPO', 'MNT', 'TERRAIN', 'ALTITUDE', 'ALT', 'Z', 'PROJET', 'EXISTANT', 'POINTS', 'COTE', 'NIVEAU'];

      // Extract MNT data from entities and text (Universal Z Detection - Like AutoCAD "ID" command)
      entities.forEach((e: any) => {
        const layer = (e.layer || '0').trim().toUpperCase();
        const isTopoLayer = topoKeywords.some(kw => layer.includes(kw));

        // AutoCAD "ID" logic: If an entity has a non-zero Z coordinate, it's a source of altitude
        // This applies to POINTS, TEXT, MTEXT, and INSERTS (Blocks)
        let zValue: number | undefined;
        let x: number | undefined;
        let y: number | undefined;

        if (e.position && typeof e.position.z === 'number') {
          zValue = e.position.z;
          x = e.position.x;
          y = e.position.y;
        } else if (e.insertionPoint && typeof e.insertionPoint.z === 'number') {
          zValue = e.insertionPoint.z;
          x = e.insertionPoint.x;
          y = e.insertionPoint.y;
        }

        // If we found a non-zero Z, we add it as a topo point (Universal detection)
        if (zValue !== undefined && zValue !== 0 && x !== undefined && y !== undefined) {
          mntPoints.push({ x, y, z: zValue, originalLayer: e.layer || '0' });
        }
        // Special case: Extract vertices from lines/polylines in MNT layers
        else if (layer.includes('MNT')) {
          if (e.type === 'LINE') {
            if (e.vertices) {
              e.vertices.forEach((v: any) => {
                if (typeof v.z === 'number' && v.z !== 0) {
                  mntPoints.push({ x: v.x, y: v.y, z: v.z, originalLayer: e.layer || '0' });
                }
              });
            } else if (e.start && e.end) {
              if (typeof e.start.z === 'number' && e.start.z !== 0) mntPoints.push({ x: e.start.x, y: e.start.y, z: e.start.z, originalLayer: e.layer || '0' });
              if (typeof e.end.z === 'number' && e.end.z !== 0) mntPoints.push({ x: e.end.x, y: e.end.y, z: e.end.z, originalLayer: e.layer || '0' });
            }
          } else if (e.type === 'LWPOLYLINE' || e.type === 'POLYLINE') {
            const elevation = e.elevation || 0;
            if (e.vertices) {
              e.vertices.forEach((v: any) => {
                const z = (typeof v.z === 'number' && v.z !== 0) ? v.z : elevation;
                if (z !== 0) {
                  mntPoints.push({ x: v.x, y: v.y, z: z, originalLayer: e.layer || '0' });
                }
              });
            }
          }
        }
        // Special case: If it's a topo layer, we also try to parse the text content even if Z is 0
        else if (isTopoLayer && (e.type === 'TEXT' || e.type === 'MTEXT') && e.text) {
          const val = parseFloat(cleanText(e.text).replace(',', '.'));
          const pos = e.position || e.insertionPoint || e.startPoint || e.textMidPoint;
          if (!isNaN(val) && val !== 0 && pos) {
            mntPoints.push({ x: pos.x, y: pos.y, z: val, originalLayer: e.layer || '0' });
          }
        }
      });
      
      textSources.forEach(t => {
        const layer = (t.layer || '0').trim().toUpperCase();
        const isTopoLayer = topoKeywords.some(kw => layer.includes(kw));

        if (isTopoLayer) {
          const val = parseFloat(t.text.replace(',', '.'));
          // Only accept if it looks like a valid altitude (usually > -100 and < 9000)
          if (!isNaN(val) && val !== 0) {
            mntPoints.push({ x: t.x, y: t.y, z: val, originalLayer: t.layer || '0' });
          }
        }
      });

      console.log(`MNT Detection: Found ${mntPoints.length} points in layers: ${Array.from(new Set(mntPoints.map(m => m.originalLayer))).join(', ')}`);

      const shapes = entities.filter(e => 
        e.type === 'LWPOLYLINE' || 
        e.type === 'POLYLINE' || 
        e.type === 'LINE' ||
        e.type === 'CIRCLE' || 
        e.type === 'POINT'
      );
      
      // Pre-calculate shape data for faster association
      const shapeData = shapes.map(entity => {
        const ent = entity as any;
        let vertices = ent.vertices || [];
        if (ent.type === 'LINE' && vertices.length === 0 && ent.start && ent.end) {
          vertices = [ent.start, ent.end];
        }
        let centerX = 0;
        let centerY = 0;
        let isClosed = false;
        let minX = 0, maxX = 0, minY = 0, maxY = 0;

        if (ent.type === 'CIRCLE') {
          centerX = ent.center.x;
          centerY = ent.center.y;
          const r = ent.radius || 10;
          minX = centerX - r;
          maxX = centerX + r;
          minY = centerY - r;
          maxY = centerY + r;
          // For circle, we can use center as a single vertex for point-in-polygon if needed, 
          // but mostly we'll use proximity.
          vertices = [{ x: centerX, y: centerY }];
          isClosed = true;
        } else if (ent.type === 'POINT') {
          centerX = ent.position.x;
          centerY = ent.position.y;
          minX = centerX - 50;
          maxX = centerX + 50;
          minY = centerY - 50;
          maxY = centerY + 50;
          vertices = [{ x: centerX, y: centerY }];
          isClosed = false;
        } else {
          if (vertices.length < 2) return null;
          minX = Math.min(...vertices.map((v: any) => v.x));
          maxX = Math.max(...vertices.map((v: any) => v.x));
          minY = Math.min(...vertices.map((v: any) => v.y));
          maxY = Math.max(...vertices.map((v: any) => v.y));
          centerX = (minX + maxX) / 2;
          centerY = (minY + maxY) / 2;

          const first = vertices[0];
          const last = vertices[vertices.length - 1];
          const dist = Math.sqrt(Math.pow(last.x - first.x, 2) + Math.pow(last.y - first.y, 2));
          const visuallyClosed = dist < 5.0;
          isClosed = !!ent.shape || ent.closed || visuallyClosed;
        }

        return {
          entity: ent,
          vertices,
          isClosed,
          centerX,
          centerY,
          minX,
          maxX,
          minY,
          maxY,
          layerName: (entity.layer || '0').trim().toUpperCase(),
          bestLabel: '',
          bestScore: -Infinity
        };
      }).filter(p => p !== null) as any[];

      // Spatial Grid for Shape Association
      const SHAPE_GRID_SIZE = 500;
      const shapeGrid = new Map<string, any[]>();
      const largeShapes: any[] = [];
      
      shapeData.forEach(p => {
        const upperLayer = p.layerName.toUpperCase();
        if (upperLayer.includes('MNT') || upperLayer.includes('TOPOALT') || upperLayer.includes('TERRAIN')) {
          return; // Skip MNT shapes
        }
        
        const margin = 100;
        const minCol = Math.floor((p.minX - margin) / SHAPE_GRID_SIZE);
        const maxCol = Math.floor((p.maxX + margin) / SHAPE_GRID_SIZE);
        const minRow = Math.floor((p.minY - margin) / SHAPE_GRID_SIZE);
        const maxRow = Math.floor((p.maxY + margin) / SHAPE_GRID_SIZE);

        const cellCount = (maxCol - minCol + 1) * (maxRow - minRow + 1);
        if (cellCount > 1000) {
          largeShapes.push(p);
          return;
        }

        for (let c = minCol; c <= maxCol; c++) {
          for (let r = minRow; r <= maxRow; r++) {
            const key = `${c},${r}`;
            if (!shapeGrid.has(key)) shapeGrid.set(key, []);
            shapeGrid.get(key)!.push(p);
          }
        }
      });

      // Association logic: For each text, find which shape it belongs to
      textSources.forEach(t => {
        const col = Math.floor(t.x / SHAPE_GRID_SIZE);
        const row = Math.floor(t.y / SHAPE_GRID_SIZE);
        const key = `${col},${row}`;
        const gridCandidates = shapeGrid.get(key) || [];
        const candidates = [...gridCandidates, ...largeShapes];
        
        if (candidates.length === 0) return;

        const processedShapes = new Set();

        candidates.forEach(p => {
          if (processedShapes.has(p)) return;
          processedShapes.add(p);

          // Bounding box check (with margin for distance checks)
          // For NOEUD/POINT, margin is 50. For others, margin is 100.
          const margin = 100;
          if (t.x < p.minX - margin || t.x > p.maxX + margin || t.y < p.minY - margin || t.y > p.maxY + margin) {
            return;
          }

          let score = 0;
          
          if (p.entity.type === 'CIRCLE') {
            const dist = Math.sqrt(Math.pow(t.x - p.centerX, 2) + Math.pow(t.y - p.centerY, 2));
            const radius = p.entity.radius || 10; // Default radius if not found
            
            // Strict check for NOEUD layer: must be inside the circle
            if (p.layerName.includes('NOEUD')) {
              if (dist <= radius * 1.2) { // Allow a small margin (20%) for text alignment
                score += 100000 - (dist * 1000);
              }
            } else {
              if (dist < 50) {
                score += 50000 - (dist * 500);
              }
            }
          } else if (p.entity.type === 'POINT') {
            const dist = Math.sqrt(Math.pow(t.x - p.centerX, 2) + Math.pow(t.y - p.centerY, 2));
            if (dist < 50) {
              score += 50000 - (dist * 500);
            }
          } else {
            const isInside = isPointInPolygon({ x: t.x, y: t.y }, p.vertices);
            if (isInside) {
              score += 50000;
            } else {
              const distToBoundary = pointToPolygonDistance({ x: t.x, y: t.y }, p.vertices);
              if (distToBoundary < 20) {
                score += 30000 - (distToBoundary * 1000);
              } else if (distToBoundary < 100) {
                score += 10000 - (distToBoundary * 100);
              }
            }
          }

          if (score > 0) {
            if (t.layer?.trim().toUpperCase() === p.layerName) score += 5000;
            const isNum = /^\d+$/.test(t.text) || /^[A-Z]?\d+[a-z]?$/.test(t.text);
            if (isNum) {
              score += 2000;
              score += (t.text.length * 200);
            }
            const dCentroid = Math.sqrt(Math.pow(t.x - p.centerX, 2) + Math.pow(t.y - p.centerY, 2));
            score -= dCentroid * 2;

            if (score > p.bestScore) {
              p.bestScore = score;
              p.bestLabel = t.text;
            }
          }
        });
      });

      // Spatial Grid for MNT Points
      const MNT_GRID_SIZE = 1000;
      const mntGrid = new Map<string, any[]>();
      
      mntPoints.forEach(p => {
        const key = `${Math.floor(p.x / MNT_GRID_SIZE)},${Math.floor(p.y / MNT_GRID_SIZE)}`;
        if (!mntGrid.has(key)) mntGrid.set(key, []);
        mntGrid.get(key)!.push(p);
      });

      // Optimized Interpolation function
      const interpolateAltitude = (x: number, y: number) => {
        if (mntPoints.length === 0) return 0;
        
        const col = Math.floor(x / MNT_GRID_SIZE);
        const row = Math.floor(y / MNT_GRID_SIZE);
        
        let candidates: any[] = [];
        // Check 3x3 grid around the point
        for (let dc = -1; dc <= 1; dc++) {
          for (let dr = -1; dr <= 1; dr++) {
            const key = `${col + dc},${row + dr}`;
            const cellPoints = mntGrid.get(key);
            if (cellPoints) {
              candidates = candidates.concat(cellPoints);
            }
          }
        }
        
        // Fallback to all points if local grid is empty
        if (candidates.length === 0) {
          candidates = mntPoints;
        }
        
        let nearest: {d: number, z: number}[] = [];
        let closestDistSq = Infinity;
        let closestZ = 0;
        
        for (let i = 0; i < candidates.length; i++) {
          const p = candidates[i];
          const dSq = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
          
          if (dSq < closestDistSq) {
            closestDistSq = dSq;
            closestZ = p.z;
          }
          
          if (dSq < 0.0025) return p.z; // d < 0.05
          
          if (dSq < 25000000) { // d < 5000
            const d = Math.sqrt(dSq);
            if (nearest.length < 5) {
              nearest.push({d, z: p.z});
              nearest.sort((a, b) => a.d - b.d);
            } else if (d < nearest[4].d) {
              nearest[4] = {d, z: p.z};
              nearest.sort((a, b) => a.d - b.d);
            }
          }
        }
        
        if (nearest.length === 0) {
          // Fallback to nearest if within 10000 units
          return closestDistSq < 100000000 ? closestZ : 0;
        }
        
        // Inverse Distance Weighting (IDW)
        let totalWeight = 0;
        let weightedSum = 0;
        
        for (let i = 0; i < nearest.length; i++) {
          const n = nearest[i];
          const weight = 1 / (n.d * n.d); // Power 2 for better local influence
          totalWeight += weight;
          weightedSum += n.z * weight;
        }
        
        return weightedSum / totalWeight;
      };

      // Group by layer for final output
      shapeData.forEach(p => {
        const finalLayerName = getStandardLayerName(p.layerName);
        
        if (!layers[finalLayerName]) layers[finalLayerName] = [];
        
        const area = p.isClosed && p.entity.type !== 'CIRCLE' && p.entity.type !== 'POINT' ? calculateArea(p.vertices) : 0;
        const perimeter = p.entity.type === 'CIRCLE' ? (2 * Math.PI * (p.entity.radius || 0)) : calculatePerimeter(p.vertices, p.isClosed);

        let altitude = 0;
        // Altitude interpolation for NOEUD
        if (finalLayerName === 'NOEUD' && mntPoints.length > 0) {
          altitude = interpolateAltitude(p.centerX, p.centerY);
        } else if (finalLayerName === 'MNT') {
           // For MNT, the altitude is usually the Z coordinate of the entity itself
           if (p.entity.type === 'POINT' && p.entity.position) {
             altitude = p.entity.position.z || 0;
           } else if (p.entity.elevation) {
             altitude = p.entity.elevation;
           } else if (p.vertices && p.vertices.length > 0) {
             altitude = p.vertices[0].z || 0;
           }
        }

        // Filtrage du Tableau Habitation : éliminer les lignes dont la surface est nulle
        if (finalLayerName === 'LOT_HABITATION' && area === 0) {
          return; // Skip this entity
        }

        layers[finalLayerName].push({
          type: p.entity.type,
          area,
          perimeter,
          length: perimeter,
          isClosed: p.isClosed,
          label: p.bestLabel,
          handle: p.entity.handle,
          vertices: p.vertices.map((v: any) => ({ x: v.x, y: v.y })),
          centerX: p.centerX,
          centerY: p.centerY,
          altitude
        });
      });

      // Deduplicate NOEUD and MNT layers based on proximity (X, Y)
      ['NOEUD', 'MNT'].forEach(layerName => {
        if (layers[layerName]) {
          let uniqueNodes: any[] = [];
          const tolerance = 0.001; // 1mm tolerance for deduplication
          
          // Special filter for NOEUD layer: only include those with labels (text inside circle)
          const sourceNodes = layerName === 'NOEUD' 
            ? layers[layerName].filter((n: any) => n.label && n.label.trim() !== '')
            : layers[layerName];

          sourceNodes.forEach((node: any) => {
            const isDuplicate = uniqueNodes.some(un => 
              Math.abs(un.centerX - node.centerX) < tolerance && 
              Math.abs(un.centerY - node.centerY) < tolerance
            );
            if (!isDuplicate) {
              uniqueNodes.push(node);
            }
          });
          layers[layerName] = uniqueNodes;
        }
      });

      // Ensure all layers from entities and text sources are represented in the output summary
      entities.forEach(e => {
        const finalLayerName = getStandardLayerName(e.layer || '0');
        if (!layers[finalLayerName]) layers[finalLayerName] = [];
      });

      textSources.forEach(t => {
        const finalLayerName = getStandardLayerName(t.layer || '0');
        if (!layers[finalLayerName]) layers[finalLayerName] = [];
      });

      // Post-process CONDUITE to find amont/aval nodes
      if (layers['CONDUITE'] && layers['NOEUD']) {
        const NOEUD_GRID_SIZE = 500;
        const noeudGrid = new Map<string, any[]>();
        
        layers['NOEUD'].forEach(node => {
          const key = `${Math.floor(node.centerX / NOEUD_GRID_SIZE)},${Math.floor(node.centerY / NOEUD_GRID_SIZE)}`;
          if (!noeudGrid.has(key)) noeudGrid.set(key, []);
          noeudGrid.get(key)!.push(node);
        });

        layers['CONDUITE'].forEach(pipe => {
          if (pipe.vertices && pipe.vertices.length >= 2) {
            const start = pipe.vertices[0];
            const end = pipe.vertices[pipe.vertices.length - 1];
            
            let bestAmont = { label: '?', dist: Infinity };
            let bestAval = { label: '?', dist: Infinity };
            
            const minX = Math.min(start.x, end.x) - 50;
            const maxX = Math.max(start.x, end.x) + 50;
            const minY = Math.min(start.y, end.y) - 50;
            const maxY = Math.max(start.y, end.y) + 50;

            const minCol = Math.floor(minX / NOEUD_GRID_SIZE);
            const maxCol = Math.floor(maxX / NOEUD_GRID_SIZE);
            const minRow = Math.floor(minY / NOEUD_GRID_SIZE);
            const maxRow = Math.floor(maxY / NOEUD_GRID_SIZE);

            for (let c = minCol; c <= maxCol; c++) {
              for (let r = minRow; r <= maxRow; r++) {
                const key = `${c},${r}`;
                const cellNodes = noeudGrid.get(key);
                if (cellNodes) {
                  cellNodes.forEach(node => {
                    // Quick bounding box check to skip distant nodes
                    if (node.centerX < minX || node.centerX > maxX || node.centerY < minY || node.centerY > maxY) {
                      return;
                    }

                    const dStart = Math.sqrt(Math.pow(node.centerX - start.x, 2) + Math.pow(node.centerY - start.y, 2));
                    const dEnd = Math.sqrt(Math.pow(node.centerX - end.x, 2) + Math.pow(node.centerY - end.y, 2));
                    
                    if (dStart < bestAmont.dist) {
                      bestAmont = { label: node.label || `#${node.handle}`, dist: dStart };
                    }
                    if (dEnd < bestAval.dist) {
                      bestAval = { label: node.label || `#${node.handle}`, dist: dEnd };
                    }
                  });
                }
              }
            }
            
            // Only assign if reasonably close
            if (bestAmont.dist < 50) (pipe as any).amont = bestAmont.label;
            if (bestAval.dist < 50) (pipe as any).aval = bestAval.label;
          }
        });
      }

      res.json({
        filename: req.file.originalname,
        layers,
        textCount: textSources.length,
        allTexts: textSources.map(t => ({ text: t.text, layer: t.layer, x: t.x, y: t.y })),
        mntPoints, // Expose raw MNT points
        summary: Object.keys(layers).map(layer => ({
          name: layer,
          count: layers[layer].length,
          totalArea: layers[layer].reduce((acc: any, curr: any) => acc + (curr.area || 0), 0),
          totalLength: layers[layer].reduce((acc: any, curr: any) => acc + (curr.length || 0), 0),
          altitudes: mntPoints.filter(m => m.originalLayer === layer).map(m => m.z)
        }))
      });
    } catch (error: any) {
      console.error('DXF Analysis Error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // 3. Global API 404 handler - MUST be before Vite/Static middleware
  app.all('/api/*', (req, res) => {
    console.warn(`API Route not found: ${req.method} ${req.url}`);
    res.status(404).json({ 
      error: `Route API non trouvée: ${req.method} ${req.url}`,
      path: req.url,
      method: req.method
    });
  });

  // 4. Error handler for API - MUST be before Vite/Static middleware
  app.use((err: any, req: any, res: any, next: any) => {
    if (req.path.startsWith('/api/')) {
      console.error('API Error:', err);
      return res.status(500).json({ error: err.message || 'Erreur serveur interne' });
    }
    next(err);
  });

  if (!isProd) {
    console.log('Initializing Vite middleware...');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    console.log('Vite middleware initialized.');
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running at http://localhost:${port}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
