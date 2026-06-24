/**
 * Player Entity - Handles player movement, state, and interactions
 */

import * as THREE from 'three';

export class Player {
  constructor(camera) {
    this.camera = camera;
    
    // Position and velocity
    this.position = new THREE.Vector3(0, 100, 0);
    this.velocity = new THREE.Vector3(0, 0, 0);
    
    // Rotation (Euler angles for yaw/pitch)
    this.yaw = 0;
    this.pitch = 0;
    
    // Movement state
    this.isGrounded = false;
    this.isSneaking = false;
    this.isSprinting = false;
    this.isFlying = false;
    this.isSwimming = false;
    
    // Movement speeds
    this.walkSpeed = 4.317; // blocks per second
    this.sprintSpeed = 5.612;
    this.sneakSpeed = 1.295;
    this.flySpeed = 10.8;
    this.swimSpeed = 2.0;
    this.jumpForce = 8.0;
    
    // Physics constants
    this.gravity = 28.0; // blocks/s²
    this.terminalVelocity = 78.4;
    this.friction = 0.9;
    this.airFriction = 0.95;
    
    // Player dimensions
    this.height = 1.8;
    this.width = 0.6;
    this.eyeHeight = 1.62;
    
    // Health and hunger
    this.health = 20;
    this.maxHealth = 20;
    this.hunger = 20;
    this.maxHunger = 20;
    this.saturation = 5.0;
    this.exhaustion = 0.0;
    
    // Experience
    this.experience = 0;
    this.level = 0;
    this.progress = 0;
    
    // Inventory reference (set externally)
    this.inventory = null;
    this.selectedSlot = 0;
    
    // Interaction state
    this.isBreaking = false;
    this.isPlacing = false;
    this.breakProgress = 0;
    this.currentBlock = null;
    
    // Status effects
    this.effects = [];
    
    // Input state
    this.moveForward = false;
    this.moveBackward = false;
    this.moveLeft = false;
    this.moveRight = false;
    this.jump = false;
    this.sneak = false;
    this.sprint = false;
  }
  
  /**
   * Spawn at position
   */
  spawn(position) {
    this.position.set(position.x, position.y, position.z);
    this.velocity.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.updateCameraRotation();
  }
  
  /**
   * Update player state
   */
  update(dt, world) {
    // Apply input to movement
    this.applyMovement(dt, world);
    
    // Apply gravity
    this.applyGravity(dt);
    
    // Apply velocity with collision detection
    this.applyPhysics(dt, world);
    
    // Update status effects
    this.updateEffects(dt);
    
    // Update hunger/exhaustion
    this.updateHunger(dt);
    
    // Check for drowning/lava damage
    this.checkEnvironmentalDamage(world);
    
    // Regenerate health if conditions met
    this.regenerateHealth(dt);
  }
  
  /**
   * Apply movement based on input
   */
  applyMovement(dt, world) {
    const speed = this.getMovementSpeed();
    
    // Calculate movement direction relative to camera
    const forward = new THREE.Vector3(0, 0, -1);
    forward.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    
    const right = new THREE.Vector3(1, 0, 0);
    right.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    
    // Movement vector
    const moveDir = new THREE.Vector3(0, 0, 0);
    
    if (this.moveForward) moveDir.add(forward);
    if (this.moveBackward) moveDir.sub(forward);
    if (this.moveRight) moveDir.add(right);
    if (this.moveLeft) moveDir.sub(right);
    
    // Normalize and apply speed
    if (moveDir.length() > 0) {
      moveDir.normalize().multiplyScalar(speed);
      
      // Apply friction
      const friction = this.isGrounded ? this.friction : this.airFriction;
      this.velocity.x = this.velocity.x * friction + moveDir.x * dt * (1 - friction);
      this.velocity.z = this.velocity.z * friction + moveDir.z * dt * (1 - friction);
    }
    
    // Jump
    if (this.jump && this.isGrounded) {
      this.velocity.y = this.jumpForce;
      this.isGrounded = false;
      
      // Add exhaustion for jumping
      this.exhaustion += 0.05;
    }
    
    // Flying
    if (this.isFlying) {
      if (this.jump) this.velocity.y = speed;
      if (this.sneak) this.velocity.y = -speed;
    }
  }
  
  /**
   * Apply gravity
   */
  applyGravity(dt) {
    if (!this.isGrounded && !this.isFlying) {
      this.velocity.y -= this.gravity * dt;
      this.velocity.y = Math.max(this.velocity.y, -this.terminalVelocity);
    } else if (this.isFlying) {
      // Damping for flying
      this.velocity.y *= 0.8;
    }
  }
  
  /**
   * Apply physics with collision detection
   */
  applyPhysics(dt, world) {
    // Horizontal movement
    this.moveWithCollision(dt, this.velocity.x, 0, 0, world);
    this.moveWithCollision(dt, 0, 0, this.velocity.z, world);
    
    // Vertical movement
    this.moveWithCollision(dt, 0, this.velocity.y, 0, world);
    
    // Check if grounded
    this.isGrounded = this.checkGrounded(world);
    
    // Reset vertical velocity if grounded
    if (this.isGrounded) {
      this.velocity.y = 0;
    }
  }
  
  /**
   * Move with collision detection
   */
  moveWithCollision(dt, dx, dy, dz, world) {
    const steps = 3;
    const stepX = dx / steps;
    const stepY = dy / steps;
    const stepZ = dz / steps;
    
    for (let i = 0; i < steps; i++) {
      // Get bounding box
      const minX = this.position.x - this.width / 2;
      const maxX = this.position.x + this.width / 2;
      const minY = this.position.y;
      const maxY = this.position.y + this.height;
      const minZ = this.position.z - this.width / 2;
      const maxZ = this.position.z + this.width / 2;
      
      // Predict next position
      let nextX = this.position.x + stepX;
      let nextY = this.position.y + stepY;
      let nextZ = this.position.z + stepZ;
      
      // Check collisions
      if (stepX !== 0) {
        if (this.checkCollision(nextX, this.position.y, this.position.z, world)) {
          this.velocity.x = 0;
          continue;
        }
        this.position.x = nextX;
      }
      
      if (stepY !== 0) {
        if (this.checkCollision(this.position.x, nextY, this.position.z, world)) {
          this.velocity.y = 0;
          continue;
        }
        this.position.y = nextY;
      }
      
      if (stepZ !== 0) {
        if (this.checkCollision(this.position.x, this.position.y, nextZ, world)) {
          this.velocity.z = 0;
          continue;
        }
        this.position.z = nextZ;
      }
    }
  }
  
  /**
   * Check collision at position
   */
  checkCollision(x, y, z, world) {
    const halfWidth = this.width / 2;
    
    // Check all corners of player bounding box
    const points = [
      { x: x - halfWidth, y: y, z: z - halfWidth },
      { x: x + halfWidth, y: y, z: z - halfWidth },
      { x: x - halfWidth, y: y, z: z + halfWidth },
      { x: x + halfWidth, y: y, z: z + halfWidth },
      { x: x - halfWidth, y: y + this.height, z: z - halfWidth },
      { x: x + halfWidth, y: y + this.height, z: z - halfWidth },
      { x: x - halfWidth, y: y + this.height, z: z + halfWidth },
      { x: x + halfWidth, y: y + this.height, z: z + halfWidth },
    ];
    
    for (const point of points) {
      const bx = Math.floor(point.x);
      const by = Math.floor(point.y);
      const bz = Math.floor(point.z);
      
      const block = world.getBlock(bx, by, bz);
      
      // Check if block is solid
      if (this.isBlockSolid(block)) {
        return true;
      }
    }
    
    return false;
  }
  
  /**
   * Check if block is solid for collision
   */
  isBlockSolid(blockId) {
    // Import BlockType dynamically or use hardcoded values
    const nonSolidBlocks = [0, 8, 9, 10, 11]; // AIR, WATER, LAVA flows
    return !nonSolidBlocks.includes(blockId);
  }
  
  /**
   * Check if player is grounded
   */
  checkGrounded(world) {
    const footY = this.position.y - 0.1;
    const halfWidth = this.width / 2;
    
    // Check points below player
    const points = [
      { x: this.position.x - halfWidth, z: this.position.z - halfWidth },
      { x: this.position.x + halfWidth, z: this.position.z - halfWidth },
      { x: this.position.x - halfWidth, z: this.position.z + halfWidth },
      { x: this.position.x + halfWidth, z: this.position.z + halfWidth },
    ];
    
    for (const point of points) {
      const bx = Math.floor(point.x);
      const by = Math.floor(footY);
      const bz = Math.floor(point.z);
      
      const block = world.getBlock(bx, by, bz);
      
      if (this.isBlockSolid(block)) {
        return true;
      }
    }
    
    return false;
  }
  
  /**
   * Get current movement speed
   */
  getMovementSpeed() {
    if (this.isFlying) return this.flySpeed;
    if (this.isSwimming) return this.swimSpeed;
    if (this.isSneaking) return this.sneakSpeed;
    if (this.isSprinting) return this.sprintSpeed;
    return this.walkSpeed;
  }
  
  /**
   * Update camera rotation based on player yaw/pitch
   */
  updateCameraRotation() {
    // Apply pitch and yaw to camera
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    euler.set(-this.pitch, -this.yaw, 0);
    this.camera.quaternion.setFromEuler(euler);
  }
  
  /**
   * Look in direction
   */
  look(dx, dy) {
    this.yaw -= dx;
    this.pitch -= dy;
    
    // Clamp pitch
    this.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch));
    
    this.updateCameraRotation();
  }
  
  /**
   * Update status effects
   */
  updateEffects(dt) {
    // Remove expired effects
    this.effects = this.effects.filter(effect => {
      effect.duration -= dt;
      return effect.duration > 0;
    });
  }
  
  /**
   * Update hunger and exhaustion
   */
  updateHunger(dt) {
    // Natural saturation depletion
    if (this.saturation > 0) {
      this.saturation = Math.max(0, this.saturation - 0.001 * dt);
    } else if (this.hunger > 0) {
      this.hunger = Math.max(0, this.hunger - 0.005 * dt);
    }
    
    // Exhaustion depletes saturation
    if (this.exhaustion >= 4.0 && this.saturation > 0) {
      this.saturation = Math.max(0, this.saturation - 1);
      this.exhaustion = 0;
    } else if (this.exhaustion >= 4.0 && this.hunger > 0) {
      this.hunger = Math.max(0, this.hunger - 1);
      this.exhaustion = 0;
    }
    
    // Sprinting exhaustion
    if (this.isSprinting && (this.moveForward || this.moveBackward)) {
      this.exhaustion += 0.1 * dt;
    }
    
    // Jumping exhaustion already added
  }
  
  /**
   * Check environmental damage
   */
  checkEnvironmentalDamage(world) {
    // Check if head is in water/lava
    const headY = this.position.y + this.eyeHeight;
    const headBlock = world.getBlock(
      Math.floor(this.position.x),
      Math.floor(headY),
      Math.floor(this.position.z)
    );
    
    // Lava damage
    if (headBlock === 9) { // LAVA
      this.damage(4, 'lava');
    }
    
    // Drowning check
    if (headBlock === 8) { // WATER
      // Implement drowning logic
    }
    
    // Void damage
    if (this.position.y < -64) {
      this.damage(4, 'void');
    }
  }
  
  /**
   * Regenerate health
   */
  regenerateHealth(dt) {
    if (this.hunger >= 18 && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + 0.01 * dt);
    }
  }
  
  /**
   * Deal damage to player
   */
 damage(amount, source) {
    // Armor reduction would go here
    this.health = Math.max(0, this.health - amount);
    
    // Invulnerability frames would go here
    
    if (this.health <= 0) {
      this.die(source);
    }
  }
  
  /**
   * Handle player death
   */
  die(source) {
    console.log('Player died from:', source);
    // Respawn logic
    this.respawn();
  }
  
  /**
   * Respawn player
   */
  respawn() {
    this.health = this.maxHealth;
    this.hunger = this.maxHunger;
    this.saturation = 5.0;
    this.exhaustion = 0;
    // Would reset position to spawn point
  }
  
  /**
   * Heal player
   */
  heal(amount) {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }
  
  /**
   * Add food
   */
  eat(foodValue, saturationModifier) {
    const potentialHunger = Math.min(this.maxHunger, this.hunger + foodValue);
    const actualFood = potentialHunger - this.hunger;
    this.hunger = potentialHunger;
    this.saturation = Math.min(
      this.maxHunger,
      this.saturation + actualFood * saturationModifier
    );
  }
  
  /**
   * Add experience
   */
  addExperience(amount) {
    this.experience += amount;
    
    // Level up calculation (simplified)
    const expForNextLevel = (this.level + 1) * 100;
    while (this.experience >= expForNextLevel) {
      this.experience -= expForNextLevel;
      this.level++;
    }
    
    this.progress = this.experience / expForNextLevel;
  }
}
