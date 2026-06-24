/**
 * World System - Manages all chunks, entities, and world simulation
 */

import { Chunk, CHUNK_SIZE, CHUNK_HEIGHT } from './Chunk.js';
import { WorldGenerator } from './WorldGenerator.js';
import { BlockType } from '../core/BlockTypes.js';

export class World {
  constructor(renderDistance = 8) {
    this.chunks = new Map();
    this.entities = [];
    this.pendingChunkUpdates = [];
    this.renderDistance = renderDistance;
    this.generator = new WorldGenerator(12345); // Fixed seed for consistency
    this.spawnPoint = { x: 0, y: 100, z: 0 };
    this.dayTime = 0;
    this.weatherState = 'clear';
    this.weatherTimer = 0;
  }
  
  async init() {
    console.log('Initializing world...');
    
    // Generate initial chunks around spawn
    const centerChunkX = 0;
    const centerChunkZ = 0;
    
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const cx = centerChunkX + dx;
        const cz = centerChunkZ + dz;
        this.generateChunk(cx, cz);
      }
    }
    
    // Find spawn point
    this.findSpawnPoint();
    
    console.log('World initialized with', this.chunks.size, 'chunks');
  }
  
  /**
   * Generate or load a chunk
   */
  generateChunk(chunkX, chunkZ) {
    const key = `${chunkX},${chunkZ}`;
    
    if (this.chunks.has(key)) {
      return this.chunks.get(key);
    }
    
    // Try to load from save first
    const savedData = this.loadChunk(chunkX, chunkZ);
    let chunk;
    
    if (savedData) {
      chunk = new Chunk(chunkX, chunkZ);
      chunk.deserialize(savedData);
    } else {
      chunk = this.generator.generateChunk(chunkX, chunkZ);
    }
    
    this.chunks.set(key, chunk);
    return chunk;
  }
  
  /**
   * Get chunk at chunk coordinates
   */
  getChunk(chunkX, chunkZ) {
    const key = `${chunkX},${chunkZ}`;
    return this.chunks.get(key);
  }
  
  /**
   * Get block at world coordinates
   */
  getBlock(worldX, worldY, worldZ) {
    if (worldY < 0 || worldY >= CHUNK_HEIGHT) {
      return BlockType.AIR;
    }
    
    const chunkX = Math.floor(worldX / CHUNK_SIZE);
    const chunkZ = Math.floor(worldZ / CHUNK_SIZE);
    const chunk = this.getChunk(chunkX, chunkZ);
    
    if (!chunk) {
      return BlockType.AIR;
    }
    
    const localX = ((worldX % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const localZ = ((worldZ % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    
    return chunk.getBlock(localX, worldY, localZ);
  }
  
  /**
   * Set block at world coordinates
   */
  setBlock(worldX, worldY, worldZ, blockId) {
    if (worldY < 0 || worldY >= CHUNK_HEIGHT) {
      return false;
    }
    
    const chunkX = Math.floor(worldX / CHUNK_SIZE);
    const chunkZ = Math.floor(worldZ / CHUNK_SIZE);
    const chunk = this.getChunk(chunkX, chunkZ);
    
    if (!chunk) {
      return false;
    }
    
    const localX = ((worldX % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const localZ = ((worldZ % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    
    const success = chunk.setBlock(localX, worldY, localZ, blockId);
    
    if (success) {
      // Mark neighboring chunks as dirty if on border
      if (localX === 0) this.markChunkDirty(chunkX - 1, chunkZ);
      if (localX === CHUNK_SIZE - 1) this.markChunkDirty(chunkX + 1, chunkZ);
      if (localZ === 0) this.markChunkDirty(chunkX, chunkZ - 1);
      if (localZ === CHUNK_SIZE - 1) this.markChunkDirty(chunkX, chunkZ + 1);
      
      // Save chunk
      this.saveChunk(chunk);
    }
    
    return success;
  }
  
  /**
   * Mark chunk as needing mesh update
   */
  markChunkDirty(chunkX, chunkZ) {
    const chunk = this.getChunk(chunkX, chunkZ);
    if (chunk) {
      chunk.markDirty();
    }
  }
  
  /**
   * Find spawn point (first safe location above ground)
   */
  findSpawnPoint() {
    const height = this.generator.getHeight(0, 0);
    this.spawnPoint = {
      x: 0.5,
      y: height + 2,
      z: 0.5,
    };
  }
  
  /**
   * Get spawn point
   */
  getSpawnPoint() {
    return { ...this.spawnPoint };
  }
  
  /**
   * Update chunks based on player position
   */
  updateChunks(playerChunkX, playerChunkZ) {
    // Load new chunks within render distance
    for (let dx = -this.renderDistance; dx <= this.renderDistance; dx++) {
      for (let dz = -this.renderDistance; dz <= this.renderDistance; dz++) {
        const cx = playerChunkX + dx;
        const cz = playerChunkZ + dz;
        
        // Skip if already loaded
        if (this.getChunk(cx, cz)) continue;
        
        // Check distance (circular render distance)
        if (dx * dx + dz * dz <= this.renderDistance * this.renderDistance) {
          this.generateChunk(cx, cz);
        }
      }
    }
    
    // Unload far chunks
    const chunksToRemove = [];
    for (const [key, chunk] of this.chunks) {
      const dx = chunk.chunkX - playerChunkX;
      const dz = chunk.chunkZ - playerChunkZ;
      
      if (dx * dx + dz * dz > (this.renderDistance + 2) ** 2) {
        // Save before unloading
        this.saveChunk(chunk);
        chunksToRemove.push(key);
      }
    }
    
    for (const key of chunksToRemove) {
      this.chunks.delete(key);
    }
  }
  
  /**
   * Add mesh to scene (called by renderer)
   */
  addToScene(scene) {
    // Renderer will handle adding chunk meshes
  }
  
  /**
   * Update world simulation
   */
  update(dt) {
    // Day/night cycle (20 minutes = 1200 seconds)
    this.dayTime += dt;
    if (this.dayTime >= 1200) {
      this.dayTime = 0;
    }
    
    // Weather system
    this.updateWeather(dt);
    
    // Random block ticks
    this.randomTick();
    
    // Entity updates
    for (const entity of this.entities) {
      entity.update(dt, this);
    }
  }
  
  /**
   * Update weather state
   */
  updateWeather(dt) {
    this.weatherTimer -= dt;
    
    if (this.weatherTimer <= 0) {
      // Change weather
      const rand = Math.random();
      if (rand < 0.7) {
        this.weatherState = 'clear';
      } else if (rand < 0.9) {
        this.weatherState = 'rain';
      } else {
        this.weatherState = 'thunder';
      }
      
      // New timer (5-30 minutes)
      this.weatherTimer = 300 + Math.random() * 1500;
    }
  }
  
  /**
   * Random tick for block updates (plant growth, fire spread, etc.)
   */
  randomTick() {
    // Only tick chunks near players
    const tickRate = 3; // blocks per chunk per second
    
    for (const chunk of this.chunks.values()) {
      for (let i = 0; i < tickRate; i++) {
        const x = Math.floor(Math.random() * CHUNK_SIZE);
        const y = Math.floor(Math.random() * CHUNK_HEIGHT);
        const z = Math.floor(Math.random() * CHUNK_SIZE);
        
        const block = chunk.getBlock(x, y, z);
        
        // Handle specific block ticks
        switch (block) {
          case BlockType.SAPLING_OAK:
            // Tree growth chance
            if (Math.random() < 0.001) {
              // Grow tree (simplified)
            }
            break;
          case BlockType.WHEAT:
          case BlockType.CARROT:
          case BlockType.POTATO:
            // Crop growth
            break;
          case BlockType.FIRE:
            // Fire spread
            break;
          case BlockType.ICE:
            // Ice melting
            break;
          case BlockType.LEAVES_OAK:
            // Leaf decay check
            break;
        }
      }
    }
  }
  
  /**
   * Raycast for block selection
   */
  raycast(origin, direction, maxDistance = 6) {
    const step = 0.1;
    const pos = origin.clone();
    
    for (let d = 0; d < maxDistance; d += step) {
      pos.add(direction.clone().multiplyScalar(step));
      
      const bx = Math.floor(pos.x);
      const by = Math.floor(pos.y);
      const bz = Math.floor(pos.z);
      
      const block = this.getBlock(bx, by, bz);
      
      if (block !== BlockType.AIR && block !== BlockType.WATER) {
        return {
          hit: true,
          position: { x: bx, y: by, z: bz },
          normal: this.calculateHitNormal(origin, pos),
          distance: d,
        };
      }
    }
    
    return { hit: false };
  }
  
  /**
   * Calculate hit normal from raycast
   */
  calculateHitNormal(origin, hit) {
    const dx = hit.x - origin.x;
    const dy = hit.y - origin.y;
    const dz = hit.z - origin.z;
    
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const absZ = Math.abs(dz);
    
    if (absX > absY && absX > absZ) {
      return { x: dx > 0 ? 1 : -1, y: 0, z: 0 };
    } else if (absY > absX && absY > absZ) {
      return { x: 0, y: dy > 0 ? 1 : -1, z: 0 };
    } else {
      return { x: 0, y: 0, z: dz > 0 ? 1 : -1 };
    }
  }
  
  /**
   * Save chunk to storage
   */
  saveChunk(chunk) {
    try {
      const data = chunk.serialize();
      localStorage.setItem(`chunk_${chunk.chunkX}_${chunk.chunkZ}`, JSON.stringify(data));
    } catch (e) {
      console.warn('Failed to save chunk:', e);
    }
  }
  
  /**
   * Load chunk from storage
   */
  loadChunk(chunkX, chunkZ) {
    try {
      const data = localStorage.getItem(`chunk_${chunkX}_${chunkZ}`);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.warn('Failed to load chunk:', e);
    }
    return null;
  }
  
  /**
   * Cleanup world resources
   */
  cleanup() {
    // Save all chunks
    for (const chunk of this.chunks.values()) {
      this.saveChunk(chunk);
    }
    
    this.chunks.clear();
    this.entities = [];
  }
}
