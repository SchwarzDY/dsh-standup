/**
 * Shared data contracts across the 3-person team (C -> D -> E).
 *
 * - Person C (Collector) produces `StandupCollectedData`.
 * - Person D (Generator) consumes `StandupCollectedData` and produces `StandupResult`.
 * - Person E (Presentation) renders, copies, and exports `StandupResult`.
 */
export {};
