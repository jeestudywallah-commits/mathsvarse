# MATHS VERSE — 3D Educational Racing Simulator & Car Assembly Studio

**Tagline:** *Build Your Car. Understand Its Mathematics. Experience the Race.*

## Features Included
- **6 Progressive 3D Worlds & 18 Levels**: Grand Prix City, Green Valley (river bridge), Trigonometry Mountains (rock tunnel & peak), Desert Velocity (red-rock canyon truss bridge), Formula Racing World (night stadium), and Calculus Universe (orbital space ribbon).
- **Interactive 3D Car Assembly & Joint Studio**: 32 individually selectable mechanical parts across 10 vehicle systems (`Chassis`, `Body`, `Engine`, `Transmission`, `Wheels`, `Suspension`, `Steering`, `Brakes`, `Aerodynamics`, `Interior`), 19 attachment sockets, 5 joint types (`fixed`, `hinge`, `slider`, `spring`, `axle`), live joint test animation, and readiness validation.
- **Car Customization & Telemetry Lab**: Live 3D body/wheel/gear/suspension/aero customizer, animated engine pistons & brake disc heat, Chase/Cockpit/Overhead cameras, Speed/Distance/Accel/RPM/Lap Comparison graphs, and Pytha RAG AI Tutor.

## Local Development Setup
1. Install Node dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `.env`:
   - `GEMINI_API_KEY` (optional, enables live Pytha AI Tutor responses)
   - `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` (optional if running against hosted Supabase instead of built-in Express/local persistence)
3. Start the full-stack development server on port `3000`:
   ```bash
   npm run dev
   ```
4. Run deterministic unit tests:
   ```bash
   npx --yes tsx --test src/sim/carMath.test.ts src/rag/engine.test.ts
   ```
5. Build production bundle:
   ```bash
   npm run build
   ```

## Database Migration (Supabase / PostgreSQL)
Apply `/supabase/migrations/001_maths_verse_schema.sql` to provision all 17 normalized tables (`profiles`, `worlds`, `maps`, `levels`, `missions`, `cars`, `car_components`, `car_joint_definitions`, `car_configurations`, `car_assemblies`, `assembly_connections`, `racing_sessions`, `racing_telemetry`, `mission_results`, `student_progress`, `achievements`, `rewards`) and Row-Level Security policies.
