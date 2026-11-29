// What moves out of doors on its own (Real3DLayer's frame loop): the Roads' cars (road.md "Traffic"), water and
// transport's movers (water-and-transport.md: rivers, trains, buses, food trucks, fountains) and the wildlife
// (wildlife.md). Each is deterministic from ids and the clock, built the first time the board has one of its pieces,
// and drawn at whatever pace the scene draws: while any is on the board the scene does not sleep (canvas-performance.md
// "A still Space does nothing": a Space with something moving in it is not still).

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import type * as THREE from 'three';
import type { Element } from '@livehuddle/document';
import { RoadTraffic } from './road-traffic-mesh';
import { trafficRoads, type TrafficRoad } from '@/lib/real-3d/road-traffic';
import { OutdoorMotion } from './outdoor-motion-mesh';
import { laneHasBus, outdoorRuns, type OutdoorRuns } from '@/lib/real-3d/outdoor-motion';
import { wildlifeOn } from '@/lib/real-3d/wildlife-setting';
import type { Wildlife } from './wildlife-mesh';

export type MoverRuns = {
  roads: RefObject<readonly TrafficRoad[]>;
  outdoor: RefObject<OutdoorRuns>;
};

/** The roads and the water and transport runs, worked out when the board changes, for the frame loop to read. */
export function useMoverRuns(elements: readonly Element[]): MoverRuns {
  const roads = useMemo(() => trafficRoads(elements), [elements]);
  const outdoor = useMemo(() => outdoorRuns(elements), [elements]);
  const roadsRef = useRef<readonly TrafficRoad[]>(roads);
  const outdoorRef = useRef<OutdoorRuns>(outdoor);
  useEffect(() => {
    roadsRef.current = roads;
    outdoorRef.current = outdoor;
  }, [roads, outdoor]);
  return useMemo(() => ({ roads: roadsRef, outdoor: outdoorRef }), []);
}

const hasOutdoor = (o: OutdoorRuns) =>
  o.rivers.length > 0 ||
  o.lines.length > 0 ||
  o.stops.length > 0 ||
  o.trucks.length > 0 ||
  o.fountains.length > 0;

export class SceneMovers {
  private traffic: RoadTraffic | null = null;
  private movers: OutdoorMotion | null = null;
  private carsShown = -1;
  private wildShown = -1;
  private readonly scene: THREE.Scene;
  private readonly canvas: HTMLCanvasElement;
  private readonly runs: MoverRuns;
  private readonly wild: RefObject<Wildlife | null>;
  // No car is sent down a lane while a Bus Stop's bus is on it (water-and-transport.md "Bus Stop").
  private readonly busLane = (roadId: string, lane: number, from: number, to: number) =>
    laneHasBus(this.runs.outdoor.current.stops, roadId, lane, from, to);

  constructor(
    scene: THREE.Scene,
    canvas: HTMLCanvasElement,
    runs: MoverRuns,
    wild: RefObject<Wildlife | null>,
  ) {
    this.scene = scene;
    this.canvas = canvas;
    this.runs = runs;
    this.wild = wild;
  }

  /**
   * Poses every mover in view; `standing` is where the drawn characters stand (they scatter the pigeons). Answers
   * whether anything out of doors moves, so the frame loop keeps drawing it.
   */
  update(projection: THREE.Matrix4, standing: readonly { x: number; y: number }[]): boolean {
    const seconds = Date.now() / 1000;
    const roads = this.runs.roads.current;
    const o = this.runs.outdoor.current;
    if (!this.traffic && roads.length > 0) this.traffic = new RoadTraffic(this.scene);
    if (this.traffic) {
      const cars = this.traffic.update(
        roads,
        seconds,
        projection,
        o.stops.length > 0 ? this.busLane : undefined,
      );
      if (cars !== this.carsShown) {
        this.carsShown = cars;
        this.canvas.dataset.cars = String(cars);
      }
    }
    const wild = this.wild.current?.update(seconds, projection, standing, wildlifeOn());
    if (wild !== undefined && wild !== this.wildShown) {
      this.wildShown = wild;
      this.canvas.dataset.wildlife = String(wild);
    }
    if (!this.movers && hasOutdoor(o)) this.movers = new OutdoorMotion(this.scene);
    this.movers?.update(o, seconds, seconds * 1000, projection);
    return roads.length > 0 || hasOutdoor(o) || (wild ?? 0) > 0;
  }

  dispose(): void {
    this.traffic?.dispose();
    this.movers?.dispose();
  }
}
