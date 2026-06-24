/**
 * UI Manager - Handles all user interface elements
 */

export class UIManager {
  constructor(inventory) {
    this.inventory = inventory;
    this.elements = {};
  }
  
  init() {
    // Cache UI elements
    this.elements.hotbar = document.getElementById('hotbar');
    this.elements.healthBar = document.getElementById('health-bar');
    this.elements.hungerBar = document.getElementById('hunger-bar');
    this.elements.fpsCounter = document.getElementById('fps-counter');
    this.elements.chunkCoords = document.getElementById('chunk-coords');
    this.elements.playerPos = document.getElementById('player-pos');
    this.elements.entityCount = document.getElementById('entity-count');
    this.elements.chunkCount = document.getElementById('chunk-count');
    this.elements.inventory = document.getElementById('inventory');
    this.elements.pauseMenu = document.getElementById('pause-menu');
    
    // Setup hotbar click handlers
    this.setupHotbar();
    
    console.log('UI Manager initialized');
  }
  
  /**
   * Setup hotbar interaction
   */
  setupHotbar() {
    if (!this.elements.hotbar) return;
    
    this.elements.hotbar.addEventListener('click', (e) => {
      const slotEl = e.target.closest('.hotbar-slot');
      if (slotEl) {
        const index = Array.from(this.elements.hotbar.children).indexOf(slotEl);
        if (index >= 0 && index < 9) {
          // Update selected slot
          for (const child of this.elements.hotbar.children) {
            child.classList.remove('selected');
          }
          slotEl.classList.add('selected');
        }
      }
    });
  }
  
  /**
   * Update UI elements
   */
  update(dt) {
    this.updateHealthBar();
    this.updateHungerBar();
    this.updateHotbar();
  }
  
  /**
   * Update health bar display
   */
  updateHealthBar(health = 20, maxHealth = 20) {
    if (!this.elements.healthBar) return;
    
    const percentage = (health / maxHealth) * 100;
    this.elements.healthBar.style.width = `${percentage}%`;
  }
  
  /**
   * Update hunger bar display
   */
  updateHungerBar(hunger = 20, maxHunger = 20) {
    if (!this.elements.hungerBar) return;
    
    const percentage = (hunger / maxHunger) * 100;
    this.elements.hungerBar.style.width = `${percentage}%`;
  }
  
  /**
   * Update hotbar display
   */
  updateHotbar(selectedSlot = 0) {
    if (!this.elements.hotbar || !this.inventory) return;
    
    const slots = this.elements.hotbar.children;
    
    for (let i = 0; i < 9; i++) {
      if (slots[i]) {
        slots[i].classList.toggle('selected', i === selectedSlot);
        
        const item = this.inventory.getSlot(i);
        if (item) {
          slots[i].textContent = this.getItemDisplay(item);
          slots[i].setAttribute('data-count', item.count);
        } else {
          slots[i].textContent = '';
          slots[i].removeAttribute('data-count');
        }
      }
    }
  }
  
  /**
   * Get item display text
   */
  getItemDisplay(item) {
    // Map item IDs to emoji/icons
    const icons = {
      'dirt': '🟫',
      'stone': '⬜',
      'grass_block': '🟩',
      'wood_oak': '🪵',
      'leaves_oak': '🌿',
      'cobblestone': '🪨',
      'planks_oak': '🟫',
      'diamond': '💎',
      'iron_ingot': '⚪',
      'gold_ingot': '🟡',
      'coal': '⚫',
      'apple': '🍎',
      'bread': '🍞',
      'cooked_beef': '🥩',
      'pickaxe': '⛏️',
      'axe': '🪓',
      'shovel': ' shovel',
      'sword': '⚔️',
    };
    
    const icon = icons[item.id] || '❓';
    return item.count > 1 ? `${icon} ${item.count}` : icon;
  }
  
  /**
   * Show chat message
   */
  showChatMessage(message, duration = 3000) {
    let chatContainer = document.getElementById('chat-container');
    
    if (!chatContainer) {
      chatContainer = document.createElement('div');
      chatContainer.id = 'chat-container';
      chatContainer.style.cssText = `
        position: absolute;
        bottom: 100px;
        left: 10px;
        color: white;
        font-family: monospace;
        font-size: 14px;
        text-shadow: 1px 1px 2px black;
        z-index: 100;
        pointer-events: none;
      `;
      document.getElementById('game-container').appendChild(chatContainer);
    }
    
    const messageEl = document.createElement('div');
    messageEl.textContent = message;
    messageEl.style.opacity = '1';
    messageEl.style.transition = 'opacity 0.5s';
    
    chatContainer.appendChild(messageEl);
    
    setTimeout(() => {
      messageEl.style.opacity = '0';
      setTimeout(() => messageEl.remove(), 500);
    }, duration);
  }
  
  /**
   * Show title/subtitle
   */
  showTitle(title, subtitle = '', duration = 3000) {
    let titleContainer = document.getElementById('title-container');
    
    if (!titleContainer) {
      titleContainer = document.createElement('div');
      titleContainer.id = 'title-container';
      titleContainer.style.cssText = `
        position: absolute;
        top: 30%;
        left: 50%;
        transform: translate(-50%, -50%);
        text-align: center;
        color: white;
        font-family: monospace;
        text-shadow: 2px 2px 4px black;
        z-index: 100;
        pointer-events: none;
      `;
      document.getElementById('game-container').appendChild(titleContainer);
    }
    
    titleContainer.innerHTML = '';
    
    if (title) {
      const titleEl = document.createElement('h1');
      titleEl.textContent = title;
      titleEl.style.cssText = `
        font-size: 48px;
        margin: 0;
        opacity: 0;
        animation: fadeInOut ${duration}ms ease-in-out;
      `;
      titleContainer.appendChild(titleEl);
    }
    
    if (subtitle) {
      const subtitleEl = document.createElement('p');
      subtitleEl.textContent = subtitle;
      subtitleEl.style.cssText = `
        font-size: 24px;
        margin: 10px 0 0 0;
        opacity: 0;
        animation: fadeInOut ${duration}ms ease-in-out 0.5s;
      `;
      titleContainer.appendChild(subtitleEl);
    }
    
    // Add animation keyframes
    if (!document.getElementById('title-animations')) {
      const style = document.createElement('style');
      style.id = 'title-animations';
      style.textContent = `
        @keyframes fadeInOut {
          0% { opacity: 0; transform: translateY(-20px); }
          10% { opacity: 1; transform: translateY(0); }
          90% { opacity: 1; transform: translateY(0); }
          100% { opacity: 0; transform: translateY(-20px); }
        }
      `;
      document.head.appendChild(style);
    }
    
    setTimeout(() => titleContainer.remove(), duration);
  }
  
  /**
   * Show action bar message
   */
  showActionBar(message, duration = 2000) {
    let actionBar = document.getElementById('action-bar');
    
    if (!actionBar) {
      actionBar = document.createElement('div');
      actionBar.id = 'action-bar';
      actionBar.style.cssText = `
        position: absolute;
        bottom: 150px;
        left: 50%;
        transform: translateX(-50%);
        color: white;
        font-family: monospace;
        font-size: 16px;
        text-shadow: 1px 1px 2px black;
        z-index: 100;
        pointer-events: none;
      `;
      document.getElementById('game-container').appendChild(actionBar);
    }
    
    actionBar.textContent = message;
    actionBar.style.opacity = '1';
    
    setTimeout(() => {
      actionBar.style.opacity = '0';
      actionBar.style.transition = 'opacity 0.5s';
    }, duration);
  }
  
  /**
   * Update experience bar
   */
  updateExperience(level, progress) {
    let expBar = document.getElementById('experience-bar');
    
    if (!expBar) {
      expBar = document.createElement('div');
      expBar.id = 'experience-bar';
      expBar.style.cssText = `
        position: absolute;
        bottom: 65px;
        left: 50%;
        transform: translateX(-50%);
        width: 200px;
        height: 8px;
        background: rgba(0, 0, 0, 0.5);
        border: 2px solid #333;
        z-index: 100;
      `;
      
      const fill = document.createElement('div');
      fill.id = 'experience-fill';
      fill.style.cssText = `
        height: 100%;
        background: #00ff00;
        width: 0%;
        transition: width 0.3s;
      `;
      expBar.appendChild(fill);
      
      const levelText = document.createElement('span');
      levelText.id = 'level-text';
      levelText.style.cssText = `
        position: absolute;
        bottom: 78px;
        left: 50%;
        transform: translateX(-50%);
        color: #00ff00;
        font-family: monospace;
        font-size: 14px;
        text-shadow: 1px 1px 2px black;
        z-index: 100;
      `;
      document.getElementById('game-container').appendChild(levelText);
      document.getElementById('game-container').appendChild(expBar);
    }
    
    const fill = document.getElementById('experience-fill');
    const levelText = document.getElementById('level-text');
    
    if (fill) fill.style.width = `${progress * 100}%`;
    if (levelText) levelText.textContent = level;
  }
  
  /**
   * Show damage indicator
   */
  showDamageIndicator(amount, direction = 'front') {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: absolute;
      inset: 0;
      background: radial-gradient(circle, transparent 50%, rgba(255, 0, 0, 0.3) 100%);
      pointer-events: none;
      z-index: 90;
      animation: flashDamage 0.5s ease-out;
    `;
    
    document.getElementById('game-container').appendChild(overlay);
    
    // Add animation
    if (!document.getElementById('damage-animations')) {
      const style = document.createElement('style');
      style.id = 'damage-animations';
      style.textContent = `
        @keyframes flashDamage {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
      `;
      document.head.appendChild(style);
    }
    
    setTimeout(() => overlay.remove(), 500);
  }
  
  /**
   * Cleanup UI resources
   */
  cleanup() {
    // Remove dynamically created elements
    const dynamicElements = [
      'chat-container',
      'title-container',
      'action-bar',
      'experience-bar',
      'level-text',
    ];
    
    for (const id of dynamicElements) {
      const el = document.getElementById(id);
      if (el) el.remove();
    }
  }
}
