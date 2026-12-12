"use client";
/* eslint-disable react-hooks/immutability, react-hooks/purity --
   Three.js scenes are imperative: objects are mutated inside useFrame and
   random particle layouts are generated once in useMemo. This is the
   standard React Three Fiber pattern and runs outside React's render. */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float, RoundedBox, Sparkles, Stars, AdaptiveDpr, PerformanceMonitor } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";

export type SceneStage = "welcome" | "briefing" | "gift" | "opening" | "revealed";
export type Tier = "high" | "low";

const C = {
  orbit: "#03083C",
  plasma: "#38B6FF",
  red: "#D7263D",
  gold: "#F2C14E",
  silver: "#C9D1E0",
  snow: "#F5F7FB",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const damp = THREE.MathUtils.damp;

/** Records the clock time at which the current stage began (tracked inside the frame loop). */
function useStageTime(stage: SceneStage) {
  const start = useRef({ stage, t: 0 });
  useFrame((state) => {
    if (start.current.stage !== stage) start.current = { stage, t: state.clock.elapsedTime };
  }, -1);
  return start;
}

// ---------------------------------------------------------------------------
// Camera rig: glides between stage positions + gentle pointer parallax
// ---------------------------------------------------------------------------
const CAM: Record<SceneStage, [number, number, number]> = {
  welcome: [0, 0.6, 9],
  briefing: [2.5, 1.2, 11],
  gift: [0, 0.3, 7.6],
  opening: [0, 0.8, 6.6],
  revealed: [0, 1.6, 7.5],
};

function CameraRig({ stage, shake }: { stage: SceneStage; shake: MutableRefObject<number> }) {
  const { camera, pointer } = useThree();
  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, dt) => {
    const [x, y, z] = CAM[stage];
    const narrow = state.size.width < 640 ? 1.35 : 1;
    camera.position.x = damp(camera.position.x, x + pointer.x * 0.6, 2, dt);
    camera.position.y = damp(camera.position.y, y + pointer.y * 0.4, 2, dt);
    camera.position.z = damp(camera.position.z, z * narrow, 2, dt);
    if (shake.current > 0) {
      camera.position.x += (Math.random() - 0.5) * shake.current * 0.15;
      camera.position.y += (Math.random() - 0.5) * shake.current * 0.15;
      shake.current = Math.max(0, shake.current - dt * 1.5);
    }
    look.set(0, stage === "revealed" ? 0.8 : 0.2, 0);
    camera.lookAt(look);
  });
  return null;
}

// ---------------------------------------------------------------------------
// Snow drifting through space
// ---------------------------------------------------------------------------
function Snow({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null!);
  const { positions, speeds } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 30;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 24;
      speeds[i] = 0.3 + Math.random() * 0.7;
    }
    return { positions, speeds };
  }, [count]);
  const tex = useMemo(() => dotTexture(), []);
  useFrame((state, dt) => {
    const arr = ref.current.geometry.attributes.position.array as Float32Array;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] -= speeds[i] * dt;
      arr[i * 3] += Math.sin(t * 0.5 + i) * 0.002;
      if (arr[i * 3 + 1] < -10) arr[i * 3 + 1] = 10;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial map={tex} size={0.09} color={C.snow} transparent opacity={0.85} depthWrite={false} sizeAttenuation />
    </points>
  );
}

let _dot: THREE.Texture | null = null;
function dotTexture() {
  if (_dot) return _dot;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.7)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  _dot = new THREE.CanvasTexture(c);
  return _dot;
}

// ---------------------------------------------------------------------------
// Planets with atmospheric (fresnel) glow
// ---------------------------------------------------------------------------
const glowVertex = /* glsl */ `
  varying vec3 vNormal; varying vec3 vView;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const glowFragment = /* glsl */ `
  uniform vec3 uColor; uniform float uPower; uniform float uIntensity; uniform float uHalo;
  varying vec3 vNormal; varying vec3 vView;
  void main() {
    float d = dot(vNormal, vView);
    float f;
    if (uHalo > 0.5) {
      // back faces of the outer shell: 0 at the outer edge, strongest at the planet limb
      f = pow(clamp(-d / 0.55, 0.0, 1.0), uPower);
    } else {
      // front faces of the planet: rim light
      f = pow(1.0 - max(d, 0.0), uPower);
    }
    gl_FragColor = vec4(uColor, f * uIntensity);
  }`;

function Atmosphere({ radius, color, intensity = 0.9 }: { radius: number; color: string; intensity?: number }) {
  const halo = useMemo(
    () => ({ uColor: { value: new THREE.Color(color) }, uPower: { value: 3.0 }, uIntensity: { value: intensity * 0.7 }, uHalo: { value: 1 } }),
    [color, intensity],
  );
  const rim = useMemo(
    () => ({ uColor: { value: new THREE.Color(color) }, uPower: { value: 2.5 }, uIntensity: { value: intensity }, uHalo: { value: 0 } }),
    [color, intensity],
  );
  return (
    <>
      <mesh scale={radius * 1.002}>
        <sphereGeometry args={[1, 48, 48]} />
        <shaderMaterial vertexShader={glowVertex} fragmentShader={glowFragment} uniforms={rim} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh scale={radius * 1.2}>
        <sphereGeometry args={[1, 48, 48]} />
        <shaderMaterial vertexShader={glowVertex} fragmentShader={glowFragment} uniforms={halo} transparent blending={THREE.AdditiveBlending} side={THREE.BackSide} depthWrite={false} />
      </mesh>
    </>
  );
}

function Planet({ position, radius, color, glow, ring, speed = 0.05 }: {
  position: [number, number, number]; radius: number; color: string; glow: string; ring?: boolean; speed?: number;
}) {
  const ref = useRef<THREE.Group>(null!);
  useFrame((_, dt) => {
    ref.current.rotation.y += dt * speed;
  });
  return (
    <group position={position}>
      <group ref={ref}>
        <mesh>
          <sphereGeometry args={[radius, 48, 48]} />
          <meshStandardMaterial color={color} roughness={0.75} metalness={0.15} emissive={color} emissiveIntensity={0.35} />
        </mesh>
      </group>
      <Atmosphere radius={radius} color={glow} />
      {ring && (
        <mesh rotation={[Math.PI / 2.4, 0.3, 0]}>
          <ringGeometry args={[radius * 1.45, radius * 2.1, 96]} />
          <meshBasicMaterial color={C.silver} transparent opacity={0.28} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Holographic Christmas tree floating in space
// ---------------------------------------------------------------------------
function starShape(outer = 0.32, inner = 0.14) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function ChristmasTree({ stage, lights }: { stage: SceneStage; lights: number }) {
  const group = useRef<THREE.Group>(null!);
  const star = useRef<THREE.Mesh>(null!);
  const bulbs = useRef<THREE.InstancedMesh>(null!);
  const tiers = [
    { y: 0.0, r: 1.55, h: 1.6 },
    { y: 0.85, r: 1.2, h: 1.4 },
    { y: 1.6, r: 0.85, h: 1.2 },
  ];
  const ornaments = useMemo(() => {
    const out: { p: THREE.Vector3; c: string }[] = [];
    const palette = [C.red, C.gold, C.silver, C.plasma];
    for (let i = 0; i < 26; i++) {
      const tier = tiers[i % 3];
      const t = Math.random();
      const y = tier.y - tier.h / 2 + t * tier.h * 0.75;
      const radius = tier.r * (1 - (y - (tier.y - tier.h / 2)) / tier.h) * 0.92;
      const a = Math.random() * Math.PI * 2;
      out.push({ p: new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius), c: palette[i % palette.length] });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const bulbData = useMemo(() => {
    // spiral garland of lights
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < lights; i++) {
      const t = i / lights;
      const y = -0.75 + t * 2.9;
      const r = THREE.MathUtils.lerp(1.5, 0.15, t);
      const a = t * Math.PI * 9;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    return pts;
  }, [lights]);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const shape = useMemo(() => starShape(), []);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const away = stage === "gift" || stage === "opening" || stage === "revealed";
    const wide = state.size.width >= 1024;
    const homeX = wide ? 3.6 : 0;
    group.current.position.x = damp(group.current.position.x, away ? -4.6 : stage === "briefing" ? (wide ? 4.2 : -1.2) : homeX, 1.6, dt);
    group.current.position.z = damp(group.current.position.z, away ? -4 : 0, 1.6, dt);
    group.current.position.y = -0.8 + Math.sin(t * 0.8) * 0.12;
    group.current.rotation.y += dt * 0.25;
    star.current.rotation.y = t * 1.2;
    const s = 1 + Math.sin(t * 3) * 0.08;
    star.current.scale.setScalar(s);
    bulbData.forEach((p, i) => {
      tmp.position.copy(p);
      const tw = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
      tmp.scale.setScalar(0.5 + tw * 0.7);
      tmp.updateMatrix();
      bulbs.current.setMatrixAt(i, tmp.matrix);
      col.set(i % 3 === 0 ? C.gold : i % 3 === 1 ? C.plasma : C.snow).multiplyScalar(0.6 + tw * 1.6);
      bulbs.current.setColorAt(i, col);
    });
    bulbs.current.instanceMatrix.needsUpdate = true;
    if (bulbs.current.instanceColor) bulbs.current.instanceColor.needsUpdate = true;
  });

  return (
    <group ref={group}>
      {tiers.map((tr, i) => (
        <group key={i} position={[0, tr.y, 0]}>
          <mesh>
            <coneGeometry args={[tr.r, tr.h, 40, 1, true]} />
            <meshStandardMaterial color="#0c4a3a" emissive="#06281f" roughness={0.55} metalness={0.35} side={THREE.DoubleSide} />
          </mesh>
          <mesh scale={1.01}>
            <coneGeometry args={[tr.r, tr.h, 16, 4, true]} />
            <meshBasicMaterial color={C.plasma} wireframe transparent opacity={0.22} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, -1.15, 0]}>
        <cylinderGeometry args={[0.18, 0.22, 0.5, 16]} />
        <meshStandardMaterial color="#5a3a22" roughness={0.9} />
      </mesh>
      {ornaments.map((o, i) => (
        <mesh key={i} position={o.p}>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshStandardMaterial color={o.c} metalness={0.9} roughness={0.15} emissive={o.c} emissiveIntensity={0.25} />
        </mesh>
      ))}
      <instancedMesh ref={bulbs} args={[undefined, undefined, bulbData.length]}>
        <sphereGeometry args={[0.045, 8, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <mesh ref={star} position={[0, 2.35, 0]}>
        <extrudeGeometry args={[shape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }]} />
        <meshStandardMaterial color={C.gold} emissive={C.gold} emissiveIntensity={1.6} metalness={0.8} roughness={0.2} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 2.35, 0.3]} color={C.gold} intensity={6} distance={5} />
      <Sparkles count={30} scale={[3.5, 4, 3.5]} position={[0, 0.6, 0]} size={2.5} speed={0.3} color={C.gold} />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Rocket-powered Santa sleigh... well, a festive Manastu rocket on orbit
// ---------------------------------------------------------------------------
function Rocket() {
  const ref = useRef<THREE.Group>(null!);
  const flame = useRef<THREE.Mesh>(null!);
  useFrame((state) => {
    const t = state.clock.elapsedTime * 0.35;
    ref.current.position.set(Math.cos(t) * 7.5, 2.2 + Math.sin(t * 2) * 0.6, Math.sin(t) * 2.5 - 4.5);
    // face direction of travel
    ref.current.rotation.set(0, -t, Math.PI / 2);
    flame.current.scale.y = 0.8 + Math.random() * 0.5;
  });
  return (
    <group ref={ref} scale={0.42}>
      <mesh>
        <cylinderGeometry args={[0.32, 0.32, 1.6, 24]} />
        <meshStandardMaterial color={C.snow} metalness={0.6} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.325, 0.325, 0.25, 24]} />
        <meshStandardMaterial color={C.red} metalness={0.4} roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <coneGeometry args={[0.32, 0.7, 24]} />
        <meshStandardMaterial color={C.red} metalness={0.4} roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.55, 0]}>
        <sphereGeometry args={[0.09, 12, 12]} />
        <meshBasicMaterial color={C.snow} />
      </mesh>
      <mesh position={[0, 0.45, 0.31]}>
        <circleGeometry args={[0.13, 20]} />
        <meshStandardMaterial color={C.plasma} emissive={C.plasma} emissiveIntensity={1.2} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[0, (i * Math.PI * 2) / 3, 0]} position={[0, -0.6, 0]}>
          <boxGeometry args={[0.05, 0.5, 0.9]} />
          <meshStandardMaterial color={C.silver} metalness={0.7} roughness={0.3} />
        </mesh>
      ))}
      <mesh ref={flame} position={[0, -1.25, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.24, 0.9, 16]} />
        <meshBasicMaterial color={C.plasma} transparent opacity={0.85} toneMapped={false} />
      </mesh>
      <pointLight position={[0, -1.3, 0]} color={C.plasma} intensity={3} distance={3} />
    </group>
  );
}

// ---------------------------------------------------------------------------
// The gift box
// ---------------------------------------------------------------------------
function GiftBox({ stage, charge, shake, burstAt }: {
  stage: SceneStage; charge: number; shake: MutableRefObject<number>; burstAt: MutableRefObject<number | null>;
}) {
  const root = useRef<THREE.Group>(null!);
  const tilt = useRef<THREE.Group>(null!);
  const lid = useRef<THREE.Group>(null!);
  const inner = useRef<THREE.PointLight>(null!);
  const ribbonMat = useRef<THREE.MeshStandardMaterial>(null!);
  const beam = useRef<THREE.Mesh>(null!);
  const { pointer } = useThree();
  const st = useStageTime(stage);
  const shown = stage === "gift" || stage === "opening" || stage === "revealed";
  const opened = stage === "opening" || stage === "revealed";

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const since = t - st.current.t;
    const targetScale = shown ? 1 : 0.001;
    const s = damp(root.current.scale.x, targetScale, 3, dt);
    root.current.scale.setScalar(s);
    root.current.visible = s > 0.01;
    root.current.position.y = stage === "revealed" ? damp(root.current.position.y, -1.3, 2, dt) : damp(root.current.position.y, 0.15, 2, dt);

    // pointer-reactive tilt + slow spin
    tilt.current.rotation.x = damp(tilt.current.rotation.x, -pointer.y * 0.35, 3, dt);
    tilt.current.rotation.z = damp(tilt.current.rotation.z, -pointer.x * 0.2, 3, dt);
    tilt.current.rotation.y += dt * (0.35 + charge * 4) + pointer.x * dt * 0.6;

    // charging shake
    if (stage === "gift" && charge > 0) {
      tilt.current.position.x = (Math.random() - 0.5) * charge * 0.08;
      tilt.current.position.y = (Math.random() - 0.5) * charge * 0.08;
    } else {
      tilt.current.position.x = 0;
      tilt.current.position.y = 0;
    }
    ribbonMat.current.emissiveIntensity = 0.7 + Math.sin(t * 2.5) * 0.3 + charge * 2.5;

    // lid launch
    if (opened) {
      if (burstAt.current === null) {
        burstAt.current = t;
        shake.current = 1;
      }
      const k = Math.min(since, 3);
      lid.current.position.y = 0.95 + k * 3.2 + k * k * 0.4;
      lid.current.rotation.x = k * 2.1;
      lid.current.rotation.z = k * 1.3;
      lid.current.scale.setScalar(Math.max(0.001, 1 - k / 3));
      inner.current.intensity = damp(inner.current.intensity, 40, 4, dt);
      (beam.current.material as THREE.MeshBasicMaterial).opacity = damp(
        (beam.current.material as THREE.MeshBasicMaterial).opacity, stage === "revealed" ? 0.1 : 0.55, 3, dt,
      );
    } else {
      lid.current.position.y = 0.95;
      lid.current.rotation.set(0, 0, 0);
      lid.current.scale.setScalar(1);
      inner.current.intensity = 2 + charge * 25;
      (beam.current.material as THREE.MeshBasicMaterial).opacity = charge * 0.25;
    }
  });

  return (
    <group ref={root} position={[0, -0.2, 0]} scale={0.001}>
      <Float speed={2} rotationIntensity={0.25} floatIntensity={0.6}>
        <group ref={tilt}>
          {/* box body */}
          <RoundedBox args={[1.6, 1.6, 1.6]} radius={0.08} smoothness={4}>
            <meshPhysicalMaterial color={C.red} metalness={0.35} roughness={0.28} clearcoat={1} clearcoatRoughness={0.15} />
          </RoundedBox>
          {/* ribbons around the body */}
          <mesh>
            <boxGeometry args={[1.64, 1.64, 0.28]} />
            <meshStandardMaterial ref={ribbonMat} color={C.gold} emissive={C.gold} emissiveIntensity={0.8} metalness={0.85} roughness={0.2} toneMapped={false} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.28, 1.64, 1.64]} />
            <meshStandardMaterial color={C.gold} emissive={C.gold} emissiveIntensity={0.8} metalness={0.85} roughness={0.2} toneMapped={false} />
          </mesh>
          {/* glow inside */}
          <pointLight ref={inner} position={[0, 0.9, 0]} color={C.gold} intensity={2} distance={6} />
          <mesh ref={beam} position={[0, 3.2, 0]}>
            <cylinderGeometry args={[0.35, 0.8, 4.6, 32, 1, true]} />
            <meshBasicMaterial color={C.gold} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
          {/* lid */}
          <group ref={lid} position={[0, 0.95, 0]}>
            <RoundedBox args={[1.78, 0.36, 1.78]} radius={0.06} smoothness={4}>
              <meshPhysicalMaterial color={C.red} metalness={0.35} roughness={0.25} clearcoat={1} />
            </RoundedBox>
            <mesh>
              <boxGeometry args={[1.82, 0.38, 0.3]} />
              <meshStandardMaterial color={C.gold} emissive={C.gold} emissiveIntensity={0.9} metalness={0.85} roughness={0.2} toneMapped={false} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.3, 0.38, 1.82]} />
              <meshStandardMaterial color={C.gold} emissive={C.gold} emissiveIntensity={0.9} metalness={0.85} roughness={0.2} toneMapped={false} />
            </mesh>
            {/* bow */}
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.3, 0.38, 0]} rotation={[0, 0, side * 0.5]} scale={[1, 0.65, 0.5]}>
                <torusGeometry args={[0.28, 0.09, 16, 40]} />
                <meshStandardMaterial color={C.gold} emissive={C.gold} emissiveIntensity={0.9} metalness={0.85} roughness={0.2} toneMapped={false} />
              </mesh>
            ))}
            <mesh position={[0, 0.3, 0]}>
              <sphereGeometry args={[0.13, 20, 20]} />
              <meshStandardMaterial color={C.gold} emissive={C.gold} emissiveIntensity={1.1} metalness={0.9} roughness={0.15} toneMapped={false} />
            </mesh>
          </group>
        </group>
      </Float>
      <Sparkles count={40} scale={[3.2, 3.2, 3.2]} size={3 + charge * 6} speed={0.4 + charge * 3} color={C.plasma} />
      <Sparkles count={25} scale={[2.6, 2.6, 2.6]} size={4} speed={0.3} color={C.gold} />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Particle burst when the gift opens
// ---------------------------------------------------------------------------
function Burst({ burstAt, count }: { burstAt: MutableRefObject<number | null>; count: number }) {
  const ref = useRef<THREE.Points>(null!);
  const mat = useRef<THREE.PointsMaterial>(null!);
  const { positions, velocities, colors } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [C.gold, C.plasma, C.red, C.snow, C.gold].map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
      const dir = new THREE.Vector3().randomDirection();
      dir.y = Math.abs(dir.y) * 1.4 + 0.2;
      const sp = 2 + Math.random() * 6;
      velocities.set([dir.x * sp, dir.y * sp, dir.z * sp], i * 3);
      const c = palette[i % palette.length];
      colors.set([c.r, c.g, c.b], i * 3);
    }
    return { positions, velocities, colors };
  }, [count]);
  const tex = useMemo(() => dotTexture(), []);
  useFrame((state) => {
    if (burstAt.current === null) {
      ref.current.visible = false;
      return;
    }
    const k = state.clock.elapsedTime - burstAt.current;
    ref.current.visible = k < 6;
    const arr = ref.current.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const drag = (1 - Math.exp(-k * 1.2)) / 1.2;
      arr[i * 3] = velocities[i * 3] * drag;
      arr[i * 3 + 1] = 0.6 + velocities[i * 3 + 1] * drag - 0.5 * k * k * 0.25;
      arr[i * 3 + 2] = velocities[i * 3 + 2] * drag;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
    mat.current.opacity = Math.max(0, 1 - k / 5);
    mat.current.size = 0.22 * Math.max(0.3, 1 - k / 6);
  });
  return (
    <points ref={ref} visible={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial ref={mat} map={tex} vertexColors size={0.22} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------
function Scene({ stage, charge, tier }: { stage: SceneStage; charge: number; tier: Tier }) {
  const shake = useRef(0);
  const burstAt = useRef<number | null>(null);
  useEffect(() => {
    if (stage !== "opening" && stage !== "revealed") burstAt.current = null;
  }, [stage]);
  const low = tier === "low";
  return (
    <>
      <color attach="background" args={["#02041A"]} />
      <fog attach="fog" args={["#02041A", 14, 34]} />
      <ambientLight intensity={0.35} color="#9fb6ff" />
      <directionalLight position={[5, 6, 4]} intensity={1.6} color="#ffffff" />
      <directionalLight position={[-6, -2, -4]} intensity={1.2} color={C.plasma} />
      <CameraRig stage={stage} shake={shake} />
      <Stars radius={60} depth={40} count={low ? 1500 : 4000} factor={3.5} saturation={0} fade speed={0.6} />
      <Snow count={low ? 350 : 1100} />
      <Planet position={[-12, 5.5, -22]} radius={2.4} color="#2b5d93" glow={C.plasma} ring />
      <Planet position={[13, -6.5, -20]} radius={3.6} color="#1d4a80" glow="#5cc6ff" speed={0.03} />
      <Planet position={[9.5, 6, -26]} radius={1} color="#9c1c30" glow={C.red} />
      <ChristmasTree stage={stage} lights={low ? 40 : 90} />
      <Rocket />
      <GiftBox stage={stage} charge={charge} shake={shake} burstAt={burstAt} />
      <Burst burstAt={burstAt} count={low ? 250 : 700} />
    </>
  );
}

export default function MissionScene({ stage, charge, tier, onDegrade }: {
  stage: SceneStage; charge: number; tier: Tier; onDegrade?: () => void;
}) {
  const [dpr, setDpr] = useState<number>(tier === "low" ? 1 : 1.5);
  return (
    <Canvas
      dpr={dpr}
      camera={{ position: [0, 0.6, 9], fov: 45, near: 0.1, far: 120 }}
      gl={{ antialias: tier === "high", powerPreference: "high-performance", alpha: false }}
      aria-hidden="true"
    >
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))}
        flipflops={3}
        onFallback={() => onDegrade?.()}
      >
        <AdaptiveDpr pixelated={false} />
        <Scene stage={stage} charge={charge} tier={tier} />
      </PerformanceMonitor>
    </Canvas>
  );
}
