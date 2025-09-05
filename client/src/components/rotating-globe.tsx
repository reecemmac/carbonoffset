import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

import { useRef, useState } from "react";

import { useRef } from "react";
 main
import type { Mesh } from "three";

function SpinningSphere() {
  const meshRef = useRef<Mesh>(null);

  const [hovered, setHovered] = useState(false);
 main
  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.rotation.y += 0.005;
    }
  });
  return (

    <mesh
      ref={meshRef}
      scale={hovered ? 1.3 : 1}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >

    <mesh ref={meshRef}>
 main
      <sphereGeometry args={[1, 32, 32]} />
      <meshStandardMaterial color="#16a34a" />
    </mesh>
  );
}


function HoverCube({ position, color }: { position: [number, number, number]; color: string }) {
  const meshRef = useRef<Mesh>(null);
  const [hovered, setHovered] = useState(false);
  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.rotation.x += 0.01;
      meshRef.current.rotation.y += 0.01;
    }
  });
  return (
    <mesh
      ref={meshRef}
      position={position}
      scale={hovered ? 1.3 : 1}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      <boxGeometry args={[0.5, 0.5, 0.5]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

export default function RotatingGlobe() {
  return (
    <Canvas camera={{ position: [0, 0, 5] }} className="w-full h-full">
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 5, 5]} />
      <SpinningSphere />
      <HoverCube position={[2, 0, 0]} color="#ef4444" />
      <HoverCube position={[-2, 0, 0]} color="#3b82f6" />
      <HoverCube position={[0, 2, 0]} color="#f59e0b" />
      <HoverCube position={[0, -2, 0]} color="#8b5cf6" />

export default function RotatingGlobe() {
  return (
    <Canvas camera={{ position: [0, 0, 3] }} className="w-full h-full">
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 5, 5]} />
      <SpinningSphere />
 main
      <OrbitControls enableZoom={false} />
    </Canvas>
  );
}
