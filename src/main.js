/**
 * Main Game Entry Point - Minecraft Overworld Clone
 * Initializes all game systems and starts the game loop
 */

import * as THREE from 'three';
import { World } from './world/World.js';
import { Player } from './entities/Player.js';
import { Renderer } from './rendering/Renderer.js';
import { InputHandler } from './systems/InputHandler.js';
import { Physics } from './systems/Physics.js';
import { Inventory } from './systems/Inventory.js';
import { UIManager } from './ui/UIManager.js';

class Game {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.loadingScreen = document.getElementById('loading-screen');
    
    // Core systems
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.world = null;
    this.player = null;
    this.input = null;
    this.physics = null;
    this.inventory = null;
    this.ui = null;
    
    // Game state
    this.isRunning = false;
    this.isPaused = false;
    this.lastTime = 0;
    this.deltaTime = 0;
    this.frameCount = 0;
    this.fps = 0;
    this.fpsUpdateTime = 0;
    
    // Configuration
    this.renderDistance = 8; // chunks
    this.targetFPS = 60;
  }
  
  async init() {
    console.log('Initializing Minecraft Overworld...');
    
    // Initialize Three.js scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87CEEB); // Sky blue
    this.scene.fog = new THREE.Fog(0x87CEEB, 100, this.renderDistance * 16);
    
    // Initialize camera
    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 100, 0);
    
    // Initialize renderer
    this.renderer = new Renderer(this.container);
    await this.renderer.init();
    
    // Initialize world
    this.world = new World(this.renderDistance);
    await this.world.init();
    
    // Add world meshes to scene
    this.world.addToScene(this.scene);
    
    // Initialize player
    this.player = new Player(this.camera);
    this.player.spawn(this.world.getSpawnPoint());
    
    // Initialize physics
    this.physics = new Physics(this.world);
    
    // Initialize inventory
    this.inventory = new Inventory();
    
    // Initialize UI
    this.ui = new UIManager(this.inventory);
    this.ui.init();
    
    // Initialize input handler
    this.input = new InputHandler(this, this.player, this.inventory);
    this.input.init();
    
    // Setup lighting
    this.setupLighting();
    
    // Hide loading screen
    setTimeout(() => {
      this.loadingScreen.classList.add('hidden');
    }, 1000);
    
    // Start game loop
    this.isRunning = true;
    this.lastTime = performance.now();
    this.requestAnimationFrame();
    
    console.log('Game initialized successfully!');
  }
  
  setupLighting() {
    // Ambient light (sky light)
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambientLight);
    
    // Directional light (sun)
    const sunLight = new THREE.DirectionalLight(0xffffff, 0.8);
    sunLight.position.set(100, 200, 100);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 500;
    sunLight.shadow.camera.left = -100;
    sunLight.shadow.camera.right = 100;
    sunLight.shadow.camera.top = 100;
    sunLight.shadow.camera.bottom = -100;
    this.scene.add(sunLight);
    
    // Hemisphere light for better sky/ground contrast
    const hemiLight = new THREE.HemisphereLight(0x87CEEB, 0x3d5c3d, 0.3);
    this.scene.add(hemiLight);
  }
  
  requestAnimationFrame() {
    if (!this.isRunning) return;
    requestAnimationFrame((time) => this.gameLoop(time));
  }
  
  gameLoop(currentTime) {
    if (!this.isRunning || this.isPaused) {
      this.requestAnimationFrame();
      return;
    }
    
    this.deltaTime = (currentTime - this.lastTime) / 1000;
    this.lastTime = currentTime;
    
    // Cap delta time to prevent physics explosions
    const dt = Math.min(this.deltaTime, 0.1);
    
    // Update FPS counter
    this.frameCount++;
    if (currentTime - this.fpsUpdateTime >= 1000) {
      this.fps = this.frameCount;
      this.frameCount = 0;
      this.fpsUpdateTime = currentTime;
      this.updateDebugInfo();
    }
    
    // Update systems
    this.update(dt);
    this.render();
    
    this.requestAnimationFrame();
  }
  
  update(dt) {
    // Update player
    this.player.update(dt, this.world);
    
    // Update physics
    this.physics.update(dt, this.player);
    
    // Update world (block ticks, fluid flow, etc.)
    this.world.update(dt);
    
    // Update camera position based on player
    this.camera.position.copy(this.player.position);
    
    // Update fog based on player position
    this.scene.fog.near = 0;
    this.scene.fog.far = this.renderDistance * 16;
    
    // Update chunk loading based on player position
    this.world.updateChunks(Math.floor(this.player.position.x / 16), 
                           Math.floor(this.player.position.z / 16));
    
    // Update UI
    this.ui.update(dt);
  }
  
  render() {
    this.renderer.render(this.scene, this.camera);
  }
  
  updateDebugInfo() {
    const fpsEl = document.getElementById('fps-counter');
    const chunkEl = document.getElementById('chunk-coords');
    const posEl = document.getElementById('player-pos');
    const entityEl = document.getElementById('entity-count');
    const chunkCountEl = document.getElementById('chunk-count');
    
    if (fpsEl) fpsEl.textContent = this.fps;
    
    if (chunkEl && this.player) {
      const cx = Math.floor(this.player.position.x / 16);
      const cz = Math.floor(this.player.position.z / 16);
      chunkEl.textContent = `${cx}, ${cz}`;
    }
    
    if (posEl && this.player) {
      posEl.textContent = `${this.player.position.x.toFixed(2)}, ${this.player.position.y.toFixed(2)}, ${this.player.position.z.toFixed(2)}`;
    }
    
    if (entityEl) {
      entityEl.textContent = this.world.entities.length;
    }
    
    if (chunkCountEl) {
      chunkCountEl.textContent = Object.keys(this.world.chunks).length;
    }
  }
  
  togglePause() {
    this.isPaused = !this.isPaused;
    const pauseMenu = document.getElementById('pause-menu');
    if (pauseMenu) {
      pauseMenu.classList.toggle('open', this.isPaused);
    }
    
    if (this.isPaused) {
      this.input.releasePointerLock();
    } else {
      this.input.requestPointerLock();
    }
  }
  
  stop() {
    this.isRunning = false;
    this.world.cleanup();
    this.renderer.cleanup();
  }
}

// Start the game
let game = null;

window.addEventListener('DOMContentLoaded', () => {
  game = new Game();
  game.init().catch(console.error);
});

// Handle window resize
window.addEventListener('resize', () => {
  if (game && game.renderer) {
    game.renderer.onWindowResize();
  }
});

// Export for testing
export { Game };
