/**
 * Physics System - Handles collision detection and physics simulation
 */

import { BlockType } from '../core/BlockTypes.js';
import { CHUNK_SIZE, CHUNK_HEIGHT } from '../world/Chunk.js';

export class Physics {
  constructor(world) {
    this.world = world;
    
    // Physics constants
    this.gravity = 28.0;
    this.terminalVelocity = 78.4;
    this.playerWidth = 0.6;
    this.playerHeight = 1.8;
    this.playerEyeHeight = 1.62;
  }
  
  /**
   * Update physics for entities
   */
  update(dt, player) {
    // Player physics is handled in Player class
    // This handles other entities
    
    for (const entity of this.world.entities) {
      if (entity !== player) {
        this.updateEntity(entity, dt);
      }
    }
  }
  
  /**
   * Update entity physics
   */
  updateEntity(entity, dt) {
    // Apply gravity
    if (!entity.onGround) {
      entity.velocity.y -= this.gravity * dt;
      entity.velocity.y = Math.max(entity.velocity.y, -this.terminalVelocity);
    }
    
    // Apply velocity with collision
    this.moveWithCollision(entity, dt);
    
    // Check if on ground
    entity.onGround = this.checkOnGround(entity);
    
    if (entity.onGround) {
      entity.velocity.y = 0;
    }
  }
  
  /**
   * Move entity with collision detection
   */
  moveWithCollision(entity, dt) {
    const steps = 3;
    
    for (let i = 0; i < steps; i++) {
      // X movement
      if (entity.velocity.x !== 0) {
        const nextX = entity.position.x + entity.velocity.x * dt / steps;
        if (!this.checkEntityCollision(nextX, entity.position.y, entity.position.z, entity)) {
          entity.position.x = nextX;
        } else {
          entity.velocity.x = 0;
        }
      }
      
      // Y movement
      if (entity.velocity.y !== 0) {
        const nextY = entity.position.y + entity.velocity.y * dt / steps;
        if (!this.checkEntityCollision(entity.position.x, nextY, entity.position.z, entity)) {
          entity.position.y = nextY;
        } else {
          entity.velocity.y = 0;
        }
      }
      
      // Z movement
      if (entity.velocity.z !== 0) {
        const nextZ = entity.position.z + entity.velocity.z * dt / steps;
        if (!this.checkEntityCollision(entity.position.x, entity.position.y, nextZ, entity)) {
          entity.position.z = nextZ;
        } else {
          entity.velocity.z = 0;
        }
      }
    }
  }
  
  /**
   * Check collision at position for entity
   */
  checkEntityCollision(x, y, z, entity) {
    const halfWidth = entity.width / 2 || this.playerWidth / 2;
    const height = entity.height || this.playerHeight;
    
    // Check bounding box corners
    const points = [
      { x: x - halfWidth, y: y, z: z - halfWidth },
      { x: x + halfWidth, y: y, z: z - halfWidth },
      { x: x - halfWidth, y: y, z: z + halfWidth },
      { x: x + halfWidth, y: y, z: z + halfWidth },
      { x: x - halfWidth, y: y + height, z: z - halfWidth },
      { x: x + halfWidth, y: y + height, z: z - halfWidth },
      { x: x - halfWidth, y: y + height, z: z + halfWidth },
      { x: x + halfWidth, y: y + height, z: z + halfWidth },
    ];
    
    for (const point of points) {
      const bx = Math.floor(point.x);
      const by = Math.floor(point.y);
      const bz = Math.floor(point.z);
      
      const block = this.world.getBlock(bx, by, bz);
      
      if (this.isBlockSolid(block)) {
        return true;
      }
    }
    
    return false;
  }
  
  /**
   * Check if entity is on ground
   */
  checkOnGround(entity) {
    const halfWidth = entity.width / 2 || this.playerWidth / 2;
    const footY = entity.position.y - 0.1;
    
    const points = [
      { x: entity.position.x - halfWidth, z: entity.position.z - halfWidth },
      { x: entity.position.x + halfWidth, z: entity.position.z - halfWidth },
      { x: entity.position.x - halfWidth, z: entity.position.z + halfWidth },
      { x: entity.position.x + halfWidth, z: entity.position.z + halfWidth },
    ];
    
    for (const point of points) {
      const bx = Math.floor(point.x);
      const by = Math.floor(footY);
      const bz = Math.floor(point.z);
      
      const block = this.world.getBlock(bx, by, bz);
      
      if (this.isBlockSolid(block)) {
        return true;
      }
    }
    
    return false;
  }
  
  /**
   * Check if block is solid
   */
  isBlockSolid(blockId) {
    const nonSolidBlocks = [
      BlockType.AIR,
      BlockType.WATER,
      BlockType.LAVA,
      BlockType.TALL_GRASS,
      BlockType.FLOWER_DANDELION,
      BlockType.FLOWER_POPPY,
      BlockType.SAPLING_OAK,
      BlockType.TORCH,
    ];
    return !nonSolidBlocks.includes(blockId);
  }
  
  /**
   * Raycast for entity visibility
   */
  raycastEntities(from, to, excludeEntity) {
    const direction = to.clone().sub(from);
    const distance = direction.length();
    direction.normalize();
    
    for (const entity of this.world.entities) {
      if (entity === excludeEntity) continue;
      
      // Simple distance check first
      const entityDist = entity.position.distanceTo(from);
      if (entityDist > distance) continue;
      
      // Check if ray intersects entity bounding box
      if (this.rayIntersectsBox(from, direction, entity)) {
        return { hit: true, entity, distance: entityDist };
      }
    }
    
    return { hit: false };
  }
  
  /**
   * Check if ray intersects entity bounding box
   */
  rayIntersectsBox(origin, direction, entity) {
    const halfWidth = entity.width / 2 || this.playerWidth / 2;
    const height = entity.height || this.playerHeight;
    
    const minX = entity.position.x - halfWidth;
    const maxX = entity.position.x + halfWidth;
    const minY = entity.position.y;
    const maxY = entity.position.y + height;
    const minZ = entity.position.z - halfWidth;
    const maxZ = entity.position.z + halfWidth;
    
    // AABB intersection test
    let tMin = 0;
    let tMax = Infinity;
    
    // X axis
    if (Math.abs(direction.x) < 0.0001) {
      if (origin.x < minX || origin.x > maxX) return false;
    } else {
      let tx1 = (minX - origin.x) / direction.x;
      let tx2 = (maxX - origin.x) / direction.x;
      if (tx1 > tx2) [tx1, tx2] = [tx2, tx1];
      tMin = Math.max(tMin, tx1);
      tMax = Math.min(tMax, tx2);
      if (tMin > tMax) return false;
    }
    
    // Y axis
    if (Math.abs(direction.y) < 0.0001) {
      if (origin.y < minY || origin.y > maxY) return false;
    } else {
      let ty1 = (minY - origin.y) / direction.y;
      let ty2 = (maxY - origin.y) / direction.y;
      if (ty1 > ty2) [ty1, ty2] = [ty2, ty1];
      tMin = Math.max(tMin, ty1);
      tMax = Math.min(tMax, ty2);
      if (tMin > tMax) return false;
    }
    
    // Z axis
    if (Math.abs(direction.z) < 0.0001) {
      if (origin.z < minZ || origin.z > maxZ) return false;
    } else {
      let tz1 = (minZ - origin.z) / direction.z;
      let tz2 = (maxZ - origin.z) / direction.z;
      if (tz1 > tz2) [tz1, tz2] = [tz2, tz1];
      tMin = Math.max(tMin, tz1);
      tMax = Math.min(tMax, tz2);
      if (tMin > tMax) return false;
    }
    
    return tMax >= 0;
  }
  
  /**
   * Get fluid flow at position
   */
  getFluidFlow(x, y, z) {
    const block = this.world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z));
    
    if (block === BlockType.WATER || block === BlockType.LAVA) {
      // Simplified fluid flow calculation
      return { x: 0, y: -0.5, z: 0 };
    }
    
    return { x: 0, y: 0, z: 0 };
  }
}
