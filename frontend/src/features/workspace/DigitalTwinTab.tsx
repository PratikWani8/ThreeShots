import React, { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Text } from '@react-three/drei';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Box, Layers, Plus, Save, Trash2, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { EventItem, VenueLayoutElement } from '../../types';
import { StatusBadge } from '../../components/ui/StatusBadge';

const ELEMENT_COLORS: Record<VenueLayoutElement['type'], string> = {
  stage: '#8AA4FF',
  seating: '#55C995',
  entrance: '#F5F5F5',
  exit: '#9299A4',
  emergency_exit: '#EF7777',
  food_counter: '#E6B85C',
  equipment: '#7C8594',
};

function Venue3DScene({
  widthMeters,
  depthMeters,
  elements,
  selectedId,
  onSelect,
}: {
  widthMeters: number;
  depthMeters: number;
  elements: VenueLayoutElement[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <Canvas camera={{ position: [0, 22, 24], fov: 45 }}>
      <color attach="background" args={['#08090B']} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[15, 25, 10]} intensity={0.9} />

      {/* Venue floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <planeGeometry args={[widthMeters, depthMeters]} />
        <meshStandardMaterial color="#13161B" />
      </mesh>
      <gridHelper args={[Math.max(widthMeters, depthMeters), 20, '#252A32', '#191D23']} />

      {elements.map((el) => {
        const px = el.x - widthMeters / 2;
        const pz = el.y - depthMeters / 2;
        const height = el.type === 'stage' ? 1.1 : el.type === 'seating' ? 0.5 : 0.8;
        const color = ELEMENT_COLORS[el.type] || '#8AA4FF';
        const isSelected = selectedId === el.id;

        return (
          <group
            key={el.id}
            position={[px, height / 2, pz]}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(el.id);
            }}
          >
            <mesh>
              <boxGeometry args={[el.width, height, el.depth]} />
              <meshStandardMaterial color={color} opacity={isSelected ? 1 : 0.78} transparent />
            </mesh>
            <Text
              position={[0, height / 2 + 0.4, 0]}
              fontSize={0.55}
              color="#F5F5F5"
              anchorX="center"
              anchorY="bottom"
            >
              {el.label}
            </Text>
          </group>
        );
      })}

      <OrbitControls enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2.1} />
    </Canvas>
  );
}

export function DigitalTwinTab({ event }: { event: EventItem }) {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [widthMeters, setWidthMeters] = useState(event.venueLayout?.widthMeters || 30);
  const [depthMeters, setDepthMeters] = useState(event.venueLayout?.depthMeters || 20);
  const [elements, setElements] = useState<VenueLayoutElement[]>(event.venueLayout?.elements || []);
  const [selectedId, setSelectedId] = useState<string | null>(
    event.venueLayout?.elements?.[0]?.id || null
  );

  const saveLayoutMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/events/${event._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          venueLayout: { widthMeters, depthMeters, elements },
        }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['event', event._id] }),
  });

  const selected = elements.find((e) => e.id === selectedId) || null;

  // Planning-level crowd density & bottleneck estimates
  const analysis = useMemo(() => {
    const floorArea = widthMeters * depthMeters;
    const totalSeatingCapacity = elements
      .filter((e) => e.type === 'seating')
      .reduce((s, e) => s + (e.capacity || Math.floor(e.width * e.depth * 1.1)), 0);

    const emergencyExits = elements.filter((e) => e.type === 'emergency_exit').length;
    const entrances = elements.filter((e) => e.type === 'entrance').length;
    const areaPerGuest =
      event.guestCount > 0 ? Math.round((floorArea / event.guestCount) * 10) / 10 : floorArea;

    const warnings: string[] = [];
    if (totalSeatingCapacity < event.guestCount) {
      warnings.push(
        `Estimated seating capacity (${totalSeatingCapacity}) is below target guest count (${event.guestCount}).`
      );
    }
    if (areaPerGuest < 1.2) {
      warnings.push(
        `High estimated crowd density (${areaPerGuest} m²/guest). Recommended planning minimum is >= 1.2 m²/guest.`
      );
    }
    if (emergencyExits < 1) {
      warnings.push('No emergency exit placed on floor plan.');
    }
    if (entrances < 1) {
      warnings.push('No entrance placed on floor plan.');
    }

    // Check overlapping bounding boxes (blocked pathways)
    for (let i = 0; i < elements.length; i++) {
      for (let j = i + 1; j < elements.length; j++) {
        const a = elements[i];
        const b = elements[j];
        const overlapX = Math.abs(a.x - b.x) * 2 < a.width + b.width;
        const overlapY = Math.abs(a.y - b.y) * 2 < a.depth + b.depth;
        if (overlapX && overlapY) {
          warnings.push(`Potential pathway blockage: "${a.label}" overlaps "${b.label}".`);
        }
      }
    }

    return { floorArea, totalSeatingCapacity, areaPerGuest, warnings };
  }, [elements, widthMeters, depthMeters, event.guestCount]);

  const addElement = (type: VenueLayoutElement['type']) => {
    const newEl: VenueLayoutElement = {
      id: `el-${Date.now().toString().slice(-5)}`,
      type,
      label: `${type.replace('_', ' ')} ${elements.length + 1}`,
      x: Math.round(widthMeters / 2),
      y: Math.round(depthMeters / 2),
      width: type === 'seating' ? 8 : 3,
      depth: type === 'seating' ? 5 : 2,
      capacity: type === 'seating' ? 50 : undefined,
    };
    setElements([...elements, newEl]);
    setSelectedId(newEl.id);
  };

  const updateSelected = (patch: Partial<VenueLayoutElement>) => {
    if (!selected) return;
    setElements(elements.map((el) => (el.id === selected.id ? { ...el, ...patch } : el)));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#252A32] bg-[#13161B] p-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">Event Venue Digital Twin</h2>
            <StatusBadge label="Planning Simulation Estimate" tone="neutral" />
          </div>
          <p className="mt-0.5 text-[11px] text-[#9299A4]">
            Spatial preview &amp; rough capacity/clearance estimation (not a certified engineering
            or crowd-safety model).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded border border-[#252A32] bg-[#08090B] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 ${
                viewMode === '3d' ? 'bg-[#191D23] text-[#F5F5F5]' : 'text-[#9299A4]'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              3D View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 ${
                viewMode === '2d' ? 'bg-[#191D23] text-[#F5F5F5]' : 'text-[#9299A4]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              2D Plan
            </button>
          </div>
          <button
            type="button"
            disabled={saveLayoutMutation.isPending}
            onClick={() => saveLayoutMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded bg-[#8AA4FF] px-3 py-1.5 text-xs font-semibold text-[#08090B]"
          >
            <Save className="h-3.5 w-3.5" />
            {saveLayoutMutation.isPending ? 'Saving...' : 'Save Layout'}
          </button>
        </div>
      </div>

      {/* Metrics & Warnings */}
      <div className="grid gap-3 sm:grid-cols-4 text-xs">
        <div className="rounded border border-[#252A32] bg-[#13161B] p-3">
          <div className="text-[#8D96A5]">Floor Footprint</div>
          <div className="mt-1 font-mono text-sm font-semibold">
            {widthMeters}m × {depthMeters}m ({analysis.floorArea} m²)
          </div>
        </div>
        <div className="rounded border border-[#252A32] bg-[#13161B] p-3">
          <div className="text-[#8D96A5]">Est. Seating Capacity</div>
          <div className="mt-1 font-mono text-sm font-semibold">
            {analysis.totalSeatingCapacity} / {event.guestCount} guests
          </div>
        </div>
        <div className="rounded border border-[#252A32] bg-[#13161B] p-3">
          <div className="text-[#8D96A5]">Est. Density</div>
          <div className="mt-1 font-mono text-sm font-semibold">
            {analysis.areaPerGuest} m²/guest
          </div>
        </div>
        <div className="rounded border border-[#252A32] bg-[#13161B] p-3">
          <div className="text-[#8D96A5]">Pathway Checks</div>
          <div className="mt-1 font-medium text-[#F5F5F5]">
            {analysis.warnings.length === 0 ? 'Clear' : `${analysis.warnings.length} alert(s)`}
          </div>
        </div>
      </div>

      {analysis.warnings.length > 0 && (
        <div className="rounded border border-[#E6B85C]/30 bg-[#E6B85C]/10 p-3 text-xs text-[#E6B85C]">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5" />
            Estimated Layout Bottlenecks &amp; Alerts
          </div>
          <ul className="mt-1 list-disc pl-5">
            {analysis.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Viewport (3D or 2D fallback) */}
        <div
          className="h-[420px] overflow-hidden rounded-md border border-[#252A32] bg-[#08090B] lg:col-span-2"
          role="region"
          aria-label={`Venue layout viewport in ${viewMode.toUpperCase()} mode`}
        >
          <p className="sr-only">
            Venue footprint {widthMeters} by {depthMeters} meters with {elements.length} placed
            elements: {elements.map((el) => `${el.label} at ${el.x}m, ${el.y}m`).join('; ')}.
          </p>
          {viewMode === '3d' ? (
            <Venue3DScene
              widthMeters={widthMeters}
              depthMeters={depthMeters}
              elements={elements}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          ) : (
            <div className="relative h-full w-full overflow-auto p-4">
              <svg
                aria-label={`2D venue floor plan (${widthMeters}m by ${depthMeters}m)`}
                viewBox={`0 0 ${widthMeters} ${depthMeters}`}
                className="h-full w-full rounded border border-[#252A32] bg-[#13161B]"
              >
                {elements.map((el) => (
                  <g
                    key={el.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Select ${el.label} (${el.type.replace('_', ' ')})`}
                    onClick={() => setSelectedId(el.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(el.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    <rect
                      x={el.x - el.width / 2}
                      y={el.y - el.depth / 2}
                      width={el.width}
                      height={el.depth}
                      fill={ELEMENT_COLORS[el.type]}
                      fillOpacity={selectedId === el.id ? 0.45 : 0.25}
                      stroke={selectedId === el.id ? '#F5F5F5' : ELEMENT_COLORS[el.type]}
                      strokeWidth={0.2}
                    />
                    <text
                      x={el.x}
                      y={el.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#F5F5F5"
                      fontSize={0.9}
                    >
                      {el.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          )}
        </div>

        {/* Element Inspector & Add Controls */}
        <div className="space-y-4 rounded-md border border-[#252A32] bg-[#13161B] p-4 text-xs">
          <div>
            <div className="mb-2 font-semibold text-[#F5F5F5]">Add Venue Element</div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  'stage',
                  'seating',
                  'entrance',
                  'exit',
                  'emergency_exit',
                  'food_counter',
                  'equipment',
                ] as const
              ).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => addElement(t)}
                  className="inline-flex items-center gap-1 rounded border border-[#252A32] bg-[#191D23] px-2 py-1 text-[11px] text-[#9299A4] hover:text-[#F5F5F5]"
                >
                  <Plus className="h-3 w-3" />
                  {t.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-[#252A32] pt-3">
            <div>
              <label htmlFor="twin-width" className="mb-1 block text-[#8D96A5]">
                Venue Width (m)
              </label>
              <input
                id="twin-width"
                type="number"
                min={5}
                max={200}
                value={widthMeters}
                onChange={(e) => setWidthMeters(Number(e.target.value))}
                className="w-full rounded border border-[#252A32] bg-[#08090B] px-2 py-1.5 font-mono"
              />
            </div>
            <div>
              <label htmlFor="twin-depth" className="mb-1 block text-[#8D96A5]">
                Venue Depth (m)
              </label>
              <input
                id="twin-depth"
                type="number"
                min={5}
                max={200}
                value={depthMeters}
                onChange={(e) => setDepthMeters(Number(e.target.value))}
                className="w-full rounded border border-[#252A32] bg-[#08090B] px-2 py-1.5 font-mono"
              />
            </div>
          </div>

          {selected ? (
            <div className="space-y-2.5 border-t border-[#252A32] pt-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#F5F5F5]">Edit: {selected.label}</span>
                <button
                  type="button"
                  aria-label={`Remove ${selected.label}`}
                  onClick={() => {
                    setElements(elements.filter((el) => el.id !== selected.id));
                    setSelectedId(null);
                  }}
                  className="text-[#EF7777]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <input
                aria-label="Element label"
                value={selected.label}
                onChange={(e) => updateSelected({ label: e.target.value })}
                className="w-full rounded border border-[#252A32] bg-[#08090B] px-2.5 py-1.5"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="twin-el-x" className="text-[10px] text-[#8D96A5]">
                    X (m)
                  </label>
                  <input
                    id="twin-el-x"
                    type="number"
                    value={selected.x}
                    onChange={(e) => updateSelected({ x: Number(e.target.value) })}
                    className="w-full rounded border border-[#252A32] bg-[#08090B] px-2 py-1 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="twin-el-y" className="text-[10px] text-[#8D96A5]">
                    Y (m)
                  </label>
                  <input
                    id="twin-el-y"
                    type="number"
                    value={selected.y}
                    onChange={(e) => updateSelected({ y: Number(e.target.value) })}
                    className="w-full rounded border border-[#252A32] bg-[#08090B] px-2 py-1 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="twin-el-w" className="text-[10px] text-[#8D96A5]">
                    Width (m)
                  </label>
                  <input
                    id="twin-el-w"
                    type="number"
                    min={1}
                    value={selected.width}
                    onChange={(e) => updateSelected({ width: Number(e.target.value) })}
                    className="w-full rounded border border-[#252A32] bg-[#08090B] px-2 py-1 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="twin-el-d" className="text-[10px] text-[#8D96A5]">
                    Depth (m)
                  </label>
                  <input
                    id="twin-el-d"
                    type="number"
                    min={1}
                    value={selected.depth}
                    onChange={(e) => updateSelected({ depth: Number(e.target.value) })}
                    className="w-full rounded border border-[#252A32] bg-[#08090B] px-2 py-1 font-mono"
                  />
                </div>
              </div>
              {selected.type === 'seating' && (
                <div>
                  <label htmlFor="twin-el-cap" className="text-[10px] text-[#8D96A5]">
                    Seating Capacity
                  </label>
                  <input
                    id="twin-el-cap"
                    type="number"
                    min={0}
                    value={selected.capacity || 0}
                    onChange={(e) => updateSelected({ capacity: Number(e.target.value) })}
                    className="w-full rounded border border-[#252A32] bg-[#08090B] px-2 py-1 font-mono"
                  />
                </div>
              )}
            </div>
          ) : (
            <p className="border-t border-[#252A32] pt-3 text-[#8D96A5]">
              Click any element in the 3D/2D viewport to move or resize it.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
