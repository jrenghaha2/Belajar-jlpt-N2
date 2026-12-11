import type {DiagnosticQuestion} from '../types';
import diagnosticJson from './diagnosticData.json';

export const DIAGNOSTIC_BANK: DiagnosticQuestion[] = diagnosticJson as DiagnosticQuestion[];
