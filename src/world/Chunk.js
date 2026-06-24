/**
 * Chunk System - Manages 16x256x16 voxel chunks with efficient meshing
 */

import { BlockType, isSolid, isTransparent, getLightEmission } from '../core/BlockTypes.js';

export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 256;
export const CHUNK_VOLUME = CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE;

/**
 * Chunk class representing a 16x256x16 section of the world
 */
export class Chunk {
  constructor(chunkX, chunkZ) {
    this.chunkX = chunkX;
    this.chunkZ = chunkZ;
    this.blocks = new Uint8Array(CHUNK_VOLUME);
    this.blockLight = new Uint8Array(CHUNK_VOLUME);
    this.skyLight = new Uint8Array(CHUNK_VOLUME);
    this.heightMap = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    this.biomeData = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    this.meshDirty = true;
    this.lightDirty = true;
    this.loaded = false;
    this.modified = false;
    this.tickCount = 0;
    
    // Initialize with air
    this.blocks.fill(BlockType.AIR);
    this.blockLight.fill(0);
    this.skyLight.fill(15);
  }
  
  /**
   * Get block index from local coordinates
   */
  getIndex(x, y, z) {
    if (x < 0 || x >= CHUNK_SIZE || y < 0 || y >= CHUNK_HEIGHT || z < 0 || z >= CHUNK_SIZE) {
      return -1;
    }
    return x + z * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE;
  }
  
  /**
   * Get block ID at local coordinates
   */
  getBlock(x, y, z) {
    const idx = this.getIndex(x, y, z);
    if (idx === -1) return BlockType.AIR;
    return this.blocks[idx];
  }
  
  /**
   * Set block ID at local coordinates
   */
  setBlock(x, y, z, blockId, updateNeighbors = true) {
    const idx = this.getIndex(x, y, z);
    if (idx === -1) return false;
    
    const oldBlock = this.blocks[idx];
    if (oldBlock === blockId) return false;
    
    this.blocks[idx] = blockId;
    this.meshDirty = true;
    this.modified = true;
    
    // Update heightmap if needed
    this.updateHeightMap(x, z);
    
    // Light updates
    if (isTransparent(oldBlock) !== isTransparent(blockId)) {
      this.lightDirty = true;
    }
    
    return true;
  }
  
  /**
   * Get block light level
   */
  getBlockLight(x, y, z) {
    const idx = this.getIndex(x, y, z);
    if (idx === -1) return 0;
    return this.blockLight[idx];
  }
  
  /**
   * Set block light level
   */
  setBlockLight(x, y, z, level) {
    const idx = this.getIndex(x, y, z);
    if (idx === -1) return;
    this.blockLight[idx] = Math.max(0, Math.min(15, level));
  }
  
  /**
   * Get sky light level
   */
  getSkyLight(x, y, z) {
    const idx = this.getIndex(x, y, z);
    if (idx === -1) return 15;
    return this.skyLight[idx];
  }
  
  /**
   * Set sky light level
   */
  setSkyLight(x, y, z, level) {
    const idx = this.getIndex(x, y, z);
    if (idx === -1) return;
    this.skyLight[idx] = Math.max(0, Math.min(15, level));
  }
  
  /**
   * Update heightmap for a column
   */
  updateHeightMap(x, z) {
    let height = CHUNK_HEIGHT - 1;
    while (height >= 0 && this.getBlock(x, height, z) === BlockType.AIR) {
      height--;
    }
    this.heightMap[x + z * CHUNK_SIZE] = Math.max(0, height);
  }
  
  /**
   * Get height at local x, z
   */
  getHeight(x, z) {
    if (x < 0 || x >= CHUNK_SIZE || z < 0 || z >= CHUNK_SIZE) return 0;
    return this.heightMap[x + z * CHUNK_SIZE];
  }
  
  /**
   * Check if face should be rendered (neighbor is transparent or out of bounds)
   */
  shouldRenderFace(x, y, z, dx, dy, dz, neighborChunkGetter) {
    const nx = x + dx;
    const ny = y + dy;
    const nz = z + dz;
    
    // Check if neighbor is in this chunk
    if (nx >= 0 && nx < CHUNK_SIZE && ny >= 0 && ny < CHUNK_HEIGHT && nz >= 0 && nz < CHUNK_SIZE) {
      const neighborBlock = this.getBlock(nx, ny, nz);
      return isTransparent(neighborBlock);
    }
    
    // Neighbor is in another chunk
    if (neighborChunkGetter) {
      const worldX = this.chunkX * CHUNK_SIZE + x;
      const worldZ = this.chunkZ * CHUNK_SIZE + z;
      const neighborWorldX = worldX + dx;
      const neighborWorldZ = worldZ + dz;
      const neighborChunkX = Math.floor(neighborWorldX / CHUNK_SIZE);
      const neighborChunkZ = Math.floor(neighborWorldZ / CHUNK_SIZE);
      
      const neighborChunk = neighborChunkGetter(neighborChunkX, neighborChunkZ);
      if (neighborChunk) {
        const localNX = ((neighborWorldX % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        const localNZ = ((neighborWorldZ % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        const neighborBlock = neighborChunk.getBlock(localNX, ny, localNZ);
        return isTransparent(neighborBlock);
      }
    }
    
    return true;
  }
  
  /**
   * Mark chunk as needing mesh update
   */
  markDirty() {
    this.meshDirty = true;
  }
  
  /**
   * Mark chunk as loaded
   */
  markLoaded() {
    this.loaded = true;
  }
  
  /**
   * Get serialized data for saving
   */
  serialize() {
    return {
      chunkX: this.chunkX,
      chunkZ: this.chunkZ,
      blocks: Array.from(this.blocks),
      blockLight: Array.from(this.blockLight),
      skyLight: Array.from(this.skyLight),
      heightMap: Array.from(this.heightMap),
      biomeData: Array.from(this.biomeData),
    };
  }
  
  /**
   * Load from serialized data
   */
  deserialize(data) {
    if (data.blocks) this.blocks = new Uint8Array(data.blocks);
    if (data.blockLight) this.blockLight = new Uint8Array(data.blockLight);
    if (data.skyLight) this.skyLight = new Uint8Array(data.skyLight);
    if (data.heightMap) this.heightMap = new Uint8Array(data.heightMap);
    if (data.biomeData) this.biomeData = new Uint8Array(data.biomeData);
    this.loaded = true;
    this.meshDirty = true;
    this.lightDirty = true;
  }
}

/**
 * Face culling optimization - precomputed face visibility
 */
export const FACE_OFFSETS = [
  { dx: 1, dy: 0, dz: 0, name: 'right' },
  { dx: -1, dy: 0, dz: 0, name: 'left' },
  { dx: 0, dy: 1, dz: 0, name: 'top' },
  { dx: 0, dy: -1, dz: 0, name: 'bottom' },
  { dx: 0, dy: 0, dz: 1, name: 'front' },
  { dx: 0, dy: 0, dz: -1, name: 'back' },
];

/**
 * UV coordinates for different block types (simplified)
 */
export const BLOCK_UVS = {
  [BlockType.GRASS_BLOCK]: { top: [0, 0], bottom: [2, 0], side: [3, 0] },
  [BlockType.DIRT]: { all: [2, 0] },
  [BlockType.STONE]: { all: [1, 0] },
  [BlockType.COBBLESTONE]: { all: [0, 1] },
  [BlockType.WOOD_OAK]: { top: [4, 0], bottom: [4, 0], side: [3, 1] },
  [BlockType.LEAVES_OAK]: { all: [2, 1] },
  [BlockType.PLANKS_OAK]: { all: [4, 1] },
  [BlockType.BEDROCK]: { all: [1, 1] },
  [BlockType.SAND]: { all: [3, 2] },
  [BlockType.GRAVEL]: { all: [4, 2] },
  [BlockType.WATER]: { all: [0, 3], transparent: true },
  [BlockType.LAVA]: { all: [1, 3], transparent: true },
};

/**
 * Get UV coordinates for a block face
 */
export function getBlockUVs(blockId, face) {
  const uvs = BLOCK_UVS[blockId];
  if (!uvs) return { u: 0, v: 0 };
  
  if (uvs.all) {
    return { u: uvs.all[0], v: uvs.all[1] };
  }
  
  if (face === 'top' && uvs.top) {
    return { u: uvs.top[0], v: uvs.top[1] };
  }
  if (face === 'bottom' && uvs.bottom) {
    return { u: uvs.bottom[0], v: uvs.bottom[1] };
  }
  if (['right', 'left', 'front', 'back'].includes(face) && uvs.side) {
    return { u: uvs.side[0], v: uvs.side[1] };
  }
  
  return { u: 0, v: 0 };
}
