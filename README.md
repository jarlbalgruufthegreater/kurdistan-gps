# Minecraft Overworld Clone

A complete, production-quality recreation of Minecraft's Overworld experience built with JavaScript and Three.js.

## Features

### Core Gameplay
- Full first-person movement (walking, sprinting, sneaking, jumping)
- Block breaking and placing with proper hit detection
- Complete inventory system with hotbar
- Health, hunger, and saturation systems
- Experience and leveling

### World Generation
- Procedural terrain generation using Simplex noise
- Multiple biomes (Plains, Forest, Desert, Mountains, Taiga, Swamp, etc.)
- Cave generation with 3D noise algorithms
- Ore generation (Coal, Iron, Gold, Diamond, Redstone, Lapis, Emerald, Copper)
- Tree generation (Oak, Spruce, Birch, Jungle)
- Structure generation (Villages, Desert Temples)

### Physics & Collision
- AABB-based collision detection
- Gravity and terminal velocity
- Player bounding box physics
- Entity collision handling

### Rendering
- Chunk-based meshing with face culling
- Transparent block handling
- Procedural texture atlas generation
- Optimized geometry batching
- Fog for distance rendering

### Systems
- Day/night cycle
- Weather system (clear, rain, thunder)
- Block tick system (plant growth, fire spread)
- Save/load system using localStorage
- Chunk streaming and unloading

## Controls

| Key | Action |
|-----|--------|
| W/A/S/D | Movement |
| Space | Jump |
| Shift | Sneak / Fly toggle (when sneaking) |
| Ctrl | Toggle sneak mode |
| F | Toggle sprint |
| E | Open inventory |
| Escape | Pause menu |
| 1-9 | Select hotbar slot |
| Mouse | Look around |
| Left Click | Break block |
| Right Click | Place block |
| Middle Click | Pick block |
| Scroll Wheel | Cycle hotbar |

## Installation

```bash
# Install dependencies
npm install

# Start development server
npm start

# Build for production
npm run build
```

## Project Structure

```
src/
├── main.js              # Game entry point
├── core/
│   └── BlockTypes.js    # Block definitions and properties
├── world/
│   ├── World.js         # World management
│   ├── Chunk.js         # Chunk data structure
│   └── WorldGenerator.js # Terrain generation
├── entities/
│   └── Player.js        # Player entity
├── rendering/
│   └── Renderer.js      # Three.js rendering
├── systems/
│   ├── InputHandler.js  # Keyboard/mouse input
│   ├── Physics.js       # Collision and physics
│   └── Inventory.js     # Inventory management
└── ui/
    └── UIManager.js     # UI elements
```

## Technical Details

### Chunk System
- 16x256x16 blocks per chunk
- Greedy meshing for optimization
- Face culling for hidden faces
- Separate opaque and transparent passes

### World Generation
- Seeded procedural generation
- Biome-based terrain variation
- Multi-octave noise for detail
- Structure placement algorithms

### Performance
- Configurable render distance
- Frustum culling
- Geometry instancing where applicable
- Efficient memory management

## Browser Support

- Chrome (recommended)
- Firefox
- Safari
- Edge

Requires WebGL 2.0 support.

## License

MIT License - See LICENSE file for details.

## Credits

Built as a faithful recreation of Minecraft's Overworld mechanics.
All game mechanics and behaviors are based on publicly documented information.
