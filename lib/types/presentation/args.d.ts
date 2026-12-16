/**
 * [Person E — Command Argument Parser for `/standup`]
 */
import type { StandupDemoScenario, StandupExportOptions } from '../types.ts';
export interface ParsedStandupArgs {
    help: boolean;
    days?: number;
    demo?: StandupDemoScenario;
    exportOptions: StandupExportOptions;
}
export type ParseStandupArgsResult = {
    ok: true;
    value: ParsedStandupArgs;
} | {
    ok: false;
    error: string;
};
export declare const STANDUP_USAGE: string;
export declare function parseStandupArgs(rawInput: string): ParseStandupArgsResult;
