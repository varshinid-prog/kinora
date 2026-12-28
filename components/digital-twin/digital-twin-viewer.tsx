"use client";

import * as THREE from "three";
import { useEffect, useMemo, useRef, useState } from "react";
import { digitalTwinProfileSchema, type DigitalTwinViewerProps, type MovementIntegrationError } from "@/types/contracts";
import { retargetReferenceFrame, makeTargetPose, type ReferenceTarget, type RetargetedArm, type RetargetedPose } from "@/lib/twin/retarget";
import { validateReferenceMotion } from "@/lib/motion/reference";
import { interpolateReference } from "@/lib/motion/reference";
import { playbackPosition, type PlaybackClock } from "@/lib/motion/playback-clock";
import { FullscreenRegion } from "@/components/ui/fullscreen-region";
import styles from "./digital-twin-viewer.module.css";

type View = "front" | "quarter" | "side";
interface SynchronizedPlayback { clock: PlaybackClock; playing: boolean; positionMs: number; onPlaybackEnd: () => void }
interface Bone { mesh: THREE.Mesh; radius: number }
interface Rig { group: THREE.Group; leftUpper: Bone; leftForearm: Bone; rightUpper: Bone; rightForearm: Bone; leftShoulder: THREE.Mesh; rightShoulder: THREE.Mesh; leftElbow: THREE.Mesh; rightElbow: THREE.Mesh; leftWrist: THREE.Mesh; rightWrist: THREE.Mesh; profileScale: number }

function notifyError(callback: DigitalTwinViewerProps["onError"], error: MovementIntegrationError): void {
  try { callback?.(error); } catch { /* host callbacks must not interrupt viewer recovery */ }
}

function joint(material: THREE.Material, radius: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12), material);
  return mesh;
}

function bone(material: THREE.Material, radius: number): Bone {
  return { mesh: new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 12), material), radius };
}

function placeBone(target: Bone, from: THREE.Vector3, to: THREE.Vector3): void {
  const direction = new THREE.Vector3().subVectors(to, from);
  target.mesh.position.copy(from).add(to).multiplyScalar(.5);
  target.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  target.mesh.scale.set(1, direction.length(), 1);
}

function placeArm(arm: RetargetedArm | undefined, rootY: number, scale: number, upper: Bone, forearm: Bone,
  shoulder: THREE.Mesh, elbow: THREE.Mesh, wrist: THREE.Mesh): void {
  if (!arm) return;
  const origin = new THREE.Vector3(arm.shoulder[0] * scale, rootY, arm.shoulder[2] * scale);
  const endUpper = new THREE.Vector3(origin.x + arm.elbow[0] * scale, rootY + arm.elbow[1] * scale, origin.z + arm.elbow[2] * scale);
  const endForearm = new THREE.Vector3(origin.x + arm.wrist[0] * scale, rootY + arm.wrist[1] * scale, origin.z + arm.wrist[2] * scale);
  shoulder.position.copy(origin);
  elbow.position.copy(endUpper);
  wrist.position.copy(endForearm);
  placeBone(upper, origin, endUpper);
  placeBone(forearm, endUpper, endForearm);
}

function renderRig(rig: Rig, pose: RetargetedPose, renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
  const scale = rig.profileScale;
  const y = 0.82;
  placeArm(pose.left, y, scale, rig.leftUpper, rig.leftForearm, rig.leftShoulder, rig.leftElbow, rig.leftWrist);
  placeArm(pose.right, y, scale, rig.rightUpper, rig.rightForearm, rig.rightShoulder, rig.rightElbow, rig.rightWrist);
  renderer.render(scene, camera);
}

export function DigitalTwinViewer({ profile, motion, constraints, playing = false, onReady, onPlaybackEnd, onError, synchronized, manageFullscreen = true, comparisonLayout = false }: DigitalTwinViewerProps & { synchronized?: SynchronizedPlayback; manageFullscreen?: boolean; comparisonLayout?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const renderer = useRef<THREE.WebGLRenderer | null>(null);
  const scene = useRef<THREE.Scene | null>(null);
  const camera = useRef<THREE.PerspectiveCamera | null>(null);
  const rig = useRef<Rig | null>(null);
  const animation = useRef(0);
  const readyFrame = useRef<number | null>(null);
  const playhead = useRef(0);
  const currentPose = useRef<RetargetedPose | null>(null);
  const callbacks = useRef({ onReady, onPlaybackEnd, onError });
  const synchronizedRef = useRef(synchronized);
  const [view, setView] = useState<View>("front");
  const [problem, setProblem] = useState("");
  const [ready, setReady] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const validatedProfile = useMemo(() => digitalTwinProfileSchema.safeParse(profile).success ? profile : null, [profile]);
  const validatedMotion = useMemo(() => {
    if (!motion) return null;
    const result = validateReferenceMotion(motion);
    return result.ok ? result.motion : null;
  }, [motion]);
  const targets = useMemo<ReferenceTarget[]>(() => {
    if (!validatedProfile || !validatedMotion) return [];
    return validatedMotion.frames.flatMap((frame) => {
      const pose = retargetReferenceFrame(frame, validatedProfile, validatedMotion.affectedSide, constraints);
      return pose ? [{ frame, pose }] : [];
    });
  }, [validatedProfile, validatedMotion, constraints]);

  useEffect(() => { callbacks.current = { onReady, onPlaybackEnd, onError }; }, [onReady, onPlaybackEnd, onError]);
  useEffect(() => { synchronizedRef.current = synchronized; }, [synchronized]);

  useEffect(() => {
    const hostNode = host.current;
    if (!hostNode || !validatedProfile) return;
    setReady(false);
    let localRenderer: THREE.WebGLRenderer;
    let localScene: THREE.Scene;
    let localCamera: THREE.PerspectiveCamera;
    let localRig: Rig;
    try {
      localRenderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "low-power" });
      localRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      localRenderer.setClearColor(0xf6f5f0, 1);
      localRenderer.outputColorSpace = THREE.SRGBColorSpace;
      localScene = new THREE.Scene();
      localScene.background = new THREE.Color(0xf6f5f0);
      localCamera = new THREE.PerspectiveCamera(32, 4 / 3, 0.1, 20);
      localCamera.position.set(view === "side" ? 2.8 : view === "quarter" ? 1.6 : 0, 1.1, view === "side" ? 0 : 3.8);
      localCamera.lookAt(0, 0.65, 0);
      localScene.add(new THREE.HemisphereLight(0xffffff, 0x9bb0a9, 2));
      const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(-2, 3, 4); localScene.add(key);
      const proportions = validatedProfile.proportions;
      const dimensions = { shoulderWidth: proportions.shoulderWidthRatio / proportions.torsoLengthRatio * 1.05 };
      const scale = 1.05;
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(dimensions.shoulderWidth * .23, dimensions.shoulderWidth * .2, 1.05, 20), new THREE.MeshStandardMaterial({ color: 0x47635d, roughness: .86 }));
      torso.position.y = .28;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(.065, .075, .12, 12), new THREE.MeshStandardMaterial({ color: 0xd4b7a0, roughness: .9 })); neck.position.y = .88;
      const head = joint(new THREE.MeshStandardMaterial({ color: 0xd4b7a0, roughness: .9 }), .13); head.position.y = 1.08;
      const shoulderMaterial = new THREE.MeshStandardMaterial({ color: 0x176c61, roughness: .76 });
      const targetMaterial = new THREE.MeshStandardMaterial({ color: 0x9a562d, roughness: .78 });
      localRig = { group: new THREE.Group(), leftUpper: bone(shoulderMaterial, .048), leftForearm: bone(shoulderMaterial, .04),
        rightUpper: bone(shoulderMaterial, .048), rightForearm: bone(shoulderMaterial, .04), leftShoulder: joint(shoulderMaterial, .065), rightShoulder: joint(shoulderMaterial, .065),
        leftElbow: joint(targetMaterial, .052), rightElbow: joint(targetMaterial, .052), leftWrist: joint(targetMaterial, .04), rightWrist: joint(targetMaterial, .04), profileScale: scale };
      localRig.group.add(torso, neck, head, localRig.leftUpper.mesh, localRig.leftForearm.mesh, localRig.rightUpper.mesh, localRig.rightForearm.mesh,
        localRig.leftShoulder, localRig.rightShoulder, localRig.leftElbow, localRig.rightElbow, localRig.leftWrist, localRig.rightWrist);
      localScene.add(localRig.group);
      hostNode.replaceChildren(localRenderer.domElement);
      localRenderer.domElement.setAttribute("role", "img");
      localRenderer.domElement.setAttribute("aria-label", "Procedural articulated torso and arm model using relative patient proportions");
      renderer.current = localRenderer; scene.current = localScene; camera.current = localCamera; rig.current = localRig;
      const initial = targets[0]?.pose ?? makeTargetPose(validatedProfile, "bilateral", 0, constraints);
      currentPose.current = initial;
      renderRig(localRig, initial, localRenderer, localScene, localCamera);
      const resize = () => {
        if (!renderer.current || !camera.current) return;
        const width = Math.max(1, hostNode.clientWidth); const height = Math.max(1, hostNode.clientHeight);
        renderer.current.setSize(width, height, false); camera.current.aspect = width / height; camera.current.updateProjectionMatrix();
        if (rig.current && scene.current && renderer.current && camera.current) renderRig(rig.current, currentPose.current ?? initial, renderer.current, scene.current, camera.current);
      };
      const observer = new ResizeObserver(resize); observer.observe(hostNode); resize();
      const onContextLost = (event: Event) => { event.preventDefault(); const failure: MovementIntegrationError = { code: "viewer_unavailable", message: "3D rendering stopped. Retry this preview or continue with the movement assessment without it.", recoverable: true }; setProblem(failure.message); notifyError(callbacks.current.onError, failure); };
      localRenderer.domElement.addEventListener("webglcontextlost", onContextLost);
      try { callbacks.current.onReady?.(); } catch { /* host callbacks must not interrupt viewer setup */ }
      readyFrame.current = requestAnimationFrame(() => { if (hostNode.isConnected) { setReady(true); setProblem(""); } });
      return () => {
        observer.disconnect(); localRenderer.domElement.removeEventListener("webglcontextlost", onContextLost); cancelAnimationFrame(animation.current);
        if (readyFrame.current !== null) cancelAnimationFrame(readyFrame.current);
        localScene.traverse((object) => {
          if (object instanceof THREE.Mesh) { object.geometry.dispose(); const materials = Array.isArray(object.material) ? object.material : [object.material]; materials.forEach((material) => material.dispose()); }
        });
        localRenderer.dispose(); localRenderer.forceContextLoss();
        if (hostNode.contains(localRenderer.domElement)) hostNode.removeChild(localRenderer.domElement);
        renderer.current = null; scene.current = null; camera.current = null; rig.current = null; currentPose.current = null;
      };
    } catch (cause) {
      const failure: MovementIntegrationError = { code: "viewer_unavailable", message: cause instanceof Error ? "WebGL could not render the procedural model. Use the 2D reference and live assessment instead." : "3D preview is unavailable in this browser.", recoverable: true };
      readyFrame.current = requestAnimationFrame(() => { if (hostNode.isConnected) { setReady(false); setProblem(failure.message); } });
      notifyError(callbacks.current.onError, failure);
      return;
    }
  }, [validatedProfile, targets, view, constraints, retryKey]);

  useEffect(() => {
    cancelAnimationFrame(animation.current);
    if (!playing || !validatedMotion || !targets.length || !rig.current || !renderer.current || !scene.current || !camera.current) return;
    const initialSync = synchronizedRef.current;
    const offset = initialSync ? playbackPosition(initialSync.clock, performance.now()) : playhead.current;
    const start = performance.now() - offset;
    let done = false;
    const tick = (now: number) => {
      const liveSync = synchronizedRef.current;
      const time = liveSync ? playbackPosition(liveSync.clock, now) : Math.min(validatedMotion.durationMs, now - start);
      const sample = interpolateReference(validatedMotion, time);
      if (sample && validatedProfile && rig.current && renderer.current && scene.current && camera.current) {
        const pose = retargetReferenceFrame(sample, validatedProfile, validatedMotion.affectedSide, constraints);
        if (pose) { currentPose.current = pose; renderRig(rig.current, pose, renderer.current, scene.current, camera.current); }
      }
      if (!liveSync) playhead.current = time;
      if (time >= validatedMotion.durationMs && !done) {
        done = true; playhead.current = 0;
        try {
          if (liveSync) liveSync.onPlaybackEnd();
          else callbacks.current.onPlaybackEnd?.();
        } catch { /* host callbacks must not interrupt playback cleanup */ }
        return;
      }
      animation.current = requestAnimationFrame(tick);
    };
    animation.current = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(animation.current); if (!done) playhead.current = Math.min(validatedMotion.durationMs, Math.max(offset, performance.now() - start)); };
  }, [playing, synchronized?.clock, synchronized?.playing, validatedMotion, validatedProfile, targets, constraints]);

  useEffect(() => {
    const liveSync = synchronizedRef.current;
    if (!liveSync || liveSync.playing || !validatedMotion || !validatedProfile || !rig.current || !renderer.current || !scene.current || !camera.current) return;
    const sample = interpolateReference(validatedMotion, liveSync.positionMs);
    const pose = sample && retargetReferenceFrame(sample, validatedProfile, validatedMotion.affectedSide, constraints);
    if (!pose || !rig.current || !renderer.current || !scene.current || !camera.current) return;
    currentPose.current = pose;
    renderRig(rig.current, pose, renderer.current, scene.current, camera.current);
  }, [synchronized?.positionMs, synchronized?.playing, validatedMotion, validatedProfile, constraints]);

  if (!validatedProfile) return <p className={styles.fallback} role="status">A valid patient calibration is required for the proportional 3D preview. The live 2D movement assessment can still be used.</p>;
  const viewer = <section className={styles.viewer} aria-label="Patient-specific proportional movement preview">
    <div className={styles.toolbar}>
      <label htmlFor="twin-view">View angle</label>
      <select id="twin-view" value={view} onChange={(event) => setView(event.target.value as View)}><option value="front">Front</option><option value="quarter">Quarter turn</option><option value="side">Side</option></select>
      {motion && <span>{validatedMotion ? `${validatedMotion.affectedSide === "bilateral" ? "Both anatomical arms" : `Anatomical ${validatedMotion.affectedSide} arm`} · reference timing preserved${constraints ? " · prescribed range applied" : ""}` : "Reference preview unavailable"}</span>}
    </div>
    <div className={styles.surfaceWrap}>
      <div className={`${styles.surface} ${comparisonLayout ? "kinora-comparison-stage" : ""}`} ref={host} aria-busy={!ready && !problem} />
      {!ready && !problem && <span className={styles.loading} role="status">Preparing proportional model…</span>}
    </div>
    {problem && <div className={styles.error} role="alert"><p>{problem}</p><button type="button" className="auth-submit" onClick={() => { setProblem(""); setReady(false); setRetryKey((value) => value + 1); }}>Retry 3D preview</button></div>}
    {!motion && <p className={styles.caption}>Neutral procedural model · relative proportions only · not an anatomical reconstruction.</p>}
    {motion && !validatedMotion && <p className={styles.caption} role="status">The stored reference is invalid or incompatible; the model remains in a neutral pose.</p>}
  </section>;
  return manageFullscreen ? <FullscreenRegion label="personalized three-dimensional movement model" className={styles.fullscreen}>{viewer}</FullscreenRegion> : viewer;
}
