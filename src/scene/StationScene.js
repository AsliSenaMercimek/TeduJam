import * as THREE from 'three';
import { createStationModules } from './modules.js';
import { createStationBots } from './bots.js';
import { createReturnCapsule } from './capsule.js';
import { createSpaceEnvironment } from './environment.js';
import { SCENE_PALETTE } from './theme.js';

/**
 * Saf Three.js 3D İzometrik Aurora-26 İstasyon Sahnesi.
 *
 * Mimari Kural: React ve simülasyon motorundan tamamen bağımsızdır.
 * Yalnızca updateState(state, options) ile görsel durum alır ve
 * onModuleSelect(moduleId) callback'ini tetikler.
 */
export class StationScene {
  constructor(container, options = {}) {
    if (!container) {
      throw new Error('StationScene: container DOM öğesi gereklidir.');
    }

    this.container = container;
    this.labelLayer = options.labelLayer || null;
    this.onModuleSelect = options.onModuleSelect || (() => {});
    this.onContextLost = options.onContextLost || (() => {});
    this.reducedMotion = Boolean(options.reducedMotion);

    this.disposed = false;
    this.rafId = null;
    this.clockStart = performance.now();
    this.lastFrameTime = this.clockStart;
    this.frustumSize = 11.4;

    // 1. WebGLRenderer kurulumu
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(SCENE_PALETTE.background, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.outline = 'none';
    this.container.appendChild(this.renderer.domElement);

    // 2. Sahne & Sis
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(SCENE_PALETTE.background);
    this.scene.fog = new THREE.FogExp2(SCENE_PALETTE.fog, 0.012);

    // 3. Ortografik İzometrik Kamera
    const { width, height } = this._getSize();
    const aspect = width / Math.max(height, 1);
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      0.1,
      120
    );
    this.cameraBasePos = new THREE.Vector3(18, 16, 18);
    this.cameraLookTarget = new THREE.Vector3(0, 0.25, 0.2);
    this.camera.position.copy(this.cameraBasePos);
    this.camera.lookAt(this.cameraLookTarget);

    // 4. Işıklandırma (düşük maliyetli, yüksek okunabilirlik)
    this._setupLights();

    // 5. İstasyon Modülleri (6 oda + koridorlar + etiketler)
    this.stationModules = createStationModules({
      labelLayer: this.labelLayer,
      onLabelClick: (moduleId) => this.onModuleSelect(moduleId),
    });
    this.scene.add(this.stationModules.root);

    // Issue #5 alt sistemleri: uzay/Noel ortamı, 3 micro-bot ve dönüş kapsülü
    this.subsystems = [];
    this.environment = createSpaceEnvironment();
    this.bots = createStationBots();
    this.capsule = createReturnCapsule();
    this.registerSubsystem(this.environment);
    this.registerSubsystem(this.bots);
    this.registerSubsystem(this.capsule);

    // 6. Raycaster & Etkileşim
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this._pointerDownPos = { x: 0, y: 0 };

    // 7. Olay dinleyicileri
    this._bindEvents();
    this.handleResize();

    // 8. Animasyon döngüsünü başlat (yalnızca görsel, simülasyon saatini etkilemez)
    this._animate = this._animate.bind(this);
    this.rafId = requestAnimationFrame(this._animate);
  }

  _setupLights() {
    const ambient = new THREE.AmbientLight(SCENE_PALETTE.ambientLight, 0.72);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(
      SCENE_PALETTE.hemiSky,
      SCENE_PALETTE.hemiGround,
      0.55
    );
    hemi.position.set(0, 20, 0);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(SCENE_PALETTE.keyLight, 1.15);
    keyLight.position.set(14, 22, 10);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(SCENE_PALETTE.rimLight, 0.55);
    rimLight.position.set(-16, 10, -14);
    this.scene.add(rimLight);
  }

  _getSize() {
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 500;
    return { width, height };
  }

  _bindEvents() {
    const canvas = this.renderer.domElement;

    this._onPointerMove = (event) => {
      if (this.disposed) return;
      const moduleId = this._pickModule(event);
      this.stationModules.setHovered(moduleId);
      canvas.style.cursor = moduleId ? 'pointer' : 'default';
    };

    this._onPointerDown = (event) => {
      this._pointerDownPos = { x: event.clientX, y: event.clientY };
    };

    this._onPointerUp = (event) => {
      if (this.disposed) return;
      const dx = event.clientX - this._pointerDownPos.x;
      const dy = event.clientY - this._pointerDownPos.y;
      if (dx * dx + dy * dy > 36) return; // sürükleme ise tıklama sayma

      const moduleId = this._pickModule(event);
      if (moduleId) {
        this.onModuleSelect(moduleId);
      }
    };

    this._onPointerLeave = () => {
      if (this.disposed) return;
      this.stationModules.setHovered(null);
      canvas.style.cursor = 'default';
    };

    this._onWebGLContextLost = (event) => {
      event.preventDefault();
      if (!this.disposed) {
        this.onContextLost();
      }
    };

    this._onWindowResize = () => this.handleResize();

    canvas.addEventListener('pointermove', this._onPointerMove);
    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointerup', this._onPointerUp);
    canvas.addEventListener('pointerleave', this._onPointerLeave);
    canvas.addEventListener('webglcontextlost', this._onWebGLContextLost, false);
    window.addEventListener('resize', this._onWindowResize);

    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => this.handleResize());
      this._resizeObserver.observe(this.container);
    }
  }

  _pickModule(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointerNDC.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.stationModules.interactiveMeshes,
      false
    );
    if (hits.length > 0 && hits[0].object?.userData?.moduleId) {
      return hits[0].object.userData.moduleId;
    }
    return null;
  }

  /**
   * Harici alt sistem eklemek için (bots, capsule, environment).
   */
  registerSubsystem(subsystem) {
    if (!subsystem) return;
    if (subsystem.root) {
      this.scene.add(subsystem.root);
    }
    this.subsystems.push(subsystem);
  }

  /**
   * React/App tarafından gelen güncel simülasyon durumunu sahneye yansıtır.
   */
  updateState(state, { selectedModuleId = null, lastEvent = null } = {}) {
    if (this.disposed || !state) return;

    if (state.modules) {
      this.stationModules.updateModules(state.modules);
    }
    if (selectedModuleId !== undefined) {
      this.stationModules.setSelected(selectedModuleId);
    }

    this.subsystems.forEach((sub) => {
      if (typeof sub.updateState === 'function') {
        sub.updateState(state, { selectedModuleId, lastEvent });
      }
    });
  }

  setSelectedModule(moduleId) {
    if (this.disposed) return;
    this.stationModules.setSelected(moduleId);
  }

  setReducedMotion(enabled) {
    this.reducedMotion = Boolean(enabled);
    if (this.reducedMotion) {
      this.camera.position.copy(this.cameraBasePos);
      this.camera.lookAt(this.cameraLookTarget);
    }
  }

  handleResize() {
    if (this.disposed) return;
    const { width, height } = this._getSize();
    const aspect = width / Math.max(height, 1);

    // Dar/mobil ekranlarda istasyonun yanlardan kesilmemesi için frustum'u uyarla
    const adaptiveFrustum = aspect < 1.15 ? this.frustumSize / Math.max(aspect, 0.72) : this.frustumSize;

    this.camera.left = (-adaptiveFrustum * aspect) / 2;
    this.camera.right = (adaptiveFrustum * aspect) / 2;
    this.camera.top = adaptiveFrustum / 2;
    this.camera.bottom = -adaptiveFrustum / 2;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height, false);
    this.stationModules.updateLabelPositions(this.camera, width, height);
  }

  _animate(now) {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this._animate);

    const deltaSec = Math.min((now - this.lastFrameTime) / 1000, 0.1);
    const elapsedSec = (now - this.clockStart) / 1000;
    this.lastFrameTime = now;

    // Çok hafif kamera nefes alma hareketi (reducedMotion'da kapalı)
    if (!this.reducedMotion) {
      this.camera.position.x = this.cameraBasePos.x + Math.sin(elapsedSec * 0.25) * 0.18;
      this.camera.position.y = this.cameraBasePos.y + Math.cos(elapsedSec * 0.2) * 0.1;
      this.camera.lookAt(this.cameraLookTarget);
    }

    this.stationModules.update(elapsedSec, this.reducedMotion);

    this.subsystems.forEach((sub) => {
      if (typeof sub.update === 'function') {
        sub.update(elapsedSec, deltaSec, this.reducedMotion);
      }
    });

    this.renderer.render(this.scene, this.camera);

    const { width, height } = this._getSize();
    this.stationModules.updateLabelPositions(this.camera, width, height);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointermove', this._onPointerMove);
    canvas.removeEventListener('pointerdown', this._onPointerDown);
    canvas.removeEventListener('pointerup', this._onPointerUp);
    canvas.removeEventListener('pointerleave', this._onPointerLeave);
    canvas.removeEventListener('webglcontextlost', this._onWebGLContextLost, false);
    window.removeEventListener('resize', this._onWindowResize);

    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }

    this.stationModules.dispose();
    this.subsystems.forEach((sub) => {
      if (typeof sub.dispose === 'function') {
        sub.dispose();
      }
    });
    this.subsystems = [];

    this.renderer.dispose();
    if (canvas.parentNode) {
      canvas.parentNode.removeChild(canvas);
    }
  }
}
