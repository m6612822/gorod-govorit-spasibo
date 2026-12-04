"use client";

import { MapPin, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import boundaries from "../lib/kazan-boundaries.json";
import type { Task } from "../lib/platform";

const initialZoom = 12;
const maxZoom = 17;
const start = project(55.802, 49.135, 0);
// A viewport envelope around Kazan and its nearby suburbs.
const northWest = project(56.00, 48.80, 0);
const southEast = project(55.58, 49.48, 0);

type Point = { x: number; y: number };
type Viewport = { left: number; top: number; zoom: number };
type TileLevel = { current: number; previous?: number };
type Gesture = { kind: "pan"; origin: Point; view: Viewport }
  | { kind: "pinch"; anchor: Point; distance: number; zoom: number };

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
function project(lat: number, lon: number, zoom: number) {
  const scale = 256 * 2 ** zoom;
  const radians = lat * Math.PI / 180;
  return [(lon + 180) * scale / 360, (1 - Math.asinh(Math.tan(radians)) / Math.PI) * scale / 2];
}

function districtShape(name: string) {
  const district = boundaries.districts[name as keyof typeof boundaries.districts];
  if (!district) return;
  const rings = district.rings.map((ring) => ring.map(([lon, lat]) => project(lat, lon, 0)));
  const points = rings.flat();
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  return { rings, center: [(minX + maxX) / 2, (minY + maxY) / 2], width: maxX - minX, height: maxY - minY };
}

function touchPair(first: Point, second: Point) {
  return {
    midpoint: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    distance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
  };
}

export default function MapView({ tasks, district, onOpen }: { tasks: Task[]; district: string; onOpen: (task: Task) => void }) {
  const area = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | undefined>(undefined);
  const gestureView = useRef<Viewport | undefined>(undefined);
  const suppressClick = useRef(false);
  const [dimensions, setDimensions] = useState({ width: 800, height: 480 });
  const [shape] = useState(() => districtShape(district));
  const [requestedZoom, setZoom] = useState<number>();
  const [center, setCenter] = useState(() => shape?.center ?? start);

  useEffect(() => {
    const element = area.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setDimensions({
      width: entry.contentRect.width, height: entry.contentRect.height,
    }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const { width, height } = dimensions;
  const minZoom = Math.min(maxZoom, Math.max(10, Math.ceil(Math.log2(Math.max(
    width / (southEast[0] - northWest[0]),
    height / (southEast[1] - northWest[1]),
  )))));
  const fitZoom = shape ? Math.floor(Math.log2(Math.min(
    Math.max(100, width - 58) / shape.width,
    Math.max(100, height - 108) / shape.height,
  ))) : initialZoom;
  const zoom = clamp(requestedZoom ?? fitZoom, minZoom, maxZoom);
  const scale = 2 ** zoom;
  const maxLeft = southEast[0] * scale - width;
  const maxTop = southEast[1] * scale - height;
  const left = clamp(center[0] * scale - width / 2, northWest[0] * scale, maxLeft);
  const top = clamp(center[1] * scale - height / 2, northWest[1] * scale, maxTop);
  const outline = shape?.rings.map((ring) => ring.map(([x, y], i) =>
    (i === 0 ? "M" : "L") + (x * scale - left).toFixed(1) + "," + (y * scale - top).toFixed(1),
  ).join("") + "Z").join("");
  const tileZoom = Math.floor(zoom);
  const [tileLevel, setTileLevel] = useState<TileLevel>({ current: tileZoom });
  if (tileLevel.current !== tileZoom) {
    // Keep the tiles we already have until the new level covers the viewport.
    setTileLevel({ current: tileZoom, previous: tileLevel.current });
  }
  const levels = tileLevel.previous === undefined ? [tileZoom] : [tileLevel.previous, tileZoom];
  const tiles = levels.flatMap((level) => {
    const size = 256 * 2 ** (zoom - level);
    const visible = [];
    for (let x = Math.max(0, Math.floor(left / size)); x < Math.min(2 ** level, Math.ceil((left + width) / size)); x++) {
      for (let y = Math.max(0, Math.floor(top / size)); y < Math.min(2 ** level, Math.ceil((top + height) / size)); y++) {
        visible.push({ level, x, y, size });
      }
    }
    return visible;
  });
  function changeZoom(next: number) {
    setCenter([(left + width / 2) / scale, (top + height / 2) / scale]);
    setZoom(next);
  }

  function point(event: PointerEvent<HTMLDivElement>): Point {
    const frame = event.currentTarget;
    const rect = frame.getBoundingClientRect();
    return { x: event.clientX - rect.left - frame.clientLeft, y: event.clientY - rect.top - frame.clientTop };
  }

  function beginGesture(view: Viewport) {
    const [first, second] = pointers.current.values();
    if (!first) {
      gesture.current = undefined;
      return;
    }
    if (!second) {
      gesture.current = { kind: "pan", origin: first, view };
      return;
    }
    const { midpoint, distance } = touchPair(first, second);
    const factor = 2 ** view.zoom;
    gesture.current = {
      kind: "pinch", distance, zoom: view.zoom,
      anchor: { x: (view.left + midpoint.x) / factor, y: (view.top + midpoint.y) / factor },
    };
    suppressClick.current = true;
  }

  function moveMap(nextLeft: number, nextTop: number, nextZoom: number) {
    const factor = 2 ** nextZoom;
    const x = clamp(nextLeft, northWest[0] * factor, southEast[0] * factor - width);
    const y = clamp(nextTop, northWest[1] * factor, southEast[1] * factor - height);
    gestureView.current = { left: x, top: y, zoom: nextZoom };
    setCenter([(x + width / 2) / factor, (y + height / 2) / factor]);
  }

  function endPointer(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(event.pointerId)) return;
    beginGesture(gestureView.current ?? { left, top, zoom });
  }

  return (
    <div className="map-frame" ref={area}
      onPointerDown={(event) => {
        if (event.button !== 0 || pointers.current.size >= 2) return;
        const control = event.target instanceof Element && event.target.closest("button,a");
        if (!pointers.current.size) {
          suppressClick.current = false;
          gestureView.current = undefined;
        }
        if (control && event.pointerType !== "touch") return;
        if (!control) event.currentTarget.setPointerCapture(event.pointerId);
        pointers.current.set(event.pointerId, point(event));
        beginGesture(gestureView.current ?? { left, top, zoom });
      }}
      onPointerMove={(event) => {
        const active = gesture.current;
        if (!active || !pointers.current.has(event.pointerId)) return;
        const position = point(event);
        pointers.current.set(event.pointerId, position);
        if (active.kind === "pan") {
          const dx = position.x - active.origin.x;
          const dy = position.y - active.origin.y;
          if (!suppressClick.current && Math.hypot(dx, dy) < 4) return;
          suppressClick.current = true;
          moveMap(active.view.left - dx, active.view.top - dy, active.view.zoom);
          return;
        }
        const [first, second] = pointers.current.values();
        const { midpoint, distance } = touchPair(first, second);
        const nextZoom = clamp(active.zoom + Math.log2(distance / active.distance), minZoom, maxZoom);
        const factor = 2 ** nextZoom;
        moveMap(active.anchor.x * factor - midpoint.x, active.anchor.y * factor - midpoint.y, nextZoom);
        setZoom(nextZoom);
      }}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onLostPointerCapture={endPointer}
      onClickCapture={(event) => {
        if (suppressClick.current && event.detail > 0) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      aria-label="Интерактивная карта заданий Казани">
      {tiles.map(({ level, x, y, size }) => (
        <img key={level + ":" + x + ":" + y} draggable={false} alt="" className="map-tile" data-tile-level={level}
          src={"https://tile.openstreetmap.org/" + level + "/" + x + "/" + y + ".png"}
          referrerPolicy="strict-origin-when-cross-origin"
          style={{ left: x * size - left, top: y * size - top, width: size, height: size }}
          onLoad={level === tileZoom && tileLevel.previous !== undefined ? () => {
            const current = area.current?.querySelectorAll<HTMLImageElement>(`[data-tile-level="${level}"]`);
            if (current?.length && Array.from(current).every((image) => image.complete && image.naturalWidth)) {
              setTileLevel((value) => value.current === level ? { current: level } : value);
            }
          } : undefined} />
      ))}
      {outline && <svg className="map-district-overlay" width={width} height={height} aria-hidden="true">
        <path className="map-district-shade" fillRule="evenodd" d={`M0,0H${width}V${height}H0Z${outline}`} />
        <path className="map-district-outline" d={outline} />
      </svg>}
      {tasks.filter((task) => !task.online).map((task) => {
        const [x, y] = project(task.lat, task.lng, zoom);
        return (x >= left && x <= left + dimensions.width && y >= top && y <= top + dimensions.height) &&
          <button key={task.id} type="button" className="map-pin" style={{ left: x - left, top: y - top }}
            aria-label={task.title} title={task.title} onClick={() => onOpen(task)}>
            <MapPin size={17} /> <span>{task.points}</span>
          </button>;
      })}
      <div className="map-controls">
        <button type="button" className="icon-btn" disabled={zoom >= maxZoom} onClick={() => changeZoom(zoom + 1)} aria-label="Увеличить"><Plus size={19} /></button>
        <button type="button" className="icon-btn" disabled={zoom <= minZoom} onClick={() => changeZoom(zoom - 1)} aria-label="Уменьшить"><Minus size={19} /></button>
        <button type="button" className="icon-btn" onClick={() => { setZoom(undefined); setCenter(shape?.center ?? start); }} aria-label={district ? "Показать выбранный район" : "Показать Казань"}><MapPin size={19} /></button>
      </div>
      <a className="map-attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
    </div>
  );
}
