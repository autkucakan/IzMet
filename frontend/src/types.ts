export type Role = "admin" | "technician";
export interface User { id: number; email: string; full_name: string; role: Role; is_active: boolean }
export type DeviceStatus = "available" | "assigned" | "maintenance" | "out_of_service" | "retired";
export type Row = Record<string, any> & { id: number };
export interface Page<T = Row> { items: T[]; total: number }
